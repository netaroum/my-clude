// 指示書 3章（投稿スケジュール）と 2章（ペルソナ）の設定。
// スケジュールを変えるときはここと docs/koharu_auto_post_spec.md を両方直す。
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CARDS_PATH = path.join(ROOT, "data", "tarot_major.json");
export const DRAW_LOG_PATH = process.env.KOHARU_DRAW_LOG ?? path.join(ROOT, "logs", "draw_log.jsonl");
export const POST_LOG_PATH = process.env.KOHARU_POST_LOG ?? path.join(ROOT, "logs", "post_log.jsonl");
export const OUTPUT_DIR = path.join(ROOT, "output");
export const WORK_DIR = path.join(ROOT, "work");

export const REVERSED_RATE = 0.3; // 逆位置は3割程度
export const DEDUPE_DAYS = 3;     // 同じカードが3日以内にかぶったら引き直す
export const MAX_CHARS = 500;     // Threadsの上限

// 受け入れ条件：最初の1週間は「生成→スプレッドシートに下書き→人が確認→投稿」。
// true のあいだは、スプレッドシートで「確認ステータス＝OK」の投稿だけを公開する（publish に --approved が必要）。
// 確認ステップをやめるときは false にして、指示書10章にも書く。
export const REQUIRE_REVIEW = true;
// 投稿のしかた。"manual"＝自分でThreadsに投稿する（いま）／"auto"＝Threads APIで自動投稿（トークンが必要）
export const POST_MODE = "manual";
// Threads の「AIで作成」ラベル（is_made_with_ai）。付けるかはユーザーが決める（指示書10章）
export const THREADS_AI_LABEL = false;
// due コマンドが「いま投稿する枠」とみなす範囲（予定時刻の何分前〜何分後まで）
export const DUE_WINDOW_MIN = { before: 10, after: 60 };

export const PERSONAS = {
  saki: "さき（31歳・会社員）交際3年、プロポーズの気配なし。周りの結婚ラッシュで焦る。「当たる」より背中を押してほしい",
  yui: "ゆい（27歳・会社員）職場の先輩に片想い。LINEの返信が遅いと一日中気になる",
  mana: "まな（29歳）失恋から1年。次はちゃんと大切にされたい。出会い待ち",
};

// 0=日 … 6=土
const THEMES = {
  0: { theme: "これから出会う人／次の恋の本音", persona: "mana" },
  1: { theme: "交際中の彼の本音", persona: "saki" },
  2: { theme: "片想いのあの人の本音", persona: "yui" },
  3: { theme: "結婚を意識した彼の本音", persona: "saki" },
  4: { theme: "片想いのあの人の本音", persona: "yui" },
  5: { theme: "これから出会う人／次の恋の本音", persona: "mana" },
  6: { theme: "交際中の彼の本音", persona: "saki" },
};

// 投稿時刻（日本時間）。変えるときは指示書3章も直す
export const TIMES = { tarot: "19:00", zodiac: "06:30", question: "21:30", teaser: "12:15" };

// 投稿タイプの表示名
export const TYPE_LABEL = { tarot: "あの人の本音タロット", zodiac: "恋が動く星座", question: "恋バナの問いかけ", teaser: "お昼の予告" };

export const WEEKDAY_JA = ["日", "月", "火", "水", "木", "金", "土"];

export const ZODIAC = [
  "おひつじ座", "おうし座", "ふたご座", "かに座", "しし座", "おとめ座",
  "てんびん座", "さそり座", "いて座", "やぎ座", "みずがめ座", "うお座",
];

/** "YYYY-MM-DD" の曜日（0=日）。タイムゾーンに左右されないよう UTC で計算する */
export function weekdayOf(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** その日の投稿枠（時刻順） */
export function slotsFor(date) {
  const wd = weekdayOf(date);
  const slots = [];
  if (wd === 1) {
    slots.push({ date, time: TIMES.zodiac, type: "zodiac", theme: "今週、恋が動く星座（12星座）", persona: "all" });
  }
  const t = THEMES[wd];
  if (wd !== 1) {
    // お昼の予告（2026-12-08 決定・同日から）。夜19時の本音タロットのテーマを先に出して、夜も見に来てもらう。月曜は朝の星座があるので無し
    slots.push({ date, time: TIMES.teaser, type: "teaser", theme: t.theme, persona: t.persona });
  }
  slots.push({ date, time: TIMES.tarot, type: "tarot", theme: t.theme, persona: t.persona });
  if (wd === 6) {
    // 週1本の問いかけ投稿（2026-12-07 決定、12/12 から）。読者が自分の経験で答えられる問い。カードは引かない
    slots.push({ date, time: TIMES.question, type: "question", theme: "恋バナの問いかけ（聞き役）", persona: "all" });
  }
  return slots.map((s) => ({ ...s, weekday: WEEKDAY_JA[wd], slot_id: `${date}_${s.type}` }));
}
