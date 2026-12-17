import { interpolate } from "remotion";

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** GSAP back.out(s) と同じ曲線 */
export const backOut =
  (s = 1.70158) =>
  (t: number) => {
    const p = clamp01(t) - 1;
    return p * p * ((s + 1) * p + s) + 1;
  };

/** GSAP power2.out */
export const power2Out = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

/** frame が [start, start+duration] のどこにいるか 0〜1 で返す */
export const progress = (frame: number, start: number, duration: number) =>
  interpolate(frame, [start, start + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** 開始値→終了値をイージング付きで補間（シーク安全：frameだけで決まる） */
export const tween = (
  frame: number,
  start: number,
  duration: number,
  from: number,
  to: number,
  ease: (t: number) => number = (t) => t,
) => from + (to - from) * ease(progress(frame, start, duration));
