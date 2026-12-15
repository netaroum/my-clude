// ===== ルートと登山計画 =====
// 歩行時間は DIN 33466 の式: 水平 4km/h、登り 300m/h、下り 500m/h。
// 大きい方 + 小さい方の半分。1時間歩くごとに10分の休憩を足す。
function legMinutes(distM, upM, dnM) {
  const h = distM / 1000 / 4, v = upM / 300 + dnM / 500;
  return (Math.max(h, v) + Math.min(h, v) / 2) * 60;
}
const withBreaks = min => min + Math.floor(min / 60) * 10;
const clock = min => { min = Math.round(min); const h = Math.floor(min / 60), mm = ((min % 60) + 60) % 60; return `${h}:${String(mm).padStart(2, "0")}`; };
const dur = min => { min = Math.round(min); const h = Math.floor(min / 60), mm = min % 60; return h ? `${h}時間${mm ? mm + "分" : ""}` : `${mm}分`; };

// 日の出・日の入り (NOAA の簡易式、日本時間)
function sunTimes(dateStr, lat, lon) {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const n = Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 1)) / 864e5) + 1;
  const g = 2 * Math.PI / 365 * (n - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const r = Math.PI / 180, la = lat * r;
  const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(la) * Math.cos(dec)) - Math.tan(la) * Math.tan(dec)) / r;
  return { rise: 720 - 4 * (lon + ha) - eq + 540, set: 720 - 4 * (lon - ha) - eq + 540 };
}

function planTimes(m) {
  const rt = ROUTES[m.id], pace = Number(state.plan.pace);
  const up = withBreaks((rt ? legMinutes(rt.du, rt.up, 0) : m.t * 60 * 0.55) * pace);
  const down = withBreaks((rt ? legMinutes(rt.dd, 0, rt.dn) : m.t * 60 * 0.45) * pace);
  const [hh, mm] = (state.plan.start || "08:00").split(":").map(Number);
  const start = hh * 60 + mm, rest = Number(state.plan.rest);
  return { start, up, down, rest, summit: start + up, leave: start + up + rest, end: start + up + rest + down };
}

function profileSvg(m, rt) {
  const pts = rt.e ? rt.p : rt.p.slice(0, rt.si + 1);
  const dist = [0];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const dy = (b[0] - a[0]) * 110540, dx = (b[1] - a[1]) * 111320 * Math.cos(a[0] * Math.PI / 180);
    dist.push(dist[i - 1] + Math.hypot(dx, dy));
  }
  const W = 600, H = 180, L = 44, Rr = 14, T = 26, B = 26;
  const total = dist[dist.length - 1] / 1000;
  const els = pts.map(p => p[2]);
  const lo = Math.floor(Math.min(...els) / 100) * 100, hi = Math.ceil(Math.max(...els, m.e) / 100) * 100;
  const X = km => L + km / total * (W - L - Rr), Y = e => T + (1 - (e - lo) / (hi - lo || 1)) * (H - T - B);
  const line = pts.map((p, i) => `${X(dist[i] / 1000).toFixed(1)},${Y(p[2]).toFixed(1)}`).join(" ");
  const stepKm = total > 8 ? 2 : total > 3 ? 1 : 0.5, stepE = (hi - lo) > 800 ? 400 : (hi - lo) > 400 ? 200 : 100;
  let grid = "";
  for (let e = lo; e <= hi; e += stepE) grid += `<line class="grid" x1="${L}" x2="${W - Rr}" y1="${Y(e)}" y2="${Y(e)}"/><text x="${L - 6}" y="${Y(e) + 4}" text-anchor="end">${e}</text>`;
  for (let k = 0; k <= total + 1e-6; k += stepKm) grid += `<text x="${X(k)}" y="${H - 8}" text-anchor="middle">${k}${k === 0 ? "" : ""}</text>`;
  const si = rt.e ? rt.si : pts.length - 1, sx = X(dist[si] / 1000), sy = Y(pts[si][2]);
  const anchor = sx > W - 90 ? "end" : "middle";
  return `<svg class="profile" viewBox="0 0 ${W} ${H}" role="img" aria-label="標高グラフ。起点から山頂まで ${total.toFixed(1)}キロ">
    ${grid}
    <text x="${W - Rr}" y="${H - 8}" text-anchor="end" class="unit">km</text><text x="${L - 6}" y="${T - 12}" text-anchor="end" class="unit">m</text>
    <polygon class="area" points="${X(0)},${Y(lo)} ${line} ${X(total)},${Y(lo)}"/>
    <polyline class="line" points="${line}"/>
    <circle class="sum" cx="${sx}" cy="${sy}" r="4.5"/>
    <text class="sumlabel" x="${sx}" y="${sy - 9}" text-anchor="${anchor}">山頂 ${m.e}m</text>
  </svg>`;
}

function planOutHtml(m) {
  const rt = ROUTES[m.id], p = planTimes(m);
  const date = state.plan.date || todayStr();
  const sun = sunTimes(date, m.lat, m.lon);
  const from = rt ? rt.s : "登山口", to = rt && rt.e ? rt.e : from;
  const margin = sun.set - p.end;
  const latest = sun.set - 90 - (p.end - p.start);
  const note = margin >= 120 ? ["ok", `日の入り（${clock(sun.set)}）の${dur(margin)}前に下山できます。`]
    : margin >= 60 ? ["warn", `日の入り（${clock(sun.set)}）まで${dur(margin)}しかありません。出発を早めると安心です。`]
    : ["bad", `日の入り（${clock(sun.set)}）に間に合わない、またはぎりぎりの計画です。遅くとも ${clock(latest)} までに出発してください。`];
  return `
    <ol class="tt">
      <li><time>${clock(p.start)}</time><span>出発<small>${esc(from)}</small></span></li>
      <li><time>${clock(p.summit)}</time><span>山頂に到着<small>登り ${dur(p.up)}（休憩込み）</small></span></li>
      <li><time>${clock(p.leave)}</time><span>山頂を出発<small>山頂で ${dur(p.rest)} 休憩</small></span></li>
      <li><time>${clock(p.end)}</time><span>${rt && rt.e ? "到着" : "下山"}<small>${esc(to)}${rt && rt.e ? "" : "に戻る"}・下り ${dur(p.down)}</small></span></li>
    </ol>
    <p class="sunnote ${note[0]}">${note[1]}</p>
    <p class="plan-foot">日の出 ${clock(sun.rise)} ／ 日の入り ${clock(sun.set)}。日の入りの1時間半前に下山するなら、出発は ${clock(latest)} までに。ロープウェイやバスの最終便も確かめてください。</p>`;
}

function routeHtml(m) {
  const rt = ROUTES[m.id];
  const stats = rt ? `<div class="route-stats">
      <span>起点 <b class="jp">${esc(rt.s)}</b></span>
      <span>${rt.e ? "山頂まで" : "片道"} <b>${(rt.du / 1000).toFixed(1)} km</b></span>
      <span>登り <b>+${rt.up} m</b></span>
      ${rt.e ? `<span>山頂から${esc(rt.e)}まで <b>${(rt.dd / 1000).toFixed(1)} km</b>・下り <b>−${rt.dn} m</b></span>` : ""}
    </div>
    ${profileSvg(m, rt)}
    <p class="route-note">${rt.e ? "" : "下りは同じ道を戻る計算です。"}赤い線のルートは3D地形でも見られます。ルートはOpenStreetMapの道のデータから起点と山頂を結ぶ最短の道を自動で選んだ目安で、おすすめコースと違う道になることがあります。</p>`
    : `<p class="route-note">時刻はこの山のコースタイムの目安（往復 ${m.t} 時間）から計算しています。登山道の線と標高グラフは準備中です。</p>`;
  const pl = state.plan;
  return `<div class="route">
    <h3 style="margin:0">ルートと登山計画</h3>
    ${stats}
    <div class="plan-form">
      <label for="plan-date">登る日<input type="date" id="plan-date" value="${pl.date || todayStr()}"></label>
      <label for="plan-start">出発時刻<input type="time" id="plan-start" value="${pl.start}" step="300"></label>
      <label for="plan-rest">山頂での休憩<select id="plan-rest">${[15, 30, 45, 60].map(v => `<option value="${v}"${String(v) === pl.rest ? " selected" : ""}>${v}分</option>`).join("")}</select></label>
      <label for="plan-pace">歩くペース<select id="plan-pace">${[["1.25", "ゆっくり"], ["1", "ふつう"], ["0.85", "はやめ"]].map(([v, t]) => `<option value="${v}"${v === pl.pace ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    </div>
    <div id="plan-out">${planOutHtml(m)}</div>
  </div>`;
}

document.getElementById("panel").addEventListener("input", ev => {
  const id = ev.target.id;
  if (!/^plan-/.test(id) || id === "plan-out") return;
  const key = id.slice(5);
  state.plan[key] = ev.target.value;
  document.getElementById("plan-out").innerHTML = planOutHtml(M.find(x => x.id === state.sel));
});
