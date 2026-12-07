// Small sounds, synthesised with WebAudio so the game ships no audio
// files: a thump for a kick, a two-tone whistle for kick-off and full
// time, and a swell of crowd noise for a goal. Everything is guarded:
// with no audio device, or before the first gesture, the game simply
// plays silent.

export function createSound() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, when = 0) {
    const audio = ensure();
    if (!audio) return;
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(gainValue, audio.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + when + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(audio.currentTime + when);
      oscillator.stop(audio.currentTime + when + seconds);
    } catch {
      // A sound that cannot play is never worth breaking the game over.
    }
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.09, 'sine', 0.25);
    },
    whistle() {
      tone(2350, 0.28, 'square', 0.08);
      tone(2350, 0.45, 'square', 0.08, 0.34);
    },
    cheer() {
      const audio = ensure();
      if (!audio) return;
      try {
        const length = Math.floor(audio.sampleRate * 1.4);
        const buffer = audio.createBuffer(1, length, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / length) * 0.22;
        }
        const source = audio.createBufferSource();
        source.buffer = buffer;
        const filter = audio.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        source.connect(filter);
        filter.connect(audio.destination);
        source.start();
      } catch {
        // Silence is fine.
      }
    },
  };
}
