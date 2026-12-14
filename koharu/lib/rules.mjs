// 指示書 6章：トーンと表現のルールの機械チェック。
// 機械で判定できない項目（特定の人・有名人への言及、責める・急かすニュアンス等）は
// .claude/skills/koharu-rule-check/SKILL.md の目視チェックで補う。
import { MAX_CHARS, ZODIAC } from "./config.mjs";

/** NGルール。pattern は正規表現。追加・修正したら指示書の6章にも反映する */
export const NG_RULES = [
  { category: "断定・的中アピール", patterns: [/当た(る|り|った|ります)/, /必ず/, /絶対/, /的中/, /100\s*[%％]/, /確実/, /間違いなく/, /運命の人確定/] },
  { category: "不安をあおる表現", patterns: [/このままだと/, /このままでは/, /別れる/, /別れます/, /破局/, /不幸/, /手遅れ/, /後悔(する|します)/, /最悪/, /危険/, /警告/] },
  { category: "急かす表現", patterns: [/急いで/, /今すぐ.{0,8}(ない|しないと)/, /しないと.{0,6}(だめ|ダメ|手遅れ|後悔)/, /残り\s*[0-9０-９一二三四五]+\s*(枠|名|件|人|席)/, /今だけ(の|限定|価格|特別|特典)/, /期間限定/, /数量限定/, /先着/, /最安値/, /締め切り間近/, /ラストチャンス/, /セール/] },
  { category: "霊感商法・スピリチュアル商品", patterns: [/お祓い/, /祈祷/, /祈禱/, /除霊/, /霊視/, /波動/, /施術/, /浄化/, /パワーストーン/, /開運(グッズ|アイテム|商品|ブレス)/, /守護霊/, /悪霊/, /呪い/, /縁切り/, /買わないと/, /(持た|使わ)ないと.{0,6}(不幸|悪い|運が)/] },
  { category: "健康・病気・妊娠", patterns: [/病気/, /病院/, /健康/, /体調/, /妊娠/, /妊活/, /出産/, /寿命/] },
  { category: "複雑恋愛（不倫・略奪・復讐など）", patterns: [/不倫/, /略奪/, /復讐/, /浮気/, /既婚/, /奪(う|い|って)/, /W不倫/] },
  { category: "経歴の誇張", patterns: [/鑑定(歴|実績|数)/, /\d+\s*(人|名)(以上)?を?(鑑定|占)/, /占い歴/, /プロ占い師/, /カリスマ/] },
  { category: "商品の押し売り・誘導（未決事項）", patterns: [/https?:\/\//, /\bnote\b/i, /購入/, /有料/, /無料診断/, /相性診断/, /プロフ(ィール)?の?リンク/, /リンクから/, /\bDM\b/, /申し込/] },
];

// 経歴で唯一使ってよい表現
const ALLOWED_CAREER = "恋バナの聞き役5年";

// Threads の数え方：ふつうの文字は1文字、絵文字は UTF-8 のバイト数（例：🌱は4）で数える（公式ドキュメント）
const EMOJI_PART = /[\p{Extended_Pictographic}\u200d\ufe0f\u{1F3FB}-\u{1F3FF}]/u;
export function countChars(text) {
  let n = 0;
  for (const ch of text) n += EMOJI_PART.test(ch) ? Buffer.byteLength(ch, "utf8") : 1;
  return n;
}

function lines(text) {
  return text.replace(/\r\n/g, "\n").split("\n");
}

function checkNg(text) {
  const errors = [];
  const scrubbed = text.replaceAll(ALLOWED_CAREER, "");
  for (const rule of NG_RULES) {
    for (const p of rule.patterns) {
      const m = scrubbed.match(p);
      if (m) errors.push(`NG表現（${rule.category}）：「${m[0]}」`);
    }
  }
  return errors;
}

function checkTarot(text, expected) {
  const errors = [];
  const ls = lines(text).map((l) => l.trimEnd());
  const nonEmpty = ls.filter((l) => l.trim() !== "");
  if (ls[0] !== "このメッセージが届いたあなたへ🃏") errors.push("1行目がテンプレート「このメッセージが届いたあなたへ🃏」と違う");
  const m = (ls[1] ?? "").match(/^【あの人の本音】(.+)（(正位置|逆位置)）$/);
  if (!m) {
    errors.push("2行目が「【あの人の本音】{カード名}（{正位置/逆位置}）」の形になっていない");
  } else if (expected) {
    if (m[1] !== expected.card_name) errors.push(`カード名が抽選結果と違う（本文：${m[1]} / 抽選：${expected.card_name}）`);
    if (m[2] !== expected.orientation_ja) errors.push(`正逆が抽選結果と違う（本文：${m[2]} / 抽選：${expected.orientation_ja}）`);
  }
  const stepCount = (text.match(/今夜の一歩/g) || []).length;
  if (stepCount === 0) errors.push("「🌱今夜の一歩：」がない");
  if (stepCount > 1) errors.push("「今夜の一歩」が複数ある（1つだけにする）");
  const last = nonEmpty.at(-1) ?? "";
  const sm = last.match(/^🌱今夜の一歩：(.+)$/);
  if (!sm) errors.push("最後の行が「🌱今夜の一歩：{行動}」になっていない（前向きな一歩で締める）");
  else if (sm[1].trim().length < 4) errors.push("「今夜の一歩」の中身が短すぎる");
  if (ls[2] !== undefined && ls[2].trim() !== "") errors.push("3行目は空行にする（テンプレートの段落）");
  return errors;
}

function checkZodiac(text, expected) {
  const errors = [];
  const ls = lines(text).map((l) => l.trimEnd());
  const nonEmpty = ls.filter((l) => l.trim() !== "");
  if (ls[0] !== "今週、恋が動く星座🌙") errors.push("1行目がテンプレート「今週、恋が動く星座🌙」と違う");
  if (nonEmpty.at(-1) !== "あなたの星座は何位だった？👇") errors.push("最後の行が「あなたの星座は何位だった？👇」になっていない");
  const rankLines = nonEmpty.filter((l) => /^(👑)?\d+位 /.test(l));
  if (rankLines.length !== 12) errors.push(`順位の行が12行ない（${rankLines.length}行）`);
  const seen = new Set();
  rankLines.forEach((l, i) => {
    const m = l.match(/^(👑)?(\d+)位 (\S+?)：(.+)$/);
    if (!m) { errors.push(`順位の行の形が違う：「${l}」`); return; }
    const rank = Number(m[2]);
    if (rank !== i + 1) errors.push(`順位が順番になっていない：「${l}」`);
    if (rank === 1 && !m[1]) errors.push("1位に👑がない");
    if (rank !== 1 && m[1]) errors.push(`👑は1位だけ：「${l}」`);
    if (!ZODIAC.includes(m[3])) errors.push(`星座名が不明：「${m[3]}」`);
    if (seen.has(m[3])) errors.push(`星座が重複：「${m[3]}」`);
    seen.add(m[3]);
    if (m[4].trim().length < 4) errors.push(`${rank}位の一言が短すぎる`);
    const exp = expected?.ranking?.[i];
    if (exp && exp.sign !== m[3]) errors.push(`${rank}位の星座が抽選結果と違う（本文：${m[3]} / 抽選：${exp.sign}）`);
  });
  return errors;
}

export const TEASER_CLOSING = "よかったら、夜にまた来てくださいね🌙";

function checkTeaser(text, cardNames = []) {
  const errors = [];
  const nonEmpty = lines(text).map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
  if (nonEmpty.at(-1) !== TEASER_CLOSING) errors.push(`最後の行が「${TEASER_CLOSING}」になっていない`);
  if (!nonEmpty.some((l) => l.startsWith("今夜19時、") && l.includes("カードで1枚引きます"))) errors.push("「今夜19時、〜をカードで1枚引きます🃏」の行がない");
  if (/【あの人の本音】|正位置|逆位置|今夜の一歩/.test(text) || cardNames.some((n) => text.includes(n))) errors.push("予告にカードの名前や結果が入っている");
  if (/見逃さないで|見ないと損|お見逃し/.test(text)) errors.push("焦らせる書き方（見逃さないで など）");
  if (countChars(text) > 250) errors.push(`お昼の予告は短く（${countChars(text)} / 250文字）`);
  return errors;
}

export const QUESTION_CLOSING = "よかったら、リプで教えてね👇";
// 番号の選択肢を付けたとき（2026-12-12 から試す）
export const QUESTION_CLOSING_NUMBERED = "よかったら、番号でリプしてね👇";
export const QUESTION_MAX_CHARS = 300;

function checkQuestion(text) {
  const errors = [];
  const ls = lines(text).map((l) => l.trimEnd());
  const nonEmpty = ls.filter((l) => l.trim() !== "");
  const firstPara = [];
  for (const l of ls) { if (l.trim() === "") break; firstPara.push(l); }
  if (!/[？?]$/.test(firstPara.at(-1) ?? "")) errors.push("最初の段落（問いかけ）が「？」で終わっていない");
  const numbered = /^[①②③④⑤]/m.test(text);
  const closing = numbered ? QUESTION_CLOSING_NUMBERED : QUESTION_CLOSING;
  if (nonEmpty.at(-1) !== closing) errors.push(`最後の行が「${closing}」になっていない`);
  if (numbered) {
    const choices = ls.filter((l) => /^[①②③④⑤]/.test(l));
    if (choices.length < 3 || choices.length > 5) errors.push(`選択肢は3〜4個に（今は${choices.length}個）`);
  }
  if (/今夜の一歩|【あの人の本音】|正位置|逆位置/.test(text)) errors.push("問いかけ投稿に占いの結果（カード・今夜の一歩）が入っている");
  if (countChars(text) > QUESTION_MAX_CHARS) errors.push(`問いかけ投稿は短く（${countChars(text)} / ${QUESTION_MAX_CHARS}文字）`);
  // 名前・イニシャル・連絡先・住まいを「書いて／教えて」と頼んでいたら止める（「書かなくて大丈夫」は通す）
  if (/(名前|イニシャル|連絡先|LINE|どこに住|住んでいる)[^。\n]{0,12}(教えて|書いて|コメントして|送って|ください)/.test(text)) errors.push("個人が特定される情報（名前・イニシャル・連絡先・住まい）を聞いている");
  return errors;
}

/**
 * 投稿文をチェックする。
 * @param {string} text 本文
 * @param {"tarot"|"zodiac"} type
 * @param {object} [expected] 抽選結果（tarot: {card_name, orientation_ja} / zodiac: {ranking}）
 * @returns {{ok: boolean, chars: number, errors: string[]}}
 */
export function checkPost(text, type, expected) {
  const errors = [];
  const chars = countChars(text);
  if (!text.trim()) errors.push("本文が空");
  if (chars > MAX_CHARS) errors.push(`文字数オーバー（${chars} / ${MAX_CHARS}文字）`);
  errors.push(...checkNg(text));
  if (type === "tarot") errors.push(...checkTarot(text, expected));
  else if (type === "zodiac") errors.push(...checkZodiac(text, expected));
  else if (type === "question") errors.push(...checkQuestion(text));
  else if (type === "teaser") errors.push(...checkTeaser(text, expected?.card_names ?? []));
  else errors.push(`不明な投稿タイプ：${type}`);
  return { ok: errors.length === 0, chars, errors };
}
