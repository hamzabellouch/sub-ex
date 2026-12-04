/**
 * Free Google Translate API Client (Zero-Key / Free Public Endpoint)
 * Multi-tier failover across redundant Google endpoints for maximum reliability.
 */

(function(root) {
  if (root.FreeGoogleTranslator) {
    return;
  }

  const translationCache = new Map();
  const MAX_CACHE_SIZE = 500;

  class FreeGoogleTranslator {
    /**
     * Translate text to target language using Google's free server endpoints.
     * Features multi-tier fallback to withstand network throttling or blocking.
     * @param {string} text - Text to translate
     * @param {string} targetLang - Target language code ('ar', 'fr', 'en', etc.)
     * @param {string} sourceLang - Source language code ('auto' by default)
     * @returns {Promise<string>} Translated text
     */
    static async translate(text, targetLang = 'ar', sourceLang = 'auto') {
      if (!text || !text.trim()) return '';

      const cleanText = text.trim();
      const cacheKey = `${sourceLang}|${targetLang}|${cleanText}`;
      if (translationCache.has(cacheKey)) {
        return translationCache.get(cacheKey);
      }

      const encoded = encodeURIComponent(cleanText);
      const sLang = encodeURIComponent(sourceLang);
      const tLang = encodeURIComponent(targetLang);

      // Multi-tier endpoint list
      const endpoints = [
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sLang}&tl=${tLang}&dt=t&q=${encoded}`,
        `https://translate.google.com/translate_a/single?client=gtx&sl=${sLang}&tl=${tLang}&dt=t&q=${encoded}`,
        `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${sLang}&tl=${tLang}&q=${encoded}`,
        `https://clients5.google.com/translate_a/single?client=gtx&sl=${sLang}&tl=${tLang}&dt=t&q=${encoded}`
      ];

      for (const url of endpoints) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 2500) : null;
        try {
          const res = await fetch(url, {
            method: 'GET',
            mode: 'cors',
            credentials: 'omit',
            cache: 'no-cache',
            signal: controller ? controller.signal : undefined,
            headers: {
              'Accept': 'application/json, text/plain, */*'
            }
          });

          if (!res.ok) continue;

          const data = await res.json();
          let translated = '';

          // Tier 1/2/4 format: [[["Translated", "Original", ...], ...], ...]
          // Tier 3 format: [["Translated", "lang"]] or ["Translated"]
          if (Array.isArray(data)) {
            if (Array.isArray(data[0])) {
              if (typeof data[0][0] === 'string') {
                translated = data[0][0];
              } else if (Array.isArray(data[0][0])) {
                for (const segment of data[0]) {
                  if (segment && segment[0]) {
                    translated += segment[0];
                  }
                }
              }
            } else if (typeof data[0] === 'string') {
              translated = data[0];
            }
          }

          if (translated && translated.trim()) {
            const result = translated.trim();
            if (translationCache.size >= MAX_CACHE_SIZE) {
              const oldestKey = translationCache.keys().next().value;
              translationCache.delete(oldestKey);
            }
            translationCache.set(cacheKey, result);
            return result;
          }
        } catch (err) {
          // Fall through to next tier
          console.warn(`[FreeGoogleTranslator] Tier failed, attempting next: ${err.message}`);
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }
      }

      console.warn('[FreeGoogleTranslator] All translation tiers exhausted, returning original text');
      return cleanText;
    }
  }

  root.FreeGoogleTranslator = FreeGoogleTranslator;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { FreeGoogleTranslator };
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : self));
