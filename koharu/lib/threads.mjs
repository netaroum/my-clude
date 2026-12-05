// Threads API でテキスト投稿する（指示書 7章5）。
//
// ※要確認：公式ドキュメント（developers.facebook.com/docs/threads）をこの環境から読めなかったため、
//   エンドポイントとパラメータは実装時点の知識にもとづく。本番で使う前に、試験用アカウントで1回確かめること。
//   - コンテナ作成：POST https://graph.threads.net/v1.0/{user-id}/threads   media_type=TEXT, text
//   - 公開：        POST https://graph.threads.net/v1.0/{user-id}/threads_publish   creation_id
//   - 作成から公開まで、少し（目安30秒）待つことが推奨されている
//   - 必要な権限：threads_basic, threads_content_publish
//
// 認証：環境変数 THREADS_ACCESS_TOKEN があればクエリに付ける。
//   なければ付けずに送る（クラウド環境のネットワーク秘密情報として保存したトークンを、
//   プロキシが Authorization ヘッダーに入れる運用を想定）。
const BASE = "https://graph.threads.net/v1.0";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export class ThreadsError extends Error {}

export function threadsConfig(env = process.env) {
  const userId = env.THREADS_USER_ID;
  if (!userId) throw new ThreadsError("THREADS_USER_ID が設定されていません（Threads のユーザーID。秘密情報ではない）");
  return { userId, token: env.THREADS_ACCESS_TOKEN || null };
}

async function post(fetchImpl, url, params, token) {
  const body = new URLSearchParams(params);
  if (token) body.set("access_token", token);
  const res = await fetchImpl(url, { method: "POST", body });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    const msg = json.error?.message ?? `HTTP ${res.status}`;
    throw new ThreadsError(`Threads API エラー：${msg}`);
  }
  return json;
}

/**
 * テキストを1件投稿して、投稿IDを返す。
 * @param {string} text
 * @param {{fetchImpl?: typeof fetch, waitMs?: number, env?: object}} [opts]
 */
export async function publishText(text, { fetchImpl = fetch, waitMs = 30_000, env = process.env } = {}) {
  const { userId, token } = threadsConfig(env);
  const container = await post(fetchImpl, `${BASE}/${userId}/threads`, { media_type: "TEXT", text }, token);
  if (!container.id) throw new ThreadsError("コンテナIDが返ってきませんでした");
  await sleep(waitMs);
  const published = await post(fetchImpl, `${BASE}/${userId}/threads_publish`, { creation_id: container.id }, token);
  if (!published.id) throw new ThreadsError("投稿IDが返ってきませんでした");
  return { postId: published.id, containerId: container.id };
}
