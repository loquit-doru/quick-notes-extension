import { runAutoBackup } from '../storage/backup.js';

const ALARM = 'notes-backup';
let timer;
let generation = 0;
let running = false;

// Keep the short delay in the worker. The marker + alarm survive worker suspension.
export async function queueBackup() {
  const { proUnlocked, backupPending } = await chrome.storage.local.get(['proUnlocked', 'backupPending']);
  if (proUnlocked !== true) return;
  generation++;
  if (running || (timer && backupPending)) return;
  clearTimeout(timer);
  timer = setTimeout(flushBackup, 3000);
  await chrome.storage.local.set({ backupPending: true });
  await chrome.alarms.create(ALARM, { delayInMinutes: 1 });
}

async function flushBackup() {
  if (running) return;
  running = true;
  clearTimeout(timer);
  timer = null;
  const started = generation;
  try {
    const { backupPending, proUnlocked } = await chrome.storage.local.get(['backupPending', 'proUnlocked']);
    if (backupPending && proUnlocked === true) await runAutoBackup();
    if (started === generation) {
      await chrome.storage.local.remove('backupPending');
      await chrome.alarms.clear(ALARM);
    }
  } catch (error) {
    console.warn('Backup pending. Retrying in the background.', error);
    await chrome.alarms.create(ALARM, { delayInMinutes: 5 });
  } finally {
    running = false;
    if (started !== generation) queueBackup();
  }
}

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === ALARM) flushBackup();
});
chrome.runtime.onStartup.addListener(flushBackup);
chrome.runtime.onInstalled.addListener(flushBackup);
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.action !== 'scheduleBackup' && message.action !== 'notesChanged') return;
  queueBackup().then(() => reply(true), () => reply(false));
  return true;
});
