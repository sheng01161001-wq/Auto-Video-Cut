// 畫面引擎（WebGL2）：素材取景、轉場、節拍特效、調色、字幕。預覽、風格縮圖、出片共用
import { TRANS, styleOf } from './styles.mjs?v=1.1';
import { srcTime } from './plan.mjs?v=1.1';
import { energyAt } from './beat.mjs?v=1.1';

const VS = `#version 300 es
in vec2 a;uniform vec2 uC,uS,uRes;uniform float uR;uniform vec4 uUV;out vec2 v;
void main(){vec2 p=a*uS;float c=cos(uR),s=sin(uR);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+uC;gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);v=uUV.xy+(a+.5)*uUV.zw;}`;
const FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uT;uniform int uM;uniform vec3 uCol;uniform float uLod;uniform vec2 uPx;
void main(){
 if(uM==1){o=vec4(uCol,1.);return;}
 if(uM==2){vec3 s=vec3(0.);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i+j*j)*.22);s+=k*textureLod(uT,v+vec2(i,j)*uPx,uLod).rgb;w+=k;}o=vec4(s/w*.58,1.);return;}
 o=vec4(texture(uT,v,-.4).rgb,1.);}`;
const VP = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a+.5;gl_Position=vec4(a*2.,0.,1.);}`;
const FP = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D uA,uB,uO;uniform int uT;uniform float uP,uTime,uRnd,uAR,uPunch,uRgb,uFlash,uVig,uGrain,uBars,uLeak,uScan,uGlow,uFade,uHasO;uniform vec2 uDir,uShake;
uniform vec4 uG;uniform float uBri;uniform vec3 uSh,uHi;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 A(vec2 u){return texture(uA,u).rgb;}vec3 B(vec2 u){return texture(uB,u).rgb;}
float ez(float p){return p<.5?4.*p*p*p:1.-pow(-2.*p+2.,3.)/2.;}
vec3 tr(vec2 u){
 float p=uP,e=ez(p),bell=sin(3.14159*p);
 if(uT==0)return A(u);
 if(uT==1)return mix(A(u),B(u),smoothstep(0.,1.,p));
 if(uT==2||uT==12){vec2 d=uT==12?vec2(0.,1.):uDir;float mul=uT==12?2.:1.;vec3 s=vec3(0.);float bl=bell*.22;
  for(int i=0;i<12;i++){vec2 q=u+d*(e*mul+bl*(float(i)/11.-.5));float k=dot(q-.5,d)+.5;s+=k<1.?A(q):B(q-d*mul);}return s/12.;}
 if(uT==3){vec3 s=vec3(0.);for(int i=0;i<12;i++){float k=1.-bell*.22*float(i)/11.;vec2 c=(u-.5)*k;if(e<.5)s+=A(c/(1.+e*2.4)+.5);else s+=B(c/(.45+(e-.5)*1.1)+.5);}return s/12.;}
 if(uT==4){vec3 s=vec3(0.);float dr=uDir.x+uDir.y;for(int i=0;i<14;i++){float an=(e<.5?e*2.2:(e-1.)*2.2)*dr+bell*.35*(float(i)/13.-.5);float z=1.-bell*.35;vec2 c=(u-.5)*vec2(uAR,1.)*z;c=vec2(c.x*cos(an)-c.y*sin(an),c.x*sin(an)+c.y*cos(an))/vec2(uAR,1.)+.5;s+=e<.5?A(c):B(c);}return s/14.;}
 if(uT==5)return (p<.5?A((u-.5)/(1.+p*.16)+.5):B((u-.5)/(1.+(1.-p)*.16)+.5))+vec3(1.)*pow(bell,2.5)*.85;
 if(uT==6)return p<.5?A(u)*(1.-smoothstep(0.,1.,p*2.)):B(u)*smoothstep(0.,1.,p*2.-1.);
 if(uT==7){float ti=floor(p*9.);float r=h1(vec2(floor(u.y*(8.+ti*3.)),ti+uRnd*9.));float off=(r-.5)*.35*bell*step(.45,r);vec2 q=u+vec2(off,0.);bool b=p+(r-.5)*.5>.5;float k=bell*.03;
  return b?vec3(B(q+vec2(k,0)).r,B(q).g,B(q-vec2(k,0)).b):vec3(A(q+vec2(k,0)).r,A(q).g,A(q-vec2(k,0)).b);}
 if(uT==8){vec3 c=mix(A(u),B(u),smoothstep(.25,.75,p));vec2 ct=vec2(mix(-.3,1.3,p),.5+.3*(uRnd-.5));float g=exp(-dot((u-ct)*vec2(uAR,.6),(u-ct)*vec2(uAR,.6))*3.);return 1.-(1.-c)*(1.-vec3(1.,.55,.2)*g*bell*1.25);}
 if(uT==9){float d=length((u-.5)*vec2(uAR,1.)),R=e*(length(vec2(uAR,1.))*.5+.1);float m=smoothstep(R,R-.012,d);vec3 c=mix(A((u-.5)/(1.+e*.12)+.5),B((u-.5)*(1.15-.15*e)+.5),m);return mix(c,vec3(1.),smoothstep(.03,.0,abs(d-R))*(1.-e)*.9*step(.01,e));}
 if(uT==10){vec3 s=vec3(0.);for(int i=0;i<20;i++){float an=float(i)*2.39996,r=sqrt(float(i)/20.)*bell*.05;vec2 q=u+vec2(cos(an)/uAR*min(uAR,1.),sin(an)*min(uAR,1.))*r;s+=mix(A(q),B(q),smoothstep(.2,.8,p));}return s/20.;}
 if(uT==11){vec2 q=u+uDir*e;float k=dot(q-.5,uDir)+.5;return k<1.?A(q):B(q-uDir);}
 if(uT==13){bool vt=abs(uDir.y)>.5;float c=vt?u.y:u.x;float s=c<.5?-1.:1.;vec2 ax=vt?vec2(0,1):vec2(1,0);float op=e*.5;if(abs(c-.5)<op)return B((u-.5)*(1.12-.12*e)+.5);return A(u-ax*s*op);}
 if(uT==14){float n=ns(u*vec2(uAR,1.)*5.+uRnd*20.)*.65+ns(u*vec2(uAR,1.)*14.)*.35;float m=smoothstep(p*1.3-.15-.06,p*1.3-.15+.06,n);vec3 c=mix(B(u),A(u),m);return c+vec3(1.,.75,.9)*smoothstep(.12,0.,abs(n-(p*1.3-.15)))*.5*bell;}
 if(uT==15){bool vt=uAR<1.;float id=floor((vt?u.y:u.x)*7.);float q=clamp(p*1.7-id/7.*.7,0.,1.);q=ez(q);float s=mod(id,2.)<1.?1.:-1.;vec2 ax=vt?vec2(1,0):vec2(0,1);vec2 w=u+ax*s*q;float k=dot(w-.5,ax*s)+.5;return k<1.?A(w):B(w-ax*s);}
 return B(u);}
void main(){
 vec2 u=(v-.5)/(1.+uPunch+abs(uShake.x)*2.+abs(uShake.y)*2.)+.5+uShake;
 vec3 c;if(uRgb>.0004){vec2 d=(u-.5)*uRgb*2.+vec2(uRgb,0.);c=vec3(tr(u+d).r,tr(u).g,tr(u-d).b);}else c=tr(u);
 if(uGlow>.01){vec3 g=vec3(0.);for(int i=0;i<8;i++){float an=float(i)*.7854;vec2 q=u+vec2(cos(an)/uAR,sin(an))*.018;g+=mix(textureLod(uA,q,4.).rgb,textureLod(uB,q,4.).rgb,uT==0?0.:uP);}g/=8.;c=1.-(1.-c)*(1.-max(g-.35,0.)*uGlow*1.3);}
 float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,uG.x);c=(c-.5)*uG.y+.5+uBri;c+=vec3(uG.z,uG.z*.25,-uG.z);l=clamp(l,0.,1.);c+=uSh*(1.-l)*(1.-l)*2.+uHi*l*l*2.;c=c*(1.-uG.w)+uG.w*vec3(.62,.6,.6);
 if(uLeak>.01){vec2 q=v*vec2(uAR,1.);float t=uTime*.35;float g=smoothstep(.75,0.,length(q-vec2(uAR*(.5+.62*sin(t)),.15+.3*sin(t*.7)+.2)))+.7*smoothstep(.6,0.,length(q-vec2(uAR*(.5-.6*cos(t*.8)),.9)));c=1.-(1.-clamp(c,0.,1.))*(1.-vec3(1.,.5,.22)*g*uLeak*(.7+.3*sin(t*2.3)));}
 c+=vec3(uFlash);
 if(uScan>.01){c*=1.-uScan*(.5+.5*sin(v.y*900.));c+=uScan*.15*smoothstep(.02,0.,abs(fract(v.y+uTime*.13)-.5)-.0);}
 vec2 q=v-.5;c*=1.-uVig*smoothstep(.25,.95,dot(q,q)*2.2);
 c+=(h1(v*vec2(977.,1021.)+fract(uTime*7.13))-.5)*uGrain*2.;
 c*=uFade;
 if(uBars>.001)c*=step(uBars,v.y)*step(v.y,1.-uBars);
 if(uHasO>.5){vec4 t=texture(uO,vec2(v.x,1.-v.y));c=c*(1.-t.a)+t.rgb;}
 o=vec4(clamp(c,0.,1.),1.);}`;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = x => 1 - (1 - clamp(x, 0, 1)) ** 3;

export class Stage {
  constructor(canvas, W, H) {
    canvas.width = W; canvas.height = H; this.cv = canvas; this.W = W; this.H = H;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('這個瀏覽器不能用 WebGL 畫面，請換最新版 Chrome 或 Edge');
    this.pc = this._prog(VS, FS); this.pp = this._prog(VP, FP);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tx = new Map(); this.fb = [this._fbo(), this._fbo()];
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
  quad(e, cx, cy, w, h, rot, uv, mode = 0, col) {
    const gl = this.gl, { u } = this.pc; if (e) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.t); }
    gl.uniform2f(u.uC, cx, cy); gl.uniform2f(u.uS, w, h); gl.uniform1f(u.uR, rot || 0); gl.uniform4f(u.uUV, ...uv); gl.uniform1i(u.uM, mode); if (col) gl.uniform3f(u.uCol, ...col);
    if (mode === 2) { gl.uniform1f(u.uLod, Math.max(0, Math.log2(Math.max(e.w, e.h) / 48))); gl.uniform2f(u.uPx, uv[2] / 34, uv[3] / 34); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  begin(i) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[i].f); gl.viewport(0, 0, this.W, this.H); gl.clearColor(.03, .03, .04, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(this.pc.p); gl.uniform2f(this.pc.u.uRes, this.W, this.H); gl.uniform1i(this.pc.u.uT, 0); }
  overlay(cv, key) { // 字幕圖層；key 沒變就不重傳
    const gl = this.gl; if (!cv) { this.ovOn = false; return; } this.ovOn = true; if (key === this.ovKey && this.ov) return;
    if (!this.ov) this.ov = this._tex(gl.CLAMP_TO_EDGE, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, this.ov); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.ovKey = key;
  }
  post(o) {
    const gl = this.gl, { p, u } = this.pp;
    const glow = o.glow > .01; for (let i = 0; i < 2; i++) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fb[i].t); if (glow) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, glow ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); gl.useProgram(p);
    [['uA', this.fb[0].t], ['uB', this.fb[1].t], ['uO', this.ov || this.fb[0].t]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); }); gl.activeTexture(gl.TEXTURE0);
    const f = (n, v) => gl.uniform1f(u[n], v || 0), G = o.grade;
    gl.uniform1i(u.uT, o.type); f('uP', o.p); f('uTime', o.time); f('uRnd', o.rnd); f('uAR', this.W / this.H); f('uPunch', o.punch); f('uRgb', o.rgb); f('uFlash', o.flash); f('uVig', o.vig); f('uGrain', o.grain); f('uBars', o.bars); f('uLeak', o.leak); f('uScan', o.scan); f('uGlow', o.glow); f('uFade', o.fade); f('uHasO', this.ovOn ? 1 : 0); f('uBri', G.bri);
    gl.uniform2f(u.uDir, ...(o.dir || [1, 0])); gl.uniform2f(u.uShake, ...(o.shake || [0, 0])); gl.uniform4f(u.uG, G.sat, G.con, G.temp, G.fade); gl.uniform3f(u.uSh, ...G.sh); gl.uniform3f(u.uHi, ...G.hi);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  dispose() { const e = this.gl.getExtension('WEBGL_lose_context'); this.tx.clear(); e?.loseContext(); }
}

const PLAIN = { sat: 1, con: 1, temp: 0, fade: 0, bri: 0, sh: [0, 0, 0], hi: [0, 0, 0] };
const stamp = t => { const p = n => String(Math.floor(n)).padStart(2, '0'); return `${p(t / 60)}:${p(t % 60)}`; };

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
    this._text(t);
    g.post({
      type: c.b >= 0 ? TRANS.indexOf(c.tr.type) : 0, p: c.p, dir: c.tr?.dir, rnd: c.tr?.rnd, time: t, grade: o.color === false ? PLAIN : st.grade,
      punch: (F.punch || 0) * kk, rgb: (F.rgb || 0) * kk, shake: [Math.sin(t * 83) * sh, Math.cos(t * 97) * sh], flash: (F.flash || 0) * dr * .8, vig: o.color === false ? 0 : st.vig, grain: o.color === false ? 0 : st.grain,
      bars: st.bars && o.color !== false ? (this.W > this.H ? .1 : .07) : 0, leak: (st.leak || 0) * fxOn, scan: (st.scan || 0) * fxOn, glow: (st.glow || 0) * fxOn, fade: fi * fo,
    });
  }
  _text(t) {
    const g = this.stage, o = this.opt, D = this.plan.dur, st = this.st, TL = Math.min(3.2, D * .35), EL = Math.min(2.6, D * .25);
    const showT = (o.title || o.sub) && t < TL, showE = o.end && t > D - EL && D > 3, showS = st.stamp && o.color !== false;
    if (!showT && !showE && !showS) { g.overlay(null); return; }
    if (!this.oc) { this.oc = new OffscreenCanvas(g.W, g.H); this.ox = this.oc.getContext('2d'); }
    const x = this.ox, W = g.W, H = g.H, S = Math.min(W, H); if (!showT && !showE) { const key = 's' + Math.floor(t * 2) + this.st.id; if (key === g.ovKey) { g.overlay(this.oc, key); return; } }
    x.clearRect(0, 0, W, H);
    if (showS) { x.font = `bold ${Math.round(S * .045)}px "Courier New",monospace`; x.fillStyle = 'rgba(255,255,255,.88)'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = S * .01; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillText('PLAY ▶', S * .06, S * .11); x.textAlign = 'right'; x.fillText(stamp(t), W - S * .06, S * .11); if (Math.floor(t * 2) % 2 === 0) { x.fillStyle = '#ff4747'; x.beginPath(); x.arc(S * .08, H - S * .09, S * .018, 0, 7); x.fill(); } x.shadowBlur = 0; }
    if (showT) this._lines([[o.title, 1], [o.sub, .46]], t, TL, H * .5);
    if (showE) this._lines([[o.end, .8]], t - (D - EL), EL + .6, H * .5);
    g.overlay(this.oc, 't' + t + this.st.id);
  }
  _lines(arr, t, len, cy) {
    const x = this.ox, W = this.oc.width, H = this.oc.height, S = Math.min(W, H), st = this.st, lines = arr.filter(a => a[0]); const serif = ['film', 'warm', 'dream'].includes(st.id), hard = ['beat', 'hype', 'glitch'].includes(st.id);
    const fam = serif ? '"Noto Serif TC","Songti TC","PMingLiU",serif' : '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
    x.textAlign = 'left'; x.textBaseline = 'middle'; const rows = [];
    for (const [s, k] of lines) {
      let fs = S * .125 * k; const sp = serif ? .12 : .02, wOf = f => { x.font = `${serif ? 600 : 900} ${f}px ${fam}`; return [...s].reduce((a, c) => a + x.measureText(c).width + f * sp, -f * sp); };
      let w = wOf(fs); if (w > W * .86) { fs *= W * .86 / w; w = wOf(fs); } rows.push({ s, fs, w, sp });
    }
    const tot = rows.reduce((a, r) => a + r.fs * 1.5, 0); let y = cy - tot / 2; const out = clamp((len - t) / .4, 0, 1); let n = 0;
    for (const r of rows) {
      let px = (W - r.w) / 2; x.font = `${serif ? 600 : 900} ${r.fs}px ${fam}`; y += r.fs * .75;
      for (const c of r.s) {
        const k = ease((t - .15 - n * (hard ? .035 : .06)) / (hard ? .22 : .55)), cw = x.measureText(c).width; n++;
        if (k > 0) {
          x.save(); x.globalAlpha = k * out; x.translate(px + cw / 2, y + (hard ? 0 : (1 - k) * r.fs * .35)); if (hard) { const z = 1 + (1 - k) * 1.2; x.scale(z, z); }
          x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.65)'; x.shadowBlur = r.fs * .22; x.shadowOffsetY = r.fs * .04;
          if (st.id === 'glitch') { x.shadowBlur = 0; x.fillStyle = '#00e5ff'; x.fillText(c, -r.fs * .04, 0); x.fillStyle = '#ff2d6f'; x.fillText(c, r.fs * .04, 0); }
          x.fillStyle = '#fff'; x.fillText(c, 0, 0); x.restore();
        }
        px += cw + r.fs * r.sp;
      }
      y += r.fs * .75;
    }
  }
}
