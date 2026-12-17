# dopa-shorts — 縦型ショート動画テンプレート（Remotion）

| コンポジション | 長さ | 内容 |
| :--- | :--- | :--- |
| `DopaOpening` | 10.8秒 | 冒頭だけ。3D斜めカード壁＋キネティック文字＋ショックウェーブ＋3連ポップバッジ＋スターバースト＆紙吹雪＋左下ミニロボ |
| `DopaShort` | 29.3秒 | 冒頭＋本編（導入 → STEP1〜3 → オプション → 本編への誘導）。本編はマンガの集中線＋網点の背景で、2.5〜3.6秒ごとに背景色を切り替え |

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

# 冒頭＋本編の1本
npm run check:short    # 10か所の静止画を out/check/DopaShort/ に出力
npm run render:short   # out/short.mp4（既定の台本は scripts/props/manga-pr.json）
npm run master:short   # out/short_master.mp4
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

## ナレーション

台本JSONの `narration` に、開始位置（`anchor`）とセリフを書きます。`anchor` は `hook` `crisis` `badge1`〜`badge3` `hero` `intro` `step1`〜`step3` `options` `cta` のどれかで、その見出しが出るフレームから声が始まります。

```bash
pip install pyopenjtalk numpy scipy   # 初回だけ（Open JTalk の音声合成）
npm run narration -- scripts/props/manga-pr.json
```

- 各行は次の行が始まるまでに言い切れるよう、長いときは話す速度を自動で上げます（上限1.7倍）。それでも収まらない行は `NG` と表示されるので、文言を短くしてください。
- 音声は `public/narration/<テーマ名>/` に保存され、`narrationDir` でその場所を指定します。自分で録音した声に差し替えるときは、同じファイル名（`00.wav`, `01.wav` …）で上書きします。
- ナレーションがあるときは、効果音を自動で0.45倍に下げます。

## BGM

```bash
npm run bgm   # public/bgm/dopa-pop.wav を合成（-14 LUFS に揃える）
```

- 外部素材を使わず、コードで作るオリジナル曲です（`scripts/bgm.py`）。映像のビート位置（`src/narration.ts` のアンカー）に合わせて展開が変わります：フック（明るく）→ 危機感（ドラムを抜いてマイナーのパッド）→ 解決（ライザーで盛り上げ）→ 決めタイトル（クラッシュ＋全パート）→ 本編（軽めのグルーヴ）→ 誘導（全パート → フェードアウト）。
- ナレーション中はBGMを自動で下げます（`src/bgm.ts`）。セリフ中はナレーションより **18dB** 小さく、セリフの合間は8dB小さい位置まで戻します。仕様（特典2）の25〜28dBだとスマホでBGMがほぼ聞こえないため緩めています。仕様どおりにするなら `DUCK_DB` を26にします。
- 好きな曲に替えるときは、`public/` に置いて台本JSONの `bgm` にパスを書きます（空文字ならBGMなし）。ダッキングの計算は -14 LUFS の曲を前提にしているので、`ffmpeg -i in.mp3 -af loudnorm=I=-14 out.wav` で揃えてから使ってください。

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
| `src/timeline.ts` | 冒頭4ビートの秒数・バッジと効果音のタイミング・背景色 |
| `src/body.ts` | 本編のシーン順・長さ・背景色・効果音のタイミング |
| `src/DopaOpening.tsx` | 冒頭の構成 |
| `src/DopaShort.tsx` | 冒頭＋本編の構成と本編の台本の型 |
| `src/components/` | カード壁・背景・エフェクト・文字・ミニロボ・マンガ図解・検証用オーバーレイ |
| `scripts/props/*.json` | テーマごとの台本（冒頭＋本編） |
| `scripts/` | 効果音の生成・音量の調整・静止画チェック |
| `CLAUDE.md` | Claude Code が毎回守る制作ルール |
