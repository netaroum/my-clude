import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { TOTAL_FRAMES } from "../timeline";
import { tween } from "../easing";

/** ギミック①：3D斜めスクロールカード壁（全面に広げる背景装飾） */

const COLUMN_MOTION = [
  { from: 140, to: -540 },
  { from: -540, to: 140 }, // 中央列だけ逆方向
  { from: 80, to: -600 },
];

// 画像が無いときの仮カード（自分の過去ショートのサムネに差し替える想定）
const PLACEHOLDERS = [
  { label: "AI編集", c1: "#f43f5e", c2: "#7c3aed" },
  { label: "9割", c1: "#facc15", c2: "#ea580c" },
  { label: "1分で", c1: "#22d3ee", c2: "#2563eb" },
  { label: "伸びる", c1: "#a3e635", c2: "#0d9488" },
  { label: "裏ワザ", c1: "#fb7185", c2: "#be185d" },
  { label: "量産", c1: "#c084fc", c2: "#4338ca" },
  { label: "自動化", c1: "#fbbf24", c2: "#b91c1c" },
  { label: "3法則", c1: "#34d399", c2: "#1d4ed8" },
  { label: "保存版", c1: "#60a5fa", c2: "#6d28d9" },
];

type Props = {
  /** public/ 以下の画像パス（例: "cards/card_01.jpg"）。空なら仮カード */
  images?: string[];
  /** 仮カードに書く文字（テーマに合わせて差し替え）。空なら既定の文字 */
  labels?: string[];
};

const Card: React.FC<{ index: number; images: string[]; labels: string[] }> = ({
  index,
  images,
  labels,
}) => {
  const style: React.CSSProperties = {
    width: 265,
    height: 470,
    borderRadius: 22,
    overflow: "hidden",
    border: "4px solid rgba(255,255,255,0.22)",
    boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
    flexShrink: 0,
  };
  if (images.length > 0) {
    return (
      <div style={style}>
        <Img
          src={staticFile(images[index % images.length])}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    );
  }
  const p = PLACEHOLDERS[index % PLACEHOLDERS.length];
  const label = labels.length > 0 ? labels[index % labels.length] : p.label;
  return (
    <div
      style={{
        ...style,
        background: `linear-gradient(160deg, ${p.c1}, ${p.c2})`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 64,
        fontWeight: 900,
        color: "#fff",
        WebkitTextStroke: "8px #111",
        paintOrder: "stroke fill",
      }}
    >
      {label}
    </div>
  );
};

export const CardWall: React.FC<Props> = ({ images = [], labels = [] }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        inset: -240,
        perspective: 1100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        opacity: 0.42,
      }}
    >
      <div
        style={{
          display: "flex",
          gap: 32,
          transform: "rotateX(18deg) rotateY(-12deg) rotateZ(-8deg) scale(1.1)",
        }}
      >
        {COLUMN_MOTION.map((m, col) => (
          <div
            key={col}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 32,
              transform: `translateY(${tween(frame, 0, TOTAL_FRAMES, m.from, m.to)}px)`,
            }}
          >
            {Array.from({ length: 6 }, (_, row) => (
              <Card key={row} index={col * 6 + row + col} images={images} labels={labels} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
