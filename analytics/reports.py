import csv
import io
import json

WATCH_COLUMNS = (
    'watch_id', 'contact_id', 'lesson_id', 'opened', 'started', 'sessions',
    'unique_seconds', 'total_seconds', 'unique_percent', 'last_position_seconds', 'updated_at', 'completed',
)


def watch_row(row):
    intervals = json.loads(row['intervals'])
    watched_ms = sum(end - start for start, end in intervals)
    return {
        'watch_id': f"{row['user_id']}:{row['lesson_id']}",
        'contact_id': row['user_id'],
        'lesson_id': row['lesson_id'],
        'opened': row['opens'],
        'started': bool(row['starts']),
        'sessions': row['sessions'],
        'unique_seconds': round(watched_ms / 1000, 3),
        'total_seconds': round(row['total_ms'] / 1000, 3),
        'unique_percent': round(watched_ms / (row['duration_seconds'] * 10), 1),
        'last_position_seconds': round(row['position_ms'] / 1000, 3),
        'updated_at': row['updated_at'],
        'completed': bool(row['completed']),
        'matched_bothelp': row['cuser_id'] is not None,
    }


def crm_rows(db, lesson, query='', limit=1000):
    escaped = query.replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
    pattern = '%' + escaped + '%'
    statement = """
        SELECT p.*, l.duration_seconds, c.cuser_id
        FROM playback p JOIN lessons l ON l.lesson_id=p.lesson_id
        JOIN contacts c ON c.contact_id=p.user_id
        WHERE p.lesson_id=? AND (
            p.user_id LIKE ? ESCAPE '\\' OR coalesce(c.cuser_id,'') LIKE ? ESCAPE '\\'
        )
        ORDER BY p.updated_at DESC, p.user_id
    """
    args = [lesson, pattern, pattern]
    if limit is not None:
        statement += ' LIMIT ?'
        args.append(limit)
    return [watch_row(row) for row in db.execute(statement, args)]


def csv_rows(rows):
    stream = io.StringIO(newline='')
    writer = csv.DictWriter(stream, fieldnames=WATCH_COLUMNS, extrasaction='ignore')
    writer.writeheader()
    for row in rows:
        writer.writerow({key: "'" + value if isinstance(value, str) and value.lstrip().startswith(
            ('=', '+', '-', '@')) else value for key, value in row.items()})
    return stream.getvalue()
