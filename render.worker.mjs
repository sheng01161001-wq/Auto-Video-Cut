// 出片（背景工作）：一格一格畫 → 壓成 MP4，長度和音樂一樣
import { Sources } from './media.mjs?v=1.2';
import { loadFonts } from './text.mjs?v=1.2';
import { Stage, Scene } from './stage.mjs?v=1.2';
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioSampleSource, AudioSample, canEncodeAudio, canEncodeVideo } from './lib/mediabunny.min.mjs?v=1.2';
const SR = 44100;

self.onmessage = async ({ data: o }) => {
  let src, stage, out;
  try {
    const { W, H, L, R, plan, A, items, opt, fps: FPS } = o, dur = L.length / SR;
    const by = new Map(items.map(x => [x.id, x])); for (const s of plan.shots) for (const y of s.layers) y.it = by.get(y.id);
    src = new Sources(items, Math.round(Math.max(W, H) * 1.1)); const cv = new OffscreenCanvas(W, H); stage = new Stage(cv, W, H);
    let lost = false; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    if (o.fonts?.length) await loadFonts(self.location.href, o.fonts);
    const sc = new Scene({ stage, plan, A, opt, sources: src }); sc.strict = true;
    const br = o.bitrate; if (!(await canEncodeVideo('avc', { width: W, height: H, bitrate: br }))) throw new Error('這個瀏覽器不能壓 H.264 影片，請改用最新版 Chrome 或 Edge');
    const acodec = (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 })) ? 'aac' : 'opus';
    out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const vs = new CanvasSource(cv, { codec: 'avc', bitrate: br, keyFrameInterval: 2, latencyMode: 'quality' }), as = new AudioSampleSource({ codec: acodec, bitrate: 192000 });
    out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as); await out.start();
    const n = Math.max(1, Math.ceil(dur * FPS - 1e-6)), sn = L.length; let ap = 0; const K = 1 / 32767;
    const pushAudio = async until => {
      while (ap < sn && ap < until) {
        const len = Math.min(SR, sn - ap), d = new Float32Array(len * 2); for (let i = 0; i < len; i++) { d[i] = L[ap + i] * K; d[len + i] = R[ap + i] * K; }
        const smp = new AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: ap / SR }); await as.add(smp); smp.close(); ap += len;
      }
    };
    let cover = null; const cf = Math.min(n - 1, Math.round(Math.min(dur * .3, 4) * FPS));
    for (let f = 0; f < n; f++) {
      const t = f / FPS; if (f % FPS === 0) await pushAudio((t + 1) * SR); if (f % 6 === 0) self.postMessage({ p: f / n });
      const c = await sc.load(t); if (lost) throw new Error('顯示卡中斷了，請關掉其他吃顯示卡的程式，再按一次');
      sc.draw(t, c); await vs.add(t, Math.min(1 / FPS, Math.max(.001, dur - t)));
      if (f === cf) cover = await cv.convertToBlob({ type: 'image/jpeg', quality: .9 });
    }
    await pushAudio(sn); vs.close(); as.close(); self.postMessage({ p: 1 }); await out.finalize();
    const buf = out.target.buffer; await src.dispose(); self.postMessage({ done: buf, cover, acodec }, [buf]);
  } catch (e) { try { await out?.cancel?.(); } catch { } try { await src?.dispose(); } catch { } self.postMessage({ error: e.message || String(e) }); }
};
