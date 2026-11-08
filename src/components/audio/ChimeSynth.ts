// Synthesized ambient chime using Web Audio API (no external asset dependencies)

let audioCtx: AudioContext | null = null;

export const playMysticChime = () => {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }

    const now = audioCtx.currentTime;

    // Resonant harmonic frequencies (mysterious, solemn, imperial chord)
    // D3, A3, D4, F#4, A4
    const freqs = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33];

    freqs.forEach((freq, idx) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq + (Math.random() * 0.8 - 0.4), now);

      const peakGain = 0.04 / (idx + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.00001, now + 3.2 + idx * 0.4);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + 4.0);
    });
  } catch {
    // Graceful fallback if audio context is blocked
  }
};
