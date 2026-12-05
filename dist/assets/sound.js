// Original synthesized cues for the site's interface. No media downloads are needed.
const controlSelector = 'a[href], button:not(:disabled)';
const pitches = {
  hover: [1140, 1290, 1205],
  focus: [410, 465, 440],
  click: [640, 720],
  page: [660, 590]
};
const storageKey = 'amonos.sound';
const volume = .53;

export function createSiteSound(button, signal, light = () => false) {
  let enabled = false;
  try { enabled = sessionStorage.getItem(storageKey) === 'on'; } catch {}

  let context, bus, noise, unlocking = false;
  let lastHover = -Infinity, lastTap = -Infinity;
  const indices = {};
  const listen = (target, event, fn, capture = false) =>
    target.addEventListener(event, fn, {signal, capture});

  function reflectPreference() {
    const label = enabled ? 'Turn sound off' : 'Turn sound on';
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  async function unlock() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      if (!context) {
        context = new AudioContext();
        bus = context.createGain();
        bus.gain.value = volume;
        bus.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      return context.state === 'running';
    } catch { return false; }
  }

  function playVoice(source, output, start, duration, peak, attack) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    output.connect(gain).connect(bus);
    source.onended = () => {
      source.disconnect();
      if (output !== source) output.disconnect();
      gain.disconnect();
    };
    source.start(start);
    source.stop(start + duration + .012);
  }

  function tone(start, from, to, duration, peak, type = 'sine', attack = .006) {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    playVoice(oscillator, oscillator, start, duration, peak, attack);
  }

  function texture(start, from, to, duration, peak, attack = .005) {
    if (!noise) {
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * .45), context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = .85;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + duration);
    source.connect(filter);
    playVoice(source, filter, start, duration, peak, attack);
  }

  function play(cue) {
    if (!enabled || context?.state !== 'running' || document.hidden) return;
    const time = context.currentTime;
    if (light()) {
      // Tap feedback only. One short tone, without random buffers or scroll cues.
      if (!['click','open','close','page','enabled'].includes(cue) || time - lastTap < .085) return;
      lastTap = time;
      const [from,to] = {click:[610,420],open:[370,650],close:[600,310],page:[660,410],enabled:[440,690]}[cue];
      tone(time,from,to,.085,.095,'triangle');
      return;
    }
    if (cue === 'hover') {
      if (time - lastHover < .075) return;
      lastHover = time;
    }
    let pitch;
    if (pitches[cue]) {
      const index = indices[cue] ?? 0;
      pitch = pitches[cue][index];
      indices[cue] = (index + 1) % pitches[cue].length;
    }

    switch (cue) {
      case 'hover':
        tone(time, pitch, pitch * .72, .043, .058, 'triangle');
        texture(time, 3150, 1700, .035, .048);
        break;
      case 'focus':
        tone(time, pitch, pitch * .78, .12, .085);
        tone(time + .014, pitch * 1.8, pitch * 1.32, .08, .03, 'triangle');
        break;
      case 'click':
        texture(time, 2600, 800, .061, .15);
        tone(time, pitch, pitch * .48, .075, .12, 'triangle');
        break;
      case 'open':
        tone(time, 240, 660, .15, .13, 'triangle', .018);
        texture(time, 850, 2350, .19, .12, .045);
        break;
      case 'close':
        tone(time, 670, 210, .15, .13, 'triangle', .018);
        texture(time, 2200, 550, .19, .12, .045);
        break;
      case 'page':
        texture(time, 650, 3100, .22, .19, .065);
        tone(time + .022, pitch, pitch * .32, .20, .145, 'sine', .035);
        break;
      case 'cinema':
        texture(time, 1850, 520, .33, .095, .03);
        tone(time, 156, 62, .39, .17, 'sine', .035);
        break;
      case 'enabled':
        tone(time, 410, 520, .09, .10, 'triangle');
        tone(time + .075, 520, 720, .12, .10, 'triangle');
        break;
    }
  }

  reflectPreference();
  listen(button, 'click', async event => {
    if (!event.isTrusted || unlocking) return;
    if (enabled) {
      enabled = false;
      if (bus) bus.gain.setTargetAtTime(0, context.currentTime, .008);
    } else {
      unlocking = true;
      enabled = await unlock();
      unlocking = false;
      if (enabled) {
        bus.gain.setTargetAtTime(volume, context.currentTime, .008);
        play('enabled');
      }
    }
    try { sessionStorage.setItem(storageKey, enabled ? 'on' : 'off'); } catch {}
    reflectPreference();
  });

  listen(document, 'pointerover', event => {
    if (light() || !event.isTrusted || event.pointerType === 'touch') return;
    const control = event.target.closest(controlSelector);
    if (!control || control.contains(event.relatedTarget)) return;
    play(control.matches('.project-card, .next-project') ? 'focus' : 'hover');
  });
  listen(document, 'focusin', event => {
    if (light()) return;
    const control = event.target.closest(controlSelector);
    if (control?.matches(':focus-visible') && !control.closest('.nav-menu')) play('focus');
  });
  listen(document, 'click', async event => {
    const control = event.target.closest(controlSelector);
    if (!enabled || !event.isTrusted || !control || control === button) return;
    // Menu state changes synchronously after this capture listener.
    let cue = 'click';
    if (control.matches('.menu-toggle')) {
      cue = control.getAttribute('aria-expanded') === 'true' ? 'close' : 'open';
    } else if (control instanceof HTMLAnchorElement && !control.target && !control.hasAttribute('download') &&
      !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      const destination = new URL(control.href);
      if (destination.origin === location.origin &&
          (destination.pathname !== location.pathname || destination.search !== location.search)) cue = 'page';
    }
    if (context?.state === 'running' || await unlock()) play(cue);
  }, true);
  function suspend() {
    if (context?.state === 'running') context.suspend().catch(() => {});
  }
  listen(document,'visibilitychange',()=>{ if (document.hidden) suspend(); });
  listen(window,'pagehide',suspend);

  return { play, close: () => context?.close().catch(() => {}) };
}
