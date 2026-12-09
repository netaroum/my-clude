// 指示書 4章：カードはプログラムで本当にランダムに引く（AIに選ばせない）。
import fs from "node:fs";
import path from "node:path";
import { randomInt } from "node:crypto";
import {
  CARDS_PATH, DRAW_LOG_PATH, REVERSED_RATE, DEDUPE_DAYS, ZODIAC, daysBetween,
} from "./config.mjs";

export function loadCards() {
  return JSON.parse(fs.readFileSync(CARDS_PATH, "utf8")).cards;
}

export function readDrawLog() {
  if (!fs.existsSync(DRAW_LOG_PATH)) return [];
  return fs.readFileSync(DRAW_LOG_PATH, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

function appendDrawLog(entry) {
  fs.mkdirSync(path.dirname(DRAW_LOG_PATH), { recursive: true });
  fs.appendFileSync(DRAW_LOG_PATH, JSON.stringify(entry) + "\n");
}

/** 暗号論的乱数で 0〜1 未満の値 */
function random01() {
  return randomInt(0, 1_000_000) / 1_000_000;
}

function drawOrientation() {
  return random01() < REVERSED_RATE ? "reversed" : "upright";
}

export const ORIENTATION_JA = { upright: "正位置", reversed: "逆位置" };

/**
 * 本音タロット用に1枚引く。
 * 対象日の前後 DEDUPE_DAYS 日以内に引いたカード（本音タロット）は除外して引き直す。
 * 同じ slot_id がすでにログにあれば、その結果を返す（同じ日を引き直さない）。
 */
export function drawTarot(slot, cards = loadCards(), log = readDrawLog()) {
  const existing = log.find((e) => e.slot_id === slot.slot_id);
  if (existing) return { ...existing, reused: true };

  const recent = new Set(
    log
      .filter((e) => e.type === "tarot" && Math.abs(daysBetween(e.date, slot.date)) <= DEDUPE_DAYS)
      .map((e) => e.card_id),
  );
  let card;
  let redraws = 0;
  for (;;) {
    card = cards[randomInt(0, cards.length)];
    if (!recent.has(card.id)) break;
    redraws += 1; // 3日以内に出たカードなので引き直し
  }
  const orientation = drawOrientation();
  const entry = {
    slot_id: slot.slot_id,
    date: slot.date,
    time: slot.time,
    type: "tarot",
    card_id: card.id,
    card_name: card.name,
    orientation,
    redraws,
    post_id: null,
    drawn_at: new Date().toISOString(),
  };
  appendDrawLog(entry);
  return entry;
}

/**
 * 星座ランキング用：星座ごとにランダムで1枚ずつ（重複なし）引き、
 * カードの恋愛スコアの高い順に並べる。同点の順番もランダム。
 */
export function drawZodiac(slot, cards = loadCards(), log = readDrawLog()) {
  const existing = log.find((e) => e.slot_id === slot.slot_id);
  if (existing) return { ...existing, reused: true };

  const pool = [...cards];
  const draws = ZODIAC.map((sign) => {
    const card = pool.splice(randomInt(0, pool.length), 1)[0];
    const orientation = drawOrientation();
    return {
      sign,
      card_id: card.id,
      card_name: card.name,
      orientation,
      score: card[orientation].score,
      tiebreak: randomInt(0, 1_000_000),
    };
  });
  draws.sort((a, b) => b.score - a.score || a.tiebreak - b.tiebreak);
  const ranking = draws.map(({ tiebreak, ...d }, i) => ({ rank: i + 1, ...d }));
  const entry = {
    slot_id: slot.slot_id,
    date: slot.date,
    time: slot.time,
    type: "zodiac",
    ranking,
    post_id: null,
    drawn_at: new Date().toISOString(),
  };
  appendDrawLog(entry);
  return entry;
}

/** 受け入れ条件：同じカードが3日以内に重複していないか（本音タロットのみ） */
export function findDuplicates(log = readDrawLog()) {
  const tarot = log.filter((e) => e.type === "tarot");
  const dups = [];
  for (let i = 0; i < tarot.length; i++) {
    for (let j = i + 1; j < tarot.length; j++) {
      const a = tarot[i];
      const b = tarot[j];
      if (a.card_id === b.card_id && Math.abs(daysBetween(a.date, b.date)) <= DEDUPE_DAYS) {
        dups.push([a.slot_id, b.slot_id, a.card_name]);
      }
    }
  }
  return dups;
}

/**
 * リプへのお返し用に1枚引く（2026-12-12 の問いかけ投稿から）。
 * 本音タロットの重複チェックには混ぜないので、別のログに残す。同じ人（slot＋who）には引き直さない。
 */
export function drawReplyCard(slotId, who, cards = loadCards(), logPath = path.join(path.dirname(DRAW_LOG_PATH), "reply_card_log.jsonl")) {
  const log = fs.existsSync(logPath) ? fs.readFileSync(logPath, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const existing = log.find((e) => e.slot_id === slotId && e.who === who);
  if (existing) return { ...existing, reused: true };
  const card = cards[randomInt(0, cards.length)];
  const entry = { slot_id: slotId, who, card_id: card.id, card_name: card.name, orientation: drawOrientation(), drawn_at: new Date().toISOString() };
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.appendFileSync(logPath, JSON.stringify(entry) + "\n");
  return entry;
}
