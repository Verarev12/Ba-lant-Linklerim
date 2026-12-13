(() => {
  'use strict';

  const COPY = {
    tr: {
      bioPrimary: 'Selam! Evet, bir yüzgecim var. Hayır, ısırmam.',
      bioSecondary: 'Teknoloji, sanat ve gece yarısı keşifleri · Day 1 → Pro',
      shareLabel: 'Bağlantıyı kopyala',
      copiedToast: 'Bağlantı kopyalandı!',
      soundLabel: 'Ses',
      soundOnAria: 'Sesi kapat',
      soundOffAria: 'Sesi aç',
      soundOnToast: 'Sahil sesi açıldı',
      soundOffToast: 'Ses kapatıldı',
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
      soundLabel: 'Sound',
      soundOnAria: 'Turn sound off',
      soundOffAria: 'Turn sound on',
      soundOnToast: 'Coastal sound on',
      soundOffToast: 'Sound muted',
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
  const soundToggle = document.getElementById('sound-toggle');
  const soundLabelEl = document.getElementById('sound-label');
  const langToggle = document.getElementById('lang-toggle');
  const shareBtn = document.getElementById('share-btn');
  const toastEl = document.getElementById('copy-toast');
  const bioPrimaryEl = document.getElementById('bio-primary');
  const bioSecondaryEl = document.getElementById('bio-secondary');
  const linkPills = Array.from(document.querySelectorAll('.link-pill'));

  const spriteGroups = [avatarTrigger, mascotDock].filter(Boolean);

  let currentLang = 'tr';
  let quoteIndex = 0;
  let isTalking = false;
  let blinkTimer = null;
  let talkTimer = null;
  let quoteTimer = null;
  let toastTimer = null;

  /* ========================================================================
     Coastal Sanctuary Web Audio Engine
     (Gentle ocean waves + warm lofi chord pad + Shark Girl voice & bubble SFX)
     ======================================================================== */
  const CHORD_PROGRESSION = [
    [293.66, 369.99, 440.0, 554.37, 659.25], // Dmaj9
    [246.94, 293.66, 369.99, 440.0, 554.37], // Bm9
    [196.0, 293.66, 369.99, 493.88, 587.33], // Gmaj7
    [220.0, 329.63, 369.99, 493.88, 554.37]  // A6add9
  ];

  const PENTATONIC_DROPS = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]; // D major pentatonic
  const CHIRP_INTERVALS = [
    [587.33, 880.0],  // D5 -> A5
    [659.25, 987.77], // E5 -> B5
    [554.37, 880.0]   // C#5 -> A5
  ];

  let audioCtx = null;
  let masterGain = null;
  let reverbNode = null;
  let reverbSend = null;
  let ambienceGain = null;
  let waveSource = null;
  let waveLfo = null;
  let chordInterval = null;
  let dropTimeout = null;
  let chordStep = 0;
  let chirpStep = 0;
  let soundActive = false;
  let userMuted = false;
  let lastHoverSfxAt = 0;

  function buildReverbImpulse(ctx, seconds = 2.0, decay = 2.6) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i += 1) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  function buildWaveNoiseBuffer(ctx, seconds = 6) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch += 1) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      let brown = 0;

      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
        brown = (brown + 0.03 * pink) / 1.03;
        data[i] = pink * 0.55 + brown * 1.65;
      }

      // Crossfade loop seam (last 0.4s blended into start) for click-free looping
      const fadeSamples = Math.floor(rate * 0.4);
      for (let i = 0; i < fadeSamples; i += 1) {
        const t = i / fadeSamples;
        const tailIdx = length - fadeSamples + i;
        data[i] = data[i] * t + data[tailIdx] * (1 - t);
      }
    }
    return buffer;
  }

  function ensureAudioContext() {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;

    if (!audioCtx) {
      audioCtx = new AudioCtor();

      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.88;

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 24;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.25;

      reverbNode = audioCtx.createConvolver();
      reverbNode.buffer = buildReverbImpulse(audioCtx, 2.0, 2.7);

      reverbSend = audioCtx.createGain();
      reverbSend.gain.value = 0.34;

      masterGain.connect(compressor);
      reverbSend.connect(reverbNode);
      reverbNode.connect(compressor);
      compressor.connect(audioCtx.destination);
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    return audioCtx;
  }

  function updateSoundButtonUI() {
    if (!soundToggle) return;
    const dict = COPY[currentLang];
    soundToggle.classList.toggle('is-playing', soundActive);
    soundToggle.setAttribute('aria-pressed', String(soundActive));
    soundToggle.setAttribute('aria-label', soundActive ? dict.soundOnAria : dict.soundOffAria);
    if (soundLabelEl) {
      soundLabelEl.textContent = dict.soundLabel;
    }
  }

  function playLofiChord() {
    if (!audioCtx || !soundActive || document.hidden) return;
    const now = audioCtx.currentTime;
    const notes = CHORD_PROGRESSION[chordStep % CHORD_PROGRESSION.length];
    chordStep += 1;

    const chordFilter = audioCtx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(920, now);
    chordFilter.frequency.exponentialRampToValueAtTime(480, now + 4.1);
    chordFilter.Q.value = 0.8;

    const chordGain = audioCtx.createGain();
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.linearRampToValueAtTime(0.055, now + 0.45);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.3);

    chordFilter.connect(chordGain);
    chordGain.connect(ambienceGain);
    chordGain.connect(reverbSend);

    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      osc.detune.setValueAtTime((idx % 2 === 0 ? -3.5 : 3.5), now);

      const voiceGain = audioCtx.createGain();
      voiceGain.gain.value = idx === 0 ? 0.34 : 0.16;

      osc.connect(voiceGain);
      voiceGain.connect(chordFilter);

      osc.start(now + idx * 0.045);
      osc.stop(now + 4.4);
    });
  }

  function scheduleWaterKalimba() {
    clearTimeout(dropTimeout);
    if (!soundActive) return;

    const nextMs = 1900 + Math.random() * 2400;
    dropTimeout = setTimeout(() => {
      if (audioCtx && soundActive && !document.hidden) {
        const now = audioCtx.currentTime;
        const freq = PENTATONIC_DROPS[Math.floor(Math.random() * PENTATONIC_DROPS.length)];

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.022, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);

        osc.connect(gain);
        gain.connect(ambienceGain);
        gain.connect(reverbSend);

        osc.start(now);
        osc.stop(now + 0.8);
      }
      scheduleWaterKalimba();
    }, nextMs);
  }

  function startAmbience() {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    if (soundActive) {
      if (ambienceGain) {
        ambienceGain.gain.setTargetAtTime(1.0, ctx.currentTime, 0.25);
      }
      return;
    }

    const now = ctx.currentTime;
    ambienceGain = ctx.createGain();
    ambienceGain.gain.setValueAtTime(0.0001, now);
    ambienceGain.gain.setTargetAtTime(1.0, now, 0.45);
    ambienceGain.connect(masterGain);

    // Gentle rolling coastal waves
    waveSource = ctx.createBufferSource();
    waveSource.buffer = buildWaveNoiseBuffer(ctx, 6);
    waveSource.loop = true;

    const waveFilter = ctx.createBiquadFilter();
    waveFilter.type = 'lowpass';
    waveFilter.frequency.setValueAtTime(360, now);
    waveFilter.Q.value = 0.65;

    const waveGain = ctx.createGain();
    waveGain.gain.setValueAtTime(0.11, now);

    waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.setValueAtTime(0.11, now);

    const lfoFilterDepth = ctx.createGain();
    lfoFilterDepth.gain.setValueAtTime(155, now);

    const lfoAmpDepth = ctx.createGain();
    lfoAmpDepth.gain.setValueAtTime(0.045, now);

    waveLfo.connect(lfoFilterDepth);
    lfoFilterDepth.connect(waveFilter.frequency);
    waveLfo.connect(lfoAmpDepth);
    lfoAmpDepth.connect(waveGain.gain);

    waveSource.connect(waveFilter);
    waveFilter.connect(waveGain);
    waveGain.connect(ambienceGain);

    waveSource.start(now);
    waveLfo.start(now);

    soundActive = true;
    userMuted = false;
    updateSoundButtonUI();

    playLofiChord();
    clearInterval(chordInterval);
    chordInterval = setInterval(playLofiChord, 4600);
    scheduleWaterKalimba();
  }

  function stopAmbience() {
    clearInterval(chordInterval);
    clearTimeout(dropTimeout);
    chordInterval = null;
    dropTimeout = null;
    soundActive = false;
    userMuted = true;
    updateSoundButtonUI();

    if (!audioCtx || !ambienceGain) return;
    const now = audioCtx.currentTime;
    const closingGain = ambienceGain;
    const closingWave = waveSource;
    const closingLfo = waveLfo;

    ambienceGain = null;
    waveSource = null;
    waveLfo = null;

    closingGain.gain.cancelScheduledValues(now);
    closingGain.gain.setTargetAtTime(0.0001, now, 0.12);

    setTimeout(() => {
      try {
        if (closingWave) closingWave.stop();
        if (closingLfo) closingLfo.stop();
        closingGain.disconnect();
      } catch (_) {
        // Already stopped
      }
    }, 520);
  }

  function playSharkChirp() {
    if (userMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const [noteA, noteB] = CHIRP_INTERVALS[chirpStep % CHIRP_INTERVALS.length];
    chirpStep += 1;

    // 1. Cute rising water-bubble drop
    const drop = ctx.createOscillator();
    const dropGain = ctx.createGain();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(420, now);
    drop.frequency.exponentialRampToValueAtTime(780, now + 0.065);

    dropGain.gain.setValueAtTime(0.0001, now);
    dropGain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    drop.connect(dropGain);
    dropGain.connect(masterGain);
    dropGain.connect(reverbSend);
    drop.start(now);
    drop.stop(now + 0.095);

    // 2. Cheerful chibi 2-note voice chime
    [noteA, noteB].forEach((freq, idx) => {
      const start = now + 0.055 + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.11);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.085 : 0.1, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);

      osc.connect(gain);
      gain.connect(masterGain);
      gain.connect(reverbSend);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  function playPillHover() {
    if (userMuted || !audioCtx || audioCtx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - lastHoverSfxAt < 95) return;
    lastHoverSfxAt = nowMs;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(masterGain);
    gain.connect(reverbSend);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  function playPillClick() {
    if (userMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [587.33, 739.99, 880.0].forEach((freq, idx) => {
      const start = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);

      osc.connect(gain);
      gain.connect(masterGain);
      gain.connect(reverbSend);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  function playSoftPop() {
    if (userMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.055);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      if (soundActive) {
        stopAmbience();
        showToast(COPY[currentLang].soundOffToast);
      } else {
        startAmbience();
        playPillClick();
        showToast(COPY[currentLang].soundOnToast);
      }
    });
  }

  linkPills.forEach((pill) => {
    pill.addEventListener('mouseenter', playPillHover);
    pill.addEventListener('focus', playPillHover);
    pill.addEventListener('click', () => {
      if (!userMuted && !soundActive) {
        startAmbience();
      }
      playPillClick();
    });
  });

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

    if (!userMuted && !soundActive) {
      startAmbience();
    }
    playSharkChirp();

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

    updateSoundButtonUI();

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
      playSoftPop();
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
    playSoftPop();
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
    if (document.hidden) {
      if (audioCtx && ambienceGain && soundActive) {
        ambienceGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.15);
      }
    } else {
      if (audioCtx && ambienceGain && soundActive) {
        audioCtx.resume().catch(() => {});
        ambienceGain.gain.setTargetAtTime(1.0, audioCtx.currentTime, 0.3);
      }
      if (!isTalking) {
        scheduleNextBlink();
      }
    }
  });

  updateSoundButtonUI();
  scheduleNextBlink();
})();
