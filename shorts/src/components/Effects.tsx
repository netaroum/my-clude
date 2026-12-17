import React from "react";
import { random, useCurrentFrame } from "remotion";
import { SAFE_CENTER } from "../layout";
import { power2Out, progress, tween } from "../easing";
import { sec } from "../timeline";

/** ギミック③：拡大ショックウェーブ円（scale 0.15→3.8, opacity 0.95→0） */
export const Shockwave: React.FC<{ at: number; color: string; size?: number }> = ({
  at,
  color,
  size = 420,
}) => {
  const frame = useCurrentFrame();
  const dur = sec(0.65);
  if (frame < at || frame > at + dur) return null;
  const scale = tween(frame, at, dur, 0.15, 3.8, power2Out);
  const opacity = tween(frame, at, dur, 0.95, 0, power2Out);
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE_CENTER.x - size / 2,
        top: SAFE_CENTER.y - size / 2,
        width: size,
        height: size,
        borderRadius: "50%",
        border: `18px solid ${color}`,
        boxShadow: `0 0 60px ${color}`,
        transform: `scale(${scale})`,
        opacity,
      }}
    />
  );
};

/** 16点コミック・スターバースト（拡大しながらゆっくり回転） */
export const Starburst: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const dur = sec(3.2);
  const scale = tween(frame, at, dur, 0.2, 1.05, power2Out);
  const rotation = tween(frame, at, dur, -18, 14, power2Out);
  const opacity = tween(frame, at, sec(0.4), 0, 0.92);
  const size = 1300;
  const points = Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 === 0 ? 50 : 34;
    const a = (Math.PI * 2 * i) / 32 - Math.PI / 2;
    return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
  }).join(" ");
  return (
    <svg
      viewBox="0 0 100 100"
      style={{
        position: "absolute",
        left: SAFE_CENTER.x - size / 2,
        top: SAFE_CENTER.y - size / 2,
        width: size,
        height: size,
        transform: `scale(${scale}) rotate(${rotation}deg)`,
        opacity,
      }}
    >
      <polygon points={points} fill="#fde047" stroke="#111" strokeWidth={0.8} />
    </svg>
  );
};

const CONFETTI_COLORS = ["#fde047", "#ff4d4d", "#22d3ee", "#a3e635", "#f472b6", "#ffffff"];

/** 20枚の紙吹雪を放射状に飛散（seed固定でどのフレームから再生しても同じ） */
export const Confetti: React.FC<{ at: number; count?: number }> = ({ at, count = 20 }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const t = (frame - at) / 30; // 経過秒
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * 2 * i) / count + random(`a${i}`) * 0.5;
        const speed = 900 + random(`s${i}`) * 700; // px/秒
        const x = SAFE_CENTER.x + Math.cos(angle) * speed * t * Math.exp(-t * 0.9);
        const y =
          SAFE_CENTER.y + Math.sin(angle) * speed * t * Math.exp(-t * 0.9) + 420 * t * t;
        const spin = (random(`r${i}`) - 0.5) * 1400 * t;
        const fade = 1 - progress(frame, at + sec(2.4), sec(1));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - 14,
              top: y - 22,
              width: 28,
              height: 44,
              borderRadius: 4,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              transform: `rotate(${spin}deg) rotateX(${spin * 1.3}deg)`,
              opacity: fade,
            }}
          />
        );
      })}
    </>
  );
};
