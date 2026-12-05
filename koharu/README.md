# こはる 自動投稿（背中を押す恋タロット｜こはる）

指示書：[`docs/koharu_auto_post_spec.md`](../docs/koharu_auto_post_spec.md)。仕様の変更は指示書に書いてから、ここのコードに反映する。

現在できるのは指示書7章の1〜4と、下書きの出力までです（Threadsへの投稿はまだしない）。

| ファイル | 役割 |
|---|---|
| `data/tarot_major.json` | 大アルカナ22枚の恋愛向けの意味（正逆）。星座ランキング用の `score` も持つ |
| `lib/config.mjs` | 投稿スケジュール・曜日テーマ・ペルソナ・逆位置の割合など |
| `lib/draw.mjs` | 抽選（`crypto.randomInt`）。3日以内の重複は引き直す。結果は `logs/draw_log.jsonl` に追記する |
| `lib/prompt.mjs` | Claude API に渡すプロンプト（テンプレートとルール） |
| `lib/rules.mjs` | ルールチェック（NGワード・文字数・「今日の一歩」・テンプレート・抽選結果との一致） |
| `scripts/koharu.mjs` | CLI（plan / write / check / export） |
| `scripts/to_xlsx.py` | 下書きを xlsx にする（確認ステータスのプルダウン付き） |
| `../.claude/skills/koharu-rule-check/` | ルールチェックの Skill |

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

## テスト

```bash
node --test koharu/test/koharu.test.mjs
```
