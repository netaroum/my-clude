import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BACKGROUNDS } from "../timeline";
import { progress } from "../easing";

/** ギミック③：背景グラデーションの大胆転換（4フレームの瞬時クロスフェード） */
type Bg = { from: number; top: string; bottom: string };

export const Background: React.FC<{ list?: readonly Bg[] }> = ({ list = BACKGROUNDS }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {list.map((bg, i) => {
        if (frame < bg.from) return null;
        const opacity = i === 0 ? 1 : progress(frame, bg.from, 4);
        return (
          <AbsoluteFill
            key={i}
            style={{
              opacity,
              background: `linear-gradient(180deg, ${bg.top} 0%, ${bg.bottom} 100%)`,
            }}
          />
        );
      })}
    </>
  );
};
