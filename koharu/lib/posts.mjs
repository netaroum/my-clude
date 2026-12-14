// 投稿ログ（指示書 7章6）。二重投稿を防ぐため、投稿のたびに1行追記する。
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { POST_LOG_PATH } from "./config.mjs";

export function readPostLog() {
  if (!fs.existsSync(POST_LOG_PATH)) return [];
  return fs.readFileSync(POST_LOG_PATH, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

export function appendPostLog(entry) {
  fs.mkdirSync(path.dirname(POST_LOG_PATH), { recursive: true });
  fs.appendFileSync(POST_LOG_PATH, JSON.stringify(entry) + "\n");
}

/** その枠がすでに投稿済みなら、投稿ログの行を返す */
export function findPosted(slotId, log = readPostLog()) {
  return log.find((e) => e.slot_id === slotId && e.status === "posted") ?? null;
}

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

/** "YYYY-MM-DD" と "HH:MM"（日本時間）を UNIX ミリ秒に */
export function jstToEpoch(date, time) {
  return Date.parse(`${date}T${time}:00+09:00`);
}
