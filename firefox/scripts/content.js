/**
 * SUB Content Script
 * Real-time progressive video subtitle translation (YouTube, LinkedIn, Facebook & HTML5 videos).
 * Supports single video pages as well as dynamic scrolling feeds (LinkedIn, Facebook).
 */

(function() {
  // Ignore tiny/hidden tracking iframes
  if (window !== window.top) {
    try {
      if (window.innerWidth < 120 || window.innerHeight < 120) {
        return;
      }
    } catch (e) {
      return;
    }
  }

  if (window.__sub_injected__) {
    return;
  }
  window.__sub_injected__ = true;

  // Safe helper to check if extension context is valid
  function isExtensionValid() {
    try {
      return Boolean(
        typeof chrome !== 'undefined' &&
        chrome.runtime &&
        chrome.runtime.id &&
        typeof chrome.runtime.sendMessage === 'function'
      );
    } catch (e) {
      return false;
    }
  }

  let isSubActive = false;
  let currentConfig = {
    targetLanguage: 'ar',
    fontSize: 'small',
    bgOpacity: '0.84',
    subtitleStyle: 'classic',
    subtitleDisplayMode: 'target_only'
  };

  let subtitleOverlayEl = null;
  let subtitleTimeout = null;
  let subtitleFadeTimeout = null;
  let activeVideo = null;
  let lastSubtitleData = null;

  // Stream Processing State
  let captionObserver = null;
  let captionKeepAliveInterval = null;
  let captionPollInterval = null;
  let streamingDeduplicator = null;
  let streamingSentenceManager = null;
  let html5TrackListeners = [];

  // Common DOM selectors for video captions across platforms
  const CAPTION_SELECTORS = [
    // YouTube
    '.ytp-caption-segment',
    '.caption-window',
    '#ytp-caption-window-container',
    // LinkedIn & Video.js
    '.vjs-text-track-display',
    '.vjs-text-track-cue',
    // Facebook
    '[data-testid*="subtitle"]',
    '[data-testid*="caption"]',
    'div[aria-label*="subtitle" i]',
    'div[aria-label*="caption" i]',
    // General players (JWPlayer, Shaka, etc.)
    '.jw-text-track-display',
    '.jw-text-track-cue',
    '.shaka-text-container',
    '.shaka-text-region',
    '[class*="caption-window"]',
    '[class*="caption_window"]',
    '[class*="subtitle-cue"]',
    '[class*="subtitles-cue"]'
  ];

  // Initialize
  (async function init() {
    if (typeof StorageManager !== 'undefined' && StorageManager.getConfig) {
      currentConfig = await StorageManager.getConfig();
    } else if (isExtensionValid() && chrome.storage && chrome.storage.local) {
      try {
        currentConfig = await new Promise((resolve) => {
          chrome.storage.local.get({ targetLanguage: 'ar', fontSize: 'small', bgOpacity: '0.84', subtitleStyle: 'classic', subtitleDisplayMode: 'target_only' }, (items) => {
            if (isExtensionValid() && !chrome.runtime.lastError) {
              resolve(items || { targetLanguage: 'ar', fontSize: 'small', bgOpacity: '0.84', subtitleStyle: 'classic', subtitleDisplayMode: 'target_only' });
            } else {
              resolve({ targetLanguage: 'ar', fontSize: 'small', bgOpacity: '0.84', subtitleStyle: 'classic', subtitleDisplayMode: 'target_only' });
            }
          });
        });
      } catch (e) {}
    }

    // Attach listeners to all existing videos
    document.querySelectorAll('video').forEach(setupVideoListeners);

    // Watch for dynamically added videos (crucial for LinkedIn & Facebook infinite scroll feeds)
    const videoObserver = new MutationObserver(() => {
      if (!isExtensionValid()) {
        videoObserver.disconnect();
        return;
      }
      document.querySelectorAll('video').forEach(setupVideoListeners);
    });
    if (document.body) {
      videoObserver.observe(document.body, { childList: true, subtree: true });
    } else {
      document.addEventListener('DOMContentLoaded', () => {
        videoObserver.observe(document.body, { childList: true, subtree: true });
      });
    }

    // Global play listener (catches play events even before MutationObserver triggers)
    document.addEventListener('play', (e) => {
      if (e.target && e.target.tagName === 'VIDEO') {
        setupVideoListeners(e.target);
        if (isSubActive) {
          setActiveVideo(e.target);
        }
      }
    }, true);

    // Handle YouTube SPA Navigation
    window.addEventListener('yt-navigate-finish', () => {
      if (!isExtensionValid()) {
        stopSubtitles();
        return;
      }
      if (isSubActive) {
        const wasActive = isSubActive;
        stopSubtitles();
        setTimeout(() => {
          if (!isExtensionValid()) return;
          if (wasActive && !isSubActive) {
            startSubtitles(currentConfig);
          }
        }, 600);
      }
    });

    // Auto-resume if this tab has an active session (e.g., after page refresh)
    if (isExtensionValid()) {
      try {
        chrome.runtime.sendMessage({ type: 'CHECK_TAB_ACTIVE' }, (res) => {
          if (chrome.runtime?.lastError) return;
          if (res && res.shouldActivate && !isSubActive) {
            startSubtitles(res.config || currentConfig);
          }
        });
      } catch (e) {}
    }
  })();

  function setupVideoListeners(video) {
    if (!video || video.__sub_listeners__) return;
    video.__sub_listeners__ = true;

    // When this video starts playing, switch active focus to it
    video.addEventListener('play', () => {
      if (!isExtensionValid()) {
        stopSubtitles();
        return;
      }
      if (isSubActive) {
        setActiveVideo(video);
      }
    });

    video.addEventListener('playing', () => {
      if (!isExtensionValid()) {
        stopSubtitles();
        return;
      }
      if (isSubActive && (!activeVideo || activeVideo.paused)) {
        setActiveVideo(video);
      }
    });

    // Reset sentence stream on seek/jump
    video.addEventListener('seeked', () => {
      if (isSubActive && video === activeVideo) {
        if (streamingDeduplicator) streamingDeduplicator.reset();
        if (streamingSentenceManager) streamingSentenceManager.reset();
        if (subtitleOverlayEl) subtitleOverlayEl.style.display = 'none';
      }
    });

    // Hook video textTracks
    hookVideoTracks(video);
  }

  function setActiveVideo(video) {
    if (!video) return;
    activeVideo = video;
    tryActivateCaptions(video);
    hookVideoTracks(video);
    positionSubtitleOverlay();
  }

  // Helper to find the main/currently playing video element on page
  function findActiveVideoElement() {
    // 1. YouTube specific
    const mainYt = document.querySelector('video.html5-main-video');
    if (mainYt) return mainYt;

    // 2. Currently focused active video if still playing
    if (activeVideo && document.body.contains(activeVideo) && !activeVideo.paused) {
      return activeVideo;
    }

    // 3. Find any actively playing video in the feed
    const allVideos = Array.from(document.querySelectorAll('video'));
    if (allVideos.length === 0) return null;

    const playingVideos = allVideos.filter((v) => !v.paused && v.currentTime > 0);
    if (playingVideos.length === 1) {
      activeVideo = playingVideos[0];
      return activeVideo;
    } else if (playingVideos.length > 1) {
      activeVideo = getMostVisibleElement(playingVideos);
      return activeVideo;
    }

    // 4. Fallback: most visible video in viewport
    const visibleVideo = getMostVisibleElement(allVideos);
    activeVideo = visibleVideo || allVideos[0];
    return activeVideo;
  }

  function getMostVisibleElement(elements) {
    if (!elements || elements.length === 0) return null;
    let maxVisibleArea = 0;
    let bestEl = elements[0];
    const windowHeight = window.innerHeight || document.documentElement.clientHeight;
    const windowWidth = window.innerWidth || document.documentElement.clientWidth;

    for (const el of elements) {
      const rect = el.getBoundingClientRect();
      const visibleWidth = Math.max(0, Math.min(rect.right, windowWidth) - Math.max(rect.left, 0));
      const visibleHeight = Math.max(0, Math.min(rect.bottom, windowHeight) - Math.max(rect.top, 0));
      const area = visibleWidth * visibleHeight;
      if (area > maxVisibleArea) {
        maxVisibleArea = area;
        bestEl = el;
      }
    }
    return bestEl;
  }

  // Detect active fullscreen element across all browser engines
  function getActiveFullscreenElement() {
    return document.fullscreenElement ||
           document.webkitFullscreenElement ||
           document.mozFullScreenElement ||
           document.msFullscreenElement ||
           null;
  }

  // Get ideal container for subtitle overlay (handles Fullscreen & normal floating mode)
  function getSubtitleContainer() {
    const fsEl = getActiveFullscreenElement();
    if (fsEl) {
      return (fsEl.tagName === 'VIDEO') ? (fsEl.parentElement || document.body) : fsEl;
    }
    return document.body;
  }

  // Ensure subtitle overlay is inside the top-layer fullscreen container if active,
  // or returned to document.body when exiting fullscreen!
  function ensureOverlayInContainer() {
    if (!subtitleOverlayEl) return;
    const fsEl = getActiveFullscreenElement();
    let targetContainer = null;

    if (fsEl) {
      // In fullscreen: element MUST be inside the fullscreen root to be rendered by browser
      targetContainer = (fsEl.tagName === 'VIDEO') ? (fsEl.parentElement || document.body) : fsEl;
    } else {
      // Outside fullscreen: ALWAYS float on document.body for clean, unclipped display over the page!
      targetContainer = document.body;
    }

    if (targetContainer && subtitleOverlayEl.parentElement !== targetContainer) {
      try {
        if (subtitleOverlayEl.parentElement) {
          subtitleOverlayEl.parentElement.removeChild(subtitleOverlayEl);
        }
        targetContainer.appendChild(subtitleOverlayEl);
      } catch (err) {
        console.warn('[SUB] Container attach error:', err);
      }
    }
  }

  // Draggable State
  let isCustomPositioned = false;
  let customLeft = null;
  let customTop = null;

  function createSubtitleOverlay() {
    if (subtitleOverlayEl) return subtitleOverlayEl;

    subtitleOverlayEl = document.createElement('div');
    subtitleOverlayEl.className = 'sub-subtitle-overlay sub-floating-window';
    subtitleOverlayEl.id = 'sub-floating-window';

    subtitleOverlayEl.innerHTML = `
      <div class="sub-drag-header" id="subDragHeader">
        <div class="sub-drag-title">
          <span class="sub-drag-dots">⋮⋮</span>
          <span class="sub-drag-name">SUB</span>
        </div>
        <div class="sub-drag-actions">
          <button class="sub-btn-reset-pos" id="subResetPosBtn" title="Reset position to video">↺</button>
          <button class="sub-btn-close-sub" id="subCloseBtn" title="Hide">✕</button>
        </div>
      </div>
      <div class="sub-content-area" id="subContentArea">
        <span class="sub-subtitle-text" id="subSubtitleText">...</span>
        <span class="sub-subtitle-original" id="subOriginalText" style="display: none;"></span>
      </div>
    `;

    document.body.appendChild(subtitleOverlayEl);
    setupDraggable(subtitleOverlayEl);

    return subtitleOverlayEl;
  }

  function setupDraggable(el) {
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    const resetOverlayPosition = () => {
      isCustomPositioned = false;
      customLeft = null;
      customTop = null;
      el.classList.remove('sub-custom-pos');
      positionSubtitleOverlay();
    };

    const onPointerDown = (clientX, clientY, target) => {
      if (target.closest('button')) return;
      const isClassic = currentConfig?.subtitleStyle === 'classic';
      if (!isClassic && !target.closest('#subDragHeader')) return;

      isDragging = true;
      startX = clientX;
      startY = clientY;

      const rect = el.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;

      el.classList.add('sub-is-dragging');
    };

    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const prevDragging = isDragging;
      onPointerDown(e.clientX, e.clientY, e.target);
      if (isDragging && !prevDragging) {
        e.preventDefault();
      }
    });

    el.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        onPointerDown(e.touches[0].clientX, e.touches[0].clientY, e.target);
      }
    }, { passive: true });

    el.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      if (currentConfig?.subtitleStyle === 'classic') {
        e.stopPropagation();
        resetOverlayPosition();
      }
    });

    const onPointerMove = (clientX, clientY) => {
      if (!isDragging) return;

      const deltaX = clientX - startX;
      const deltaY = clientY - startY;

      let newLeft = initialLeft + deltaX;
      let newTop = initialTop + deltaY;

      // Keep within viewport boundaries
      const maxLeft = Math.max(10, window.innerWidth - el.offsetWidth - 10);
      const maxTop = Math.max(10, window.innerHeight - el.offsetHeight - 10);

      newLeft = Math.max(10, Math.min(newLeft, maxLeft));
      newTop = Math.max(10, Math.min(newTop, maxTop));

      el.style.position = 'fixed';
      el.style.left = `${newLeft}px`;
      el.style.top = `${newTop}px`;
      el.style.bottom = 'auto';
      el.style.transform = 'none';

      isCustomPositioned = true;
      customLeft = newLeft;
      customTop = newTop;
      el.classList.add('sub-custom-pos');
    };

    document.addEventListener('mousemove', (e) => {
      if (isDragging) onPointerMove(e.clientX, e.clientY);
    });

    document.addEventListener('touchmove', (e) => {
      if (isDragging && e.touches.length === 1) {
        onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    const onPointerUp = () => {
      if (isDragging) {
        isDragging = false;
        el.classList.remove('sub-is-dragging');
      }
    };

    document.addEventListener('mouseup', onPointerUp);
    document.addEventListener('touchend', onPointerUp);

    // Reset button
    const resetBtn = el.querySelector('#subResetPosBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        isCustomPositioned = false;
        customLeft = null;
        customTop = null;
        el.classList.remove('sub-custom-pos');
        positionSubtitleOverlay();
      });
    }

    // Close button
    const closeBtn = el.querySelector('#subCloseBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        stopSubtitles();
        if (isExtensionValid()) {
          try {
            chrome.runtime.sendMessage({ type: 'STOP_SUB' }, () => {
              if (chrome.runtime && chrome.runtime.lastError) {}
            });
          } catch (err) {}
        }
      });
    }
  }

  let nativeSubTrack = null;
  function updateNativeTextTrack(video, text) {
    if (!video || !text) return;
    try {
      if (!nativeSubTrack || nativeSubTrack.__videoRef !== video) {
        let track = Array.from(video.textTracks || []).find((t) => t.label === 'SUB');
        if (!track) {
          track = video.addTextTrack('subtitles', 'SUB', currentConfig.targetLanguage || 'ar');
        }
        track.mode = 'showing';
        nativeSubTrack = track;
        nativeSubTrack.__videoRef = video;
      }
      if (nativeSubTrack.cues) {
        while (nativeSubTrack.cues.length > 0) {
          nativeSubTrack.removeCue(nativeSubTrack.cues[0]);
        }
      }
      const cue = new VTTCue(video.currentTime, video.currentTime + 6, text);
      cue.snapToLines = false;
      cue.line = 85;
      cue.position = 50;
      cue.align = 'center';
      nativeSubTrack.addCue(cue);
    } catch (e) {}
  }

  function renderSubtitleText(translatedText, originalText) {
    if (!subtitleOverlayEl) return;

    const cleanTarget = (translatedText || '').trim();
    const cleanOriginal = (originalText || '').trim();
    const displayMode = currentConfig?.subtitleDisplayMode || 'target_only';

    const primaryText = (displayMode === 'source_only') ? (cleanOriginal || cleanTarget) : cleanTarget;

    // RTL detection for Arabic, Persian, Hebrew, Urdu
    const isRtl = /[\u0600-\u06FF\u0590-\u05FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(primaryText);
    subtitleOverlayEl.classList.toggle('rtl', isRtl);

    const textSpan = subtitleOverlayEl.querySelector('#subSubtitleText');
    if (textSpan) {
      textSpan.textContent = primaryText;
    }

    const originalSpan = subtitleOverlayEl.querySelector('#subOriginalText');
    if (originalSpan) {
      if (displayMode === 'bilingual' && cleanOriginal && cleanOriginal !== cleanTarget) {
        originalSpan.textContent = cleanOriginal;
        originalSpan.style.display = 'block';
      } else {
        originalSpan.textContent = '';
        originalSpan.style.display = 'none';
      }
    }
  }

  /**
   * Display Real-Time Subtitle in Draggable Transparent Overlay
   */
  function showSubtitle(translatedText, originalText) {
    if (!translatedText || !translatedText.trim()) return;

    lastSubtitleData = { translatedText, originalText };

    if (!subtitleOverlayEl) {
      createSubtitleOverlay();
    }

    ensureOverlayInContainer();

    // If native video element itself is in fullscreen, also mirror to native VTTCue
    const fsEl = getActiveFullscreenElement();
    if (fsEl && fsEl.tagName === 'VIDEO') {
      updateNativeTextTrack(fsEl, translatedText);
    }

    // Font size & background opacity styling
    const sizeClass = `sub-size-${currentConfig?.fontSize || 'small'}`;
    const styleClass = currentConfig?.subtitleStyle === 'classic' ? 'sub-style-classic' : 'sub-style-modern';
    subtitleOverlayEl.className = `sub-subtitle-overlay sub-floating-window ${sizeClass} ${styleClass}`;
    if (isCustomPositioned) {
      subtitleOverlayEl.classList.add('sub-custom-pos');
    }
    if (currentConfig?.bgOpacity) {
      subtitleOverlayEl.style.backgroundColor = `rgba(10, 14, 22, ${currentConfig.bgOpacity})`;
    }

    renderSubtitleText(translatedText, originalText);

    subtitleOverlayEl.style.display = 'block';
    subtitleOverlayEl.style.opacity = '1';

    // Position over active video or custom position
    positionSubtitleOverlay();

    // Scale duration dynamically
    const words = translatedText.split(/\s+/).length;
    const duration = Math.max(2500, Math.min(7000, words * 400 + 1600));

    clearTimeout(subtitleTimeout);
    clearTimeout(subtitleFadeTimeout);
    subtitleTimeout = setTimeout(() => {
      if (subtitleOverlayEl) {
        subtitleOverlayEl.style.opacity = '0';
        subtitleFadeTimeout = setTimeout(() => {
          if (subtitleOverlayEl && subtitleOverlayEl.style.opacity === '0') {
            subtitleOverlayEl.style.display = 'none';
          }
        }, 250);
      }
    }, duration);
  }

  function positionSubtitleOverlay() {
    if (!subtitleOverlayEl) return;

    ensureOverlayInContainer();

    const fsEl = getActiveFullscreenElement();
    const isFullscreen = Boolean(fsEl);

    if (isFullscreen) {
      subtitleOverlayEl.classList.add('sub-in-fullscreen');
      if (isCustomPositioned && customLeft !== null && customTop !== null) {
        subtitleOverlayEl.style.position = 'absolute';
        subtitleOverlayEl.style.left = `${customLeft}px`;
        subtitleOverlayEl.style.top = `${customTop}px`;
        subtitleOverlayEl.style.bottom = 'auto';
        subtitleOverlayEl.style.transform = 'none';
      } else {
        subtitleOverlayEl.style.position = 'absolute';
        subtitleOverlayEl.style.bottom = '35px';
        subtitleOverlayEl.style.top = 'auto';
        subtitleOverlayEl.style.left = '50%';
        subtitleOverlayEl.style.transform = 'translateX(-50%)';
      }
      subtitleOverlayEl.style.zIndex = '2147483647';
      return;
    }

    subtitleOverlayEl.classList.remove('sub-in-fullscreen');

    // 1. If user dragged the window to a custom location, keep it there!
    if (isCustomPositioned && customLeft !== null && customTop !== null) {
      subtitleOverlayEl.style.position = 'fixed';
      subtitleOverlayEl.style.left = `${customLeft}px`;
      subtitleOverlayEl.style.top = `${customTop}px`;
      subtitleOverlayEl.style.bottom = 'auto';
      subtitleOverlayEl.style.transform = 'none';
      subtitleOverlayEl.style.zIndex = '2147483647';
      return;
    }

    const video = findActiveVideoElement();
    if (video) {
      const rect = video.getBoundingClientRect();
      if (rect.height > 60 && rect.width > 60) {
        subtitleOverlayEl.style.position = 'fixed';
        subtitleOverlayEl.style.bottom = `${Math.max(25, window.innerHeight - rect.bottom + 50)}px`;
        subtitleOverlayEl.style.top = 'auto';
        subtitleOverlayEl.style.left = `${rect.left + rect.width / 2}px`;
        subtitleOverlayEl.style.transform = 'translateX(-50%)';
        subtitleOverlayEl.style.zIndex = '2147483647';
        return;
      }
    }

    subtitleOverlayEl.style.position = 'fixed';
    subtitleOverlayEl.style.bottom = '60px';
    subtitleOverlayEl.style.top = 'auto';
    subtitleOverlayEl.style.left = '50%';
    subtitleOverlayEl.style.transform = 'translateX(-50%)';
    subtitleOverlayEl.style.zIndex = '2147483647';
  }

  const onFullscreenChange = () => {
    ensureOverlayInContainer();
    positionSubtitleOverlay();
    setTimeout(() => {
      ensureOverlayInContainer();
      positionSubtitleOverlay();
    }, 100);
    setTimeout(() => {
      ensureOverlayInContainer();
      positionSubtitleOverlay();
    }, 300);
    setTimeout(() => {
      ensureOverlayInContainer();
      positionSubtitleOverlay();
    }, 600);
  };

  window.addEventListener('resize', onFullscreenChange);
  window.addEventListener('scroll', () => {
    if (subtitleOverlayEl && subtitleOverlayEl.style.position === 'fixed') {
      positionSubtitleOverlay();
    }
  }, { passive: true });
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);
  document.addEventListener('mozfullscreenchange', onFullscreenChange);
  document.addEventListener('MSFullscreenChange', onFullscreenChange);

  /**
   * StreamingDeduplicator
   * Compares incoming caption snapshots to extract ONLY newly added words.
   */
  class StreamingDeduplicator {
    constructor() {
      this.reset();
    }

    reset() {
      this.historyWords = [];
      this.lastWindowFullText = '';
    }

    normalizeWord(w) {
      return w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    }

    process(incomingRawText) {
      if (!incomingRawText) return '';
      const cleanedText = incomingRawText.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!cleanedText) return '';

      // 1. Identical to previous snapshot -> zero new content
      if (cleanedText === this.lastWindowFullText) {
        return '';
      }

      // 2. Direct cumulative prefix extension
      if (this.lastWindowFullText && cleanedText.startsWith(this.lastWindowFullText)) {
        const delta = cleanedText.slice(this.lastWindowFullText.length).trim();
        this.lastWindowFullText = cleanedText;
        if (delta) {
          this.addWordsToHistory(delta);
          return delta;
        }
        return '';
      }

      // 3. Sliding window overlap check
      const currentWords = cleanedText.split(/\s+/).filter(Boolean);
      const currentNormWords = currentWords.map((w) => this.normalizeWord(w));

      let maxOverlap = 0;
      const maxK = Math.min(currentNormWords.length, this.historyWords.length, 35);

      for (let k = maxK; k >= 1; k--) {
        let match = true;
        const histSlice = this.historyWords.slice(-k);
        for (let i = 0; i < k; i++) {
          if (histSlice[i] !== currentNormWords[i]) {
            match = false;
            break;
          }
        }
        if (match) {
          if (k === 1) {
            const singleWord = currentNormWords[0];
            if (singleWord.length <= 2) {
              const lastWordsOfPrev = this.lastWindowFullText.split(/\s+/).map((w) => this.normalizeWord(w));
              if (lastWordsOfPrev.slice(-1)[0] !== singleWord) {
                continue;
              }
            }
          }
          maxOverlap = k;
          break;
        }
      }

      this.lastWindowFullText = cleanedText;

      if (maxOverlap >= currentWords.length) {
        return '';
      }

      const newWords = currentWords.slice(maxOverlap);
      const delta = newWords.join(' ').trim();
      if (delta) {
        this.addWordsToHistory(delta);
        return delta;
      }

      return '';
    }

    addWordsToHistory(text) {
      const words = text.split(/\s+/).map((w) => this.normalizeWord(w)).filter(Boolean);
      this.historyWords.push(...words);
      if (this.historyWords.length > 80) {
        this.historyWords = this.historyWords.slice(-80);
      }
    }
  }

  /**
   * StreamingSentenceManager
   * Progressively translates words as they arrive into complete 1-2 line sentences.
   */
  class StreamingSentenceManager {
    constructor(onDisplay) {
      this.onDisplay = onDisplay;
      this.words = [];
      this.isSentenceFinished = false;
      this.debounceTimer = null;
      this.pauseTimer = null;
      this.activeReqId = 0;
      this.lastDisplayedReqId = 0;
      this.minValidReqId = 0;

      this.MAX_WORDS_PER_SENTENCE = 13;   // ~1 to 2 lines
      this.MAX_CHARS_PER_SENTENCE = 82;   // Optimal width
      this.SENTENCE_END_PUNCTUATION = /[.?!؟。\n]$/;
    }

    push(deltaText) {
      if (!deltaText || !deltaText.trim()) return;

      const incomingWords = deltaText.trim().split(/\s+/).filter(Boolean);
      if (incomingWords.length === 0) return;

      if (this.isSentenceFinished) {
        this.words = [];
        this.isSentenceFinished = false;
      }

      this.words.push(...incomingWords);

      const sentenceText = this.words.join(' ');
      const wordCount = this.words.length;
      const charCount = sentenceText.length;

      const endsWithSentenceEnd = this.SENTENCE_END_PUNCTUATION.test(sentenceText.trim());
      const reachedMaxWords = wordCount >= this.MAX_WORDS_PER_SENTENCE;
      const reachedMaxChars = charCount >= this.MAX_CHARS_PER_SENTENCE;

      if (endsWithSentenceEnd || reachedMaxWords || reachedMaxChars) {
        this.isSentenceFinished = true;
        clearTimeout(this.debounceTimer);
        this.translateAndDisplay(sentenceText);
      } else {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
          this.translateAndDisplay(sentenceText);
        }, 200);
      }

      clearTimeout(this.pauseTimer);
      this.pauseTimer = setTimeout(() => {
        this.finishCurrentSentence();
      }, 850);
    }

    finishCurrentSentence() {
      if (this.words.length > 0 && !this.isSentenceFinished) {
        this.isSentenceFinished = true;
      }
    }

    translateAndDisplay(textToTranslate) {
      if (!textToTranslate || !textToTranslate.trim()) return;

      if (!isExtensionValid()) {
        stopSubtitles();
        return;
      }

      const reqId = ++this.activeReqId;
      const targetLang = currentConfig?.targetLanguage || 'ar';

      if (currentConfig?.subtitleDisplayMode === 'source_only') {
        if (reqId > this.lastDisplayedReqId && reqId > this.minValidReqId) {
          this.lastDisplayedReqId = reqId;
          this.onDisplay(textToTranslate, textToTranslate);
        }
        return;
      }

      try {
        chrome.runtime.sendMessage({
          type: 'TRANSLATE_TEXT',
          text: textToTranslate,
          targetLang: targetLang
        }, (res) => {
          if (chrome.runtime?.lastError) {
            if (reqId > this.lastDisplayedReqId && reqId > this.minValidReqId) {
              this.lastDisplayedReqId = reqId;
              this.onDisplay(textToTranslate, textToTranslate);
            }
            return;
          }
          if (!isExtensionValid()) {
            stopSubtitles();
            return;
          }
          if (reqId > this.lastDisplayedReqId && reqId > this.minValidReqId) {
            this.lastDisplayedReqId = reqId;
            if (res && res.translatedText) {
              this.onDisplay(res.translatedText, textToTranslate);
            } else {
              this.onDisplay(textToTranslate, textToTranslate);
            }
          }
        });
      } catch (err) {
        stopSubtitles();
      }
    }

    reset() {
      clearTimeout(this.debounceTimer);
      clearTimeout(this.pauseTimer);
      this.words = [];
      this.isSentenceFinished = false;
    }
  }

  /**
   * Start Subtitles
   */
  function startSubtitles(config) {
    isSubActive = true;
    if (config) {
      currentConfig = { ...currentConfig, ...config };
    }

    // Hide native player captions so they don't clash with SUB
    document.documentElement.classList.add('sub-hide-native-captions');

    if (!streamingDeduplicator) {
      streamingDeduplicator = new StreamingDeduplicator();
    } else {
      streamingDeduplicator.reset();
    }

    if (streamingSentenceManager) {
      streamingSentenceManager.reset();
    }
    streamingSentenceManager = new StreamingSentenceManager((translated, original) => {
      showSubtitle(translated, original);
    });

    // Detect currently playing/visible video immediately
    const video = findActiveVideoElement();
    if (video) {
      setActiveVideo(video);
    }

    // Setup YouTube specific observer if on YouTube
    const isYouTube = window.location.hostname.includes('youtube.com');
    if (isYouTube) {
      activateYouTubeSubtitles();
      setupYouTubeCaptionObserver();
    }

    // Universal caption polling across all platforms (every 250ms)
    clearInterval(captionPollInterval);
    captionPollInterval = setInterval(() => {
      if (!isExtensionValid()) {
        stopSubtitles();
        return;
      }
      processCaptionSnapshot();
    }, 250);

    // Keep-alive / auto-activation check every 3s
    clearInterval(captionKeepAliveInterval);
    captionKeepAliveInterval = setInterval(() => {
      if (!isExtensionValid()) {
        stopSubtitles();
        return;
      }
      if (!isSubActive) return;
      const v = findActiveVideoElement();
      if (v) {
        tryActivateCaptions(v);
      }
    }, 3000);

    // Show immediate confirmation badge so user knows overlay is active
    showSubtitle('SUB Active — Listening for captions...', '');
  }

  /**
   * Stop Subtitles
   */
  function stopSubtitles() {
    isSubActive = false;
    document.documentElement.classList.remove('sub-hide-native-captions');

    if (captionObserver) {
      captionObserver.disconnect();
      captionObserver = null;
    }
    clearInterval(captionKeepAliveInterval);
    captionKeepAliveInterval = null;
    clearInterval(captionPollInterval);
    captionPollInterval = null;

    if (streamingSentenceManager) {
      streamingSentenceManager.reset();
      streamingSentenceManager = null;
    }
    if (streamingDeduplicator) {
      streamingDeduplicator.reset();
    }
    consecutiveEmptySnapshots = 0;

    cleanupHtml5TrackListeners();
    restoreYouTubeSubtitlesStyle();

    clearTimeout(subtitleTimeout);
    clearTimeout(subtitleFadeTimeout);

    if (subtitleOverlayEl) {
      subtitleOverlayEl.style.display = 'none';
    }
  }

  /**
   * Automatically attempt to activate Closed Captions on the target video player
   */
  function tryActivateCaptions(video) {
    if (!video) return;

    // 1. YouTube
    if (window.location.hostname.includes('youtube.com')) {
      activateYouTubeSubtitles();
      return;
    }

    // 2. LinkedIn
    if (window.location.hostname.includes('linkedin.com')) {
      let hasTrack = false;
      if (video.textTracks && video.textTracks.length > 0) {
        for (const track of video.textTracks) {
          if (track.label === 'SUB') continue;
          if (track.kind === 'captions' || track.kind === 'subtitles' || !track.kind) {
            hasTrack = true;
            if (track.mode !== 'showing') {
              try { track.mode = 'showing'; } catch (e) {}
            }
          }
        }
      }

      if (!hasTrack) {
        const postCard = video.closest(
          '.feed-shared-update-v2, .feed-shared-video-component, .video-player__container, .artdeco-video-player'
        ) || video.parentElement;

        if (postCard) {
          const ccBtn = postCard.querySelector(
            'button[aria-label*="Turn on" i][aria-label*="caption" i], button[aria-label*="Show captions" i], button[aria-pressed="false"][aria-label*="caption" i], button[aria-pressed="false"][aria-label*="subtitle" i]'
          );
          if (ccBtn) {
            try { ccBtn.click(); } catch (e) {}
          }
        }
      }
      return;
    }

    // 3. Facebook
    if (window.location.hostname.includes('facebook.com') || window.location.hostname.includes('fb.watch')) {
      const fbWrapper = video.closest(
        '[role="article"], [data-pagelet*="Video"], div[class*="x1y1aw1k"], div[data-video-id]'
      ) || video.parentElement;

      if (fbWrapper) {
        const ccBtn = fbWrapper.querySelector(
          '[aria-label*="closed caption" i], [aria-label*="caption" i], [aria-label*="subtitle" i], [data-testid*="caption"]'
        );
        if (ccBtn && ccBtn.getAttribute('aria-pressed') !== 'true') {
          try { ccBtn.click(); } catch (e) {}
        }
      }
      return;
    }

    // 4. Generic HTML5
    if (video.textTracks) {
      for (const track of video.textTracks) {
        if (track.mode === 'disabled') {
          try { track.mode = 'hidden'; } catch (e) {}
        }
      }
    }
  }

  // Activate YouTube Subtitles & inject style hide
  function activateYouTubeSubtitles() {
    try {
      const player = document.getElementById('movie_player') || document.querySelector('.html5-video-player');
      if (player) {
        if (typeof player.loadModule === 'function') player.loadModule('captions');
        if (typeof player.setOption === 'function') player.setOption('captions', 'track', { languageCode: 'auto' });
        if (typeof player.setOption === 'function') player.setOption('captions', 'reload', true);
      }
    } catch (e) {}

    const subBtn = document.querySelector('.ytp-subtitles-button');
    if (
      subBtn &&
      !subBtn.disabled &&
      subBtn.getAttribute('aria-disabled') !== 'true' &&
      subBtn.getAttribute('aria-pressed') !== 'true'
    ) {
      subBtn.click();
    }

    let styleEl = document.getElementById('sub-yt-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'sub-yt-style';
      styleEl.textContent = `
        .ytp-caption-window-bottom,
        .ytp-caption-window-rollup {
          opacity: 0.001 !important;
          pointer-events: none !important;
        }
      `;
      document.head.appendChild(styleEl);
    }
  }

  function restoreYouTubeSubtitlesStyle() {
    const styleEl = document.getElementById('sub-yt-style');
    if (styleEl) {
      styleEl.remove();
    }
  }

  // Read YouTube caption text from DOM
  function readYouTubeCaptionText() {
    const segments = document.querySelectorAll('.ytp-caption-segment');
    if (segments && segments.length > 0) {
      return Array.from(segments).map((el) => el.textContent).join(' ').replace(/\s+/g, ' ').trim();
    }
    const captionWin = document.querySelector('.caption-window, #ytp-caption-window-container');
    if (captionWin) {
      return (captionWin.innerText || captionWin.textContent || '').replace(/\s+/g, ' ').trim();
    }
    return '';
  }

  /**
   * Universal Caption Reader across LinkedIn, Facebook, and Web Video Players
   */
  function readDomCaptionText(video) {
    if (!video) return '';

    // 1. YouTube
    if (window.location.hostname.includes('youtube.com')) {
      return readYouTubeCaptionText();
    }

    // 1b. Prefer native textTracks activeCues on LinkedIn (avoids Video.js UI text)
    if (window.location.hostname.includes('linkedin.com') && video.textTracks && video.textTracks.length > 0) {
      for (const track of video.textTracks) {
        if (track.label === 'SUB') continue;
        if (track.mode !== 'disabled' && track.activeCues && track.activeCues.length > 0) {
          const text = Array.from(track.activeCues)
            .map((c) => c.text || '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (text) return text;
        }
      }
    }

    // 2. Container search: Search closest video post wrapper first, then parent
    const container = video.closest(
      '.feed-shared-update-v2, .feed-shared-video-component, .artdeco-video-player, [class*="video-player" i], [class*="media-player" i], [data-pagelet*="Video"], [role="article"], .video-js, .html5-video-player'
    ) || video.parentElement?.parentElement || video.parentElement;

    const searchRoots = [container, document.body].filter(Boolean);

    for (const root of searchRoots) {
      for (const selector of CAPTION_SELECTORS) {
        try {
          const els = root.querySelectorAll(selector);
          if (els && els.length > 0) {
            const validEls = Array.from(els).filter((el) => {
              if (!el) return false;
              if (el.closest('.sub-subtitle-overlay, .vjs-hidden, .vjs-text-track-settings, [role="dialog"], [aria-modal="true"], .vjs-menu, .vjs-control-bar, button, [role="button"]')) {
                return false;
              }
              return true;
            });
            if (validEls.length === 0) continue;

            const text = validEls
              .map((el) => el.innerText || el.textContent || '')
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();
            if (text && text.length > 1) {
              return text;
            }
          }
        } catch (e) {}
      }
    }

    // 2b. Scoped player fallback for custom caption classes (e.g., LinkedIn posts)
    if (container) {
      try {
        const candidateEls = container.querySelectorAll('[class*="caption" i], [class*="subtitle" i], [class*="cue" i]');
        for (const el of candidateEls) {
          if (!el || el.closest('.sub-subtitle-overlay, .vjs-hidden, .vjs-text-track-settings, [role="dialog"], [aria-modal="true"], .vjs-menu, .vjs-control-bar, button, [role="button"]')) {
            continue;
          }
          const style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
            continue;
          }
          const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
          if (text && text.length > 1) {
            return text;
          }
        }
      } catch (e) {}
    }

    // 3. Fallback: check video.textTracks active cues directly
    if (video.textTracks && video.textTracks.length > 0) {
      for (const track of video.textTracks) {
        if (track.label === 'SUB') continue;
        if (track.mode !== 'disabled' && track.activeCues && track.activeCues.length > 0) {
          const text = Array.from(track.activeCues)
            .map((c) => c.text || '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (text) return text;
        }
      }
    }

    return '';
  }

  function handleIncomingCaptionText(text) {
    if (!isSubActive || !isExtensionValid() || !text) return;
    const newlySpoken = streamingDeduplicator ? streamingDeduplicator.process(text) : text;
    if (newlySpoken && streamingSentenceManager) {
      streamingSentenceManager.push(newlySpoken);
    }
  }

  let consecutiveEmptySnapshots = 0;

  function processCaptionSnapshot() {
    if (!isSubActive) return;
    const video = findActiveVideoElement();
    if (!video) return;

    const fullText = readDomCaptionText(video);
    if (!fullText) {
      consecutiveEmptySnapshots++;
      // After ~500ms of no caption on screen, close the current sentence so new speech won't merge with old words
      if (consecutiveEmptySnapshots >= 2 && streamingSentenceManager) {
        streamingSentenceManager.finishCurrentSentence();
      }
      // After ~2s of silence while video is playing, hide stale subtitle
      if (consecutiveEmptySnapshots >= 8 && !video.paused && subtitleOverlayEl && subtitleOverlayEl.style.display !== 'none') {
        clearTimeout(subtitleTimeout);
        clearTimeout(subtitleFadeTimeout);
        subtitleOverlayEl.style.opacity = '0';
        subtitleFadeTimeout = setTimeout(() => {
          if (subtitleOverlayEl && subtitleOverlayEl.style.opacity === '0') {
            subtitleOverlayEl.style.display = 'none';
          }
        }, 200);
      }
      return;
    }

    consecutiveEmptySnapshots = 0;
    handleIncomingCaptionText(fullText);
  }

  function setupYouTubeCaptionObserver() {
    if (captionObserver) {
      captionObserver.disconnect();
      captionObserver = null;
    }

    const player = document.getElementById('movie_player') ||
                   document.querySelector('.html5-video-player') ||
                   document.querySelector('#ytp-caption-window-container') ||
                   document.body;

    captionObserver = new MutationObserver(() => {
      if (!isExtensionValid()) {
        if (captionObserver) captionObserver.disconnect();
        return;
      }
      processCaptionSnapshot();
    });

    captionObserver.observe(player, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  // Hook HTML5 Video TextTrack Observer
  function hookVideoTracks(video) {
    if (!video || !video.textTracks) return;

    const checkTrack = (track) => {
      if (!track || track.label === 'SUB' || track.__sub_hooked__) return;
      track.__sub_hooked__ = true;

      try {
        if (track.mode === 'disabled') {
          track.mode = window.location.hostname.includes('linkedin.com') ? 'showing' : 'hidden';
        }
      } catch (e) {}

      const onCueChange = () => {
        if (!isSubActive || !isExtensionValid()) return;
        const cues = track.activeCues;
        if (cues && cues.length > 0) {
          const text = Array.from(cues).map((c) => c.text || '').join(' ').trim();
          if (text) handleIncomingCaptionText(text);
        }
      };

      track.addEventListener('cuechange', onCueChange);
      html5TrackListeners.push({ target: track, type: 'cuechange', handler: onCueChange });
    };

    Array.from(video.textTracks).forEach(checkTrack);

    if (!video.__sub_track_listener__) {
      video.__sub_track_listener__ = true;
      const onAddTrack = (e) => {
        if (e.track) checkTrack(e.track);
      };
      video.textTracks.addEventListener('addtrack', onAddTrack);
      html5TrackListeners.push({ target: video.textTracks, type: 'addtrack', handler: onAddTrack });

      // In addition to cuechange, timeupdate checks active cues directly
      const onTimeUpdate = () => {
        if (!isSubActive || !isExtensionValid() || !video.textTracks) return;
        for (const track of video.textTracks) {
          if (track.label === 'SUB') continue;
          if (track.mode !== 'disabled' && track.activeCues && track.activeCues.length > 0) {
            const text = Array.from(track.activeCues).map((c) => c.text || '').join(' ').trim();
            if (text) handleIncomingCaptionText(text);
          }
        }
      };
      video.addEventListener('timeupdate', onTimeUpdate);
      html5TrackListeners.push({ target: video, type: 'timeupdate', handler: onTimeUpdate });
    }
  }

  function cleanupHtml5TrackListeners() {
    for (const item of html5TrackListeners) {
      try {
        if (item.observer) {
          item.observer.disconnect();
        } else if (item.target) {
          item.target.removeEventListener(item.type, item.handler);
          if (item.target.__sub_hooked__) {
            item.target.__sub_hooked__ = false;
          }
          if (item.target.__sub_track_listener__) {
            item.target.__sub_track_listener__ = false;
          }
        }
      } catch (e) {}
    }
    html5TrackListeners = [];
  }

  // Listen for runtime messages
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      switch (message.type) {
        case 'SUB_STATE_CHANGED':
          if (message.isActive) {
            startSubtitles(message.config);
          } else {
            stopSubtitles();
          }
          break;

        case 'INCOMING_TRANSCRIPTION':
          if (isSubActive && message.text) {
            handleIncomingCaptionText(message.text);
          }
          break;

        case 'CONFIG_UPDATED':
          if (message.config) {
            const prevTargetLang = currentConfig.targetLanguage;
            Object.assign(currentConfig, message.config);
            if (subtitleOverlayEl) {
              if (message.config.fontSize) {
                subtitleOverlayEl.classList.remove('sub-size-small', 'sub-size-medium', 'sub-size-large', 'sub-size-xlarge');
                subtitleOverlayEl.classList.add(`sub-size-${message.config.fontSize}`);
              }
              if (message.config.bgOpacity) {
                subtitleOverlayEl.style.backgroundColor = `rgba(10, 14, 22, ${message.config.bgOpacity})`;
              }
              if (message.config.subtitleStyle) {
                subtitleOverlayEl.classList.remove('sub-style-modern', 'sub-style-classic');
                subtitleOverlayEl.classList.add(
                  message.config.subtitleStyle === 'classic' ? 'sub-style-classic' : 'sub-style-modern'
                );
              }
              if (message.config.subtitleDisplayMode && lastSubtitleData && subtitleOverlayEl.style.display !== 'none') {
                renderSubtitleText(lastSubtitleData.translatedText, lastSubtitleData.originalText);
              }
            }
            if (message.config.targetLanguage && message.config.targetLanguage !== prevTargetLang && isSubActive && streamingSentenceManager) {
              clearTimeout(streamingSentenceManager.debounceTimer);
              streamingSentenceManager.minValidReqId = streamingSentenceManager.activeReqId;
              const textToRetranslate =
                (streamingSentenceManager.words.length > 0 ? streamingSentenceManager.words.join(' ') : '') ||
                (lastSubtitleData && lastSubtitleData.originalText);
              if (textToRetranslate) {
                streamingSentenceManager.translateAndDisplay(textToRetranslate);
              }
            }
          }
          break;

        case 'PING':
          sendResponse({ status: 'ok', isSubActive: isSubActive });
          return false;
      }
      return false;
    });
  }

})();
