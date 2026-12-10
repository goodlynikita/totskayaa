const video = document.getElementById('lesson');
const status = document.getElementById('status');
const coverage = document.getElementById('coverage');
const percent = document.getElementById('percent');
const title = document.getElementById('lesson-title');
const app = window.Telegram?.WebApp;
let session;
let duration;
let sequence = 0;
let sample = null;
let requests = Promise.resolve();

async function post(path, body, keepalive = false) {
  const response = await fetch(apiURL(path), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), keepalive
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

function display(result) {
  const value = Math.floor(result.watched_ms * 100 / result.duration_ms);
  coverage.value = value;
  percent.textContent = value + '%';
  status.textContent = result.completed ? 'Досмотр сохранён' : 'Прогресс сохраняется автоматически';
}

function report(start, end, keepalive) {
  const body = { session, seq: ++sequence, start_ms: start, end_ms: end };
  requests = requests.then(async () => {
    try {
      let result;
      try {
        result = await post('/api/watch', body, keepalive);
      } catch (error) {
        if (/^[0-9]+$/.test(error.message)) throw error;
        result = await post('/api/watch', body, keepalive);
      }
      display(result);
    } catch (error) {
      status.textContent = error.message === '401'
        ? 'Откройте урок из бота ещё раз'
        : 'Не удалось сохранить последний отрезок';
    }
  });
}

function flush({ keepalive = false, continueFromEnd = false } = {}) {
  if (!sample) return;
  const { start, last, now } = sample;
  sample = continueFromEnd ? { start: last, last, now } : null;
  if (last > start) report(start, last, keepalive);
}

function observe() {
  if (!session || video.paused || video.seeking || document.hidden) return;
  const ms = Math.min(duration, Math.round(video.currentTime * 1000));
  const now = performance.now();
  if (!sample) {
    sample = { start: ms, last: ms, now };
    return;
  }
  const delta = ms - sample.last;
  const elapsed = now - sample.now;
  if (delta < 0 || delta > 2 * elapsed + 80 || elapsed > 1800) {
    flush();
    sample = { start: ms, last: ms, now };
    return;
  }
  sample.last = ms;
  sample.now = now;
  if (ms - sample.start >= 5000) flush({ continueFromEnd: true });
}

video.addEventListener('playing', observe);
video.addEventListener('timeupdate', observe);
video.addEventListener('ended', () => {
  if (sample && !video.seeking && duration - sample.last <= 500 &&
      duration - sample.last <= 2 * (performance.now() - sample.now) + 80) sample.last = duration;
  flush({ keepalive: true });
});
for (const event of ['seeking', 'pause', 'waiting', 'ratechange']) {
  video.addEventListener(event, () => flush({ keepalive: event === 'pause' }));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush({ keepalive: true });
});
window.addEventListener('pagehide', () => flush({ keepalive: true }));
setInterval(observe, 200);

app?.ready();
app?.expand();
post('/api/session', { init_data: app?.initData ?? '' }).then(result => {
  session = result.session;
  duration = result.duration_ms;
  title.textContent = result.title;
  document.title = result.title;
  if (result.preview) document.getElementById('preview').hidden = false;
  video.addEventListener('loadedmetadata', () => {
    if (result.position_ms > 0 && result.position_ms < duration - 1000) {
      video.currentTime = Math.min(result.position_ms / 1000, video.duration);
    }
  }, { once: true });
  video.src = apiURL(result.media_url);
  display(result);
}).catch(error => {
  status.textContent = error.message === '403' && app?.initData
    ? 'Урок ещё не доступен. Откройте его из сообщения с уроком.'
    : 'Откройте этот урок из бота в Telegram';
});
video.addEventListener('error', () => {
  if (session) status.textContent = 'Видео не загрузилось. Откройте урок ещё раз.';
});
