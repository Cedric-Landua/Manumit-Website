import { parseQuickCreateInput } from './demos/quickAdd.js';
const input = document.querySelector('#quick-add-input');
if (input) {
  const targets = { type: document.querySelector('#quick-add-type'), title: document.querySelector('#quick-add-title-value'), date: document.querySelector('#quick-add-date'), time: document.querySelector('#quick-add-time') };
  const render = () => {
    const raw = input.value.trim();
    if (!raw) { Object.values(targets).forEach(el => { if (el) el.textContent = '—'; }); return; }
    try {
      const result = parseQuickCreateInput(raw);
      targets.type.textContent = result.type === 'event' ? 'Event' : 'Task';
      targets.title.textContent = result.title || 'Untitled';
      targets.date.textContent = result.itemDate || 'No date found';
      const time = result.type === 'event' ? [result.startTime, result.endTime].filter(Boolean).join('–') : result.deadline;
      targets.time.textContent = time || 'No time found';
    } catch { targets.title.textContent = 'Could not parse this example'; }
  };
  input.addEventListener('input', render); render();
}