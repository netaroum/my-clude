# dopa-shorts — 縦型ショート動画の冒頭10秒テンプレート（Remotion）

3D斜めカード壁＋キネティック文字＋ショックウェーブ＋3連ポップバッジ＋スターバースト＆紙吹雪＋左下ミニロボの、10.8秒（4ビート）の冒頭テンプレートです。

## 使い方

```bash
cd shorts
npm install
npm run sfx        # 仮の効果音（pop / whoosh）を public/sfx/ に生成
npm run studio     # ブラウザでプレビュー・編集
npm run check      # 主要フレームのPNGを out/check/ に出力（安全エリア重ね表示つき）
npm run render     # out/opening.mp4（1080×1920）
npm run render:4k  # out/opening_4k.mp4（2160×3840）
npm run master     # 音量を -14 LUFS / -1.5 dBTP に整えた out/opening_master.mp4
```

Chromeを自分で用意している環境では `REMOTION_BROWSER=/path/to/chrome` を付けて実行できます。

## 台本の差し替え

`src/DopaOpening.tsx` の `defaultProps.script` を書き換えるか、コマンドで渡します。`[ ]` で囲んだ語が巨大化＋色変えされます。

```bash
npx remotion render src/index.ts DopaOpening out/new.mp4 --props='{"script":{"hook":["副業の動画を、","[5分]で量産！"],"crisis":["でも…","[8割]が","3日で挫折！"],"badges":["① 台本！","② テンプレ！","③ 自動書き出し！"],"heroBadge":"Claude Codeで量産","heroTitle":"副業ショート編","heroSub":"はじめます！"}}'
```

台本は JSON ファイルにしておくと便利です（例：`scripts/props/manga-pr.json`）。`cardLabels` で仮カードの文字もテーマに合わせられます。

```bash
npx remotion render src/index.ts DopaOpening out/manga_pr.mp4 --props=scripts/props/manga-pr.json
```

## カード壁に自分の動画のサムネを使う

```bash
mkdir -p public/cards
ffmpeg -i my_short.mp4 -vf "fps=0.5,scale=540:960:force_original_aspect_ratio=increase,crop=540:960" -frames:v 15 public/cards/card_%02d.jpg
```

そのうえで `cardImages` に `["cards/card_01.jpg", "cards/card_02.jpg", ...]` を渡します（空なら仮カード）。

## ファイル構成

| ファイル | 役割 |
| :--- | :--- |
| `src/layout.ts` | 安全エリア・UI危険帯の座標（UIが変わったらここだけ直す） |
| `src/timeline.ts` | 4ビートの秒数・バッジと効果音のタイミング・背景色 |
| `src/DopaOpening.tsx` | 本体の構成と台本 |
| `src/components/` | カード壁・背景・エフェクト・文字・ミニロボ・検証用オーバーレイ |
| `scripts/` | 効果音の生成・音量の調整・静止画チェック |
| `CLAUDE.md` | Claude Code が毎回守る制作ルール |
