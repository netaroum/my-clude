# こはる 自動投稿（背中を押す恋タロット｜こはる）

指示書：[`docs/koharu_auto_post_spec.md`](../docs/koharu_auto_post_spec.md)。仕様の変更は指示書に書いてから、ここのコードに反映する。

指示書7章の1〜4と、下書きのスプレッドシート出力ができます。Threadsへの投稿（7章5）は作ってありますが、まだ実際には投稿していません（トークン未設定）。

| ファイル | 役割 |
|---|---|
| `data/tarot_major.json` | 大アルカナ22枚の恋愛向けの意味（正逆）。星座ランキング用の `score` も持つ |
| `lib/config.mjs` | 投稿スケジュール・曜日テーマ・ペルソナ・逆位置の割合など |
| `lib/draw.mjs` | 抽選（`crypto.randomInt`）。3日以内の重複は引き直す。結果は `logs/draw_log.jsonl` に追記する |
| `lib/prompt.mjs` | Claude API に渡すプロンプト（テンプレートとルール） |
| `lib/rules.mjs` | ルールチェック（NGワード・文字数・「今夜の一歩」・テンプレート・抽選結果との一致） |
| `lib/threads.mjs` | Threads API でテキスト投稿（コンテナ作成→公開） |
| `lib/posts.mjs` | 投稿ログ `logs/post_log.jsonl`（二重投稿の防止） |
| `scripts/koharu.mjs` | CLI（plan / write / check / export / due / publish） |
| `scripts/to_xlsx.py` | 下書きを xlsx にする（確認ステータスのプルダウン付き） |
| `../.claude/skills/koharu-rule-check/` | ルールチェックの Skill |
| `../.claude/skills/koharu-operate/` | 定期運用の Skill（週次の下書き作成、投稿時の処理） |

## 使い方

```bash
# 1. 抽選して下書きの枠を作る（同じ日付の枠はログを再利用するので、何度実行しても引き直さない）
node koharu/scripts/koharu.mjs plan --start 2026-12-06 --days 7

# 2. 本文を生成（Claude API、claude-opus-5-5。チェックが NG なら理由を伝えて最大3回まで再生成）
npm install
ant auth login   # または ANTHROPIC_API_KEY を設定
node koharu/scripts/koharu.mjs write --run 2026-12-06_7d

# 3. ルールチェック（koharu-rule-check Skill でも同じ）
node koharu/scripts/koharu.mjs check --run 2026-12-06_7d

# 4. スプレッドシート用に出力 → koharu/output/drafts_<run>.csv / .xlsx
node koharu/scripts/koharu.mjs export --run 2026-12-06_7d
```

API を使わずに、Claude Code（Skill）や人が `koharu/work/<run>/texts/<slot_id>.txt` を直接書いてもかまいません。チェックと出力は同じ流れで動きます。

### Google スプレッドシートへの書き込み

下書きの出力先は [こはる 投稿下書き](https://docs.google.com/spreadsheets/d/14ihnTUQDVp1RDWPKYZ0-V2KizZSEkI-5-siOUnrYjG4/edit) の「下書き」タブです（ID は `koharu/sheets.json`）。
Claude Code（Google Sheets コネクタを接続したセッション）で、`export` が出力した `drafts_<run>.sheet.json` の `rows` を、
「下書き」タブの最終行の下に追記します（`append_values`。見出し行はすでにあるので追記しない）。同じ `slot_id` の行がすでにあれば、追記せずにその行を上書きします。
文字列には先頭に `'` が付いているので、日付・時刻・ID が数値や日付に変換されません。

コネクタが使えない場合は、`drafts_<run>.xlsx`（または `.csv`）を「ファイル → インポート」で取り込みます。
「確認ステータス」が `OK` になった投稿だけを投稿する想定です（受け入れ条件の確認ステップ）。

## 投稿（7章5）

**いまは手動で投稿する運用です**（`lib/config.mjs` の `POST_MODE = "manual"`）。スプレッドシートの本文をコピーして、予定時刻にThreadsアプリから投稿し、確認ステータスを「投稿済み」にします。以下の自動投稿は、トークンを用意して `"auto"` に切り替えてから使います。

```bash
# いま投稿する枠（予定時刻の10分前〜60分後で、未投稿のもの）
node koharu/scripts/koharu.mjs due

# 試運転：投稿する内容を表示するだけ（Threads API は呼ばない）
node koharu/scripts/koharu.mjs publish --run 2026-12-06_7d --slot 2026-12-06_tarot --approved

# 本番：実際に投稿する
node koharu/scripts/koharu.mjs publish --run 2026-12-06_7d --slot 2026-12-06_tarot --approved --live
```

- 確認ステップ（`lib/config.mjs` の `REQUIRE_REVIEW = true`）のあいだは、スプレッドシートで「確認ステータス＝OK」を確かめたうえで `--approved` を付けます。やめるときは `false` にします。
- ルールチェックが NG の本文、投稿済みの枠は投稿しません。結果は `logs/post_log.jsonl` に残ります。
- 本番には `THREADS_USER_ID`（環境変数）と Threads のアクセストークンが必要です。トークンは、クラウド環境の秘密情報として保存するか、環境変数 `THREADS_ACCESS_TOKEN` で渡します。
- Threads API の仕様は 2026-12-06 に公式ドキュメントで確認しました（`lib/threads.mjs` の冒頭）。
- トークンを入れたら、まず `node koharu/scripts/koharu.mjs whoami` で接続とユーザーIDを確かめます（読み取りだけ）。出てきた ID を `THREADS_USER_ID` にします。
- 投稿の反応は `node koharu/scripts/koharu.mjs insights --slot <slot_id>` で取れます。

## 反応の記録と分析（指示書11章）

- スプレッドシートの「反応」タブに、投稿の24時間後の数字（閲覧数・いいね・返信・再投稿・引用）と返信の内容を入れます。反応率は自動計算です。
- 「分析」タブで、投稿タイプ・ペルソナ・曜日・正逆ごとの平均が自動で集計されます。
- 週1回、`koharu-operate` Skill の「C. 週次分析」で、レポート（`reports/`）と調整案を作ります。

## テスト

```bash
node --test koharu/test/koharu.test.mjs
```
