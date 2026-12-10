import hashlib
import hmac
import json
import secrets
import time
from urllib.parse import parse_qsl

from ledger import LM_IDS, utc


def telegram_identity(init_data, bot_token, now=None):
    """Validate the raw Telegram initData per the Telegram Mini Apps documentation."""
    if not isinstance(init_data, str) or not 0 < len(init_data) <= 8192:
        raise ValueError("Invalid Telegram data")
    pairs = parse_qsl(init_data, strict_parsing=True, keep_blank_values=True, max_num_fields=20)
    fields = dict(pairs)
    if len(pairs) != len(fields):
        raise ValueError("Duplicate Telegram fields")
    digest = fields.pop("hash", "")
    if len(digest) != 64:
        raise ValueError("Missing Telegram signature")
    secret = hmac.digest(b"WebAppData", bot_token.encode(), "sha256")
    data = "\n".join(f"{key}={fields[key]}" for key in sorted(fields)).encode()
    if not hmac.compare_digest(hmac.digest(secret, data, "sha256").hex(), digest):
        raise ValueError("Invalid Telegram signature")
    issued = int(fields.get("auth_date", 0))
    now = int(time.time() if now is None else now)
    if issued < now - 900 or issued > now + 30:
        raise ValueError("Telegram session expired")
    user = json.loads(fields.get("user", "{}"))
    if not isinstance(user, dict) or type(user.get("id")) is not int or user["id"] <= 0:
        raise ValueError("Missing Telegram user")
    return str(user["id"])


def merge_ranges(ranges):
    result = []
    for start, end in sorted(ranges):
        if result and start <= result[-1][1]:
            result[-1][1] = max(end, result[-1][1])
        else:
            result.append([start, end])
    return result


CHECKPOINTS = (10, 25, 50, 75, 90, 100)


class Watch:
    def __init__(self, ledger, lesson, duration_seconds, threshold_percent, *, require_issued=True):
        if lesson not in LM_IDS or not 0 < duration_seconds <= 14400 or not 0 < threshold_percent <= 100:
            raise ValueError("Invalid lesson configuration")
        self.ledger = ledger
        self.lesson = lesson
        self.duration = round(duration_seconds * 1000)
        self.threshold = threshold_percent
        self.require_issued = require_issued
        with ledger.transaction() as db:
            db.execute("INSERT OR IGNORE INTO lessons VALUES(?,?,?,?)",
                       (lesson, lesson, duration_seconds, threshold_percent))
            row = db.execute("SELECT duration_seconds,completion_percent FROM lessons WHERE lesson_id=?",
                             (lesson,)).fetchone()
            if tuple(row) != (duration_seconds, threshold_percent):
                raise ValueError("Existing lesson configuration differs. Migrate its metrics before changing it")

    @staticmethod
    def token_hash(token):
        if not isinstance(token, str) or not 32 <= len(token) <= 100:
            raise ValueError("Invalid playback session")
        return hashlib.sha256(token.encode()).hexdigest()

    def start(self, user, now=None):
        now = time.time() if now is None else now
        session = secrets.token_urlsafe(32)
        media_ticket = secrets.token_urlsafe(32)
        token_hash = self.token_hash(session)
        with self.ledger.transaction() as db:
            contact = self.ledger.contact(db, {"telegram_user_id": user})
            if self.require_issued and not db.execute(
                "SELECT 1 FROM events WHERE contact_id=? AND lm=? AND source_system='bothelp' "
                "AND event_name IN ('lm_issued','lm_reissued')", (contact, self.lesson)
            ).fetchone():
                raise PermissionError("Lesson has not been issued to this Telegram user")
            # Keep one active lease per viewer and lesson. Reopening cannot create parallel credit.
            db.execute("DELETE FROM playback_sessions WHERE expires<? OR (user_id=? AND lesson_id=?)",
                       (now, contact, self.lesson))
            db.execute("INSERT INTO playback_sessions(token_hash,user_id,lesson_id,seen,expires) VALUES(?,?,?,?,?)",
                       (token_hash, contact, self.lesson, now, now + 14400))
            db.execute("INSERT INTO playback_media_tokens VALUES(?,?)", (self.token_hash(media_ticket), token_hash))
            db.execute("INSERT INTO playback(user_id,lesson_id,opens,updated_at) VALUES(?,?,1,?) "
                       "ON CONFLICT(user_id,lesson_id) DO UPDATE SET opens=opens+1,updated_at=excluded.updated_at",
                       (contact, self.lesson, utc(now)))
            self.ledger.event(db, "mini_app", "video_opened", f"opened:{token_hash}",
                              contact_id=contact, event_at=utc(now), lm=self.lesson)
            result = self.progress(db, contact)
        return {"session": session, "media_ticket": media_ticket, **result}

    def permits_media(self, token, now=None):
        try:
            digest = self.token_hash(token)
        except ValueError:
            return False
        now = time.time() if now is None else now
        with self.ledger.transaction(write=False) as db:
            return db.execute("SELECT 1 FROM playback_media_tokens t JOIN playback_sessions s "
                              "ON s.token_hash=t.session_hash WHERE t.ticket_hash=? AND lesson_id=? AND expires>=?",
                              (digest, self.lesson, now)).fetchone() is not None

    def progress(self, db, contact):
        row = db.execute("SELECT * FROM playback WHERE user_id=? AND lesson_id=?",
                         (contact, self.lesson)).fetchone()
        ranges = json.loads(row["intervals"])
        watched_ms = sum(end - start for start, end in ranges)
        return {"watched_ms": watched_ms, "duration_ms": self.duration, "position_ms": row["position_ms"],
                "total_ms": row["total_ms"], "completed": bool(row["completed"])}

    def report(self, token, seq, start, end, now=None):
        if any(type(value) is not int for value in (seq, start, end)) or not 0 < seq <= 2**31:
            raise ValueError("Invalid video sample")
        if not 0 <= start < end <= self.duration or end - start > 18000:
            raise ValueError("Invalid video interval")
        now = time.time() if now is None else now
        digest = self.token_hash(token)
        with self.ledger.transaction() as db:
            session = db.execute("SELECT * FROM playback_sessions WHERE token_hash=? AND lesson_id=?",
                                 (digest, self.lesson)).fetchone()
            if not session or session["expires"] < now:
                raise LookupError("Playback session expired")
            contact = session["user_id"]
            if seq <= session["seq"]:
                return self.progress(db, contact)
            # The native controls allow up to 2×. A bounded tolerance absorbs delivery jitter.
            allowance = 2 * min(max(now - session["seen"], 0), 9) * 1000 + 350
            if end - start > allowance:
                raise ValueError("Interval exceeds elapsed playback time")
            return self.save_sample(db, session, seq, start, end, now)

    def save_sample(self, db, session, seq, start, end, now):
        contact = session["user_id"]
        digest = session["token_hash"]
        previous = self.progress(db, contact)
        row = db.execute("SELECT intervals FROM playback WHERE user_id=? AND lesson_id=?",
                         (contact, self.lesson)).fetchone()
        ranges = merge_ranges(json.loads(row["intervals"]) + [[start, end]])
        watched = sum(right - left for left, right in ranges)
        completed = watched * 100 >= self.duration * self.threshold
        when = utc(now)
        new_session = int(not session["started"])
        db.execute("UPDATE playback_sessions SET seen=?,seq=?,started=1 WHERE token_hash=?", (now, seq, digest))
        db.execute("UPDATE playback SET intervals=?,total_ms=total_ms+?,position_ms=?,"
                   "starts=starts+?,sessions=sessions+?,completed=?,updated_at=? WHERE user_id=? AND lesson_id=?",
                   (json.dumps(ranges, separators=(",", ":")), end - start, end,
                    int(previous["total_ms"] == 0), new_session, int(completed), when, contact, self.lesson))
        common = dict(contact_id=contact, event_at=when, lm=self.lesson)
        payload = {"lesson_id": self.lesson, "start_ms": start, "end_ms": end, "watched_ms": watched,
                   "duration_ms": self.duration, "total_ms": previous["total_ms"] + end - start}
        if new_session:
            self.ledger.event(db, "mini_app", "video_started", f"started:{digest}", **common)
        self.ledger.event(db, "mini_app", "video_progress", f"progress:{digest}:{seq}", payload=payload, **common)
        for percent in CHECKPOINTS:
            if previous["watched_ms"] * 100 < percent * self.duration <= watched * 100:
                self.ledger.event(db, "mini_app", "video_checkpoint",
                                  f"checkpoint:{self.lesson}:{contact}:{percent}",
                                  payload={**payload, "percent": percent}, **common)
        if completed and not previous["completed"]:
            self.ledger.event(db, "mini_app", "video_completed", f"completed:{self.lesson}:{contact}",
                              payload={**payload, "threshold_percent": self.threshold}, **common)
        return self.progress(db, contact)
