import { useEffect, useState } from "react";

/**
 * Returns `bars` loudness values (0–1) for a live audio stream, so the call
 * screen can move with real voice. Returns flat bars when there is no audio.
 */
export function useAudioLevel(stream: MediaStream | null, bars: number): number[] {
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: bars }, () => 0.08));

  useEffect(() => {
    if (!stream || stream.getAudioTracks().length === 0) {
      setLevels(Array.from({ length: bars }, () => 0.08));
      return;
    }
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    const context: AudioContext = new AudioContextClass();
    void context.resume().catch(() => undefined);
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const step = Math.max(1, Math.floor(data.length / bars));

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 60) return; // about 16 updates a second is plenty for bars
      last = now;
      analyser.getByteFrequencyData(data);
      setLevels(Array.from({ length: bars }, (_, index) => {
        let sum = 0;
        for (let offset = 0; offset < step; offset++) sum += data[index * step + offset] ?? 0;
        return Math.min(1, Math.max(0.08, sum / step / 170));
      }));
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      analyser.disconnect();
      void context.close();
    };
  }, [stream, bars]);

  return levels;
}
