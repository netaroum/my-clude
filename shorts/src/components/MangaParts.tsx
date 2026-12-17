import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { SAFE_CENTER } from "../layout";
import { backOut, progress, tween } from "../easing";
import { FONT_FAMILY } from "./Typography";

/** 本編の背景装飾：マンガの集中線＋網点（全面に広げる。ゆっくり動かして静止させない） */
export const MangaBackdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const rays = 48;
  const rot = frame * 0.12;
  return (
    <>
      <AbsoluteFill
        style={{
          opacity: 0.16,
          backgroundImage: "radial-gradient(circle, #ffffff 3.2px, transparent 3.6px)",
          backgroundSize: "26px 26px",
          backgroundPosition: `${frame * 0.6}px ${frame * 0.9}px`,
        }}
      />
      <svg
        width={2400}
        height={2400}
        viewBox="-100 -100 200 200"
        style={{
          position: "absolute",
          left: SAFE_CENTER.x - 1200,
          top: SAFE_CENTER.y - 1200,
          transform: `rotate(${rot}deg)`,
          opacity: 0.13,
        }}
      >
        {Array.from({ length: rays }, (_, i) => {
          const a = (Math.PI * 2 * i) / rays;
          const w = 0.035 + ((i * 7) % 5) * 0.012;
          const r0 = 22 + ((i * 13) % 9);
          return (
            <polygon
              key={i}
              fill="#ffffff"
              points={[
                `${Math.cos(a - w) * 140},${Math.sin(a - w) * 140}`,
                `${Math.cos(a) * r0},${Math.sin(a) * r0}`,
                `${Math.cos(a + w) * 140},${Math.sin(a + w) * 140}`,
              ].join(" ")}
            />
          );
        })}
      </svg>
    </>
  );
};

/** 出現アニメ（シーン内フレーム at から pop） */
const usePop = (at: number) => {
  const frame = useCurrentFrame();
  return {
    visible: frame >= at,
    scale: tween(frame, at, 10, 0.5, 1, backOut(2.2)),
    opacity: progress(frame, at, 3),
  };
};

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "6px solid #111",
  borderRadius: 26,
  boxShadow: "0 14px 0 #111, 0 30px 50px rgba(0,0,0,0.45)",
  fontFamily: FONT_FAMILY,
  color: "#111",
};

/** STEP1：入力フォームの図（タイピング演出） */
export const FormMock: React.FC<{ fields: { label: string; value: string }[]; at: readonly number[] }> = ({
  fields,
  at,
}) => {
  const frame = useCurrentFrame();
  const card = usePop(at[0]);
  if (!card.visible) return null;
  return (
    <div style={{ ...cardStyle, width: 720, padding: "34px 40px", transform: `scale(${card.scale})`, opacity: card.opacity }}>
      {fields.map((f, i) => {
        const start = at[Math.min(i + 1, at.length - 1)] - 6;
        const typed = Math.max(0, Math.floor((frame - start) / 1.5));
        const shown = [...f.value].slice(0, typed).join("");
        const caret = frame >= start && typed < [...f.value].length + 6 && frame % 10 < 6;
        return (
          <div key={i} style={{ marginBottom: i === fields.length - 1 ? 0 : 26 }}>
            <div style={{ fontSize: 34, fontWeight: 900, color: "#475569" }}>{f.label}</div>
            <div
              style={{
                marginTop: 8,
                height: 78,
                border: "4px solid #111",
                borderRadius: 14,
                padding: "0 20px",
                display: "flex",
                alignItems: "center",
                fontSize: 44,
                fontWeight: 900,
                background: frame >= start ? "#fef9c3" : "#f8fafc",
                whiteSpace: "nowrap",
                overflow: "hidden",
              }}
            >
              {shown}
              {caret && <span style={{ color: "#f97316" }}>|</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** コマの中身（オリジナルの簡易イラスト。STEP3で使用） */
const PanelArt: React.FC<{ index: number }> = ({ index }) => {
  const skins = "#ffe0c2";
  const face = (cx: number, cy: number, mood: "smile" | "wow") => (
    <g>
      <circle cx={cx} cy={cy} r={30} fill={skins} stroke="#111" strokeWidth={4} />
      <path d={`M${cx - 30} ${cy - 6} Q${cx} ${cy - 52} ${cx + 30} ${cy - 6}`} fill="#3f2a1d" stroke="#111" strokeWidth={4} />
      <circle cx={cx - 11} cy={cy + 2} r={4} fill="#111" />
      <circle cx={cx + 11} cy={cy + 2} r={4} fill="#111" />
      {mood === "smile" ? (
        <path d={`M${cx - 10} ${cy + 13} Q${cx} ${cy + 22} ${cx + 10} ${cy + 13}`} stroke="#111" strokeWidth={4} fill="none" />
      ) : (
        <ellipse cx={cx} cy={cy + 16} rx={6} ry={8} fill="#111" />
      )}
    </g>
  );
  const bread = (x: number, y: number, s = 1) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={44} ry={26} fill="#d97706" stroke="#111" strokeWidth={4} />
      <path d="M-24 -10 Q-18 4 -12 -10 M-4 -14 Q2 0 8 -14 M16 -10 Q22 4 28 -10" stroke="#fde68a" strokeWidth={4} fill="none" />
    </g>
  );
  const scenes = [
    // 1：お店の外観
    <g key="1">
      <rect x={70} y={60} width={160} height={110} fill="#fef3c7" stroke="#111" strokeWidth={4} />
      <path d="M58 62 L150 18 L242 62 Z" fill="#ef4444" stroke="#111" strokeWidth={4} />
      <rect x={130} y={110} width={40} height={60} fill="#92400e" stroke="#111" strokeWidth={4} />
      <rect x={84} y={84} width={36} height={30} fill="#bae6fd" stroke="#111" strokeWidth={3} />
      <rect x={180} y={84} width={36} height={30} fill="#bae6fd" stroke="#111" strokeWidth={3} />
    </g>,
    // 2：店主とパン
    <g key="2">
      {face(100, 92, "smile")}
      <rect x={70} y={124} width={60} height={50} rx={12} fill="#f8fafc" stroke="#111" strokeWidth={4} />
      {bread(200, 120)}
    </g>,
    // 3：お客さんが驚く
    <g key="3">
      {face(150, 100, "wow")}
      <text x={210} y={86} fontSize={52} fontWeight={900} fill="#ef4444" stroke="#111" strokeWidth={2}>
        ！
      </text>
      <path d="M60 40 L90 70 M240 40 L210 70 M50 140 L84 128 M250 140 L216 128" stroke="#111" strokeWidth={4} />
    </g>,
    // 4：笑顔で紙袋
    <g key="4">
      {face(110, 96, "smile")}
      <rect x={170} y={90} width={70} height={80} fill="#d6b48a" stroke="#111" strokeWidth={4} />
      {bread(205, 86, 0.6)}
    </g>,
  ];
  return <>{scenes[index % 4]}</>;
};

/**
 * 4コマの図。mode "layout"＝コマ割りとセリフだけ（STEP2）、"drawn"＝絵まで完成（STEP3）
 */
export const FourPanel: React.FC<{
  mode: "layout" | "drawn";
  bubbles: string[];
  at: readonly number[];
}> = ({ mode, bubbles, at }) => {
  const frame = useCurrentFrame();
  const W = 310;
  const H = 186;
  const bgColors = ["#fde68a", "#bfdbfe", "#fecdd3", "#bbf7d0"];
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `${W}px ${W}px`,
        gap: 18,
        padding: 18,
        background: "#111",
        borderRadius: 20,
        boxShadow: "0 30px 50px rgba(0,0,0,0.5)",
        opacity: progress(frame, at[0] - 4, 4),
      }}
    >
      {bubbles.slice(0, 4).map((b, i) => {
        const appear = at[i];
        const visible = frame >= appear;
        const scale = tween(frame, appear, 10, 0.4, 1, backOut(2.2));
        return (
          <div
            key={i}
            style={{
              position: "relative",
              width: W,
              height: H,
              background: mode === "drawn" && visible ? bgColors[i] : "#ffffff",
              border: mode === "layout" ? "4px dashed #94a3b8" : "4px solid #ffffff",
              borderRadius: 6,
              overflow: "hidden",
            }}
          >
            {visible && (
              <div style={{ position: "absolute", inset: 0, transform: `scale(${scale})`, opacity: progress(frame, appear, 3) }}>
                {mode === "drawn" && (
                  <svg viewBox="0 0 300 180" width={W} height={H} style={{ position: "absolute", inset: 0 }}>
                    <PanelArt index={i} />
                  </svg>
                )}
                {mode === "layout" && (
                  <div
                    style={{
                      position: "absolute",
                      left: 14,
                      bottom: 10,
                      fontFamily: FONT_FAMILY,
                      fontWeight: 900,
                      fontSize: 30,
                      color: "#94a3b8",
                    }}
                  >
                    {["起", "承", "転", "結"][i]}
                  </div>
                )}
                <div
                  style={{
                    position: "absolute",
                    right: 12,
                    top: 12,
                    maxWidth: W - 40,
                    background: "#fff",
                    border: "4px solid #111",
                    borderRadius: 28,
                    padding: "6px 16px",
                    fontFamily: FONT_FAMILY,
                    fontWeight: 900,
                    fontSize: 28,
                    color: "#111",
                    whiteSpace: "nowrap",
                  }}
                >
                  {b}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/** オプションのチップ（コマ数・トーン） */
export const Chips: React.FC<{ chips: string[]; at: readonly number[] }> = ({ chips, at }) => {
  const frame = useCurrentFrame();
  const colors = ["#fde047", "#67e8f9", "#f9a8d4", "#bef264", "#fdba74", "#c4b5fd", "#ffffff"];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 20, justifyContent: "center", width: 760 }}>
      {chips.map((c, i) => {
        const appearAt = at[Math.min(Math.floor((i * at.length) / chips.length), at.length - 1)] + (i % 2) * 4;
        if (frame < appearAt) return null;
        const scale = tween(frame, appearAt, 10, 0.4, 1, backOut(2.4));
        return (
          <div
            key={i}
            style={{
              ...cardStyle,
              background: colors[i % colors.length],
              borderRadius: 999,
              padding: "14px 34px",
              fontSize: 50,
              fontWeight: 900,
              transform: `scale(${scale}) rotate(${i % 2 === 0 ? -3 : 3}deg)`,
              boxShadow: "0 10px 0 #111",
            }}
          >
            {c}
          </div>
        );
      })}
    </div>
  );
};

/** CTA の下向き矢印（関連動画リンクの方向を示す装飾。安全エリア内で弾ませる） */
export const DownArrow: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  if (frame < at) return null;
  const y = Math.abs(Math.sin(((frame - at) / 30) * Math.PI * 2.2)) * 34;
  return (
    <svg width={170} height={190} viewBox="0 0 100 110" style={{ transform: `translateY(${y}px)`, opacity: progress(frame, at, 4) }}>
      <path d="M30 0 H70 V52 H96 L50 106 L4 52 H30 Z" fill="#fde047" stroke="#111" strokeWidth={7} strokeLinejoin="round" />
    </svg>
  );
};
