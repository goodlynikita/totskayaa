const key = document.getElementById('crm-key');
const search = document.getElementById('search');
const message = document.getElementById('crm-status');
const results = document.getElementById('results');
const viewers = document.getElementById('viewers');
let token = '';

const seconds = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });
const formatTime = value => seconds.format(value) + ' с';

async function request(suffix = '') {
  const response = await fetch('/api/crm/watch' + suffix + '?' + new URLSearchParams({ q: search.value }), {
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
  refresh();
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
