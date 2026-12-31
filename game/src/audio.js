// Every sound in the game, synthesised with WebAudio: the low rumble of a
// stone on pebbled ice, the granite clack of a take-out, brush noise while
// sweeping, UI clicks and a small chime when an end is won. No audio files.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let rumble = null;   // { source, gain, filter }
  let brush = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    return true;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Slightly brown noise: softer than white, closer to ice and brushes.
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    return buffer;
  }

  function startLoop(kind) {
    if (!ensure()) return null;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = kind === 'rumble' ? 'lowpass' : 'bandpass';
    filter.frequency.value = kind === 'rumble' ? 220 : 2600;
    filter.Q.value = kind === 'rumble' ? 0.6 : 0.8;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { source, gain, filter };
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },

    // Stone rumble follows the fastest stone on the sheet.
    setRumble(speed) {
      if (!rumble) {
        if (speed <= 0.05) return;
        rumble = startLoop('rumble');
        if (!rumble) return;
      }
      const t = ctx.currentTime;
      const level = Math.min(0.5, speed * 0.16);
      rumble.gain.gain.setTargetAtTime(level, t, 0.08);
      rumble.filter.frequency.setTargetAtTime(140 + speed * 130, t, 0.1);
    },

    // Brush noise while the sweepers work, scrubbing in pulses.
    setBrush(active, intensity) {
      if (!brush) {
        if (!active) return;
        brush = startLoop('brush');
        if (!brush) return;
      }
      const t = ctx.currentTime;
      const pulse = active ? 0.10 + 0.07 * Math.sin(t * 22) * intensity : 0;
      brush.gain.gain.setTargetAtTime(Math.max(0, pulse), t, 0.03);
    },

    clack(strength) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      // Granite on granite: a short bright knock with a woody body.
      for (const [freq, gain, decay] of [[2100, 0.5, 0.05], [840, 0.35, 0.09], [340, 0.25, 0.13]]) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq * (0.94 + Math.random() * 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(gain * strength, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + decay);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + decay + 0.02);
      }
    },

    click() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 660;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.09);
    },

    release() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.10, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.18);
    },

    chime(good) {
      if (!ensure()) return;
      const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
      notes.forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.13;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + 0.6);
      });
    },
  };
}
