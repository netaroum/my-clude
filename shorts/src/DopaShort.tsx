import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import mangaPr from "../scripts/props/manga-pr.json";
import { SAFE } from "./layout";
import { NARRATION_ANCHORS, type NarrationLine } from "./narration";
import { bgmVolume, type NarrationInfo } from "./bgm";
import { TOTAL_FRAMES as OPENING_FRAMES, sec } from "./timeline";
import { BODY_BOUNCES, BODY_FRAMES, BODY_SCENES, BODY_SFX, EV, sceneStart, type BodySceneId } from "./body";
import { DopaOpening, KineticLine, SafeStage, defaultProps as openingDefaults, type DopaOpeningProps } from "./DopaOpening";
import { Background } from "./components/Background";
import { Confetti, Shockwave } from "./components/Effects";
import { Chips, DownArrow, FormMock, FourPanel, MangaBackdrop } from "./components/MangaParts";
import { Mascot } from "./components/Mascot";
import { SafeAreaOverlay } from "./components/SafeAreaOverlay";
import { PillBadge, PopIn } from "./components/Typography";

/** 本編の台本（テロップ文言）。[ ] は最強ワード */
export type BodyScript = {
  intro: string[];
  steps: [StepScript, StepScript, StepScript];
  form: { label: string; value: string }[];
  bubbles: [string, string, string, string];
  options: { lines: string[]; chips: string[] };
  cta: string[];
};
type StepScript = { label: string; lines: string[] };

export type DopaShortProps = DopaOpeningProps & {
  body: BodyScript;
  /** ナレーション（npm run narration で public/<narrationDir>/00.wav… を生成） */
  narration: NarrationLine[];
  /** 空ならナレーションなし */
  narrationDir: string;
  /** public/ 以下のBGMファイル（npm run bgm で生成）。空ならBGMなし */
  bgm: string;
  /** 書き出し時に manifest.json から自動で入る（手で書かない） */
  narrationInfo: NarrationInfo | null;
};

/** ナレーションがあるときの効果音の音量倍率 */
const SFX_GAIN_WITH_VOICE = 0.45;

export const SHORT_FRAMES = OPENING_FRAMES + BODY_FRAMES;

/** 既定の台本は scripts/props/manga-pr.json（別テーマは同じ形のJSONを --props で渡す） */
export const shortDefaults: DopaShortProps = {
  ...openingDefaults,
  bgm: "bgm/dopa-pop.wav",
  narrationInfo: null,
  ...(mangaPr as Pick<DopaShortProps, "script" | "body" | "cardLabels" | "narration" | "narrationDir">),
};

/** シーン内の配置（すべて中央安全エリア内。ミニキャラ領域 y>=1080 の手前で止める） */
const ZONE = {
  label: { ...SAFE, top: 210, bottom: 300 },
  lines: { ...SAFE, top: 300, bottom: 600 },
  visual: { ...SAFE, top: 630, bottom: 1060 },
};

const Stage: React.FC<{ box: typeof ZONE.label; children: React.ReactNode; align?: "center" | "flex-start" }> = ({
  box,
  children,
  align = "center",
}) => (
  <div
    style={{
      position: "absolute",
      left: box.left,
      top: box.top,
      width: box.right - box.left,
      height: box.bottom - box.top,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: align,
    }}
  >
    {children}
  </div>
);

const Lines: React.FC<{ lines: string[]; base?: number }> = ({ lines, base = 112 }) => (
  <PopIn at={EV.lines} mode="slam">
    {lines.map((l, i) => (
      <KineticLine key={i} line={l} base={base} />
    ))}
  </PopIn>
);

const stepColor = ["#f97316", "#0ea5e9", "#e11d48"];

const Scene: React.FC<{ id: BodySceneId; body: BodyScript }> = ({ id, body }) => {
  switch (id) {
    case "intro":
      return (
        <SafeStage>
          <Lines lines={body.intro} base={128} />
        </SafeStage>
      );
    case "step1":
    case "step2":
    case "step3": {
      const n = id === "step1" ? 0 : id === "step2" ? 1 : 2;
      const step = body.steps[n];
      return (
        <>
          <Stage box={ZONE.label}>
            <PopIn at={EV.label} rotate={-3}>
              <PillBadge text={step.label} bg={stepColor[n]} size={64} />
            </PopIn>
          </Stage>
          <Stage box={ZONE.lines}>
            <Lines lines={step.lines} base={90} />
          </Stage>
          <Stage box={ZONE.visual} align="flex-start">
            {n === 0 && <FormMock fields={body.form} at={EV.items} />}
            {n === 1 && <FourPanel mode="layout" bubbles={body.bubbles} at={EV.items} />}
            {n === 2 && <FourPanel mode="drawn" bubbles={body.bubbles} at={EV.items} />}
          </Stage>
        </>
      );
    }
    case "options":
      return (
        <>
          <Stage box={{ ...SAFE, top: 260, bottom: 560 }}>
            <Lines lines={body.options.lines} base={104} />
          </Stage>
          <Stage box={ZONE.visual}>
            <Chips chips={body.options.chips} at={EV.items} />
          </Stage>
        </>
      );
    case "cta":
      return (
        <>
          <Stage box={{ ...SAFE, top: 300, bottom: 760 }}>
            <Lines lines={body.cta} base={120} />
          </Stage>
          <Stage box={{ ...SAFE, top: 790, bottom: 1040 }}>
            <DownArrow at={EV.items[0]} />
          </Stage>
          <Confetti at={EV.lines} />
        </>
      );
  }
};

/** 本編（冒頭の後ろに続く部分） */
const Body: React.FC<{ body: BodyScript; withSfx: boolean; sfxGain: number }> = ({ body, withSfx, sfxGain }) => {
  const bgList = BODY_SCENES.map((s) => ({ from: sceneStart(s.id), top: s.top, bottom: s.bottom }));
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Background list={bgList} />
      <MangaBackdrop />
      <AbsoluteFill
        style={{ background: "radial-gradient(ellipse at 43% 40%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 80%)" }}
      />
      {BODY_SCENES.map((s) => (
        <Sequence key={s.id} from={sceneStart(s.id)} durationInFrames={s.duration} layout="none">
          <Shockwave at={0} color={s.id === "cta" ? "#fde047" : "#ffffff"} />
          <Scene id={s.id} body={body} />
        </Sequence>
      ))}
      <Mascot enterAt={-30} bounceAt={BODY_BOUNCES} jumpFrom={sceneStart("cta") + EV.lines} />
      {withSfx &&
        BODY_SFX.map((cue, i) => (
          <Sequence key={i} from={cue.at} durationInFrames={sec(1.2)}>
            <Audio src={staticFile(`sfx/${cue.file}`)} volume={cue.volume * sfxGain} />
          </Sequence>
        ))}
    </AbsoluteFill>
  );
};

/** 冒頭10.8秒＋本編 = 1本のショート動画 */
export const DopaShort: React.FC<DopaShortProps> = (props) => {
  const voice = props.narrationDir !== "" && props.narration.length > 0;
  const sfxGain = props.sfxGain * (voice ? SFX_GAIN_WITH_VOICE : 1);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Sequence durationInFrames={OPENING_FRAMES}>
        <DopaOpening {...props} sfxGain={sfxGain} showSafeArea={false} />
      </Sequence>
      <Sequence from={OPENING_FRAMES} durationInFrames={BODY_FRAMES}>
        <Body body={props.body} withSfx={props.withSfx} sfxGain={sfxGain} />
      </Sequence>
      {/* ナレーション：見出しと同じアンカーから開始 */}
      {voice &&
        props.narration.map((line, i) => (
          <Sequence key={i} from={NARRATION_ANCHORS[line.anchor]} layout="none">
            <Audio src={staticFile(`${props.narrationDir}/${String(i).padStart(2, "0")}.wav`)} />
          </Sequence>
        ))}
      {/* BGM：ナレーション中は自動で下げる */}
      {props.bgm !== "" && (
        <Audio
          src={staticFile(props.bgm)}
          volume={(f) => bgmVolume(f, voice ? props.narration : [], voice ? props.narrationInfo : null)}
        />
      )}
      {props.showSafeArea && <SafeAreaOverlay />}
    </AbsoluteFill>
  );
};
