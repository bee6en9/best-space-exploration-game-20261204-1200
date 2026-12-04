// Sound, synthesized live with WebAudio — no audio files, no network.
// A soft scan blip, a two-note discovery chime, a low fuel warning and a
// short thrust hiss built from filtered noise. Everything is created on
// first user gesture (browsers block audio before that) and every call is
// safe to make before the context exists.
export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;

  function ensure() {
    if (ctx !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!ensure()) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    scan() { tone(880, 0.18, 'sine', 0.5); tone(1320, 0.24, 'sine', 0.3, 0.07); },
    discover() {
      tone(523, 0.22, 'triangle', 0.6);
      tone(784, 0.3, 'triangle', 0.55, 0.09);
      tone(1046, 0.4, 'sine', 0.4, 0.18);
    },
    warn() { tone(196, 0.3, 'sawtooth', 0.25); tone(196, 0.3, 'sawtooth', 0.25, 0.35); },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.35, 'triangle', 0.5, i * 0.12));
    },
    lose() { tone(220, 0.7, 'sine', 0.4); tone(165, 0.9, 'sine', 0.35, 0.25); },
    thrustStart() {
      if (!ensure() || thrustNodes !== null) return;
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.0;
      gain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.08);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
      thrustNodes = { source, gain };
    },
    thrustStop() {
      if (!thrustNodes) return;
      const nodes = thrustNodes;
      thrustNodes = null;
      nodes.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.12);
      window.setTimeout(() => { try { nodes.source.stop(); } catch { /* already stopped */ } }, 200);
    },
  };
}
