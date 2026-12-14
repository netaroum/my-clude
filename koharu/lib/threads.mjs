// Threads API でテキスト投稿する（指示書 7章5）。
//
// 2026-12-06 に公式ドキュメント（developers.facebook.com/docs/threads の posts / troubleshooting /
// threads-profiles / insights / long-lived-tokens）で確認した内容：
//   - ホストは graph.threads.com（ドキュメントの例はすべてこちら）
//   - コンテナ作成：POST /v1.0/{user-id}/threads   media_type=TEXT, text（任意で is_made_with_ai=true）
//   - 公開：        POST /v1.0/{user-id}/threads_publish   creation_id
//   - 作成から公開まで約30秒待つ。状態は GET /v1.0/{container-id}?fields=status,error_message
//     （FINISHED / IN_PROGRESS / ERROR / EXPIRED / PUBLISHED。確認は1分に1回、5分まで）
//   - 自分のユーザーID：GET /v1.0/me?fields=id,username
//   - 反応：GET /v1.0/{media-id}/insights?metric=views,likes,replies,reposts,quotes
//   - 権限：threads_basic, threads_content_publish（アプリ公開前は Threads テスターのアカウントだけ）
//   - テキストは500文字まで。絵文字は UTF-8 のバイト数で数える。24時間で250投稿まで
//   - 長期トークンは60日。GET /refresh_access_token?grant_type=th_refresh_token で延長できる
//
// 認証：環境変数 THREADS_ACCESS_TOKEN があれば access_token パラメータに付ける（ドキュメントの方式）。
//   なければ付けずに送り、クラウド環境のネットワーク秘密情報として保存したトークンを、
//   プロキシが Authorization: Bearer ヘッダーに入れる運用を想定する。
//   ※ヘッダー方式はドキュメントに記載がないので、最初に `koharu.mjs whoami` で通るか確かめる。
const BASE = "https://graph.threads.com/v1.0";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export class ThreadsError extends Error {}

export function threadsConfig(env = process.env, { needUserId = true } = {}) {
  const userId = env.THREADS_USER_ID;
  if (needUserId && !userId) throw new ThreadsError("THREADS_USER_ID が設定されていません（Threads のユーザーID。秘密情報ではない。`koharu.mjs whoami` で確認できる）");
  return { userId, token: env.THREADS_ACCESS_TOKEN || null };
}

async function call(fetchImpl, method, url, params, token) {
  const q = new URLSearchParams(params);
  if (token) q.set("access_token", token);
  const res = method === "GET"
    ? await fetchImpl(`${url}?${q}`, { method })
    : await fetchImpl(url, { method, body: q });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const msg = json.error?.message ?? `HTTP ${res.status}`;
    throw new ThreadsError(`Threads API エラー：${msg}`);
  }
  return json;
}

/** トークンの持ち主（id, username）を返す。読み取りだけなので、接続の確認に使う */
export async function whoami({ fetchImpl = fetch, env = process.env } = {}) {
  const { token } = threadsConfig(env, { needUserId: false });
  return call(fetchImpl, "GET", `${BASE}/me`, { fields: "id,username" }, token);
}

/** 投稿の反応（views, likes, replies, reposts, quotes）を {name: value} で返す */
export async function getInsights(mediaId, { fetchImpl = fetch, env = process.env } = {}) {
  const { token } = threadsConfig(env, { needUserId: false });
  const r = await call(fetchImpl, "GET", `${BASE}/${mediaId}/insights`, { metric: "views,likes,replies,reposts,quotes" }, token);
  return Object.fromEntries((r.data ?? []).map((m) => [m.name, m.values?.[0]?.value ?? m.total_value?.value ?? null]));
}

/**
 * テキストを1件投稿して、投稿IDを返す。
 * @param {string} text
 * @param {{fetchImpl?: typeof fetch, waitMs?: number, pollMs?: number, aiLabel?: boolean, env?: object}} [opts]
 */
export async function publishText(text, { fetchImpl = fetch, waitMs = 30_000, pollMs = 60_000, aiLabel = false, env = process.env } = {}) {
  const { userId, token } = threadsConfig(env);
  const params = { media_type: "TEXT", text };
  if (aiLabel) params.is_made_with_ai = "true";
  const container = await call(fetchImpl, "POST", `${BASE}/${userId}/threads`, params, token);
  if (!container.id) throw new ThreadsError("コンテナIDが返ってきませんでした");
  await sleep(waitMs);
  // 公開できる状態（FINISHED）か確かめる。IN_PROGRESS なら1分おきに、5回まで待つ
  for (let i = 0; ; i++) {
    const st = await call(fetchImpl, "GET", `${BASE}/${container.id}`, { fields: "status,error_message" }, token);
    if (st.status === "FINISHED" || st.status === undefined) break;
    if (st.status !== "IN_PROGRESS" || i >= 5) {
      throw new ThreadsError(`コンテナを公開できません（status=${st.status}${st.error_message ? `、${st.error_message}` : ""}）`);
    }
    await sleep(pollMs);
  }
  const published = await call(fetchImpl, "POST", `${BASE}/${userId}/threads_publish`, { creation_id: container.id }, token);
  if (!published.id) throw new ThreadsError("投稿IDが返ってきませんでした");
  return { postId: published.id, containerId: container.id };
}
