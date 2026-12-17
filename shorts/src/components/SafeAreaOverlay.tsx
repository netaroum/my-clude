import React from "react";
import { AbsoluteFill } from "remotion";
import {
  BOTTOM_UI_BAND,
  CANVAS,
  MASCOT_ZONE,
  RIGHT_UI_BAND,
  SAFE,
  THUMB_SAFE,
  TOP_CROP_BAND,
} from "../layout";

/** 検証用オーバーレイ（showSafeArea=true のときだけ表示。本番書き出しでは出ない） */
export const SafeAreaOverlay: React.FC = () => {
  const band = (s: React.CSSProperties, label: string) => (
    <div
      style={{
        position: "absolute",
        background: "rgba(255,0,60,0.28)",
        color: "#fff",
        fontSize: 26,
        fontFamily: "sans-serif",
        padding: 8,
        ...s,
      }}
    >
      {label}
    </div>
  );
  const box = (r: { left: number; right: number; top: number; bottom: number }, color: string) => (
    <div
      style={{
        position: "absolute",
        left: r.left,
        top: r.top,
        width: r.right - r.left,
        height: r.bottom - r.top,
        border: `4px dashed ${color}`,
      }}
    />
  );
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {band({ left: 0, top: TOP_CROP_BAND.top, width: CANVAS.width, height: TOP_CROP_BAND.bottom }, "上部クロップ帯")}
      {band(
        {
          left: RIGHT_UI_BAND.left,
          top: RIGHT_UI_BAND.top,
          width: CANVAS.width - RIGHT_UI_BAND.left,
          height: BOTTOM_UI_BAND.top - RIGHT_UI_BAND.top,
        },
        "右UI",
      )}
      {band(
        { left: 0, top: BOTTOM_UI_BAND.top, width: CANVAS.width, height: CANVAS.height - BOTTOM_UI_BAND.top },
        "下部UI帯",
      )}
      {box(SAFE, "#00ff88")}
      {box(THUMB_SAFE, "#ffe600")}
      {box(MASCOT_ZONE, "#38bdf8")}
    </AbsoluteFill>
  );
};
