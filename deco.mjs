// 邊框裝飾（膠捲、觀景窗、雜誌、手帳…）：畫在透明圖層上。decoKey 沒變就不用重畫
const p2 = n => String(Math.floor(n)).padStart(2, '0');
const tc = t => `${p2(t / 60)}:${p2(t % 60)}`;
const fadeK = t => t < 7 ? Math.floor(t * 10) : 999;
const LIVE = { vhs: t => Math.floor(t * 2), rec: t => Math.floor(t * 2), cctv: t => Math.floor(t * 4), xmas: t => Math.floor(t * 2), hud: t => Math.floor(t * 3), bday: () => 0, news: t => Math.floor(t * 15), player: t => Math.floor(t * 4), mvtitle: fadeK, ktvbox: fadeK };
export const decoKey = (d, t) => d ? d + (LIVE[d] ? LIVE[d](t) : 0) : '';
const sans = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', mono = '"Courier New",monospace';
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
const heart = (x, cx, cy, s) => { x.beginPath(); x.moveTo(cx, cy + s * .9); x.bezierCurveTo(cx - s * 1.5, cy - s * .1, cx - s * .8, cy - s * 1.1, cx, cy - s * .3); x.bezierCurveTo(cx + s * .8, cy - s * 1.1, cx + s * 1.5, cy - s * .1, cx, cy + s * .9); x.fill(); };
const star = (x, cx, cy, r, n = 5, k = .45) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); };
const hole = (x, W, H, inset, r, col) => { x.fillStyle = col; x.beginPath(); x.rect(0, 0, W, H); x.roundRect(inset[3], inset[0], W - inset[1] - inset[3], H - inset[0] - inset[2], r); x.fill('evenodd'); };

const pin = (x, cx, cy, s) => { x.beginPath(); x.arc(cx, cy - s * .5, s * .5, Math.PI, 0); x.lineTo(cx, cy + s * .6); x.closePath(); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy - s * .5, s * .2, 0, 7); x.fill(); };
const plane = (x, cx, cy, s, r) => { x.save(); x.translate(cx, cy); x.rotate(r); x.beginPath(); x.ellipse(0, 0, s * .55, s * .09, 0, 0, 7); x.fill(); for (const k of [1, -1]) { x.beginPath(); x.moveTo(-s * .05, 0); x.lineTo(-s * .25, k * s * .5); x.lineTo(s * .12, 0); x.fill(); x.beginPath(); x.moveTo(-s * .45, 0); x.lineTo(-s * .55, k * s * .2); x.lineTo(-s * .35, 0); x.fill(); } x.restore(); };
/** 日期字串 → {y,m,d,wd}；看不懂回傳 null */
const parseDate = s => { const q = String(s || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); if (!q) return null; const y = +q[1], m = +q[2], d = +q[3], o = new Date(y, m - 1, d); return o.getMonth() === m - 1 ? { y, m, d, wd: o.getDay() } : null; };

/** tx：模板文字（已經換好預設值）；uf：{fam, w} 使用者選的模板字型；D：影片總長 */
export function drawDeco(x, W, H, d, t, tx = {}, uf, D = 0) {
  const S = Math.min(W, H), m = S * .05, tall = H > W; x.save(); x.lineJoin = 'round'; uf ||= { fam: sans, w: 700 };
  const fnt = (sz, o) => o.u ? `${uf.w} ${Math.round(sz)}px ${uf.fam}` : `${o.w || 700} ${Math.round(sz)}px ${o.f || sans}`;
  const ls = (sz, o) => { if ('letterSpacing' in x) x.letterSpacing = o.ls ? Math.round(sz * o.ls) + 'px' : '0px'; };
  const wOf = (s, sz, o = {}) => { x.font = fnt(sz, o); ls(sz, o); return s ? x.measureText(s).width : 0; };
  /** 寫字；o.mw 太長會自動縮小；o.st 描邊色；回傳 {w, size} */
  const txt = (s, a, b, size, o = {}) => {
    if (!s) return { w: 0, size }; let w = wOf(s, size, o); if (o.mw && w > o.mw) { size *= o.mw / w; w = wOf(s, size, o); }
    x.textAlign = o.al || 'left'; x.textBaseline = o.bl || 'alphabetic';
    if (o.st) { x.strokeStyle = o.st; x.lineWidth = size * (o.sw || .12); x.strokeText(s, a, b); } if (o.c !== 'none') { x.fillStyle = o.c || '#fff'; x.fillText(s, a, b); } ls(size, {}); return { w, size };
  };
  const glowOn = () => { x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = S * .01; };
  if (d === 'vhs') { glowOn(); txt('PLAY ▶', m, m * 2, S * .045, { f: mono, c: 'rgba(255,255,255,.88)' }); txt(tc(t), W - m, m * 2, S * .045, { f: mono, al: 'right', c: 'rgba(255,255,255,.88)' }); if (Math.floor(t * 2) % 2 === 0) { x.fillStyle = '#ff4747'; x.beginPath(); x.arc(m * 1.6, H - m * 1.8, S * .018, 0, 7); x.fill(); } }
  else if (d === 'rec') {
    glowOn(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = S * .006; const q = S * .1, a = m, b = m, c = W - m, e = H - m;
    for (const [px, py, sx, sy] of [[a, b, 1, 1], [c, b, -1, 1], [a, e, 1, -1], [c, e, -1, -1]]) { x.beginPath(); x.moveTo(px + q * sx, py); x.lineTo(px, py); x.lineTo(px, py + q * sy); x.stroke(); }
    const k = S * .03; x.beginPath(); x.moveTo(W / 2 - k, H / 2); x.lineTo(W / 2 + k, H / 2); x.moveTo(W / 2, H / 2 - k); x.lineTo(W / 2, H / 2 + k); x.stroke();
    if (Math.floor(t * 2) % 2 === 0) { x.fillStyle = '#ff3b3b'; x.beginPath(); x.arc(m * 2.2, m * 2.3, S * .016, 0, 7); x.fill(); } txt('REC', m * 2.9, m * 2.62, S * .042, { f: mono }); txt(`00:${tc(t)}`, W - m * 2, m * 2.62, S * .042, { f: mono, al: 'right' });
    x.lineWidth = S * .005; x.strokeRect(W - m * 2 - S * .08, H - m * 2.7, S * .075, S * .036); x.fillStyle = '#fff'; x.fillRect(W - m * 2 - S * .074, H - m * 2.7 + S * .007, S * .046, S * .022); txt('4K 30', m * 2, H - m * 2, S * .036, { f: mono });
  } else if (d === 'date') { x.shadowColor = 'rgba(255,90,0,.9)'; x.shadowBlur = S * .012; const n = new Date(); txt(`'${p2(n.getFullYear() % 100)} ${p2(n.getMonth() + 1)} ${p2(n.getDate())}`, W - m * 1.2, H - m * 1.4, S * .055, { f: mono, al: 'right', c: '#ffae42' }); }
  else if (d === 'film') {
    const bw = S * .085; x.fillStyle = '#0b0a09'; const n = 14, L = tall ? H : W; x.fillRect(0, 0, tall ? bw : W, tall ? H : bw); x.fillRect(tall ? W - bw : 0, tall ? 0 : H - bw, tall ? bw : W, tall ? H : bw);
    x.fillStyle = '#e9e2d0'; for (let i = 0; i < n; i++) { const p = (i + .5) / n * L, hw = bw * .42, hl = L / n * .42; for (const o of [bw / 2, (tall ? W : H) - bw / 2]) { if (tall) rr(x, o - hw / 2, p - hl / 2, hw, hl, hw * .25); else rr(x, p - hl / 2, o - hw / 2, hl, hw, hw * .25); x.fill(); } }
    x.save(); if (tall) { x.translate(bw * .93, H * .5); x.rotate(-Math.PI / 2); } else x.translate(W * .5, bw * .97); txt('35MM  ▸ 24A', 0, 0, S * .016, { c: '#e0a13a', al: 'center' }); x.restore();
  } else if (d === 'white') hole(x, W, H, [S * .07, S * .07, S * .17, S * .07], S * .004, '#fbfaf7'), txt(tx.t, W / 2, H - S * .07, S * .045, { u: 1, c: '#333', al: 'center', bl: 'middle', mw: W * .8 });
  else if (d === 'round') hole(x, W, H, [S * .045, S * .045, S * .045, S * .045], S * .08, '#fff6ea');
  else if (d === 'goldline') { x.strokeStyle = 'rgba(214,178,94,.95)'; x.lineWidth = S * .004; x.strokeRect(m, m, W - m * 2, H - m * 2); x.lineWidth = S * .0018; x.strokeRect(m * 1.3, m * 1.3, W - m * 2.6, H - m * 2.6); x.fillStyle = '#d6b25e'; for (const [a, b] of [[m, m], [W - m, m], [m, H - m], [W - m, H - m]]) star(x, a, b, S * .02, 4, .35); }
  else if (d === 'mag') {
    glowOn(); txt(tx.t, W / 2, S * .19, S * .17, { u: 1, al: 'center', mw: W * .9 }); x.fillStyle = '#fff'; x.fillRect(m, S * .225, W - m * 2, S * .004); const n = new Date(); txt(`${n.getFullYear()} 年 ${n.getMonth() + 1} 月號`, m, S * .265, S * .03, { w: 500 }); txt(tx.s, W - m, S * .265, S * .03, { al: 'right', w: 500, mw: W * .4 });
    x.shadowBlur = 0; x.fillStyle = '#fff'; x.fillRect(W - m - S * .2, H - m - S * .09, S * .2, S * .09); x.fillStyle = '#111'; for (let i = 0; i < 26; i++) if ((i * 7 + 3) % 5 > 1) x.fillRect(W - m - S * .19 + i * S * .007, H - m - S * .08, S * .0035 + (i % 3) * S * .0012, S * .07);
  } else if (d === 'scrap') {
    const tape = (a, b, w, r, c) => { x.save(); x.translate(a, b); x.rotate(r); x.fillStyle = c; x.globalAlpha = .82; x.fillRect(-w / 2, -S * .03, w, S * .06); x.globalAlpha = .3; x.fillStyle = '#fff'; for (let i = -w / 2; i < w / 2; i += S * .03) x.fillRect(i, -S * .03, S * .012, S * .06); x.restore(); };
    tape(W * .12, H * .05, S * .3, -.5, '#f3b7b0'); tape(W * .9, H * .95, S * .32, -.45, '#a9d3c4'); tape(W * .9, H * .05, S * .22, .6, '#f2d88a');
    x.fillStyle = '#ff8b7b'; heart(x, W * .1, H * .9, S * .035); x.fillStyle = '#f5c542'; star(x, W * .2, H * .94, S * .032); star(x, W * .82, H * .1, S * .022); x.strokeStyle = '#fff'; x.lineWidth = S * .007; x.lineCap = 'round'; x.setLineDash([S * .02, S * .022]); x.strokeRect(S * .03, S * .03, W - S * .06, H - S * .06);
  } else if (d === 'comic') { x.strokeStyle = '#fff'; x.lineWidth = S * .05; x.strokeRect(0, 0, W, H); x.strokeStyle = '#111'; x.lineWidth = S * .01; x.strokeRect(S * .03, S * .03, W - S * .06, H - S * .06); }
  else if (d === 'tri') { x.fillStyle = '#fff'; const k = S * .008; if (tall) for (const q of [1, 2]) x.fillRect(0, H * q / 3 - k / 2, W, k); else for (const q of [1, 2]) x.fillRect(W * q / 3 - k / 2, 0, k, H); }
  else if (d === 'hud') { x.strokeStyle = '#22f2ff'; x.shadowColor = '#22f2ff'; x.shadowBlur = S * .02; x.lineWidth = S * .004; x.beginPath(); x.moveTo(m, m * 3); x.lineTo(m, m); x.lineTo(m * 4, m); x.lineTo(m * 4.6, m * 1.6); x.moveTo(W - m, H - m * 3); x.lineTo(W - m, H - m); x.lineTo(W - m * 4, H - m); x.lineTo(W - m * 4.6, H - m * 1.6); x.stroke(); x.fillStyle = '#ff2fa8'; x.shadowColor = '#ff2fa8'; for (let i = 0; i < 6; i++) if ((i + Math.floor(t * 3)) % 6 < 4) x.fillRect(W - m - i * S * .022, m, S * .015, S * .015); txt('SYS.' + tc(t), m * 1.4, H - m, S * .026, { f: mono, c: '#22f2ff' }); }
  else if (d === 'y2k') { x.fillStyle = '#fff'; x.shadowColor = '#ff7ad9'; x.shadowBlur = S * .03; star(x, W * .12, H * .08, S * .06, 4, .22); star(x, W * .88, H * .9, S * .075, 4, .22); star(x, W * .9, H * .1, S * .03, 4, .22); x.fillStyle = '#ff9be0'; heart(x, W * .1, H * .92, S * .04); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = S * .006; rr(x, S * .035, S * .035, W - S * .07, H - S * .07, S * .07); x.stroke(); }
  else if (d === 'cctv') { const n = new Date(); txt('攝影機 01', m, m * 1.7, S * .038, { c: '#d8ffe0' }); txt(`${n.getFullYear()}/${p2(n.getMonth() + 1)}/${p2(n.getDate())}  ${tc(t)}:${p2(t % 1 * 4 * 25)}`, m, H - m, S * .036, { f: mono, c: '#d8ffe0' }); if (Math.floor(t * 2) % 2) { x.fillStyle = '#ff4747'; x.beginPath(); x.arc(W - m * 1.3, m * 1.4, S * .016, 0, 7); x.fill(); } }
  else if (d === 'game') { const u = S * .011, hp = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']; for (let q = 0; q < 3; q++) { x.fillStyle = '#ff3b55'; hp.forEach((r, j) => [...r].forEach((c, i) => { if (c === '1') x.fillRect(m + q * u * 9 + i * u, m + j * u, u, u); })); } glowOn(); txt('分數 ' + String(Math.floor(t * 100)).padStart(6, '0'), W - m, m + u * 5, S * .045, { f: mono, al: 'right', c: '#ffe14a' }); }
  else if (d === 'seal') { x.fillStyle = '#b3261e'; const q = S * .1; rr(x, W - m * 1.6 - q, H - m * 1.6 - q * 1.6, q, q * 1.6, q * .12); x.fill(); const s = [...(tx.t || '').replace(/\s/g, '')].slice(0, 2); s.forEach((c, i) => txt(c, W - m * 1.6 - q / 2, H - m * 1.6 - q * (1.6 - .45 - i * .7), q * .62, { u: 1, al: 'center', bl: 'middle', c: '#f7eede' })); }
  else if (d === 'bday') { const n = tall ? 7 : 13, w = W / n, cs = ['#ff5f6d', '#ffc371', '#4fd1c5', '#7f9cf5', '#f687b3']; x.strokeStyle = '#fff'; x.lineWidth = S * .004; x.beginPath(); x.moveTo(0, S * .01); x.quadraticCurveTo(W / 2, S * .09, W, S * .01); x.stroke(); for (let i = 0; i < n; i++) { const u = (i + .5) / n, y = S * .01 + 2 * u * (1 - u) * S * .08; x.fillStyle = cs[i % 5]; x.beginPath(); x.moveTo(i * w + w * .08, y); x.lineTo((i + 1) * w - w * .08, y); x.lineTo((i + .5) * w, y + S * .11); x.fill(); } }
  else if (d === 'cny') { x.strokeStyle = '#e8c15a'; x.lineWidth = S * .008; x.strokeRect(m * .7, m * .7, W - m * 1.4, H - m * 1.4); x.fillStyle = '#c3171d'; for (const [a, b] of [[0, 0], [W, 0], [0, H], [W, H]]) { x.beginPath(); x.arc(a, b, S * .14, 0, 7); x.fill(); } x.strokeStyle = '#f1d27a'; x.lineWidth = S * .005; for (const [a, b] of [[0, 0], [W, 0], [0, H], [W, H]]) for (const r of [.14, .11, .08]) { x.beginPath(); x.arc(a, b, S * r, 0, 7); x.stroke(); } for (const a of [W * .22, W * .78]) { x.strokeStyle = '#e8c15a'; x.beginPath(); x.moveTo(a, 0); x.lineTo(a, S * .06); x.stroke(); x.fillStyle = '#d41f26'; x.beginPath(); x.ellipse(a, S * .11, S * .06, S * .05, 0, 0, 7); x.fill(); txt('福', a, S * .112, S * .05, { al: 'center', bl: 'middle', c: '#ffe08a', w: 900 }); x.fillStyle = '#e8c15a'; x.fillRect(a - S * .025, S * .052, S * .05, S * .012); x.fillRect(a - S * .025, S * .157, S * .05, S * .012); } }
  else if (d === 'xmas') { const n = tall ? 9 : 17, cs = ['#ff4d4d', '#ffd24d', '#4dff88', '#4db8ff']; x.strokeStyle = '#1c5b35'; x.lineWidth = S * .006; x.beginPath(); for (let i = 0; i <= n * 8; i++) { const u = i / (n * 8); x.lineTo(u * W, S * .035 + Math.abs(Math.sin(u * n / 2 * Math.PI)) * S * .03); } x.stroke(); for (let i = 0; i < n; i++) { const u = (i + .5) / n, on = (i + Math.floor(t * 2)) % 2; x.fillStyle = cs[i % 4]; x.globalAlpha = on ? 1 : .45; x.shadowColor = cs[i % 4]; x.shadowBlur = on ? S * .03 : 0; x.beginPath(); x.ellipse(u * W, S * .06 + Math.abs(Math.sin(u * n / 2 * Math.PI)) * S * .03, S * .014, S * .02, 0, 0, 7); x.fill(); } }
  /* ---------- 文字模板 ---------- */
  else if (d === 'daily') {
    glowOn(); const fs = S * .13, y = m * 1.4 + fs * .8, r = txt(tx.t, m * 1.2, y, fs, { u: 1, mw: W * .7 }); x.shadowBlur = 0;
    x.strokeStyle = '#ffd25a'; x.lineWidth = S * .006; x.lineCap = 'round'; const sr = r.size * .2, sx = m * 1.2 + r.w + r.size * .5, sy = y - r.size * .6;
    if (r.w && sx + sr * 2 < W - m * .5) { x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.stroke(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(sx + Math.cos(a) * sr * 1.45, sy + Math.sin(a) * sr * 1.45); x.lineTo(sx + Math.cos(a) * sr * 1.95, sy + Math.sin(a) * sr * 1.95); x.stroke(); } }
    if (r.w) { x.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40; x.lineTo(m * 1.2 + u * r.w, y + r.size * .2 + Math.sin(u * Math.PI * 6) * r.size * .04); } x.stroke(); }
    glowOn(); txt(tx.s, m * 1.25, y + r.size * .62, S * .034, { w: 600, ls: .25, mw: W * .8 });
    if (tx.d) { const q = txt(tx.d, W - m * 1.2, H - m * 1.3, S * .036, { f: mono, al: 'right' }); x.fillStyle = '#fff'; x.fillRect(W - m * 1.2 - q.w, H - m * 1.3 - S * .05, q.w, S * .003); }
  } else if (d === 'weekend') {
    const fs = S * .15; x.save(); x.translate(W / 2, m * 1.6 + fs * .5); x.rotate(-.04); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = S * .015; x.shadowOffsetY = S * .008;
    const r = txt(tx.t, 0, 0, fs, { u: 1, al: 'center', bl: 'middle', mw: W * .84, st: '#fff', sw: .3, c: '#ff6b57' }); x.shadowColor = 'transparent';
    if (tx.s) { const ps = S * .038, w = wOf(tx.s, ps, { w: 900, ls: .15 }); x.save(); x.translate(Math.min(W * .3, r.w * .35), r.size * .62); x.rotate(.08); x.fillStyle = '#ffd84d'; rr(x, -w / 2 - ps * .6, -ps * .75, w + ps * 1.2, ps * 1.5, ps * .75); x.fill(); txt(tx.s, 0, 0, ps, { al: 'center', bl: 'middle', c: '#222', w: 900, ls: .15 }); x.restore(); }
    x.restore(); x.fillStyle = '#ffd84d'; star(x, W * .1, H * .88, S * .04); star(x, W * .9, H * .83, S * .03); x.fillStyle = '#7fd6ff'; heart(x, W * .86, H * .93, S * .03); x.fillStyle = '#ff8fb1'; heart(x, W * .14, H * .95, S * .022);
  } else if (d === 'happy') {
    let size = S * .075, w = wOf(tx.t, size, { u: 1 }); if (w > W * .66) { size *= W * .66 / w; w = W * .66; }
    const bw = w + size * 2.4, bh = size * 1.9, cx = W / 2, cy = H * (tall ? .8 : .76), bx = cx - bw / 2, by = cy - bh / 2;
    x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = S * .02; x.fillStyle = '#fff'; rr(x, bx, by, bw, bh, bh / 2); x.fill(); x.beginPath(); x.moveTo(bx + bw * .22, by + bh - 2); x.lineTo(bx + bw * .15, by + bh + size * .7); x.lineTo(bx + bw * .34, by + bh - 2); x.fill(); x.shadowBlur = 0;
    x.fillStyle = '#ff6f91'; heart(x, bx + size * .95, cy + size * .05, size * .36); txt(tx.t, bx + size * 1.6, cy, size, { u: 1, bl: 'middle', c: '#ff5c8a' });
    glowOn(); txt(tx.s, bx + size * .4, by - size * .4, S * .032, { w: 800, ls: .3, mw: W * .8 });
  } else if (d === 'travel') {
    glowOn(); const fs = S * .11, y = m * 1.3 + fs * .85, r = txt(tx.t, m * 1.2, y, fs, { u: 1, mw: W * .75 }), ps = S * .032, py = y + r.size * .5 + ps;
    if (tx.loc) { x.fillStyle = '#ff5a5a'; pin(x, m * 1.2 + ps * .5, py, ps); txt(tx.loc, m * 1.2 + ps * 1.3, py + ps * .3, S * .036, { w: 600, mw: W * .75 }); }
    txt(tx.d, m * 1.2, py + S * .065, S * .03, { f: mono, c: 'rgba(255,255,255,.92)' });
    x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = S * .005; x.setLineDash([S * .018, S * .014]); const ax = W * .45, ay = H - m * 1.4, bx = W - m * 1.8, by = H - m * 5; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(W * .82, H - m * 1.2, bx, by); x.stroke(); x.setLineDash([]); x.fillStyle = '#fff'; plane(x, bx, by, S * .07, -1.2);
  } else if (d === 'note') {
    const pw = W * .86, ph = Math.min(H * .2, S * .36); x.save(); x.translate(W / 2, H - m * 1.2 - ph / 2); x.rotate(-.015); x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = S * .02; x.fillStyle = '#fbf6ea'; x.fillRect(-pw / 2, -ph / 2, pw, ph); x.shadowBlur = 0;
    x.strokeStyle = 'rgba(90,140,200,.35)'; x.lineWidth = S * .002; for (let yy = -ph / 2 + ph * .32; yy < ph / 2 - ph * .05; yy += ph * .22) { x.beginPath(); x.moveTo(-pw * .46, yy); x.lineTo(pw * .46, yy); x.stroke(); }
    x.strokeStyle = 'rgba(220,80,80,.45)'; x.beginPath(); x.moveTo(-pw * .4, -ph / 2); x.lineTo(-pw * .4, ph / 2); x.stroke();
    txt(tx.t, -pw * .36, ph * .1, ph * .3, { u: 1, bl: 'middle', c: '#36332e', mw: pw * .8 }); txt(tx.d, pw * .46, -ph * .33, ph * .12, { f: mono, al: 'right', bl: 'middle', c: '#c0504d' });
    x.fillStyle = 'rgba(243,183,176,.85)'; x.translate(0, -ph / 2); x.rotate(.05); x.fillRect(-S * .09, -S * .022, S * .18, S * .044); x.restore();
  } else if (d === 'vday') {
    const fs = S * .3, y = m + fs * .85; x.save(); glowOn(); x.shadowBlur = S * .006; txt(tx.t, W / 2, y, fs, { u: 1, al: 'center', mw: W * .9, st: '#fff', sw: .035, c: 'none' }); x.restore();
    if (tx.s) { const ps = S * .05, w = wOf(tx.s, ps, { w: 900, ls: .1 }), cy = y + ps * 1.2; x.fillStyle = '#ffe14a'; rr(x, W / 2 - w / 2 - ps * .6, cy - ps * .75, w + ps * 1.2, ps * 1.5, ps * .75); x.fill(); txt(tx.s, W / 2, cy, ps, { al: 'center', bl: 'middle', c: '#111', w: 900, ls: .1 }); }
  } else if (d === 'news') {
    const bh = S * .085, y0 = H - m * 1.2 - bh * 1.62, tw = tx.tag ? wOf(tx.tag, bh * .5, { w: 900 }) + bh * .8 : 0;
    if (tw) { x.fillStyle = '#d7261e'; x.fillRect(m, y0, tw, bh); txt(tx.tag, m + tw / 2, y0 + bh / 2, bh * .5, { al: 'center', bl: 'middle', w: 900 }); }
    x.fillStyle = 'rgba(255,255,255,.95)'; x.fillRect(m + tw, y0, W - m * 2 - tw, bh); txt(tx.t, m + tw + bh * .35, y0 + bh / 2, bh * .48, { u: 1, bl: 'middle', c: '#111', mw: W - m * 2 - tw - bh * .7 });
    const ty = y0 + bh, th = bh * .62; x.fillStyle = 'rgba(10,20,40,.88)'; x.fillRect(m, ty, W - m * 2, th);
    if (tx.s) { x.save(); x.beginPath(); x.rect(m, ty, W - m * 2, th); x.clip(); const s = tx.s + '　　　', f2 = th * .55, w = Math.max(1, wOf(s, f2, { u: 1 })), off = (t * S * .18) % w; for (let k = 0; k < Math.ceil(W / w) + 2; k++) txt(s, m + k * w - off, ty + th / 2, f2, { u: 1, bl: 'middle' }); x.restore(); }
    x.fillStyle = '#d7261e'; rr(x, W - m - S * .13, m, S * .13, S * .05, S * .008); x.fill(); txt('LIVE', W - m - S * .065, m + S * .026, S * .032, { al: 'center', bl: 'middle', w: 900 });
  } else if (d === 'cal') {
    const q = parseDate(tx.d), cw = S * .24, ch = S * .28, cx = W - m - cw, cy = m; x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = S * .02; x.fillStyle = '#fff'; rr(x, cx, cy, cw, ch, S * .015); x.fill(); x.shadowBlur = 0;
    x.fillStyle = '#e8453c'; rr(x, cx, cy, cw, ch * .26, [S * .015, S * .015, 0, 0]); x.fill(); x.fillStyle = '#555'; for (const k of [.3, .7]) { rr(x, cx + cw * k - S * .006, cy - S * .015, S * .012, S * .04, S * .006); x.fill(); }
    if (q) { txt(`${q.y}・${q.m} 月`, cx + cw / 2, cy + ch * .14, ch * .12, { al: 'center', bl: 'middle', mw: cw * .9 }); txt(String(q.d), cx + cw / 2, cy + ch * .6, ch * .48, { al: 'center', bl: 'middle', c: '#222', w: 900 }); txt('星期' + '日一二三四五六'[q.wd], cx + cw / 2, cy + ch * .9, ch * .1, { al: 'center', bl: 'middle', c: '#888', w: 500 }); }
    else txt(tx.d, cx + cw / 2, cy + ch * .6, ch * .18, { al: 'center', bl: 'middle', c: '#222', mw: cw * .9 });
    glowOn(); txt(tx.t, m * 1.2, H - m * 1.5, S * .08, { u: 1, mw: W * .85 });
  } else if (d === 'post') {
    const hb = S * .12, fb = S * .2; x.fillStyle = '#fff'; x.fillRect(0, 0, W, hb); x.fillRect(0, H - fb, W, fb);
    const ar = hb * .3, ax = m + ar, ay = hb / 2, g = x.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar); g.addColorStop(0, '#ffb347'); g.addColorStop(1, '#d6457a'); x.fillStyle = g; x.beginPath(); x.arc(ax, ay, ar, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ax, ay, ar * .82, 0, 7); x.fill(); x.fillStyle = '#cfd8dc'; x.beginPath(); x.arc(ax, ay, ar * .7, 0, 7); x.fill();
    txt(tx.t, ax + ar * 1.6, ay, hb * .3, { u: 1, bl: 'middle', c: '#111', mw: W * .6 }); x.fillStyle = '#111'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(W - m - i * S * .022, ay, S * .006, 0, 7); x.fill(); }
    const iy = H - fb + fb * .22, is = fb * .13; x.fillStyle = '#ed4956'; heart(x, m + is, iy, is * .75); x.strokeStyle = '#111'; x.lineWidth = S * .005; x.beginPath(); x.arc(m + is * 3.4, iy, is * .62, .6, Math.PI * 2.4); x.lineTo(m + is * 2.9, iy + is * .75); x.closePath(); x.stroke();
    x.beginPath(); x.moveTo(m + is * 5.1, iy - is * .1); x.lineTo(m + is * 6.6, iy - is * .7); x.lineTo(m + is * 6, iy + is * .75); x.closePath(); x.stroke();
    txt(tx.s, m, iy + fb * .3, fb * .12, { w: 800, c: '#111', mw: W - m * 2 }); txt(tx.c, m, iy + fb * .55, fb * .11, { u: 1, c: '#333', mw: W - m * 2 });
  } else if (d === 'ticket') {
    const tw = Math.min(W - m * 2, S * .66), th = tw * .42, x0 = m, y0 = H - m - th, sx = x0 + tw * .72; x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = S * .02; x.fillStyle = '#f3e9d2'; rr(x, x0, y0, tw, th, S * .012); x.fill(); x.shadowBlur = 0;
    x.globalCompositeOperation = 'destination-out'; for (const yy of [y0, y0 + th]) { x.beginPath(); x.arc(sx, yy, th * .08, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
    x.strokeStyle = 'rgba(80,60,40,.5)'; x.lineWidth = S * .003; x.setLineDash([S * .01, S * .008]); x.beginPath(); x.moveTo(sx, y0 + th * .1); x.lineTo(sx, y0 + th * .9); x.stroke(); x.setLineDash([]);
    txt(tx.t, x0 + tw * .06, y0 + th * .24, th * .12, { u: 1, c: '#c8553d', mw: tw * .6 }); const a = txt(tx.a, x0 + tw * .06, y0 + th * .6, th * .22, { u: 1, c: '#2b2b2b', mw: tw * .26 });
    txt('→', x0 + tw * .06 + a.w + th * .08, y0 + th * .58, th * .16, { c: '#c8553d' }); txt(tx.b, x0 + tw * .06 + a.w + th * .35, y0 + th * .6, th * .22, { u: 1, c: '#2b2b2b', mw: tw * .64 - a.w - th * .35 }); txt(tx.d, x0 + tw * .06, y0 + th * .85, th * .09, { f: mono, c: '#555' });
    x.fillStyle = '#2b2b2b'; for (let i = 0; i < 20; i++) if ((i * 7 + 3) % 5 > 1) x.fillRect(sx + tw * .05 + i * tw * .009, y0 + th * .22, tw * (.003 + (i % 3) * .002), th * .56); x.restore();
  }
  /* ---------- MV ---------- */
  else if (d === 'mvtitle' || d === 'ktvbox') {
    const a = t < 5 ? 1 : Math.max(0, 1 - (t - 5) / 1.5); if (a > 0) {
      x.globalAlpha = a; const fs = S * .045;
      if (d === 'mvtitle') { glowOn(); txt('♪', m * 1.2, m * 1.2 + fs, fs); txt(tx.t, m * 1.2 + fs * 1.3, m * 1.2 + fs, fs, { u: 1, mw: W * .75 }); txt(tx.s, m * 1.2 + fs * 1.3, m * 1.2 + fs * 2.1, fs * .66, { w: 500, c: 'rgba(255,255,255,.85)', mw: W * .7 }); }
      else { const w = Math.max(wOf(tx.t, fs, { u: 1 }), wOf(tx.s, fs * .65, { w: 500 })), bw = Math.min(W * .8, w + fs * 1.6), bh = fs * (tx.s ? 2.6 : 1.7), g = x.createLinearGradient(m, m, m + bw, m); g.addColorStop(0, 'rgba(20,60,160,.88)'); g.addColorStop(1, 'rgba(20,60,160,0)'); x.fillStyle = g; x.fillRect(m, m, bw, bh); x.fillStyle = '#38b6ff'; x.fillRect(m, m, S * .008, bh); txt(tx.t, m + fs * .6, m + fs * 1.2, fs, { u: 1, mw: bw - fs }); txt(tx.s, m + fs * .6, m + fs * 2.15, fs * .65, { w: 500, c: '#cfe6ff', mw: bw - fs }); }
    }
  } else if (d === 'player') {
    const cw = W - m * 2, ch = Math.min(S * .3, H * .2), cx = m, cy = H - m * 1.5 - ch; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = S * .03; x.fillStyle = 'rgba(30,30,40,.45)'; rr(x, cx, cy, cw, ch, S * .04); x.fill(); x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = S * .002; x.stroke();
    const as = ch * .48, ax = cx + ch * .14, ay = cy + ch * .12, g = x.createLinearGradient(ax, ay, ax + as, ay + as); g.addColorStop(0, '#ff9a8b'); g.addColorStop(1, '#6a5af9'); x.fillStyle = g; rr(x, ax, ay, as, as, S * .02); x.fill(); txt('♪', ax + as / 2, ay + as / 2, as * .5, { al: 'center', bl: 'middle' });
    const tl = ax + as + ch * .12, mw = cx + cw - ch * .95 - tl; txt(tx.t, tl, ay + as * .42, ch * .13, { u: 1, mw }); txt(tx.s, tl, ay + as * .84, ch * .09, { w: 500, c: 'rgba(255,255,255,.75)', mw });
    const iy = ay + as * .5, is = ch * .07; x.fillStyle = '#fff'; const ix = [cx + cw - ch * .75, cx + cw - ch * .48, cx + cw - ch * .21];
    x.beginPath(); x.moveTo(ix[0] + is * .5, iy - is * .6); x.lineTo(ix[0] - is * .4, iy); x.lineTo(ix[0] + is * .5, iy + is * .6); x.fill(); x.fillRect(ix[0] - is * .6, iy - is * .6, is * .22, is * 1.2);
    x.fillRect(ix[1] - is * .5, iy - is * .75, is * .34, is * 1.5); x.fillRect(ix[1] + is * .16, iy - is * .75, is * .34, is * 1.5);
    x.beginPath(); x.moveTo(ix[2] - is * .5, iy - is * .6); x.lineTo(ix[2] + is * .4, iy); x.lineTo(ix[2] - is * .5, iy + is * .6); x.fill(); x.fillRect(ix[2] + is * .38, iy - is * .6, is * .22, is * 1.2);
    const p = D ? Math.min(1, t / D) : 0, py = cy + ch * .76, px = cx + ch * .14, pw = cw - ch * .28; x.fillStyle = 'rgba(255,255,255,.3)'; rr(x, px, py - S * .003, pw, S * .006, S * .003); x.fill(); x.fillStyle = '#fff'; rr(x, px, py - S * .003, Math.max(S * .006, pw * p), S * .006, S * .003); x.fill(); x.beginPath(); x.arc(px + pw * p, py, S * .009, 0, 7); x.fill();
    txt(tc(t), px, py + ch * .14, ch * .07, { f: mono, c: 'rgba(255,255,255,.8)' }); txt(tc(D), px + pw, py + ch * .14, ch * .07, { f: mono, al: 'right', c: 'rgba(255,255,255,.8)' });
  }
  else if (d === 'loveframe') { x.fillStyle = '#ff6f91'; x.strokeStyle = '#fff'; x.lineWidth = S * .005; rr(x, m, m, W - m * 2, H - m * 2, S * .05); x.stroke(); for (const [a, b, s] of [[m, m, .05], [m * 2.3, m * .9, .025], [W - m, H - m, .055], [W - m * 2.4, H - m * .9, .028]]) heart(x, a, b, S * s); }
  x.restore();
}
