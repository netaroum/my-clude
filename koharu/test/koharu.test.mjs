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

🌱今日の一歩：叶えたいことを、ひとつ手帳に書いてみる`;
const EXP = { card_name: "星", orientation_ja: "正位置" };

test("テンプレート通りの投稿は合格", () => {
  const r = checkPost(GOOD, "tarot", EXP);
  assert.deepEqual(r.errors, []);
});

test("NGワード・今日の一歩なし・文字数オーバー・抽選と違うカードを検出", () => {
  assert.ok(checkPost(GOOD.replace("ようです", "ようです。必ず叶います"), "tarot", EXP).errors.some((e) => e.includes("必ず")));
  assert.ok(checkPost(GOOD.replace("返事の速さ", "このままだと別れる。返事の速さ"), "tarot", EXP).errors.some((e) => e.includes("不安")));
  assert.ok(checkPost(GOOD.replace("🌱今日の一歩：叶えたいことを、ひとつ手帳に書いてみる", "おやすみなさい"), "tarot", EXP).errors.some((e) => e.includes("今日の一歩")));
  assert.ok(checkPost(GOOD + "\n" + "あ".repeat(400), "tarot", EXP).errors.some((e) => e.includes("文字数")));
  assert.ok(checkPost(GOOD, "tarot", { card_name: "月", orientation_ja: "正位置" }).errors.some((e) => e.includes("カード名")));
  assert.ok(checkPost(GOOD.replace("あの人は", "鑑定歴10年の私から。あの人は"), "tarot", EXP).errors.some((e) => e.includes("経歴")));
  assert.deepEqual(checkPost(GOOD.replace("返事の速さ", "恋バナの聞き役5年の私から。返事の速さ"), "tarot", EXP).errors, []);
});
