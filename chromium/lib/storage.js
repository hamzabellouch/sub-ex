/**
 * Storage and Config Manager for SUB (Real-Time Video Subtitles)
 */

const DEFAULT_CONFIG = {
  // Target Language: 'ar' (Arabic), 'en' (English), 'fr' (French), etc.
  targetLanguage: 'ar',

  // Subtitle styling preferences
  fontSize: 'small',      // 'small', 'medium', 'large', 'xlarge'
  bgOpacity: '0.84',       // '0.65', '0.84', '0.98'
  subtitleStyle: 'classic', // 'modern', 'classic'
  subtitleDisplayMode: 'target_only', // 'target_only', 'bilingual', 'source_only'

  // Runtime State
  isTranslating: false
};

const StorageManager = {
  isAvailable() {
    try {
      return Boolean(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  },

  /**
   * Get complete user configuration merged with defaults
   */
  async getConfig() {
    return new Promise((resolve) => {
      if (!this.isAvailable()) {
        resolve({ ...DEFAULT_CONFIG });
        return;
      }
      try {
        chrome.storage.local.get(DEFAULT_CONFIG, (items) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve({ ...DEFAULT_CONFIG });
          } else {
            resolve({ ...DEFAULT_CONFIG, ...items });
          }
        });
      } catch (e) {
        resolve({ ...DEFAULT_CONFIG });
      }
    });
  },

  /**
   * Save partial or complete configuration
   */
  async saveConfig(updates) {
    return new Promise((resolve) => {
      if (!this.isAvailable()) {
        resolve(false);
        return;
      }
      try {
        chrome.storage.local.set(updates, () => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve(false);
          } else {
            resolve(true);
          }
        });
      } catch (e) {
        resolve(false);
      }
    });
  },

  /**
   * Listen for config changes
   */
  onChange(callback) {
    if (!this.isAvailable()) return;
    try {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName === 'local') {
          const updatedConfig = {};
          for (const [key, { newValue }] of Object.entries(changes)) {
            updatedConfig[key] = newValue;
          }
          callback(updatedConfig, changes);
        }
      });
    } catch (e) {}
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DEFAULT_CONFIG, StorageManager };
}
