// node --test koharu/test/  で実行
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.KOHARU_DRAW_LOG = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "koharu-")), "draw_log.jsonl");
const { drawTarot, drawZodiac, readDrawLog, findDuplicates, loadCards } = await import("../lib/draw.mjs");
const { slotsFor, addDays } = await import("../lib/config.mjs");
const { checkPost } = await import("../lib/rules.mjs");

test("カードデータは22枚・正逆そろっている", () => {
  const cards = loadCards();
  assert.equal(cards.length, 22);
  assert.deepEqual(cards.map((c) => c.id), [...Array(22).keys()]);
  for (const c of cards) for (const o of ["upright", "reversed"]) {
    assert.ok(c[o].keywords.length && c[o].feeling && c[o].step, `${c.name} ${o}`);
    assert.ok(c[o].score >= 1 && c[o].score <= 10);
  }
});

test("365日引いても3日以内の重複がなく、逆位置は3割前後", () => {
  for (let i = 0; i < 365; i++) {
    for (const s of slotsFor(addDays("2027-01-01", i))) {
      if (s.type === "tarot") drawTarot(s); else drawZodiac(s);
    }
  }
  const log = readDrawLog();
  assert.deepEqual(findDuplicates(log), []);
  const tarot = log.filter((e) => e.type === "tarot");
  const rate = tarot.filter((e) => e.orientation === "reversed").length / tarot.length;
  assert.ok(rate > 0.2 && rate < 0.4, `逆位置率 ${rate}`);
  const z = log.filter((e) => e.type === "zodiac");
  assert.ok(z.length >= 52);
  for (const e of z) {
    assert.equal(new Set(e.ranking.map((r) => r.sign)).size, 12);
    assert.equal(new Set(e.ranking.map((r) => r.card_id)).size, 12);
    for (let i = 1; i < 12; i++) assert.ok(e.ranking[i - 1].score >= e.ranking[i].score);
  }
});

test("同じ枠は引き直さない（ログを再利用）", () => {
  const s = slotsFor("2027-01-01").find((x) => x.type === "tarot");
  const a = drawTarot(s);
  const b = drawTarot(s);
  assert.equal(a.card_id, b.card_id);
  assert.ok(b.reused);
});

const GOOD = `このメッセージが届いたあなたへ🃏
【あの人の本音】星（正位置）

あの人は、あなたにまっすぐな憧れを感じているようです。
言葉にはしなくても、あなたと話す時間を楽しみにしているのかもしれません。

返事の速さで、自分の価値を決めなくて大丈夫。

🌱今夜の一歩：叶えたいことを、ひとつ手帳に書いてみる`;
const EXP = { card_name: "星", orientation_ja: "正位置" };

test("テンプレート通りの投稿は合格", () => {
  const r = checkPost(GOOD, "tarot", EXP);
  assert.deepEqual(r.errors, []);
});

test("NGワード・今夜の一歩なし・文字数オーバー・抽選と違うカードを検出", () => {
  assert.ok(checkPost(GOOD.replace("ようです", "ようです。必ず叶います"), "tarot", EXP).errors.some((e) => e.includes("必ず")));
  assert.ok(checkPost(GOOD.replace("返事の速さ", "このままだと別れる。返事の速さ"), "tarot", EXP).errors.some((e) => e.includes("不安")));
  assert.ok(checkPost(GOOD.replace("🌱今夜の一歩：叶えたいことを、ひとつ手帳に書いてみる", "おやすみなさい"), "tarot", EXP).errors.some((e) => e.includes("今夜の一歩")));
  assert.ok(checkPost(GOOD + "\n" + "あ".repeat(400), "tarot", EXP).errors.some((e) => e.includes("文字数")));
  assert.ok(checkPost(GOOD, "tarot", { card_name: "月", orientation_ja: "正位置" }).errors.some((e) => e.includes("カード名")));
  assert.ok(checkPost(GOOD.replace("あの人は", "鑑定歴10年の私から。あの人は"), "tarot", EXP).errors.some((e) => e.includes("経歴")));
  assert.deepEqual(checkPost(GOOD.replace("返事の速さ", "恋バナの聞き役5年の私から。返事の速さ"), "tarot", EXP).errors, []);
});

test("霊感商法・焦らせる言葉を検出し、ふつうの言い回しは通す", () => {
  for (const w of ["お祓い", "波動修正", "パワーストーン", "施術", "残り1枠", "今だけ限定", "先着", "ラストチャンス", "セール中"]) {
    assert.ok(checkPost(GOOD.replace("返事の速さ", `${w}。返事の速さ`), "tarot", EXP).errors.some((e) => e.includes("霊感商法") || e.includes("急かす")), w);
  }
  assert.deepEqual(checkPost(GOOD.replace("返事の速さ", "今だけは自分を甘やかして。返事の速さ"), "tarot", EXP).errors, []);
});

test("「待つ」寄りのカードは、期限か小さな行動を添える指示がプロンプトに入る", async () => {
  const { tarotPrompt } = await import("../lib/prompt.mjs");
  const cards = loadCards();
  const slot = slotsFor("2027-01-05").find((x) => x.type === "tarot");
  const hanged = cards.find((c) => c.name === "吊るされた男");
  const sun = cards.find((c) => c.name === "太陽");
  assert.ok(hanged.upright.wait);
  assert.match(tarotPrompt(slot, { orientation: "upright" }, hanged), /待つ期限/);
  assert.doesNotMatch(tarotPrompt(slot, { orientation: "upright" }, sun), /待つ期限/);
});

const { publishText, ThreadsError } = await import("../lib/threads.mjs");
const { findPosted, jstToEpoch } = await import("../lib/posts.mjs");

test("Threads投稿：コンテナ作成→状態確認→公開で、投稿IDを返す（偽のfetch）", async () => {
  const calls = [];
  let polls = 0;
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body ? Object.fromEntries(init.body) : null });
    if (init.method === "GET") return { ok: true, status: 200, json: async () => ({ status: polls++ === 0 ? "IN_PROGRESS" : "FINISHED", id: "container-1" }) };
    const id = url.endsWith("/threads") ? "container-1" : "post-9";
    return { ok: true, status: 200, json: async () => ({ id }) };
  };
  const r = await publishText("テスト", { fetchImpl: fakeFetch, waitMs: 0, pollMs: 0, env: { THREADS_USER_ID: "123", THREADS_ACCESS_TOKEN: "tok" } });
  assert.deepEqual(r, { postId: "post-9", containerId: "container-1" });
  assert.equal(calls[0].url, "https://graph.threads.com/v1.0/123/threads");
  assert.deepEqual(calls[0].body, { media_type: "TEXT", text: "テスト", access_token: "tok" });
  assert.equal(calls[1].url, "https://graph.threads.com/v1.0/container-1?fields=status%2Cerror_message&access_token=tok");
  assert.equal(calls.length, 4);
  assert.equal(calls[3].url, "https://graph.threads.com/v1.0/123/threads_publish");
  assert.deepEqual(calls[3].body, { creation_id: "container-1", access_token: "tok" });
});

test("Threads投稿：コンテナがERRORなら公開しない", async () => {
  const calls = [];
  const f = async (url, init) => {
    calls.push(url);
    if (init.method === "GET") return { ok: true, status: 200, json: async () => ({ status: "ERROR", error_message: "x" }) };
    return { ok: true, status: 200, json: async () => ({ id: "c" }) };
  };
  await assert.rejects(publishText("x", { fetchImpl: f, waitMs: 0, pollMs: 0, env: { THREADS_USER_ID: "1" } }), /ERROR/);
  assert.ok(!calls.some((u) => u.includes("threads_publish")));
});

test("Threadsの文字数：絵文字はUTF-8のバイト数で数える", async () => {
  const { countChars } = await import("../lib/rules.mjs");
  assert.equal(countChars("あいう"), 3);
  assert.equal(countChars("🌱今夜"), 6);
});

test("Threads投稿：APIエラーとユーザーID未設定はエラーにする", async () => {
  const errFetch = async () => ({ ok: false, status: 400, json: async () => ({ error: { message: "bad" } }) });
  await assert.rejects(publishText("x", { fetchImpl: errFetch, waitMs: 0, env: { THREADS_USER_ID: "1" } }), ThreadsError);
  await assert.rejects(publishText("x", { fetchImpl: errFetch, waitMs: 0, env: {} }), /THREADS_USER_ID/);
});

test("投稿ログ：失敗した行は投稿済みに数えない／日本時間の変換", () => {
  const log = [{ slot_id: "a", status: "failed" }, { slot_id: "b", status: "posted", post_id: "9" }];
  assert.equal(findPosted("a", log), null);
  assert.equal(findPosted("b", log).post_id, "9");
  assert.equal(new Date(jstToEpoch("2026-12-06", "21:00")).toISOString(), "2026-12-06T12:00:00.000Z");
});

test("問いかけ投稿：土曜だけ21:30の枠ができ、形のチェックが効く", async () => {
  const { slotsFor } = await import("../lib/config.mjs");
  const sat = slotsFor("2026-12-19").find((s) => s.type === "question");
  assert.equal(sat?.time, "21:30");
  assert.equal(slotsFor("2026-12-18").some((s) => s.type === "question"), false);
  const Q = "好きな人からの返信、何時間来なかったら不安になる？\n\nわたしは3時間くらいで、そわそわしちゃいます。どんな答えでも大丈夫です\n\nよかったら、リプで教えてね👇";
  assert.deepEqual(checkPost(Q, "question", {}).errors, []);
  assert.ok(checkPost(Q.replace("不安になる？", "不安になる"), "question", {}).errors.some((e) => e.includes("？")));
  assert.ok(checkPost(Q.replace("よかったら、リプで教えてね👇", "おやすみなさい"), "question", {}).errors.some((e) => e.includes("最後の行")));
  assert.ok(checkPost(Q.replace("どんな答えでも", "今だけ限定で。どんな答えでも"), "question", {}).errors.some((e) => e.includes("急かす")));
  const N = "好きな人からの返信、\n何時間来なかったら不安になりますか？\n\n①1時間で、もうそわそわ\n②3時間くらいまでは平気\n③半日なら待てる\n④1日来なくても気にならない\n\n私は②。\n\nよかったら、番号でリプしてね👇";
  assert.deepEqual(checkPost(N, "question", {}).errors, []);
  assert.ok(checkPost(N.replace("番号でリプしてね", "リプで教えてね"), "question", {}).errors.some((e) => e.includes("最後の行")));
  assert.deepEqual(checkPost(N.replace("私は②。", "私は②。相手の名前やイニシャルは書かなくて大丈夫です。"), "question", {}).errors, []);
  assert.ok(checkPost(N.replace("私は②。", "私は②。気になる相手のイニシャルをコメントしてください。"), "question", {}).errors.some((e) => e.includes("個人")));
  const { questionPrompt } = await import("../lib/prompt.mjs");
  assert.ok(questionPrompt({ date: "2026-12-19", weekday: "土", time: "21:30" }, ["前の問い？"]).includes("  - 前の問い？"));
});

test("お昼の予告：月曜以外に12:15の枠ができ、カード名や焦らせる言葉を止める", async () => {
  const { slotsFor } = await import("../lib/config.mjs");
  assert.equal(slotsFor("2026-12-08").find((s) => s.type === "teaser")?.time, "12:15");
  assert.equal(slotsFor("2026-12-14").some((s) => s.type === "teaser"), false);
  const T = "返事を待つ日ってありますよね。\n\n責めなくて大丈夫。\n\n今夜19時、片想いのあの人の本音をカードで1枚引きます🃏\nよかったら、夜にまた来てくださいね🌙";
  assert.deepEqual(checkPost(T, "teaser", { card_names: ["力", "塔"] }).errors, []);
  assert.ok(checkPost(T.replace("責めなくて", "塔のカードが出ました。責めなくて"), "teaser", { card_names: ["塔"] }).errors.some((e) => e.includes("カード")));
  assert.ok(checkPost(T.replace("責めなくて", "見逃さないで。責めなくて"), "teaser", { card_names: [] }).errors.some((e) => e.includes("焦らせる")));
});
