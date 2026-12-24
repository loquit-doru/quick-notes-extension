// Quick Notes - Service Worker
// Handles global shortcuts and reminders

import '../shared/extpay-config.js';
import '../lib/ExtPay.js';
import './capture.js';
import './backups.js';

const EXTPAY_EXTENSION_ID = QUICK_NOTES_EXTPAY.EXTENSION_ID;
const extpay =
  typeof ExtPay !== 'undefined' ? ExtPay(EXTPAY_EXTENSION_ID) : null;

function isExtPayUserPaid(user) {
  return !!(user && (user.paid === true || user.paidAt));
}

const PRO_API = 'https://quick-notes-pro.apiworkersdev.workers.dev';
const ANALYTICS_SETTINGS_KEY = 'analyticsSettings';
const ANALYTICS_EVENTS_KEY = 'analyticsEvents';
const ANALYTICS_EVENT_LOG_KEY = 'analyticsEventLog';

function sanitizeAnalyticsProps(props) {
  const out = {};
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null) continue;
    if (typeof value === 'string') out[key] = value.slice(0, 120);
    else if (typeof value === 'number' || typeof value === 'boolean') out[key] = value;
  }
  return out;
}

async function trackBackgroundFunnelEvent(name, props = {}) {
  if (!name) return;
  const result = await chrome.storage.local.get([
    ANALYTICS_SETTINGS_KEY,
    ANALYTICS_EVENTS_KEY,
    ANALYTICS_EVENT_LOG_KEY,
  ]);

  const settings = result[ANALYTICS_SETTINGS_KEY] || { enabled: true };
  if (settings.enabled === false) return;

  const events = result[ANALYTICS_EVENTS_KEY] || {};
  const log = Array.isArray(result[ANALYTICS_EVENT_LOG_KEY]) ? result[ANALYTICS_EVENT_LOG_KEY] : [];
  const timestamp = new Date().toISOString();
  const entry = events[name] || { count: 0, firstAt: timestamp };

  entry.count += 1;
  entry.lastAt = timestamp;
  entry.lastProps = sanitizeAnalyticsProps(props);
  events[name] = entry;

  log.push({ name, at: timestamp, props: sanitizeAnalyticsProps(props) });
  if (log.length > 200) {
    log.splice(0, log.length - 200);
  }

  await chrome.storage.local.set({
    [ANALYTICS_SETTINGS_KEY]: settings,
    [ANALYTICS_EVENTS_KEY]: events,
    [ANALYTICS_EVENT_LOG_KEY]: log,
  });
}

async function getBackgroundExtensionId() {
  const { extensionId } = await chrome.storage.local.get(['extensionId']);
  if (extensionId) return extensionId;
  const id = 'qn_' + crypto.randomUUID();
  await chrome.storage.local.set({ extensionId: id });
  return id;
}

async function getBackgroundDeviceId() {
  const { deviceId, extensionId } = await chrome.storage.local.get(['deviceId', 'extensionId']);
  if (deviceId) return deviceId;
  if (extensionId && String(extensionId).startsWith('qn_')) {
    await chrome.storage.local.set({ deviceId: extensionId });
    return extensionId;
  }
  const id = 'qnd_' + crypto.randomUUID();
  await chrome.storage.local.set({ deviceId: id });
  return id;
}

function registerStripeLicenseBackground(email) {
  const trimmed = (email || '').trim();
  if (!trimmed) return;
  Promise.all([getBackgroundExtensionId(), getBackgroundDeviceId()]).then(
    ([extensionId, deviceId]) => {
      fetch(`${PRO_API}/register-stripe-license`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ extensionId, deviceId, email: trimmed }),
      }).catch(() => {});
    }
  );
}

async function persistExtensionPayPro(user) {
  const payload = {
    proUnlocked: true,
    proPaidAt: new Date().toISOString(),
    paymentMethod: 'card-stripe',
  };
  if (user?.email) {
    payload.proEmail = user.email;
    payload.payerEmail = user.email.trim().toLowerCase();
  }
  await chrome.storage.local.set(payload);
  // Best effort only: the unlock is already in local storage above. Sync can be
  // off or over quota, and neither is a reason to fail a restore the user paid for.
  try {
    await chrome.storage.sync.set({ proUnlocked: true });
  } catch (_) {}
  if (user?.email) registerStripeLicenseBackground(user.email);
  await trackBackgroundFunnelEvent('purchase_restored', { source: 'extensionpay_background' });
}

async function syncExtensionPayProStatus() {
  if (!extpay) return;
  try {
    const user = await extpay.getUser();
    if (isExtPayUserPaid(user)) {
      await persistExtensionPayPro(user);
    }
  } catch (err) {
    console.warn('[Quick Notes] ExtensionPay sync failed:', err);
  }
}

if (extpay) {
  extpay.startBackground();
  extpay.onPaid.addListener(async (paidUser) => {
    let user = paidUser;
    if (!isExtPayUserPaid(user)) {
      try {
        user = await extpay.getUser();
      } catch (err) {
        console.warn('[Quick Notes] ExtensionPay getUser after onPaid failed:', err);
      }
    }
    await persistExtensionPayPro(user || {});
  });
}

const DEBUG = false;

function debugLog(...args) {
  if (DEBUG) console.log(...args);
}

const UPDATE_READY_NOTIF_ID = 'extension_update_ready';
const UPDATE_APPLIED_NOTIF_ID = 'extension_update_applied';

function requestExtensionUpdateCheck() {
  if (!chrome.runtime.requestUpdateCheck) return;
  chrome.runtime.requestUpdateCheck((status) => {
    debugLog('Update check:', status);
  });
}

function notifyUpdateReady(version) {
  chrome.notifications.create(UPDATE_READY_NOTIF_ID, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
    title: 'Quick Notes update ready',
    message: `Version ${version} is ready. Reload to apply.`,
    buttons: [{ title: 'Reload now' }],
    requireInteraction: true,
    priority: 2
  });
}

function notifyUpdateApplied(previousVersion) {
  const version = chrome.runtime.getManifest().version;
  const fromText = previousVersion ? ` (from ${previousVersion})` : '';

  chrome.notifications.create(UPDATE_APPLIED_NOTIF_ID, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
    title: 'Quick Notes updated',
    message: `You're now on version ${version}${fromText}.`,
    priority: 1
  });

  chrome.action.setBadgeText({ text: '↑' });
  chrome.action.setBadgeBackgroundColor({ color: '#10B981' });
}

chrome.runtime.onUpdateAvailable.addListener((details) => {
  debugLog('Update available:', details.version);
  notifyUpdateReady(details.version);
});

// Handle extension install / update
chrome.runtime.onInstalled.addListener((details) => {
  syncExtensionPayProStatus();

  if (details.reason === 'install') {
    debugLog('Quick Notes installed');

    chrome.storage.local.set({
      settings: {
        theme: 'auto',
        density: 'comfortable',
        quickAddMode: false,
        includeContext: true,
        fastMode: false
      }
    });
    trackBackgroundFunnelEvent('install', { source: 'runtime_onInstalled' });
  }

  if (details.reason === 'update') {
    debugLog('Quick Notes updated:', details.previousVersion, '→', chrome.runtime.getManifest().version);
    const current = chrome.runtime.getManifest().version;
    if (details.previousVersion !== current) chrome.storage.local.set({ newsVersion: current });
    notifyUpdateApplied(details.previousVersion);
  }

  rescheduleAllReminders();
  startReminderChecker();
  requestExtensionUpdateCheck();
});

chrome.runtime.onStartup.addListener(() => {
  syncExtensionPayProStatus();
  debugLog('Chrome started, checking reminders');
  rescheduleAllReminders();
  startReminderChecker();
  requestExtensionUpdateCheck();
});

requestExtensionUpdateCheck();

// ============================================
// REMINDER SYSTEM
// ============================================

function startReminderChecker() {
  chrome.alarms.create('reminder_checker', { periodInMinutes: 1 });
  debugLog('Reminder checker started (every 1 min)');
}

function scheduleReminder(noteId, reminderTime) {
  const alarmName = `reminder_${noteId}`;
  const when = new Date(reminderTime).getTime();

  if (when > Date.now()) {
    chrome.alarms.create(alarmName, { when });
    debugLog(`Reminder scheduled for note ${noteId} at ${new Date(when).toLocaleString()}`);
    startReminderChecker();
  }
}

function cancelReminder(noteId) {
  const alarmName = `reminder_${noteId}`;
  chrome.alarms.clear(alarmName);
  debugLog(`Reminder cancelled for note ${noteId}`);
}

async function rescheduleAllReminders() {
  try {
    const result = await chrome.storage.local.get(['reminders']);
    const reminders = result.reminders || {};

    const alarms = await chrome.alarms.getAll();
    await Promise.all(alarms.filter(a => a.name.startsWith('reminder_')).map(a => chrome.alarms.clear(a.name)));

    const now = Date.now();
    let rescheduled = 0;
    let missed = 0;

    for (const [noteId, reminderData] of Object.entries(reminders)) {
      if (reminderData && reminderData.time && !reminderData.notified) {
        if (reminderData.time <= now) {
          missed++;
          debugLog(`Missed reminder for note ${noteId}, triggering now`);

          try {
            await chrome.notifications.create(`note_${noteId}`, {
              type: 'basic',
              iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
              title: 'Missed Reminder!',
              message: reminderData.title || 'You have a note reminder!',
              buttons: [
                { title: 'Open Note' },
                { title: 'Snooze 10min' }
              ],
              requireInteraction: true,
              priority: 2
            });
          } catch (err) {
            console.error('Failed to show missed reminder:', err);
          }

          reminders[noteId] = { ...reminderData, notified: true };
        } else {
          rescheduled++;
          scheduleReminder(noteId, reminderData.time);
        }
      }
    }

    await chrome.storage.local.set({ reminders });
    debugLog(`Reminders: ${rescheduled} rescheduled, ${missed} missed (notified now)`);

    startReminderChecker();
  } catch (e) {
    console.error('Failed to reschedule reminders:', e);
  }
}

async function checkDueReminders() {
  const now = Date.now();
  const result = await chrome.storage.local.get(['reminders']);
  const reminders = result.reminders || {};

  debugLog('Checking reminders at', new Date(now).toLocaleString());

  for (const [noteId, reminderData] of Object.entries(reminders)) {
    if (reminderData && reminderData.time && !reminderData.notified && reminderData.time <= now) {
      debugLog(`Due reminder found for note ${noteId}`);
      await triggerReminder(noteId, reminderData);
      reminders[noteId] = { ...reminderData, notified: true };
    }
  }

  await chrome.storage.local.set({ reminders });
}

async function triggerReminder(noteId, reminderData) {
  debugLog('Triggering notification for:', noteId, reminderData.title);

  chrome.action.setBadgeText({ text: '!' });
  chrome.action.setBadgeBackgroundColor({ color: '#FF0000' });

  return new Promise((resolve) => {
    const notifId = `note_${noteId}`;
    chrome.notifications.create(notifId, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
      title: 'Quick Notes Reminder',
      message: reminderData.title || 'You have a note reminder!'
    }, (createdId) => {
      if (chrome.runtime.lastError) {
        console.error('Notification error:', chrome.runtime.lastError.message);
      } else {
        debugLog('Notification created:', createdId);
      }
      resolve();
    });
  });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  debugLog('Alarm triggered:', alarm.name);

  if (alarm.name === 'reminder_checker') {
    await checkDueReminders();
    return;
  }

  if (alarm.name.startsWith('reminder_')) {
    const noteId = alarm.name.replace('reminder_', '');

    const result = await chrome.storage.local.get(['reminders']);
    const reminders = result.reminders || {};
    const reminderData = reminders[noteId];

    if (reminderData && !reminderData.notified) {
      await triggerReminder(noteId, reminderData);
      reminders[noteId] = { ...reminderData, notified: true };
      await chrome.storage.local.set({ reminders });
      debugLog(`Reminder triggered for note: ${noteId}`);
    }
  }
});

function parseNoteIdFromNotification(notificationId) {
  const prefix = 'note_';
  if (!notificationId.startsWith(prefix)) return null;
  return notificationId.slice(prefix.length);
}

chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
  if (notificationId === UPDATE_READY_NOTIF_ID) {
    if (buttonIndex === 0) chrome.runtime.reload();
    chrome.notifications.clear(notificationId);
    return;
  }

  const noteId = parseNoteIdFromNotification(notificationId);
  if (noteId) {
    if (buttonIndex === 0) {
      await chrome.storage.local.set({ openNoteId: noteId });
      chrome.action.openPopup();
    } else if (buttonIndex === 1) {
      const snoozeTime = Date.now() + 10 * 60 * 1000;
      const result = await chrome.storage.local.get(['reminders']);
      const reminders = result.reminders || {};

      if (reminders[noteId]) {
        reminders[noteId] = {
          ...reminders[noteId],
          time: snoozeTime,
          notified: false
        };
        await chrome.storage.local.set({ reminders });
        scheduleReminder(noteId, snoozeTime);

        chrome.notifications.create({
          type: 'basic',
          iconUrl: chrome.runtime.getURL('icons/qn-128.png'),
          title: 'Snoozed',
          message: 'Reminder will repeat in 10 minutes',
          priority: 1
        });
      }
    }

    chrome.notifications.clear(notificationId);
  }
});

chrome.notifications.onClicked.addListener(async (notificationId) => {
  if (notificationId === UPDATE_READY_NOTIF_ID) {
    chrome.runtime.reload();
    chrome.notifications.clear(notificationId);
    return;
  }

  if (notificationId === UPDATE_APPLIED_NOTIF_ID) {
    chrome.action.setBadgeText({ text: '' });
    chrome.notifications.clear(notificationId);
    return;
  }

  const noteId = parseNoteIdFromNotification(notificationId);
  if (noteId) {
    await chrome.storage.local.set({ openNoteId: noteId });
    chrome.action.openPopup();
    chrome.notifications.clear(notificationId);
  }
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'setReminder') {
    const { noteId, reminderTime, noteTitle } = request;
    debugLog('setReminder request:', { noteId, reminderTime, noteTitle });

    chrome.storage.local.get(['reminders'], (result) => {
      const reminders = result.reminders || {};
      reminders[noteId] = {
        time: reminderTime,
        title: noteTitle,
        notified: false
      };
      chrome.storage.local.set({ reminders }, () => {
        scheduleReminder(noteId, reminderTime);
        startReminderChecker();
        sendResponse({ success: true });
      });
    });
    return true;
  }

  if (request.action === 'cancelReminder') {
    const { noteId } = request;

    chrome.storage.local.get(['reminders'], (result) => {
      const reminders = result.reminders || {};
      delete reminders[noteId];
      chrome.storage.local.set({ reminders }, () => {
        cancelReminder(noteId);
        sendResponse({ success: true });
      });
    });
    return true;
  }

  if (request.action === 'getReminder') {
    const { noteId } = request;

    chrome.storage.local.get(['reminders'], (result) => {
      const reminders = result.reminders || {};
      sendResponse(reminders[noteId] || null);
    });
    return true;
  }
});
