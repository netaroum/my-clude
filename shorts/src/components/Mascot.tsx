import React from "react";
import { useCurrentFrame } from "remotion";
import { MASCOT_HEIGHT, MASCOT_ZONE } from "../layout";
import { backOut, tween } from "../easing";

/**
 * ギミック④：左下ミニキャラ（オリジナルのミニロボット）
 * 左下安全域に収まる高さで配置し、bounceAt のフレームで y:-24px だけ跳ねる。
 */
export const Mascot: React.FC<{
  enterAt: number;
  bounceAt?: readonly number[];
  jumpFrom?: number;
}> = ({ enterAt, bounceAt = [], jumpFrom }) => {
  const frame = useCurrentFrame();
  if (frame < enterAt) return null;

  const width = MASCOT_HEIGHT * 0.82;
  const slideX = tween(frame, enterAt, 12, -width - 60, 0, backOut(1.8));

  // 強調バウンス（各キューから8フレームで -24px → 0）
  let y = 0;
  for (const b of bounceAt) {
    if (frame >= b && frame < b + 8) y = -24 * Math.sin(((frame - b) / 8) * Math.PI);
  }
  // 喜びジャンプ（jumpFrom 以降、0.5秒周期）
  if (jumpFrom !== undefined && frame >= jumpFrom) {
    const t = ((frame - jumpFrom) % 15) / 15;
    y = -60 * Math.sin(t * Math.PI);
  }
  const blink = frame % 48 < 3;

  return (
    <div
      style={{
        position: "absolute",
        left: MASCOT_ZONE.left + 10,
        top: MASCOT_ZONE.bottom - MASCOT_HEIGHT,
        width,
        height: MASCOT_HEIGHT,
        transform: `translate(${slideX}px, ${y}px)`,
        filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.45))",
      }}
    >
      <svg viewBox="0 0 82 100" width="100%" height="100%">
        {/* アンテナ */}
        <line x1="41" y1="14" x2="41" y2="4" stroke="#111" strokeWidth="3" />
        <circle cx="41" cy="5" r="4.5" fill="#ff4d4d" stroke="#111" strokeWidth="2" />
        {/* 頭 */}
        <rect x="10" y="14" width="62" height="44" rx="14" fill="#e0f2fe" stroke="#111" strokeWidth="3" />
        <rect x="17" y="22" width="48" height="27" rx="9" fill="#0f172a" />
        {blink ? (
          <>
            <line x1="26" y1="35" x2="34" y2="35" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round" />
            <line x1="48" y1="35" x2="56" y2="35" stroke="#22d3ee" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="30" cy="35" r="5" fill="#22d3ee" />
            <circle cx="52" cy="35" r="5" fill="#22d3ee" />
          </>
        )}
        <path d="M34 43 Q41 47 48 43" stroke="#22d3ee" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* 体 */}
        <rect x="18" y="60" width="46" height="28" rx="10" fill="#fde047" stroke="#111" strokeWidth="3" />
        <circle cx="41" cy="74" r="6" fill="#ff4d4d" stroke="#111" strokeWidth="2" />
        {/* 腕 */}
        <rect x="5" y="63" width="11" height="20" rx="5" fill="#e0f2fe" stroke="#111" strokeWidth="2.5" />
        <rect x="66" y="63" width="11" height="20" rx="5" fill="#e0f2fe" stroke="#111" strokeWidth="2.5" />
        {/* 足 */}
        <rect x="24" y="88" width="12" height="10" rx="3" fill="#334155" stroke="#111" strokeWidth="2.5" />
        <rect x="46" y="88" width="12" height="10" rx="3" fill="#334155" stroke="#111" strokeWidth="2.5" />
      </svg>
    </div>
  );
};
