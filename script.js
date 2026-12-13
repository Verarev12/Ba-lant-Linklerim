(() => {
  'use strict';

  const COPY = {
    tr: {
      bioPrimary: 'Selam! Evet, bir yüzgecim var. Hayır, ısırmam.',
      bioSecondary: 'Teknoloji, sanat ve gece yarısı keşifleri · Day 1 → Pro',
      shareLabel: 'Bağlantıyı kopyala',
      copiedToast: 'Bağlantı kopyalandı!',
      quotes: [
        'Ayrılma; su gayet güzel!',
        'Akışındaki küçük bir glitch.',
        'Day 1 → Pro yolculuğu devam ediyor!',
        'Yüzgecim var ama gerçekten ısırmam.'
      ]
    },
    en: {
      bioPrimary: 'A little glitch in your feed · Bad English, big plans.',
      bioSecondary: 'Tech, art & 2 AM rabbit holes · Day 1 → Pro',
      shareLabel: 'Copy page link',
      copiedToast: 'Link copied!',
      quotes: [
        "Stick around; the water's great!",
        "Yes, I have a fin. No, I don't bite.",
        '2 AM ideas turned into reality.',
        'Day 1 → Pro, one video at a time!'
      ]
    }
  };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const avatarTrigger = document.getElementById('avatar-trigger');
  const mascotDock = document.getElementById('mascot-dock');
  const quoteEl = document.getElementById('shark-quote');
  const langToggle = document.getElementById('lang-toggle');
  const shareBtn = document.getElementById('share-btn');
  const toastEl = document.getElementById('copy-toast');
  const bioPrimaryEl = document.getElementById('bio-primary');
  const bioSecondaryEl = document.getElementById('bio-secondary');

  const spriteGroups = [avatarTrigger, mascotDock].filter(Boolean);

  let currentLang = 'tr';
  let quoteIndex = 0;
  let isTalking = false;
  let blinkTimer = null;
  let talkTimer = null;
  let quoteTimer = null;
  let toastTimer = null;

  /* ------------------------------------------------------------------------
     Sprite Frame Controller (keeps avatar & desktop mascot naturally in sync)
     ------------------------------------------------------------------------ */
  function setSpriteFrame(frameName) {
    spriteGroups.forEach((group) => {
      const frames = group.querySelectorAll('[data-frame]');
      frames.forEach((img) => {
        img.classList.toggle('is-visible', img.dataset.frame === frameName);
      });
    });
  }

  function scheduleNextBlink() {
    if (prefersReducedMotion) return;
    clearTimeout(blinkTimer);
    const delay = 3100 + Math.random() * 2700;
    blinkTimer = setTimeout(() => {
      if (isTalking || document.hidden) {
        scheduleNextBlink();
        return;
      }
      setSpriteFrame('blink');
      setTimeout(() => {
        if (!isTalking) setSpriteFrame('idle');
        // Occasional natural double-blink
        if (!isTalking && Math.random() < 0.24) {
          setTimeout(() => {
            if (isTalking) return;
            setSpriteFrame('blink');
            setTimeout(() => {
              if (!isTalking) setSpriteFrame('idle');
              scheduleNextBlink();
            }, 125);
          }, 135);
        } else {
          scheduleNextBlink();
        }
      }, 135);
    }, delay);
  }

  function triggerSharkReaction() {
    const quotes = COPY[currentLang].quotes;
    const message = quotes[quoteIndex % quotes.length];
    quoteIndex += 1;

    isTalking = true;
    clearTimeout(talkTimer);
    clearTimeout(quoteTimer);

    setSpriteFrame('talk');

    if (avatarTrigger && !prefersReducedMotion) {
      avatarTrigger.classList.remove('is-popping');
      // Force reflow so rapid clicks replay spring pop
      void avatarTrigger.offsetWidth;
      avatarTrigger.classList.add('is-popping');
    }

    if (quoteEl) {
      quoteEl.textContent = message;
      quoteEl.classList.add('is-shown');
    }

    talkTimer = setTimeout(() => {
      isTalking = false;
      setSpriteFrame('idle');
    }, 1150);

    quoteTimer = setTimeout(() => {
      if (quoteEl) quoteEl.classList.remove('is-shown');
    }, 3200);
  }

  if (avatarTrigger) {
    avatarTrigger.addEventListener('click', triggerSharkReaction);
  }
  if (mascotDock) {
    mascotDock.addEventListener('click', triggerSharkReaction);
  }

  /* ------------------------------------------------------------------------
     Bilingual TR / EN Switch
     ------------------------------------------------------------------------ */
  function applyLanguage(lang, persist = true) {
    currentLang = lang === 'en' ? 'en' : 'tr';
    const dict = COPY[currentLang];

    document.documentElement.lang = currentLang;
    if (bioPrimaryEl) bioPrimaryEl.textContent = dict.bioPrimary;
    if (bioSecondaryEl) bioSecondaryEl.textContent = dict.bioSecondary;

    if (shareBtn) {
      shareBtn.setAttribute('aria-label', dict.shareLabel);
      shareBtn.setAttribute('title', dict.shareLabel);
    }

    if (langToggle) {
      langToggle.querySelectorAll('.lang-option').forEach((opt) => {
        opt.classList.toggle('is-active', opt.dataset.lang === currentLang);
      });
    }

    if (quoteEl && quoteEl.classList.contains('is-shown')) {
      quoteEl.classList.remove('is-shown');
    }

    if (persist) {
      try {
        localStorage.setItem('sharkgirl_lang', currentLang);
      } catch (_) {
        // Ignore storage errors in restricted contexts
      }
    }
  }

  if (langToggle) {
    langToggle.addEventListener('click', () => {
      applyLanguage(currentLang === 'tr' ? 'en' : 'tr');
    });
  }

  try {
    const saved = localStorage.getItem('sharkgirl_lang');
    if (saved === 'en' || saved === 'tr') {
      applyLanguage(saved, false);
    }
  } catch (_) {
    // Keep default Turkish
  }

  /* ------------------------------------------------------------------------
     Copy / Share Link Action
     ------------------------------------------------------------------------ */
  function showToast(text) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.textContent = text;
    toastEl.classList.add('is-shown');
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-shown');
    }, 2200);
  }

  async function copyPageUrl() {
    const url = window.location.href;
    let copied = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch (_) {
        copied = false;
      }
    }

    if (!copied) {
      const helper = document.createElement('textarea');
      helper.value = url;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        copied = document.execCommand('copy');
      } catch (_) {
        copied = false;
      }
      document.body.removeChild(helper);
    }

    if (copied) {
      showToast(COPY[currentLang].copiedToast);
    }
  }

  if (shareBtn) {
    shareBtn.addEventListener('click', copyPageUrl);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !isTalking) {
      scheduleNextBlink();
    }
  });

  scheduleNextBlink();
})();
