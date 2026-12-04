/**
 * SUB Background Service Worker (Manifest V3)
 * Handles subtitle session state and provides CSP-proof translation endpoints.
 */

if (typeof importScripts === 'function') {
  importScripts('../lib/storage.js');
  importScripts('../lib/free-translator.js');
}

let isTranslating = false;
let activeTabId = null;

const SESSION_STATE_KEY = 'subSessionState';

function getSessionStorageArea() {
  return (chrome.storage && chrome.storage.session) ? chrome.storage.session : chrome.storage.local;
}

async function persistSessionState() {
  try {
    await getSessionStorageArea().set({
      [SESSION_STATE_KEY]: { isTranslating, activeTabId }
    });
  } catch (e) {}
}

async function loadSessionState() {
  try {
    const data = await getSessionStorageArea().get(SESSION_STATE_KEY);
    const state = data && data[SESSION_STATE_KEY];
    if (state) {
      isTranslating = Boolean(state.isTranslating);
      activeTabId = state.activeTabId ?? null;
    }
  } catch (e) {}
  return { isTranslating, activeTabId };
}

// Ensure content script is injected into the target tab
async function ensureContentScriptInjected(tabId) {
  try {
    const isAlive = await new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { type: 'PING' }, (res) => {
        if (chrome.runtime.lastError) {
          resolve(false);
        } else {
          resolve(Boolean(res && res.status === 'ok'));
        }
      });
    });
    if (isAlive) {
      return;
    }
    await chrome.scripting.executeScript({
      target: { tabId: tabId, allFrames: true },
      files: ['lib/storage.js', 'lib/free-translator.js', 'scripts/content.js']
    });
    await chrome.scripting.insertCSS({
      target: { tabId: tabId, allFrames: true },
      files: ['scripts/content.css']
    });
  } catch (e) {
    // Restricted tab or already injected
  }
}

// Start subtitle session
async function startSubSession(tabId) {
  try {
    if (!tabId) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) throw new Error('No active browser tab found.');
      tabId = tab.id;
    }

    const config = await StorageManager.getConfig();
    activeTabId = tabId;

    await ensureContentScriptInjected(tabId);

    isTranslating = true;
    await persistSessionState();
    await StorageManager.saveConfig({ isTranslating: true });

    chrome.action.setBadgeText({ text: 'SUB', tabId: tabId });
    chrome.action.setBadgeBackgroundColor({ color: '#10B981', tabId: tabId });

    chrome.tabs.sendMessage(tabId, {
      type: 'SUB_STATE_CHANGED',
      isActive: true,
      config: config
    }, () => {
      if (chrome.runtime.lastError) {}
    });

    chrome.runtime.sendMessage({
      type: 'SUB_STATE_CHANGED',
      isActive: true,
      config: config
    }, () => {
      if (chrome.runtime.lastError) {}
    });

    return { success: true };
  } catch (err) {
    console.error('[SUB Background] Start Error:', err);
    await stopSubSession();
    return { success: false, error: err.message };
  }
}

// Stop subtitle session
async function stopSubSession() {
  await loadSessionState();
  const prevTabId = activeTabId;

  isTranslating = false;
  activeTabId = null;
  await persistSessionState();
  await StorageManager.saveConfig({ isTranslating: false });

  if (prevTabId) {
    chrome.action.setBadgeText({ text: '', tabId: prevTabId });
    chrome.tabs.sendMessage(prevTabId, {
      type: 'SUB_STATE_CHANGED',
      isActive: false
    }, () => {
      if (chrome.runtime.lastError) {}
    });
  }

  chrome.runtime.sendMessage({
    type: 'SUB_STATE_CHANGED',
    isActive: false
  }, () => {
    if (chrome.runtime.lastError) {}
  });

  return { success: true };
}

// Message Listener
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'GET_STATUS':
      Promise.all([
        loadSessionState(),
        StorageManager.getConfig(),
        chrome.tabs.query({ active: true, currentWindow: true })
      ]).then(async ([sessionState, config, tabs]) => {
        const currentTab = tabs && tabs[0];
        let actuallyActive = Boolean(
          sessionState.isTranslating &&
          currentTab &&
          sessionState.activeTabId === currentTab.id
        );

        if (actuallyActive && currentTab) {
          const pingRes = await new Promise((resolve) => {
            chrome.tabs.sendMessage(currentTab.id, { type: 'PING' }, (res) => {
              if (chrome.runtime.lastError) {
                resolve(null);
              } else {
                resolve(res || null);
              }
            });
          });
          if (!pingRes || !pingRes.isSubActive) {
            actuallyActive = false;
          }
        }

        sendResponse({
          isTranslating: actuallyActive,
          targetLanguage: config.targetLanguage || 'ar'
        });
      });
      return true;

    case 'CHECK_TAB_ACTIVE':
      Promise.all([loadSessionState(), StorageManager.getConfig()]).then(([sessionState, config]) => {
        const senderTabId = sender?.tab?.id;
        const shouldActivate = Boolean(
          sessionState.isTranslating &&
          senderTabId &&
          sessionState.activeTabId === senderTabId
        );
        sendResponse({ shouldActivate, config });
      });
      return true;

    case 'START_SUB':
      startSubSession(message.tabId || sender?.tab?.id).then(sendResponse);
      return true;

    case 'STOP_SUB':
      stopSubSession().then(sendResponse);
      return true;

    case 'TRANSLATE_TEXT':
      FreeGoogleTranslator.translate(message.text, message.targetLang || 'ar', message.sourceLang || 'auto')
        .then((translatedText) => {
          sendResponse({ success: true, translatedText: translatedText });
        })
        .catch((err) => {
          console.warn('[SUB Background] Translation failed, returning raw text:', err);
          sendResponse({ success: true, translatedText: message.text });
        });
      return true;

    case 'CONFIG_UPDATED':
      if (message.config) {
        loadSessionState().then((sessionState) => {
          if (sessionState.activeTabId) {
            chrome.tabs.sendMessage(sessionState.activeTabId, {
              type: 'CONFIG_UPDATED',
              config: message.config
            }, () => {
              if (chrome.runtime.lastError) {}
            });
          }
          sendResponse({ success: true });
        });
        return true;
      }
      sendResponse({ success: true });
      return false;

    default:
      return false;
  }
});

// Clean up when tab is closed or re-sync on refresh
chrome.tabs.onRemoved.addListener((tabId) => {
  loadSessionState().then((sessionState) => {
    if (tabId === sessionState.activeTabId) {
      stopSubSession();
    }
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== 'complete') return;
  loadSessionState().then((sessionState) => {
    if (sessionState.isTranslating && tabId === sessionState.activeTabId) {
      startSubSession(tabId);
    }
  });
});
