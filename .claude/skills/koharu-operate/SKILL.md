---
name: koharu-operate
description: 占いアカウント「背中を押す恋タロット｜こはる」の定期運用。翌週分の下書きを生成してGoogleスプレッドシートに追記する（週次）、または予定時刻になった投稿を確認ステータスを見てThreadsに投稿し、投稿IDをシートに記録する（投稿時）。「こはるの来週分を作って」「こはるの投稿時間の処理をして」や、こはるの定期実行で使う。
---

# こはる 定期運用

仕様：`docs/koharu_auto_post_spec.md`。コマンドの説明：`koharu/README.md`。
スプレッドシート：`koharu/sheets.json`（「こはる 投稿下書き」の「下書き」タブ）。Google Sheets コネクタを使う。

## A. 週次：翌週分の下書きを作る

1. 翌週の初日を決める（例：今が日曜なら翌日の月曜）。7日分を抽選する。
   `node koharu/scripts/koharu.mjs plan --start <YYYY-MM-DD> --days 7`
2. 本文を作る。API の認証があれば `node koharu/scripts/koharu.mjs write --run <run>`。
   なければ、`koharu/work/<run>/plan.json` の各 `prompt` に従って `texts/<slot_id>.txt` を書く。カード・正逆・星座の順位は変えない。
3. `koharu-rule-check` Skill の手順で、すべて合格するまでチェックと書き直しを繰り返す。
4. `node koharu/scripts/koharu.mjs export --run <run>` を実行する。`drafts_<run>.sheet.json` の `rows` を「下書き」タブに `append_values` で追記する（見出し行は追記しない）。追記の前に `get_values` で O 列（slot_id）を読み、同じ slot_id がすでにある行は追記しない。
5. 変更をコミットしてプッシュする（抽選ログ `koharu/logs/draw_log.jsonl` を次回の重複回避に使うため）。

## B. 投稿時：予定時刻になった投稿を出す

1. 最新のリポジトリで `node koharu/scripts/koharu.mjs due` を実行し、いま投稿する枠（未投稿のもの）を確認する。空なら何もせず終わる。
2. 枠ごとに、スプレッドシートの「下書き」タブを `get_values` で読み、O 列が slot_id の行の L 列（確認ステータス）を確認する。
   - `OK` のときだけ投稿に進む。`未確認`・`要修正` のときは投稿せず、理由を報告して終わる（確認ステップ。`koharu/lib/config.mjs` の `REQUIRE_REVIEW` が `false` なら確認しなくてよい）。
   - シートの本文（H 列）が `texts/<slot_id>.txt` と違うときは、人が直したということなので、シートの本文を `texts/<slot_id>.txt` に書き戻し、`check` で合格することを確かめてから投稿する。
3. `node koharu/scripts/koharu.mjs publish --run <run> --slot <slot_id> --approved --live` を実行する。
   - 必要なもの：`THREADS_USER_ID`（環境変数）と、Threads のアクセストークン（環境の秘密情報）。ないときは投稿せずに報告する。
   - エラーになったら、もう一度は実行しない。エラー内容を報告する（二重投稿を防ぐため）。
4. 成功したら、出力された `post_id` をシートの N 列（投稿ID）に、L 列を `投稿済み` に `update_values` で書き込む。
5. 投稿ログ `koharu/logs/post_log.jsonl` をコミットしてプッシュする（次の実行で二重投稿しないため）。

## やってはいけないこと

- 確認ステータスが `OK` でない投稿を出すこと（`REQUIRE_REVIEW` が `true` のあいだ）
- `publish` を同じ枠に2回実行すること、失敗した投稿を自動で再試行すること
- カードを選び直すこと、抽選ログを書き換えること
