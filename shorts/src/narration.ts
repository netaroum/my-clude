import { BADGE_AT, BEAT, TOTAL_FRAMES as OPENING_FRAMES } from "./timeline";
import { BODY_FRAMES, BODY_SCENES, EV, sceneStart } from "./body";

/**
 * ナレーションの開始位置（DopaShort 全体のフレーム）。
 * 台本JSONの narration[].anchor にこの名前を書く。映像の見出しと同じ定数から計算するので、声と文字の出だしが揃う。
 */
export const NARRATION_ANCHORS: Record<string, number> = {
  hook: BEAT.hook.from + 2,
  crisis: BEAT.crisis.from,
  badge1: BADGE_AT[0],
  badge2: BADGE_AT[1],
  badge3: BADGE_AT[2],
  hero: BEAT.hero.from + 3,
  ...Object.fromEntries(
    BODY_SCENES.map((s) => [s.id, OPENING_FRAMES + sceneStart(s.id) + EV.label]),
  ),
};

export const NARRATION_END = OPENING_FRAMES + BODY_FRAMES;

export type NarrationLine = { anchor: string; text: string };
