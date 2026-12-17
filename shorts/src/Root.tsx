import React from "react";
import { Composition } from "remotion";
import { CANVAS } from "./layout";
import { TOTAL_FRAMES } from "./timeline";
import { DopaOpening, defaultProps } from "./DopaOpening";

export const Root: React.FC = () => (
  <Composition
    id="DopaOpening"
    component={DopaOpening}
    durationInFrames={TOTAL_FRAMES}
    fps={CANVAS.fps}
    width={CANVAS.width}
    height={CANVAS.height}
    defaultProps={defaultProps}
  />
);
