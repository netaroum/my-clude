#!/usr/bin/env node
// こはる 自動投稿（指示書 7章 1〜4 ＋ 下書き出力）
//
//   node koharu/scripts/koharu.mjs plan   --start 2026-12-06 --days 7   # 抽選して下書きの枠を作る
//   node koharu/scripts/koharu.mjs write  --run 2026-12-06_7d           # Claude APIで本文を生成（NGなら再生成）
//   node koharu/scripts/koharu.mjs check  --run 2026-12-06_7d           # ルールチェック
//   node koharu/scripts/koharu.mjs export --run 2026-12-06_7d           # スプレッドシート用に出力
//   node koharu/scripts/koharu.mjs due                                  # いま投稿する枠を一覧（未投稿のみ）
//   node koharu/scripts/koharu.mjs publish --run <run> --slot <slot_id> [--approved] [--live]
//                                       # 投稿。--live がなければ試運転で、Threads API は呼ばない
//   node koharu/scripts/koharu.mjs reminder --run <run> --type tarot|zodiac|question|teaser  # 投稿5分前の確認連絡（定期実行）に入れる指示文を出力
//   node koharu/scripts/koharu.mjs whoami                               # トークンの持ち主（ユーザーID）を確認（読み取りだけ）
//   node koharu/scripts/koharu.mjs insights --slot <slot_id>            # 投稿の反応を取得（読み取りだけ）
//
// 本文は koharu/work/<run>/texts/<slot_id>.txt に置く。write を使わずに、
// Claude Code（Skill）や人が直接このファイルを書いてもよい。
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { TYPE_LABEL, WORK_DIR, OUTPUT_DIR, REQUIRE_REVIEW, POST_MODE, DUE_WINDOW_MIN, THREADS_AI_LABEL, addDays, slotsFor } from "../lib/config.mjs";
import { readPostLog, appendPostLog, findPosted, sha256, jstToEpoch } from "../lib/posts.mjs";
import { publishText, whoami, getInsights } from "../lib/threads.mjs";
import { loadCards, drawTarot, drawZodiac, drawReplyCard, readDrawLog, findDuplicates, ORIENTATION_JA } from "../lib/draw.mjs";
import { checkPost, countChars as countCharsOf } from "../lib/rules.mjs";
import { SYSTEM_PROMPT, tarotPrompt, zodiacPrompt, questionPrompt, teaserPrompt } from "../lib/prompt.mjs";

// Node の fetch は HTTPS_PROXY を読まないので、プロキシ環境では NODE_USE_ENV_PROXY=1 で自分を起動し直す
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], {
    stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" },
  });
  process.exit(r.status ?? 1);
}

const MODEL = "claude-opus-5-5";
const MAX_ATTEMPTS = 3;

function args() {
  const [cmd, ...rest] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith("--")) {
      const key = rest[i].slice(2);
      const val = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true;
      opts[key] = val;
    }
  }
  return { cmd, opts };
}

const runDir = (run) => path.join(WORK_DIR, run);
const planPath = (run) => path.join(runDir(run), "plan.json");
const textPath = (run, slotId) => path.join(runDir(run), "texts", `${slotId}.txt`);

function loadPlan(run) {
  if (!run) throw new Error("--run を指定してください（例：--run 2026-12-06_7d）");
  return JSON.parse(fs.readFileSync(planPath(run), "utf8"));
}
function savePlan(plan) {
  fs.writeFileSync(planPath(plan.run), JSON.stringify(plan, null, 2) + "\n");
}
function readText(run, slotId) {
  const p = textPath(run, slotId);
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8").replace(/\s+$/, "") : null;
}

function expectedOf(post) {
  if (post.type === "question") return {};
  if (post.type === "teaser") return { card_names: loadCards().map((c) => c.name) };
  return post.type === "tarot"
    ? { card_name: post.draw.card_name, orientation_ja: ORIENTATION_JA[post.draw.orientation] }
    : { ranking: post.draw.ranking };
}

/** これまでに書いた問いかけ投稿の、問いの部分（重複を避けるためにプロンプトへ渡す） */
function pastQuestions() {
  const qs = [];
  for (const plan of allPlans()) for (const post of plan.posts) {
    if (post.type !== "question") continue;
    const t = readText(plan.run, post.slot_id);
    if (t) qs.push(t.split("\n\n")[0].replace(/\n/g, " "));
  }
  return qs;
}

function cardLabel(post) {
  if (post.type === "question" || post.type === "teaser") return "—";
  if (post.type === "tarot") return `${post.draw.card_name}（${ORIENTATION_JA[post.draw.orientation]}）`;
  return post.draw.ranking.map((r) => `${r.rank}.${r.sign}=${r.card_name}${r.orientation === "reversed" ? "(逆)" : ""}`).join(" / ");
}

// ---------- plan：抽選 ----------
function cmdPlan(opts) {
  const start = opts.start;
  const days = Number(opts.days ?? 7);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start ?? "")) throw new Error("--start YYYY-MM-DD を指定してください");
  const run = `${start}_${days}d`;
  fs.mkdirSync(path.join(runDir(run), "texts"), { recursive: true });
  const cards = loadCards();
  const posts = [];
  for (let i = 0; i < days; i++) {
    for (const slot of slotsFor(addDays(start, i))) {
      if (slot.type === "question") {
        posts.push({ ...slot, draw: null, prompt: questionPrompt(slot, pastQuestions()) });
        continue;
      }
      if (slot.type === "teaser") {
        posts.push({ ...slot, draw: null, prompt: teaserPrompt(slot) });
        continue;
      }
      const draw = slot.type === "tarot" ? drawTarot(slot, cards) : drawZodiac(slot, cards);
      const card = slot.type === "tarot" ? cards.find((c) => c.id === draw.card_id) : null;
      posts.push({
        ...slot,
        draw,
        prompt: slot.type === "tarot" ? tarotPrompt(slot, draw, card) : zodiacPrompt(slot, draw, cards),
      });
    }
  }
  const plan = { run, start, days, created_at: new Date().toISOString(), posts };
  savePlan(plan);
  for (const p of posts) {
    console.log(`${p.date}(${p.weekday}) ${p.time} ${TYPE_LABEL[p.type]}：${cardLabel(p)}${p.draw?.reused ? "  ※既存の抽選を再利用" : ""}${p.draw?.redraws ? `  ※重複回避で${p.draw.redraws}回引き直し` : ""}`);
  }
  console.log(`\n→ ${path.relative(process.cwd(), planPath(run))}`);
  console.log(`本文は ${path.relative(process.cwd(), path.join(runDir(run), "texts"))}/<slot_id>.txt に書く（write コマンドならAPIで自動生成）`);
}

// ---------- write：Claude APIで生成 ----------
async function generateOne(client, post) {
  const messages = [{ role: "user", content: post.prompt }];
  let text = "";
  let result = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // 安全分類で断られたときは別モデルで続行
      output_config: { effort: "medium" },
      system: SYSTEM_PROMPT,
      messages,
    });
    if (res.stop_reason === "refusal") {
      throw new Error(`生成が断られました（${res.stop_details?.category ?? "unknown"}）`);
    }
    text = res.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    result = checkPost(text, post.type, expectedOf(post));
    console.log(`  ${post.slot_id} 試行${attempt}：${result.ok ? "OK" : "NG"}（${result.chars}文字）`);
    if (result.ok) return { text, result, attempts: attempt };
    // NGなら理由を伝えて再生成（会話は追記のみ）
    messages.push({ role: "assistant", content: res.content });
    messages.push({
      role: "user",
      content: `ルールチェックで不合格でした。次の点を直して、投稿本文の全文だけをもう一度出力してください。\n- ${result.errors.join("\n- ")}`,
    });
  }
  return { text, result, attempts: MAX_ATTEMPTS };
}

async function cmdWrite(opts) {
  const plan = loadPlan(opts.run);
  let Anthropic;
  try {
    ({ default: Anthropic } = await import("@anthropic-ai/sdk"));
  } catch {
    throw new Error("@anthropic-ai/sdk がありません。リポジトリ直下で npm install を実行してください");
  }
  const client = new Anthropic(); // ANTHROPIC_API_KEY か `ant auth login` の認証を使う
  for (const post of plan.posts) {
    const existing = readText(plan.run, post.slot_id);
    if (existing && !opts.force && checkPost(existing, post.type, expectedOf(post)).ok) {
      console.log(`  ${post.slot_id}：合格済みの本文があるのでスキップ（--force で作り直し）`);
      continue;
    }
    const { text, result, attempts } = await generateOne(client, post);
    fs.writeFileSync(textPath(plan.run, post.slot_id), text + "\n");
    post.generated = { by: MODEL, attempts, at: new Date().toISOString(), ok: result.ok };
  }
  savePlan(plan);
  return cmdCheck(opts);
}

// ---------- check：ルールチェック ----------
function runChecks(plan) {
  return plan.posts.map((post) => {
    const text = readText(plan.run, post.slot_id);
    const result = text === null
      ? { ok: false, chars: 0, errors: ["本文がまだない"] }
      : checkPost(text, post.type, expectedOf(post));
    return { post, text, result };
  });
}

function cmdCheck(opts) {
  const plan = loadPlan(opts.run);
  const rows = runChecks(plan);
  let failed = 0;
  for (const { post, result } of rows) {
    if (!result.ok) failed++;
    console.log(`${result.ok ? "✅" : "❌"} ${post.slot_id}（${result.chars}文字）`);
    for (const e of result.errors) console.log(`    - ${e}`);
  }
  const dups = findDuplicates(readDrawLog());
  if (dups.length) {
    failed++;
    for (const d of dups) console.log(`❌ 3日以内のカード重複：${d.join(" / ")}`);
  } else {
    console.log("✅ 3日以内のカード重複なし");
  }
  console.log(failed ? `\n不合格 ${failed} 件` : "\nすべて合格");
  process.exitCode = failed ? 1 : 0;
}

// ---------- export：スプレッドシート用 ----------
const COLUMNS = [
  "予定日", "曜日", "時刻", "投稿タイプ", "テーマ", "ペルソナ", "カード", "本文", "文字数",
  "チェック結果", "チェック詳細", "確認ステータス", "確認メモ", "投稿ID", "slot_id",
];

// 「反応」タブの列。L〜P は手入力（のちにインサイトAPIで自動化）、Q は数式、R は返信の内容などのメモ
const REACTION_COLUMNS = [
  "slot_id", "予定日", "曜日", "時刻", "投稿タイプ", "ペルソナ", "カード", "正逆", "文字数", "投稿ID",
  "計測日時", "閲覧数", "いいね", "返信", "再投稿", "引用", "反応率", "メモ（返信の内容など）",
  "その後の声（読んだ人・占った人がどうなったか）",
];

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function cmdExport(opts) {
  const plan = loadPlan(opts.run);
  const rows = runChecks(plan).map(({ post, text, result }) => ({
    予定日: post.date,
    曜日: post.weekday,
    時刻: post.time,
    投稿タイプ: TYPE_LABEL[post.type],
    テーマ: post.theme,
    ペルソナ: post.persona,
    カード: cardLabel(post),
    本文: text ?? "",
    文字数: result.chars,
    チェック結果: result.ok ? "OK" : "NG",
    チェック詳細: result.errors.join("\n"),
    確認ステータス: "未確認", // 人が確認したら「OK」「要修正」に変える（受け入れ条件：確認ステップ）
    確認メモ: "",
    投稿ID: findPosted(post.slot_id)?.post_id ?? "",
    slot_id: post.slot_id,
  }));
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const base = path.join(OUTPUT_DIR, `drafts_${plan.run}`);
  const csv = [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(","))].join("\n");
  fs.writeFileSync(`${base}.csv`, "﻿" + csv + "\n"); // BOM付き：Excel/スプレッドシートで文字化けしない
  fs.writeFileSync(`${base}.json`, JSON.stringify({ columns: COLUMNS, rows }, null, 2) + "\n");
  // Googleスプレッドシート（コネクタの update_values / append_values）にそのまま渡せる2次元配列。
  // 日付・時刻・ID が数値や日付に変換されないよう、文字列は先頭に ' を付ける
  const sheetCell = (c, v) => (c === "文字数" ? v : typeof v === "string" && v !== "" ? `'${v}` : v);
  const sheetRows = rows.map((r) => COLUMNS.map((c) => sheetCell(c, r[c])));
  // 「反応」タブ用：投稿ごとに1行。数字（L〜P列）は投稿の24時間後に記録する。反応率（Q列）はシートの数式で出す
  const reactionRows = plan.posts.map((post) => [
    `'${post.slot_id}`, `'${post.date}`, `'${post.weekday}`, `'${post.time}`,
    `'${TYPE_LABEL[post.type]}`,
    `'${post.persona}`,
    post.type === "tarot" ? `'${post.draw.card_name}` : post.type === "zodiac" ? "'（12枚）" : "'—",
    post.type === "tarot" ? `'${ORIENTATION_JA[post.draw.orientation]}` : "'—",
    countCharsOf(readText(plan.run, post.slot_id) ?? ""),
    findPosted(post.slot_id)?.post_id ? `'${findPosted(post.slot_id).post_id}` : "",
  ]);
  fs.writeFileSync(`${base}.sheet.json`, JSON.stringify({ header: COLUMNS, rows: sheetRows, reaction_header: REACTION_COLUMNS, reaction_rows: reactionRows }) + "\n");
  console.log(`→ ${path.relative(process.cwd(), base)}.csv`);
  console.log(`→ ${path.relative(process.cwd(), base)}.sheet.json（Googleスプレッドシート書き込み用）`);
  try {
    execFileSync("python3", [path.join(path.dirname(new URL(import.meta.url).pathname), "to_xlsx.py"), `${base}.json`, `${base}.xlsx`], { stdio: "inherit" });
  } catch {
    console.log("（xlsx は作れませんでした。python3 と openpyxl があれば作成されます。CSVはそのまま使えます）");
  }
}

// ---------- due：いま投稿する枠 ----------
function allPlans() {
  if (!fs.existsSync(WORK_DIR)) return [];
  return fs.readdirSync(WORK_DIR).filter((d) => fs.existsSync(planPath(d))).map((d) => loadPlan(d));
}

function cmdDue(opts) {
  const now = opts.at ? Date.parse(opts.at) : Date.now();
  if (Number.isNaN(now)) throw new Error("--at は ISO 形式で指定してください（例：2026-12-06T21:00:00+09:00）");
  const posted = readPostLog();
  const due = [];
  for (const plan of allPlans()) {
    for (const post of plan.posts) {
      const t = jstToEpoch(post.date, post.time);
      const inWindow = now >= t - DUE_WINDOW_MIN.before * 60_000 && now <= t + DUE_WINDOW_MIN.after * 60_000;
      if (inWindow && !findPosted(post.slot_id, posted)) due.push({ run: plan.run, slot_id: post.slot_id, at: `${post.date} ${post.time}` });
    }
  }
  console.log(JSON.stringify(due, null, 2));
}

// ---------- publish：Threadsに投稿 ----------
async function cmdPublish(opts) {
  const plan = loadPlan(opts.run);
  const post = plan.posts.find((p) => p.slot_id === opts.slot);
  if (!post) throw new Error(`--slot ${opts.slot} が ${plan.run} にありません`);
  const already = findPosted(post.slot_id);
  if (already) throw new Error(`投稿済みです（投稿ID：${already.post_id}、${already.posted_at}）。二重投稿はしません`);
  const text = readText(plan.run, post.slot_id);
  if (text === null) throw new Error("本文がありません");
  const result = checkPost(text, post.type, expectedOf(post));
  if (!result.ok) throw new Error(`ルールチェックが NG のため投稿しません：\n- ${result.errors.join("\n- ")}`);
  if (REQUIRE_REVIEW && !opts.approved) {
    throw new Error("確認ステップが有効です。スプレッドシートの「確認ステータス」が OK であることを確かめてから --approved を付けてください");
  }
  if (opts.live && POST_MODE !== "auto") {
    throw new Error("いまは手動投稿の運用です（lib/config.mjs の POST_MODE = \"manual\"）。自動投稿にするときは指示書を直してから \"auto\" にします");
  }
  if (!opts.live) {
    console.log(`【試運転】次の内容を投稿します（--live を付けると実際に投稿します）：\n\n${text}\n\n（${result.chars}文字・チェックOK）`);
    return;
  }
  const base = { slot_id: post.slot_id, run: plan.run, scheduled: `${post.date} ${post.time}`, text_sha256: sha256(text) };
  try {
    const { postId, containerId } = await publishText(text, { aiLabel: THREADS_AI_LABEL });
    const entry = { ...base, status: "posted", post_id: postId, container_id: containerId, posted_at: new Date().toISOString() };
    appendPostLog(entry);
    console.log(JSON.stringify(entry));
  } catch (e) {
    appendPostLog({ ...base, status: "failed", error: e.message, failed_at: new Date().toISOString() });
    throw e;
  }
}

// ---------- reminder：投稿5分前の確認連絡（定期実行）の指示文 ----------
// 定期実行のセッションにはリポジトリがないので、その週の本文を指示文に直接書き込む。
// 週次で下書きを作ったら、この出力で定期実行の指示文を差し替える（koharu-operate Skill の A）。
function cmdReminder(opts) {
  const type = opts.type ?? "tarot";
  const label = { tarot: "19:00 本音タロット", zodiac: "6:30『今週、恋が動く星座』", question: "土曜21:30 恋バナの問いかけ", teaser: "12:15 お昼の予告" }[type];
  if (!label) throw new Error("--type は tarot / zodiac / question / teaser");
  // 本文のない土曜は通知しない
  const notFound = type === "question"
    ? "4. 見つからなければ、通知も返信もせずに終える。"
    : "4. 見つからなければ「今日の下書きがまだ設定されていません。『来週分を作って』と声をかけてください」とだけ通知する。";
  const runs = opts.run ? [loadPlan(opts.run)] : allPlans();
  const items = [];
  for (const plan of runs) for (const post of plan.posts) {
    if (post.type !== type) continue;
    const text = readText(plan.run, post.slot_id);
    if (text !== null) items.push({ date: post.date, text });
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  const body = items.map((i) => `=== ${i.date} ===\n${i.text}\n=== ここまで ===`).join("\n\n");
  console.log(`あなたは占いアカウント「背中を押す恋タロット｜こはる」の投稿リマインダーです。本人は5分後に、Threadsアプリから手動で投稿します（${label}）。その本文をスマホに届けるのが仕事です。リポジトリやファイルは使いません。

手順：
1. 日本時間の今日の日付を YYYY-MM-DD で求める（\`TZ=Asia/Tokyo date +%F\`）。
2. 下の「本文一覧」から、今日の日付の本文を探す。
3. 見つかったら、PushNotification でスマホに通知し、返信にも同じ内容を書く：
   - 1行目：「🔔 5分後（${label}）の投稿です」
   - 本文の全文を、一字も変えず、改行もそのままにして載せる（返信ではコードブロックに入れる）
   - 続けて「投稿するときに、トピック『恋占い』を付けてください」
   - 最後に「投稿したら、シートの確認ステータスを『投稿済み』にしてください。シートで本文を直していた場合は、シートの本文を使ってください」
${notFound}

やってはいけないこと：Threadsへの投稿、ファイルの変更、本文の書き換え。

本文一覧：
${body || "（なし）"}`);
}

// ---------- whoami / insights：読み取りだけ ----------
async function cmdWhoami() {
  const me = await whoami();
  console.log(JSON.stringify(me));
  console.log(`THREADS_USER_ID=${me.id}（@${me.username}）`);
}

async function cmdInsights(opts) {
  const posted = findPosted(opts.slot);
  if (!posted) throw new Error(`${opts.slot} は投稿ログにありません`);
  const m = await getInsights(posted.post_id);
  console.log(JSON.stringify({ slot_id: opts.slot, post_id: posted.post_id, measured_at: new Date().toISOString(), ...m }));
}

// ---------- reply-card：リプへのお返しに1枚引く ----------
function cmdReplyCard(opts) {
  if (!opts.slot || !opts.who) throw new Error("--slot <slot_id> --who <リプした人の表示名> を指定してください");
  const cards = loadCards();
  const d = drawReplyCard(opts.slot, opts.who, cards);
  const m = cards.find((c) => c.id === d.card_id)[d.orientation];
  console.log(`${opts.who} さん：${d.card_name}（${ORIENTATION_JA[d.orientation]}）${d.reused ? "  ※前に引いたカードをそのまま使う" : ""}`);
  console.log(`キーワード：${m.keywords.join("・")}`);
  console.log(`あの人の気持ち：${m.feeling}`);
  console.log(`一歩のヒント：${m.step}${m.wait ? "（待つ寄りのカード。期限か小さな行動を添える）" : ""}`);
}

const { cmd, opts } = args();
const commands = { plan: cmdPlan, write: cmdWrite, check: cmdCheck, export: cmdExport, due: cmdDue, publish: cmdPublish, reminder: cmdReminder, "reply-card": cmdReplyCard, whoami: cmdWhoami, insights: cmdInsights };
if (!commands[cmd]) {
  console.log("使い方：node koharu/scripts/koharu.mjs <plan|write|check|export|due|publish|reminder|reply-card|whoami|insights> [--start YYYY-MM-DD --days 7 | --run <run>]");
  process.exit(cmd ? 1 : 0);
}
try {
  await commands[cmd](opts);
} catch (e) {
  console.error(`エラー：${e.message}`);
  process.exit(1);
}
