// Synthesized Web Audio API SFX Engine (Zero external audio dependencies)
const SoundFX = (() => {
  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem("tdd_muted") === "true";
  } catch (_) {
    muted = false;
  }

  function getContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    getContext();
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem("tdd_muted", String(muted));
    } catch (_) {}
    return muted;
  }

  function playTone(freq, endFreq, duration, type = "sine", gainVal = 0.18, delay = 0) {
    if (muted) return;
    const ac = getContext();
    if (!ac) return;

    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playCoin() {
    playTone(987.77, 987.77, 0.07, "sine", 0.16, 0);
    playTone(1318.51, 1318.51, 0.16, "triangle", 0.18, 0.055);
  }

  function playPizza() {
    // Cheerful 3-note delivery chime
    playTone(523.25, 523.25, 0.1, "triangle", 0.18, 0);
    playTone(659.25, 659.25, 0.1, "triangle", 0.18, 0.07);
    playTone(783.99, 1046.5, 0.22, "sine", 0.2, 0.14);
  }

  function playBoost() {
    // Energetic +10s stopwatch boost
    playTone(440, 880, 0.16, "sine", 0.18, 0);
    playTone(880, 1320, 0.2, "triangle", 0.18, 0.1);
  }

  function playSwoosh() {
    if (muted) return;
    const ac = getContext();
    if (!ac) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  function playCrash() {
    if (muted) return;
    const ac = getContext();
    if (!ac) return;

    // Low impact thud
    playTone(150, 38, 0.32, "sawtooth", 0.28, 0);
    playTone(95, 32, 0.36, "triangle", 0.3, 0);

    // Filtered noise burst for crunch
    const bufferSize = Math.floor(ac.sampleRate * 0.22);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ac.createBufferSource();
    noise.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(700, ac.currentTime);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.24, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.22);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start();
  }

  function playClick() {
    playTone(620, 480, 0.05, "sine", 0.1, 0);
  }

  function playPowerup() {
    playTone(587.33, 880, 0.12, "sine", 0.16, 0);
    playTone(880, 1174.66, 0.18, "triangle", 0.18, 0.08);
  }

  function playShieldBreak() {
    playTone(720, 180, 0.22, "sawtooth", 0.2, 0);
    playTone(480, 120, 0.24, "triangle", 0.22, 0.04);
  }

  function playHonk() {
    // Crisp dual-tone Indian auto/bus horn
    playTone(392, 385, 0.09, "sawtooth", 0.075, 0);
    playTone(494, 488, 0.09, "triangle", 0.075, 0);
  }

  return {
    unlock,
    isMuted,
    toggleMute,
    playCoin,
    playPizza,
    playBoost,
    playSwoosh,
    playCrash,
    playClick,
    playPowerup,
    playShieldBreak,
    playHonk
  };
})();
