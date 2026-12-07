// Harbor Cup Soccer — the crowd and the whistle, synthesised.
//
// Every sound is built from WebAudio oscillators and filtered noise:
// no audio files, nothing fetched, nothing to fail offline. The
// context is created lazily on the first gesture and every call is
// guarded, so a headless run without audio simply stays silent.
export function makeAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || !master) return;
    try {
      const t0 = ctx.currentTime + when;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch {
      /* silent */
    }
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ctx || !master) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = filterFreq;
      f.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
    } catch {
      /* silent */
    }
  }

  function cheerSwell(dur) {
    if (!ctx || !master) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.min(1, i / (len * 0.08)) * (1 - i / len);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 900;
      f.Q.value = 0.5;
      const g = ctx.createGain();
      g.gain.value = 0.6;
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start();
    } catch {
      /* silent */
    }
  }

  return {
    ensure,
    kick() {
      tone(150, 0.09, 'sine', 0.5);
      noiseBurst(0.06, 0.35, 900);
    },
    save() {
      noiseBurst(0.12, 0.4, 500);
      tone(220, 0.1, 'triangle', 0.25);
    },
    bar() {
      tone(620, 0.16, 'square', 0.16);
      tone(415, 0.2, 'square', 0.14, 0.05);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.28, 'sine', 0.22);
      tone(2350, long ? 0.7 : 0.28, 'sine', 0.22, long ? 0.85 : 0.35);
      if (long) tone(2350, 0.9, 'sine', 0.22, 1.7);
    },
    cheer() {
      cheerSwell(1.4);
      tone(523, 0.25, 'triangle', 0.12, 0.05);
      tone(659, 0.25, 'triangle', 0.12, 0.12);
    },
  };
}
