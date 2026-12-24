import { t } from '../shared/language.js';
import { normalizeTasks, taskText } from '../shared/editor-data.js';

export function createChecklist(onEdit) {
  const section = document.getElementById('checklist');
  const list = document.getElementById('taskList');
  const progress = document.getElementById('taskProgress');
  const meter = document.getElementById('taskMeter');
  const addButton = document.getElementById('addTaskBtn');

  function read() {
    return Array.from(list.children, row => ({
      text: row.querySelector('.task-text').value,
      done: row.querySelector('[type=checkbox]').checked
    }));
  }

  function refresh() {
    const tasks = read();
    section.hidden = !tasks.length;
    const done = tasks.filter(task => task.done).length;
    meter.max = tasks.length || 1;
    meter.value = done;
    progress.textContent = t('{x} of {total} done', done).replace('{total}', String(tasks.length));
  }

  function add(task = {}, after = list.lastElementChild) {
    const row = document.getElementById('taskTemplate').content.firstElementChild.cloneNode(true);
    const input = row.querySelector('.task-text');
    const box = row.querySelector('[type=checkbox]');
    input.value = task.text || '';
    box.checked = !!task.done;
    function remove() {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      refresh();
      (next?.querySelector('.task-text') || addButton).focus();
      onEdit();
    }
    input.addEventListener('keydown', event => {
      if (event.isComposing || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        if (input.value.trim()) insert(row);
      } else if (event.key === 'Backspace' && !input.value) {
        event.preventDefault();
        remove();
      }
    });
    input.addEventListener('input', onEdit);
    box.addEventListener('change', () => { refresh(); onEdit(); });
    row.querySelector('button').addEventListener('click', remove);
    if (after) after.after(row);
    else list.append(row);
    return input;
  }

  function insert(after) {
    const input = add({}, after);
    refresh();
    input.focus();
    input.scrollIntoView({ block: 'nearest' });
  }

  addButton.addEventListener('click', () => insert());
  document.getElementById('appendTaskBtn').addEventListener('click', () => insert());
  return {
    read,
    load(tasks) {
      list.replaceChildren();
      for (const task of normalizeTasks(tasks)) add(task);
      refresh();
    }
  };
}

export function showHistory(versions, toText, restore, modalA11y) {
  const modal = document.getElementById('historyModal');
  const list = document.getElementById('versionList');
  const closeButton = document.getElementById('closeHistoryBtn');
  const close = () => {
    modal.style.display = 'none';
    modalA11y.close(modal);
  };
  closeButton.onclick = close;
  modalA11y.register(modal, { onRequestClose: close, initialFocusEl: closeButton });
  list.replaceChildren();
  document.getElementById('emptyHistory').hidden = versions.length > 0;
  for (const version of versions) {
    const item = document.getElementById('versionTemplate').content.firstElementChild.cloneNode(true);
    item.querySelector('time').textContent = new Date(version.savedAt).toLocaleString();
    item.querySelector('strong').textContent = version.title || 'Untitled';
    item.querySelector('p').textContent = [toText(version.content), taskText(version.tasks)].filter(Boolean).join('\n\n');
    const button = item.querySelector('button');
    button.onclick = async () => {
      button.disabled = true;
      try {
        await restore(version);
        close();
      } catch {
        button.textContent = t('Restore failed. Retry');
        button.disabled = false;
      }
    };
    list.append(item);
  }
  if (list.firstElementChild) list.firstElementChild.open = true;
  modal.style.display = 'flex';
  modalA11y.open(modal);
}
