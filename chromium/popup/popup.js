/**
 * SUB Popup Logic
 * Language selection, subtitle font size, background opacity & Start/Stop Subtitles.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const targetLanguageSelect = document.getElementById('targetLanguage');
  const fontSizeSelect = document.getElementById('fontSize');
  const bgOpacitySelect = document.getElementById('bgOpacity');
  const subtitleStyleSelect = document.getElementById('subtitleStyle');
  const subtitleDisplayModeSelect = document.getElementById('subtitleDisplayMode');
  const mainToggleBtn = document.getElementById('mainToggleBtn');

  // Load configuration from storage with defaults (Arabic, Small 17px, Soft Transparent 65%)
  const config = await StorageManager.getConfig();
  if (targetLanguageSelect) {
    targetLanguageSelect.value = config.targetLanguage || 'ar';
  }
  if (fontSizeSelect) {
    fontSizeSelect.value = config.fontSize || 'small';
  }
  if (bgOpacitySelect) {
    bgOpacitySelect.value = config.bgOpacity || '0.84';
  }
  if (subtitleStyleSelect) {
    subtitleStyleSelect.value = config.subtitleStyle || 'classic';
  }
  if (subtitleDisplayModeSelect) {
    subtitleDisplayModeSelect.value = config.subtitleDisplayMode || 'target_only';
  }

  // Check background status
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (chrome.runtime?.lastError) return;
    updateUIStatus(Boolean(res && res.isTranslating));
  });

  // Listen for state changes from background
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'SUB_STATE_CHANGED') {
      updateUIStatus(Boolean(message.isActive));
    }
  });

  // Helper to persist and broadcast setting updates
  async function saveSettingUpdate(updatePayload) {
    await StorageManager.saveConfig(updatePayload);

    try {
      chrome.runtime.sendMessage({
        type: 'CONFIG_UPDATED',
        config: updatePayload
      }, () => {
        if (chrome.runtime && chrome.runtime.lastError) {}
      });
    } catch (e) {}
  }

  // Audio Target Language change
  if (targetLanguageSelect) {
    targetLanguageSelect.addEventListener('change', () => {
      saveSettingUpdate({ targetLanguage: targetLanguageSelect.value });
    });
  }

  // Subtitle Font Size change
  if (fontSizeSelect) {
    fontSizeSelect.addEventListener('change', () => {
      saveSettingUpdate({ fontSize: fontSizeSelect.value });
    });
  }

  // Background Opacity change
  if (bgOpacitySelect) {
    bgOpacitySelect.addEventListener('change', () => {
      saveSettingUpdate({ bgOpacity: bgOpacitySelect.value });
    });
  }

  // Subtitle Style change
  if (subtitleStyleSelect) {
    subtitleStyleSelect.addEventListener('change', () => {
      saveSettingUpdate({ subtitleStyle: subtitleStyleSelect.value });
    });
  }

  // Subtitle Display Mode change
  if (subtitleDisplayModeSelect) {
    subtitleDisplayModeSelect.addEventListener('change', () => {
      saveSettingUpdate({ subtitleDisplayMode: subtitleDisplayModeSelect.value });
    });
  }

  // Start / Stop Subtitles Button
  if (mainToggleBtn) {
    mainToggleBtn.addEventListener('click', async () => {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab) return;

      if (mainToggleBtn.classList.contains('stop')) {
        chrome.runtime.sendMessage({ type: 'STOP_SUB' }, () => {
          if (chrome.runtime?.lastError) {}
          updateUIStatus(false);
        });
      } else {
        mainToggleBtn.textContent = 'Starting...';
        chrome.runtime.sendMessage({
          type: 'START_SUB',
          tabId: activeTab.id
        }, (res) => {
          if (chrome.runtime?.lastError) {
            updateUIStatus(false);
            return;
          }
          if (res && res.success) {
            updateUIStatus(true);
          } else {
            updateUIStatus(false);
            alert('Notice: ' + (res?.error || 'Could not start subtitles'));
          }
        });
      }
    });
  }

  function updateUIStatus(isActive) {
    if (!mainToggleBtn) return;

    if (isActive) {
      mainToggleBtn.classList.add('stop');
      mainToggleBtn.textContent = 'Stop Subtitles';
    } else {
      mainToggleBtn.classList.remove('stop');
      mainToggleBtn.textContent = 'Start Subtitles';
    }
  }
});
