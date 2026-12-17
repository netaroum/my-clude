import React from "react";
import { Composition } from "remotion";
import { CANVAS } from "./layout";
import { TOTAL_FRAMES } from "./timeline";
import { DopaOpening, defaultProps } from "./DopaOpening";
import { DopaShort, SHORT_FRAMES, shortDefaults, type DopaShortProps } from "./DopaShort";
import { withNarrationInfo } from "./bgm";

export const Root: React.FC = () => (
  <>
    {/* 冒頭10.8秒だけ */}
    <Composition
      id="DopaOpening"
      component={DopaOpening}
      durationInFrames={TOTAL_FRAMES}
      fps={CANVAS.fps}
      width={CANVAS.width}
      height={CANVAS.height}
      defaultProps={defaultProps}
    />
    {/* 冒頭＋本編の1本 */}
    <Composition
      id="DopaShort"
      component={DopaShort}
      durationInFrames={SHORT_FRAMES}
      fps={CANVAS.fps}
      width={CANVAS.width}
      height={CANVAS.height}
      defaultProps={shortDefaults}
      calculateMetadata={withNarrationInfo<DopaShortProps>()}
    />
  </>
);
