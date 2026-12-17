import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import "@fontsource/noto-sans-jp/900.css";
import { SAFE, SAFE_WIDTH, THUMB_SAFE, fitFontSize, textUnits, type Box } from "./layout";
import { BADGE_AT, BEAT, SFX_CUES, sec } from "./timeline";
import { Background } from "./components/Background";
import { CardWall } from "./components/CardWall";
import { Confetti, Shockwave, Starburst } from "./components/Effects";
import { Mascot } from "./components/Mascot";
import { SafeAreaOverlay } from "./components/SafeAreaOverlay";
import { FONT_FAMILY, PillBadge, PopIn, dopaText } from "./components/Typography";

/**
 * 台本（テロップ文言）。[ ] で囲んだ語が「最強ワード」→ 1.4倍＋色変えで巨大化（ギミック②）。
 * 別テーマを量産するときは、この props だけを差し替える。
 */
export type OpeningScript = {
  hook: string[];
  crisis: string[];
  badges: [string, string, string];
  heroBadge: string;
  heroTitle: string;
  heroSub: string;
};

export type DopaOpeningProps = {
  script: OpeningScript;
  /** public/ 以下のカード壁用画像。空なら仮カード */
  cardImages: string[];
  /** 画像が無いときの仮カードに書く文字（テーマのキーワード） */
  cardLabels: string[];
  /** 効果音を入れるか（public/sfx/pop.wav, whoosh.wav が必要） */
  withSfx: boolean;
  /** 効果音の音量倍率（ナレーションがあるときは下げて声を聞きやすくする） */
  sfxGain: number;
  /** 検証用：安全エリアと危険帯を重ねて表示 */
  showSafeArea: boolean;
};

export const defaultProps: DopaOpeningProps = {
  script: {
    hook: ["ショート動画を、", "[AI]でつくる！"],
    crisis: ["でも…", "[9割]が", "失敗しています！"],
    badges: ["① レイアウト！", "② 文字！", "③ そしてドパ演出！"],
    heroBadge: "Claude Codeだけで動画編集",
    heroTitle: "ショート動画編",
    heroSub: "スタートです！",
  },
  cardImages: [],
  cardLabels: [],
  withSfx: true,
  sfxGain: 1,
  showSafeArea: false,
};

const ACCENT_SCALE = 1.4;

/** "[9割]が" → セグメントに分解 */
const parse = (line: string) =>
  line
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map((s) => (s.startsWith("[") ? { text: s.slice(1, -1), accent: true } : { text: s, accent: false }));

/** 強調語の拡大分も含めて、1行が安全エリア幅に収まるサイズで描画する */
export const KineticLine: React.FC<{
  line: string;
  base: number;
  color?: string;
  accentColor?: string;
  maxWidth?: number;
}> = ({ line, base, color = "#ffffff", accentColor = "#fde047", maxWidth = SAFE_WIDTH }) => {
  const segs = parse(line);
  const units = segs.reduce((sum, s) => sum + textUnits(s.text) * (s.accent ? ACCENT_SCALE : 1), 0);
  const size = fitFontSize(units, maxWidth, base);
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "center" }}>
      {segs.map((s, i) => (
        <span
          key={i}
          style={dopaText(s.accent ? Math.round(size * ACCENT_SCALE) : size, s.accent ? accentColor : color)}
        >
          {s.text}
        </span>
      ))}
    </div>
  );
};

/** 主役を置く箱（中央安全エリア） */
export const SafeStage: React.FC<{ box?: Box; children: React.ReactNode; gap?: number }> = ({
  box = SAFE,
  children,
  gap = 8,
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
      justifyContent: "center",
      gap,
      fontFamily: FONT_FAMILY,
    }}
  >
    {children}
  </div>
);

const inBeat = (frame: number, beat: { from: number; to: number }) =>
  frame >= beat.from && frame < beat.to;

export const DopaOpening: React.FC<DopaOpeningProps> = ({
  script,
  cardImages,
  cardLabels,
  withSfx,
  sfxGain,
  showSafeArea,
}) => {
  const frame = useCurrentFrame();
  const badgeColors = ["#eab308", "#06b6d4", "#f43f5e"];
  const badgeTilt = [-3, 2, -2];

  // ビート1は静止を避けるため、ゆっくり呼吸させる
  const breathe = 1 + Math.sin((frame / 30) * Math.PI * 1.6) * 0.025;

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#160b2e" }}>
      {/* ===== 背景レイヤー（全面1080×1920） ===== */}
      <Background />
      <CardWall images={cardImages} labels={cardLabels} />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 43% 40%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.45) 75%)",
        }}
      />

      {/* ===== エフェクト ===== */}
      <Shockwave at={BEAT.crisis.from} color="#fde047" />
      <Shockwave at={BEAT.crisis.from + 4} color="#22d3ee" size={360} />
      <Shockwave at={BEAT.hero.from} color="#ffffff" />
      <Starburst at={BEAT.hero.from} />

      {/* ===== ビート1：期待のフック ===== */}
      {inBeat(frame, BEAT.hook) && (
        <SafeStage>
          <PopIn at={BEAT.hook.from + 2}>
            <div style={{ transform: `scale(${breathe})` }}>
              {script.hook.map((l, i) => (
                <KineticLine key={i} line={l} base={118} />
              ))}
            </div>
          </PopIn>
        </SafeStage>
      )}

      {/* ===== ビート2：危機感の転換 ===== */}
      {inBeat(frame, BEAT.crisis) && (
        <SafeStage>
          <PopIn at={BEAT.crisis.from} mode="slam">
            {script.crisis.map((l, i) => (
              <KineticLine key={i} line={l} base={i === 0 ? 96 : 118} color="#ffffff" accentColor="#ff4d4d" />
            ))}
          </PopIn>
        </SafeStage>
      )}

      {/* ===== ビート3：解決の3要素をテンポ連打 ===== */}
      {inBeat(frame, BEAT.solution) && (
        <SafeStage gap={56}>
          {script.badges.map((text, i) => (
            <PopIn
              key={i}
              at={BADGE_AT[i]}
              rotate={badgeTilt[i]}
              fromX={i % 2 === 0 ? -260 : 260}
              style={{ alignSelf: i % 2 === 0 ? "flex-start" : "flex-end" }}
            >
              <PillBadge text={text} bg={badgeColors[i]} size={fitFontSize(text, SAFE_WIDTH - 140, 84, 60)} />
            </PopIn>
          ))}
        </SafeStage>
      )}

      {/* ===== ビート4：決めタイトル（サムネ候補なので THUMB_SAFE 内） ===== */}
      {inBeat(frame, BEAT.hero) && (
        <SafeStage box={THUMB_SAFE} gap={24}>
          <PopIn at={BEAT.hero.from + 3}>
            <div
              style={{
                background: "#111",
                color: "#fff",
                border: "6px solid #fff",
                borderRadius: 18,
                padding: "14px 30px",
                fontFamily: FONT_FAMILY,
                fontWeight: 900,
                fontSize: fitFontSize(script.heroBadge, SAFE_WIDTH - 80, 60, 44),
                whiteSpace: "nowrap",
                boxShadow: "0 12px 30px rgba(0,0,0,0.5)",
              }}
            >
              {script.heroBadge}
            </div>
          </PopIn>
          <PopIn at={BEAT.hero.from + 9}>
            {/* 黄色スターバーストの上なので、黄文字ではなく赤で視認性を確保 */}
            <KineticLine line={script.heroTitle} base={128} color="#ff4d4d" />
          </PopIn>
          <PopIn at={BEAT.hero.from + 15}>
            <KineticLine line={script.heroSub} base={104} />
          </PopIn>
        </SafeStage>
      )}
      <Confetti at={BEAT.hero.from} />

      {/* ===== ギミック④：左下ミニキャラ ===== */}
      <Mascot enterAt={BEAT.solution.from} bounceAt={BADGE_AT} jumpFrom={BEAT.hero.from} />


      {/* ===== ギミック⑤：音ハメSFX（映像と同じ定数から配置 → ズレ0フレーム） ===== */}
      {withSfx &&
        SFX_CUES.map((cue, i) => (
          <Sequence key={i} from={cue.at} durationInFrames={sec(1.2)}>
            <Audio src={staticFile(`sfx/${cue.file}`)} volume={cue.volume * sfxGain} />
          </Sequence>
        ))}

      {showSafeArea && <SafeAreaOverlay />}
    </AbsoluteFill>
  );
};
