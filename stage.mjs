// 畫面引擎（WebGL2）：素材取景、轉場、節拍特效、調色、字幕。預覽、風格縮圖、出片共用
import { TRANS, LOOK, PART, styleOf } from './styles.mjs?v=1.9';
import { srcTime } from './plan.mjs?v=1.9';
import { energyAt } from './beat.mjs?v=1.9';

import { VS, FS, VP, FT, FP } from './shaders.mjs?v=1.9';
import { drawDeco, decoKey } from './deco.mjs?v=1.9';
import { drawLyrics, drawTitle } from './text.mjs?v=1.9';
import { fontOf, family, fontGen } from './fonts.mjs?v=1.9';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = x => 1 - (1 - clamp(x, 0, 1)) ** 3;

export class Stage {
  constructor(canvas, W, H) {
    canvas.width = W; canvas.height = H; this.cv = canvas; this.W = W; this.H = H;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('這個瀏覽器不能用 WebGL 畫面，請換最新版 Chrome 或 Edge');
    this.pc = this._prog(VS, FS); this.pt = this._prog(VP, FT); this.pp = this._prog(VP, FP);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tx = new Map(); this.fb = [this._fbo(), this._fbo(), this._fbo()];
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE); this.ov = null; this.ovKey = '';
  }
  _prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('畫面程式錯誤：' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u };
  }
  _tex(wrap, min) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; }
  _fbo() { const gl = this.gl, t = this._tex(gl.MIRRORED_REPEAT, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t }; }
  has(k) { return this.tx.has(k); }
  put(k, src, rev = 0) {
    const gl = this.gl; let e = this.tx.get(k); if (e && e.rev === rev) { this.tx.delete(k); this.tx.set(k, e); return; }
    if (!e) e = { t: this._tex(gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR) }; gl.bindTexture(gl.TEXTURE_2D, e.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    e.rev = rev; e.w = src.width; e.h = src.height; this.tx.delete(k); this.tx.set(k, e);
  }
  drop(k) { const e = this.tx.get(k); if (e) { this.gl.deleteTexture(e.t); this.tx.delete(k); } }
  trim(keep) { // 照片貼圖最多留 10 張；沒在用的影片貼圖立刻丟
    for (const k of [...this.tx.keys()]) if (k[0] === 'v' && !keep.has(k)) this.drop(k);
    if (this.tx.size > 12) for (const k of [...this.tx.keys()]) { if (this.tx.size <= 10) break; if (!keep.has(k)) this.drop(k); }
  }
  quad(e, cx, cy, w, h, rot, uv, mode = 0, col, tilt) {
    const gl = this.gl, { u } = this.pc; if (e) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.t); }
    gl.uniform2f(u.uC, cx, cy); gl.uniform2f(u.uS, w, h); gl.uniform1f(u.uR, rot || 0); gl.uniform2f(u.uTilt, tilt ? tilt[0] : 0, tilt ? tilt[1] : 0); gl.uniform4f(u.uUV, ...uv); gl.uniform1i(u.uM, mode); if (col) gl.uniform3f(u.uCol, ...col);
    if (mode === 2) { gl.uniform1f(u.uLod, Math.max(0, Math.log2(Math.max(e.w, e.h) / 48))); gl.uniform2f(u.uPx, uv[2] / 34, uv[3] / 34); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  begin(i) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);   /* 不然會邊畫邊讀同一張，純色塊會被丟掉 */ gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[i].f); gl.viewport(0, 0, this.W, this.H); gl.clearColor(.03, .03, .04, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.pc.p); gl.uniform2f(this.pc.u.uRes, this.W, this.H); gl.uniform1i(this.pc.u.uT, 0); }
  overlay(cv, key) { // 字幕圖層；key 沒變就不重傳
    const gl = this.gl; if (!cv) { this.ovOn = false; return; } this.ovOn = true; if (key === this.ovKey && this.ov) return;
    if (!this.ov) this.ov = this._tex(gl.CLAMP_TO_EDGE, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, this.ov); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.ovKey = key;
  }
  post(o) {
    const gl = this.gl, f = (u, n, v) => gl.uniform1f(u[n], v || 0); let src = this.fb[0].t;
    if (o.type > 0) { // 轉場先合成一張
      const { p, u } = this.pt; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[2].f); gl.viewport(0, 0, this.W, this.H); gl.useProgram(p); ['uA', 'uB'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.fb[i].t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.uniform1i(u[n], i); });
      gl.uniform1i(u.uT, o.type); f(u, 'uP', o.p); f(u, 'uRnd', o.rnd); f(u, 'uAR', this.W / this.H); gl.uniform2f(u.uDir, ...(o.dir || [1, 0])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); src = this.fb[2].t;
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ov || null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src);
    const glow = o.glow > .01; if (glow) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, glow ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); const { p, u } = this.pp, G = o.grade; gl.useProgram(p); gl.uniform1i(u.uS, 0); gl.uniform1i(u.uO, 1); gl.uniform1i(u.uLook, o.look || 0); gl.uniform1i(u.uPart, o.part || 0);
    for (const [n, v] of [['uLA', o.lookA], ['uPA', o.partA], ['uTime', o.time], ['uAR', this.W / this.H], ['uBeat', o.beat], ['uPunch', o.punch], ['uRgb', o.rgb], ['uFlash', o.flash], ['uVig', o.vig], ['uGrain', o.grain], ['uBars', o.bars], ['uLeak', o.leak], ['uScan', o.scan], ['uGlow', o.glow], ['uFade', o.fade], ['uHasO', this.ovOn ? 1 : 0], ['uBri', G.bri]]) f(u, n, v);
    gl.uniform2f(u.uShake, ...(o.shake || [0, 0])); const k = Math.min(this.W, this.H) / 720; gl.uniform2f(u.uPix, k / this.W, k / this.H); gl.uniform4f(u.uG, G.sat, G.con, G.temp, G.fade); gl.uniform3f(u.uSh, ...G.sh); gl.uniform3f(u.uHi, ...G.hi); gl.uniform3f(u.uCa, ...(o.ca || [0, 0, 0])); gl.uniform3f(u.uCb, ...(o.cb || [1, 1, 1]));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  dispose() { const e = this.gl.getExtension('WEBGL_lose_context'); this.tx.clear(); e?.loseContext(); }
}

const PLAIN = { sat: 1, con: 1, temp: 0, fade: 0, bri: 0, sh: [0, 0, 0], hi: [0, 0, 0] };

export class Scene {
  constructor({ stage, plan, A, opt, sources }) { Object.assign(this, { stage, plan, A, opt, sources }); this.st = styleOf(opt.style); this.warm = new Map(); }
  at(t) { // 這一刻要畫哪一格（和轉場到哪）
    const S = this.plan.shots; let lo = 0, hi = S.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m].t0 <= t) lo = m; else hi = m - 1; }
    const s = S[lo], n = S[lo + 1];
    if (lo > 0 && s.tr.d && t < s.t0 + s.tr.d / 2) return { a: lo - 1, b: lo, tr: s.tr, p: clamp((t - s.t0) / s.tr.d + .5, 0, 1) };
    if (n && n.tr.d && t > s.t1 - n.tr.d / 2) return { a: lo, b: lo + 1, tr: n.tr, p: clamp((t - n.t0) / n.tr.d + .5, 0, 1) };
    return { a: lo, b: -1, tr: null, p: 0 };
  }
  /** 把這一刻需要的照片、影片畫面準備好 */
  async load(t) {
    const S = this.plan.shots, c = this.at(t), idx = [c.a, c.b].filter(i => i >= 0), keep = new Set(), vids = new Set(), src = this.sources, jobs = [];
    for (const i of idx) for (const L of S[i].layers) {
      if (L.it.type === 'photo') { const k = 'p' + L.id; keep.add(k); if (!this.stage.has(k)) jobs.push(src.photo(L.id).then(b => this.stage.put(k, b)).catch(e => { throw this.err(L, e); })); else this.stage.put(k, null); }
      else {
        const k = 'v' + L.uid; keep.add(k); vids.add(L.uid);
        jobs.push((async () => { if (this.warm.has(L.uid)) { await this.warm.get(L.uid); this.warm.delete(L.uid); } const f = await src.frame(L.uid, L.id, Math.max(0, srcTime(L, t - S[i].t0))); if (f) this.stage.put(k, f.src, f.rev); })().catch(e => { throw this.err(L, e); }));
      }
    }
    // 下一格先準備，免得卡住
    const ni = Math.max(...idx) + 1; if (S[ni] && S[ni].t0 - t < 1.2) for (const L of S[ni].layers) {
      if (L.it.type === 'photo') { if (!this.stage.has('p' + L.id)) src.photo(L.id).catch(() => { }); }
      else if (S[ni].t0 - t < .9) { vids.add(L.uid); if (!src.st.has(L.uid) && !this.warm.has(L.uid)) this.warm.set(L.uid, src.frame(L.uid, L.id, Math.max(0, srcTime(L, -S[ni].tr.d / 2))).catch(() => { })); }
    }
    const r = await Promise.allSettled(jobs), bad = r.find(x => x.status === 'rejected'); if (bad && this.strict) throw bad.reason;
    this.stage.trim(keep); for (const u of [...this.warm.keys()]) if (!vids.has(u)) { const w = this.warm.get(u); this.warm.delete(u); w.then(() => { if (!this.warm.has(u)) src.close(u); }); }
    await src.keepOnly(vids);
    return c;
  }
  err(L, e) { return new Error(`「${L.it.name || L.it.file?.name || '素材'}」讀不到了（檔案可能被移走或損壞），請把它拿掉再試。${e?.message ? '（' + e.message + '）' : ''}`); }
  _layer(L, el, kbEl) {
    const { stage: g, W, H } = this, e = g.tx.get((L.it.type === 'photo' ? 'p' : 'v') + (L.it.type === 'photo' ? L.id : L.uid)); if (!e) return;
    const u = clamp(kbEl / L.len, -.3, 1.3), z = L.z[0] + (L.z[1] - L.z[0]) * u, fo = L.it.focus || [.5, .5];
    const cover = (cw, ch, zz, pan) => {
      const iar = e.w / e.h, car = cw / ch; let vw = iar > car ? car / iar : 1, vh = iar > car ? 1 : iar / car; vw /= zz; vh /= zz;
      let cx = fo[0] + L.pan[0] * (1 - vw) * (u - .5), cy = fo[1] + L.pan[1] * (1 - vh) * (u - .5);
      if (pan) { const k = L.flip * (u - .5) * .85; if (iar > car) cx = .5 + k * (1 - vw); else cy = .5 + k * (1 - vh); }
      cx = clamp(cx, vw / 2, 1 - vw / 2); cy = clamp(cy, vh / 2, 1 - vh / 2); return [cx - vw / 2, cy - vh / 2, vw, vh];
    };
    if (L.cell) {
      const m = Math.max(2, Math.round(Math.min(W, H) * .006)), [x, y, w, h] = L.cell, cw = w * W - m, ch = h * H - m; let cx = (x + w / 2) * W, cy = (y + h / 2) * H;
      if (L.delay) { if (el < L.delay) return; const k = 1 - ease((el - L.delay) / .22); if (h === 1) cy += L.side * H * k; else cx += L.side * W * k; }
      g.quad(e, cx, cy, cw, ch, 0, cover(cw, ch, z)); return;
    }
    if (L.frame === 3) { // 立體相片
      g.quad(e, W / 2, H / 2, W, H, 0, cover(W, H, 1), 2); const k = Math.min(W * .82 / e.w, H * (W < H ? .66 : .78) / e.h) * (.9 + .1 * ease((el + .15) / .4)), w = e.w * k, h = e.h * k, b = Math.min(W, H) * .012, tl = [L.flip * (.42 - .55 * u), .12 * Math.sin(u * 3)];
      g.quad(null, W / 2 + b * 2, H / 2 + b * 2.5, w + b * 2, h + b * 2, 0, [0, 0, 1, 1], 1, [.02, .02, .03], tl); g.quad(null, W / 2, H / 2, w + b * 2, h + b * 2, 0, [0, 0, 1, 1], 1, [.98, .98, .98], tl); g.quad(e, W / 2, H / 2, w, h, 0, [0, 0, 1, 1], 0, null, tl); return;
    }
    if (L.frame === 2) { // 手帳貼照片
      g.quad(null, W / 2, H / 2, W, H, 0, [0, 0, 1, 1], 1, [.93, .88, .8]); const k = Math.min(W * .84 / e.w, H * (W < H ? .68 : .78) / e.h) * (.92 + .08 * ease((el + .15) / .3)), w = e.w * k, h = e.h * k, b = Math.min(W, H) * .02;
      g.quad(null, W / 2 + b * .5, H / 2 + b * .7, w + b * 2, h + b * 2, L.rot, [0, 0, 1, 1], 1, [.72, .66, .58]); g.quad(null, W / 2, H / 2, w + b * 2, h + b * 2, L.rot, [0, 0, 1, 1], 1, [1, 1, 1]); g.quad(e, W / 2, H / 2, w, h, L.rot, cover(w, h, z)); return;
    }
    if (L.frame) {
      g.quad(e, W / 2, H / 2, W, H, 0, cover(W, H, 1), 2);
      const bw = W * .8, bh = H * (W < H ? .62 : .74), k = Math.min(bw / e.w, bh / e.h), pop = .9 + .1 * ease((el + .15) / .35), w = e.w * k * pop, h = e.h * k * pop, b = Math.min(W, H) * .028 * pop, rot = L.rot * (1 + u * .25), c = Math.cos(rot), s = Math.sin(rot);
      const cy = H * .48, off = b * 1.1; // 下緣多留一點白
      g.quad(null, W / 2 + b * .5 - s * off, cy + b * .7 + c * off, w + b * 2, h + b * 4.2, rot, [0, 0, 1, 1], 1, [.05, .05, .06]);
      g.quad(null, W / 2 - s * off, cy + c * off, w + b * 2, h + b * 4.2, rot, [0, 0, 1, 1], 1, [.97, .96, .93]); g.quad(e, W / 2, cy, w, h, rot, cover(w, h, z)); return;
    }
    if (L.fit === 'blur') {
      g.quad(e, W / 2, H / 2, W, H, 0, cover(W, H, 1.05 + .06 * u), 2); const k = Math.min(W / e.w, H / e.h) * (1 + (z - 1) * .5);
      g.quad(e, W / 2, H / 2, e.w * k, e.h * k, 0, [0, 0, 1, 1]); return;
    }
    g.quad(e, W / 2, H / 2, W, H, 0, cover(W, H, Math.max(1, L.fit === 'pan' ? 1 : z), L.fit === 'pan'));
  }
  _shot(i, t) {
    const s = this.plan.shots[i], el = t - s.t0; if (s.layers.length > 1) { const e = this.stage.tx.get('p' + s.layers[0].id); if (e) this.stage.quad(e, this.W / 2, this.H / 2, this.W, this.H, 0, [0, 0, 1, 1], 2); }
    for (const L of s.layers) this._layer(L, el, el);
  }
  draw(t, c = this.at(t)) {
    const g = this.stage, st = this.st, A = this.A, o = this.opt, D = this.plan.dur; this.W = g.W; this.H = g.H;
    g.begin(0); this._shot(c.a, t); g.begin(1); if (c.b >= 0) this._shot(c.b, t);
    // 節拍特效
    let lo = 0, hi = A.beats.length - 1, bt = null; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (A.beats[m].t <= t) lo = m; else hi = m - 1; } if (A.beats[lo] && A.beats[lo].t <= t) bt = A.beats[lo];
    const fxOn = o.fx === 'off' ? 0 : o.fx === 'soft' ? .5 : 1, en = energyAt(A, t), k = bt ? Math.exp(-(t - bt.t) * 9) * (.35 + .65 * bt.s) * (bt.p === 0 ? 1 : .7) * (.25 + .75 * en) * fxOn : 0;
    const dr = A.drops.reduce((m, d) => t >= d && t - d < 1.2 ? Math.max(m, Math.exp(-(t - d) * 4)) : m, 0) * fxOn, F = st.fx, kk = k + dr * 1.6;
    const sh = (F.shake || 0) * (k * .8 + dr * 1.5), soft = st.pace > 1.4;
    const fi = o.fadeIn ? clamp(t / (soft ? .8 : .25), 0, 1) : 1, fo = o.fadeOut ? clamp((D - t) / (soft ? 1.2 : .6), 0, 1) : 1;
    const beat = Math.min(1, k + dr), col = o.color !== false; this._text(t, beat);
    g.post({
      type: c.b >= 0 ? TRANS.indexOf(c.tr.type) : 0, p: c.p, dir: c.tr?.dir, rnd: c.tr?.rnd, time: t, grade: col ? st.grade : PLAIN, beat,
      look: col ? LOOK[st.look] : 0, lookA: st.lookA ?? 1, ca: st.ca, cb: st.cb, part: fxOn ? PART[st.part] : 0, partA: (st.partA ?? 1) * (.4 + .6 * fxOn),
      punch: (F.punch || 0) * kk, rgb: (F.rgb || 0) * kk, shake: [Math.sin(t * 83) * sh, Math.cos(t * 97) * sh], flash: (F.flash || 0) * dr * .8, vig: col ? st.vig : 0, grain: col ? st.grain : 0,
      bars: st.bars && col ? (this.W > this.H ? .1 : .07) : 0, leak: (st.leak || 0) * fxOn, scan: (st.scan || 0) * fxOn, glow: (st.glow || 0) * fxOn, fade: fi * fo,
    });
  }
  _text(t, beat) {
    const g = this.stage, o = this.opt, D = this.plan.dur, st = this.st, W = g.W, H = g.H, TL = Math.min(3.2, D * .35), EL = Math.min(2.6, D * .25);
    const showT = (o.title || o.sub) && t < TL, showE = o.end && t > D - EL && D > 3, dk = o.deco === false ? '' : decoKey(st.deco, t), L = o.lyrics;
    const live = !!L && L.style !== 'off' && !!L.cues?.some(c => t > c.s - 3.2 && t < c.e + 2.6);
    if (!showT && !showE && !dk && !live) { g.overlay(null); return; }
    const key = `d${dk}|${JSON.stringify(o.tx || {})}|${o.tf}|${fontGen()}|${st.id}`; if (!showT && !showE && !live && key === g.ovKey && this.oc) { g.overlay(this.oc, key); return; }
    if (!this.oc || this.oc.width !== W || this.oc.height !== H) { this.oc = new OffscreenCanvas(W, H); this.ox = this.oc.getContext('2d'); this.dc = null; }
    const x = this.ox; x.clearRect(0, 0, W, H); let any = !!dk;
    if (dk) { if (!this.dc || this.dkey !== key) { this.dc ||= new OffscreenCanvas(W, H); const y = this.dc.getContext('2d'); y.clearRect(0, 0, W, H); const F = fontOf(o.tf || 'black'); drawDeco(y, W, H, st.deco, t, o.tx || {}, { fam: family(F), w: F.w }, D); this.dkey = key; } x.drawImage(this.dc, 0, 0); }
    if (showT) { drawTitle(x, W, H, [[o.title, 1], [o.sub, .46]], t, TL, H * .5, o.tFont, st.id); any = true; }
    if (showE) { drawTitle(x, W, H, [[o.end, .8]], t - (D - EL), EL + .6, H * .5, o.tFont, st.id); any = true; }
    if (live && drawLyrics(x, W, H, t, L, beat)) any = true;
    if (!any) { g.overlay(null); return; }
    g.overlay(this.oc, showT || showE || live ? 't' + (this.n = (this.n || 0) + 1) + st.id : key);
  }
}
