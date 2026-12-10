const key = document.getElementById('crm-key');
const search = document.getElementById('search');
const message = document.getElementById('crm-status');
const results = document.getElementById('results');
const viewers = document.getElementById('viewers');
let token = '';

const seconds = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });
const formatTime = value => seconds.format(value) + ' с';

async function request(suffix = '') {
  const response = await fetch(apiURL('/api/crm/watch' + suffix + '?' + new URLSearchParams({ q: search.value })), {
    headers: { Authorization: 'Bearer ' + token },
    cache: 'no-store'
  });
  if (!response.ok) throw new Error(response.status === 401 ? 'Проверьте ключ CRM' : 'Не удалось получить данные');
  return response;
}

async function refresh() {
  try {
    const data = await (await request()).json();
    document.getElementById('context').textContent =
      data.lesson + (data.mode === 'test' ? ' · тестовая база' : '') + ' · до 1 000 последних строк';
    viewers.replaceChildren();
    for (const row of data.rows) {
      const tr = viewers.insertRow();
      const contact = row.contact_id + (row.matched_bothelp ? ' ✓' : '');
      for (const value of [contact, row.opened, row.sessions, row.unique_percent + '%',
        formatTime(row.total_seconds), formatTime(row.last_position_seconds), row.completed ? 'Да' : 'Нет']) {
        tr.insertCell().textContent = value;
      }
    }
    results.hidden = false;
    message.textContent = data.rows.length ? '' : 'Нет данных';
  } catch (error) {
    viewers.replaceChildren();
    results.hidden = true;
    message.textContent = error.message;
  }
}

document.getElementById('access').addEventListener('submit', event => {
  event.preventDefault();
  token = key.value;
  key.value = '';
  loadSection();
});
document.getElementById('filter').addEventListener('click', refresh);
document.getElementById('download').addEventListener('click', async () => {
  try {
    const url = URL.createObjectURL(await (await request('.csv')).blob());
    const link = document.createElement('a');
    link.download = 'watch.csv';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    message.textContent = error.message;
  }
});

const byId = id => document.getElementById(id);
const inMoscow = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Moscow'
});
byId('through').value = inMoscow.format(new Date());
byId('from').value = inMoscow.format(new Date(Date.now() - 6 * 86400000));
const section = byId('section');
const watchViews = [byId('watch-wrap'), byId('watch-filters')];
const reportViews = [byId('report-wrap'), byId('report-filters')];
const statuses = {
  paid: 'Оплатила', access_granted: 'Получила доступ', awaiting_materials: 'Ожидаем прайс и КП',
  materials_received: 'Материалы получены', reviewing: 'На разборе',
  feedback_sent: 'Обратная связь отправлена', completed: 'Сопровождение завершено'
};
const columns = {
  metric: 'Событие', event_name: 'Событие', events: 'Событий', people: 'Людей', lm: 'Лид-магнит',
  content_id: 'Content ID', platform: 'Платформа', views: 'Просмотры', sample_at: 'Дата замера',
  entries: 'Входы', payments: 'Оплаты', gross_minor: 'Выручка, ₽', checkpoint: 'Досмотр, %',
  block_id: 'Блок', funnel_id: 'Воронка', contact_id: 'Контакт', name: 'Имя', username: 'Telegram',
  first_source: 'Первый источник', first_content_id: 'Первый ролик', last_source: 'Последний источник',
  last_content_id: 'Последний ролик', subscription_status: 'Подписка', active_lm: 'Активный ЛМ',
  warmup_status: 'Прогрев', order_id: 'Заказ', paid_at: 'Оплата', access_status: 'Доступ',
  status: 'Статус', assignee: 'Ответственный', materials_received_at: 'Материалы',
  support_started_at: 'Начало сопровождения', support_due_at: 'Срок сопровождения', updated_at: 'Обновлено'
};

function showReviews(rows) {
  const order = byId('review-order');
  const selected = order.value;
  order.replaceChildren(...rows.map(row => new Option(row.name || row.username || row.order_id, row.order_id)));
  if (rows.some(row => row.order_id === selected)) order.value = selected;
  const setOptions = () => {
    const current = rows.find(row => row.order_id === order.value);
    const next = byId('review-status');
    const values = Object.keys(statuses);
    const index = values.indexOf(current.status);
    const available = values.slice(index, index + (current.access_status === 'granted' ? 2 : 1));
    next.replaceChildren(...available.map(value => new Option(statuses[value], value)));
    byId('review-assignee').value = current.assignee || '';
  };
  order.onchange = setOptions;
  if (rows.length) setOptions();
  byId('review-form').hidden = !rows.length;
}

let loadSequence = 0;
async function loadSection() {
  const sequence = ++loadSequence;
  const selected = section.value;
  const isWatch = selected === 'watch';
  watchViews.forEach(el => { el.hidden = !isWatch; });
  reportViews.forEach(el => { el.hidden = isWatch; });
  byId('review-form').hidden = true;
  if (isWatch) return refresh();
  const query = new URLSearchParams({
    section: selected, from: byId('from').value, through: byId('through').value
  });
  const head = byId('report-head');
  const body = byId('report-body');
  head.replaceChildren();
  body.replaceChildren();
  try {
    const response = await fetch(apiURL('/api/crm/report?' + query), { headers: { Authorization: 'Bearer ' + token } });
    if (!response.ok) throw new Error(response.status === 401 ? 'Проверьте ключ CRM' : 'Проверьте период отчёта');
    const { mode, rows } = await response.json();
    if (sequence !== loadSequence) return;
    results.hidden = false;
    byId('context').textContent = mode === 'test' ? 'Тестовая база' : 'Рабочая база';
    message.textContent = rows.length ? '' : 'Нет данных';
    if (!rows.length) return;
    const fields = Object.keys(rows[0]);
    const header = head.insertRow();
    for (const field of fields) {
      const th = document.createElement('th');
      th.textContent = columns[field] || field;
      header.append(th);
    }
    for (const row of rows) {
      const tr = body.insertRow();
      for (const field of fields) {
        const value = row[field];
        const cell = tr.insertCell();
        cell.textContent = field === 'status' ? statuses[value] || value : field === 'gross_minor' && value != null
          ? seconds.format(value / 100) : value ?? '—';
      }
    }
    if (selected === 'reviews') showReviews(rows);
  } catch (error) {
    if (sequence === loadSequence) message.textContent = error.message;
  }
}

section.addEventListener('change', loadSection);
byId('update-report').addEventListener('click', loadSection);
byId('review-form').addEventListener('submit', async event => {
  event.preventDefault();
  const writeKey = byId('review-write-key');
  try {
    const response = await fetch(apiURL('/api/crm/review'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + writeKey.value },
      body: JSON.stringify({
        order_id: byId('review-order').value, status: byId('review-status').value,
        actor: byId('review-actor').value, assignee: byId('review-assignee').value || null,
        idempotency_key: crypto.randomUUID()
      })
    });
    if (!response.ok) throw new Error(response.status === 401 ? 'Проверьте ключ записи' : 'Статус не сохранён');
    await loadSection();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    writeKey.value = '';
  }
});
