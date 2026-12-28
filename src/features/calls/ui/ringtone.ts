export type RingKind = "incoming" | "outgoing";

/**
 * Plays a ringing tone generated in the browser (no audio file needed).
 * "incoming" is a double ring for someone calling you; "outgoing" is the
 * ringback you hear while the other person's phone rings.
 * Returns a stop function. Browsers may block sound until the user has
 * interacted with the page; the vibration pattern still plays on phones.
 */
export function startRingtone(kind: RingKind): () => void {
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  let context: AudioContext | null = null;
  try {
    context = AudioContextClass ? new AudioContextClass() : null;
  } catch {
    context = null;
  }

  let stopped = false;
  let timer = 0;
  let vibrateTimer = 0;

  const tone = (ctx: AudioContext, frequency: number, start: number, length: number) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + start;
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.03);
    gain.gain.setValueAtTime(0.16, t + length - 0.06);
    gain.gain.linearRampToValueAtTime(0, t + length);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(t);
    oscillator.stop(t + length + 0.05);
  };

  const cycle = () => {
    if (stopped || !context) return;
    if (kind === "incoming") {
      // Two short bursts, then a pause: the familiar ring
      tone(context, 440, 0, 0.45);
      tone(context, 480, 0, 0.45);
      tone(context, 440, 0.6, 0.45);
      tone(context, 480, 0.6, 0.45);
      timer = window.setTimeout(cycle, 3000);
    } else {
      // Ringback: one long tone, then silence while the other phone rings
      tone(context, 440, 0, 1.2);
      tone(context, 480, 0, 1.2);
      timer = window.setTimeout(cycle, 4200);
    }
  };

  if (context) void context.resume().catch(() => undefined);
  cycle();

  if (kind === "incoming" && "vibrate" in navigator) {
    navigator.vibrate([400, 250, 400, 2000]);
    vibrateTimer = window.setInterval(() => navigator.vibrate([400, 250, 400, 2000]), 3000);
  }

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.clearInterval(vibrateTimer);
    if (context) void context.close().catch(() => undefined);
  };
}
