// 剪輯風格。tx：可以改的文字 [代號, 說明, 預設]（@date 今天、@song 歌名、@artist 歌手）；tf 模板字型；lyr 套用的歌詞樣式（MV）
// trans：[轉場, 比重]；drop：重拍點用的轉場；look 畫面效果、part 飄落粒子、deco 邊框裝飾、frame 照片外框
// grade：sat 飽和、con 對比、temp 冷暖、fade 褪色、sh/hi 暗部亮部染色
const G = o => ({ sat: 1, con: 1, temp: 0, fade: 0, bri: 0, sh: [0, 0, 0], hi: [0, 0, 0], ...o });
export const LOOK = { comic: 1, sketch: 2, neon: 3, pixel: 4, duo: 5, mirror: 6, kaleido: 7, tri: 8, pop: 9, fisheye: 10, cctv: 11, water: 12, ink: 13, oil: 14, thermal: 15, prism: 16, led: 17, mini: 18, old: 19, soft: 20, tealorange: 21, halation: 22, grid9: 23, grid6: 24 };
export const PART = { snow: 1, heart: 2, confetti: 3, bokeh: 4, sparkle: 5, rain: 6, petal: 7, ember: 8, bubble: 10, speed: 11, rays: 12, flare: 13, dust: 14, sweep: 15 };
export const TRANS = ['cut', 'fade', 'whip', 'zoom', 'spin', 'flash', 'black', 'glitch', 'leak', 'circle', 'blur', 'push', 'roll', 'doors', 'noise', 'strips', 'cube', 'flip', 'heart', 'star', 'ripple', 'pixel', 'clock', 'diag', 'swirl', 'tv', 'rays', 'tiles', 'stretch', 'bounce', 'lens', 'zblur', 'streak', 'burn', 'chroma', 'frost', 'double', 'shake'];
export const CATS = [['beat', '卡點炫酷'], ['text', '文字模板'], ['mv', 'MV 歌詞'], ['love', '情感浪漫'], ['film', '電影質感'], ['retro', '復古懷舊'], ['vlog', 'Vlog 日常'], ['art', '藝術創意'], ['fest', '節慶主題']];
const T = s => s.split(' ').map(x => { const [a, b] = x.split('*'); return [a, +b || 1]; });   // 'cut*4 whip' → [['cut',4],['whip',1]]
const D = { pace: 1.2, td: .4, fx: {}, grade: G({}), kb: .08, grid: .1, ramp: 0, vig: .2, grain: 0 };
const S = (cat, id, name, desc, trans, drop, o = {}) => ({ ...D, cat, id, name, desc, trans: T(trans), drop: drop.split(' '), ...o, grade: G(o.grade || {}) });
export const STYLES = [
  // 卡點炫酷
  S('beat', 'beat', '動感卡點', '跟鼓點切、放大震動、甩鏡', 'cut*5 whip*2 zoom*2 flash', 'zoom whip flash spin', { pace: 1, td: .3, fx: { punch: .055, shake: .006, rgb: .003, flash: .35 }, grade: { sat: 1.15, con: 1.08 }, kb: .1, grid: .22, ramp: .6, vig: .25 }),
  S('beat', 'hype', '熱血快剪', '超快切換、旋轉、閃白、慢動作', 'cut*5 zoom*2 spin whip*2 flash*2', 'spin zoom flash', { pace: .62, td: .24, fx: { punch: .085, shake: .014, rgb: .006, flash: .5 }, grade: { sat: 1.12, con: 1.2, sh: [-.01, -.005, .02] }, kb: .13, grid: .2, ramp: .85, vig: .4, grain: .02 }),
  S('beat', 'velocity', '變速運鏡', '忽快忽慢、推拉甩、動態模糊', 'whip*3 zoom*3 stretch*2 cut*2', 'zoom whip stretch', { pace: 1.05, td: .42, fx: { punch: .06, shake: .004, rgb: .002 }, grade: { sat: 1.08, con: 1.1 }, kb: .2, ramp: 1, vig: .3 }),
  S('beat', 'glitch', '炫酷故障', '色彩錯位、抖動、電子感', 'glitch*4 cut*4 zoom strips', 'glitch spin flash', { pace: .85, td: .28, fx: { punch: .05, shake: .012, rgb: .011, flash: .25 }, grade: { sat: 1.18, con: 1.15, sh: [.015, -.01, .05], hi: [-.01, .02, .03] }, grid: .15, ramp: .5, vig: .35, grain: .04, scan: .16 }),
  S('beat', 'neon', '霓虹描邊', '輪廓發光、夜店感', 'cut*4 zoom*2 flash glitch', 'zoom flash swirl', { pace: .9, td: .3, look: 'neon', lookA: .75, fx: { punch: .05, rgb: .003, flash: .2 }, grade: { sat: 1.25, con: 1.05 }, vig: .45, ramp: .4 }),
  S('beat', 'cyber', '賽博龐克', '紫青雙色、掃描線、未來感', 'glitch*3 cut*3 tiles pixel', 'glitch tiles flash', { pace: .95, td: .32, look: 'prism', lookA: .35, part: 'sparkle', partA: .5, fx: { punch: .04, shake: .006, rgb: .006 }, grade: { sat: 1.1, con: 1.15, sh: [.06, -.03, .14], hi: [-.06, .04, .08] }, vig: .45, scan: .14, deco: 'hud' }),
  S('beat', 'speed', '漫畫速度線', '集中線衝擊、重拍放大', 'cut*4 zoom*3 whip stretch', 'zoom flash', { pace: .85, td: .26, part: 'speed', partA: .85, fx: { punch: .09, shake: .012, flash: .3 }, grade: { sat: 1.2, con: 1.18 }, kb: .14, ramp: .6 }),
  S('beat', 'strobe', '黑白閃切', '黑白、重拍閃光、俐落', 'cut*6 flash*3 strips', 'flash', { pace: .7, td: .2, fx: { punch: .06, shake: .006, flash: .7 }, grade: { sat: 0, con: 1.35 }, vig: .4, grain: .04, ramp: .5 }),
  S('beat', 'tri', '三分屏', '畫面分三塊、跟拍跳動', 'cut*5 push*2 strips*2', 'strips flash zoom', { pace: 1, td: .3, look: 'tri', fx: { punch: .02, rgb: .003 }, grade: { sat: 1.1, con: 1.05 }, grid: 0, deco: 'tri' }),
  S('beat', 'prism', '稜鏡幻彩', '彩虹色散、跟著節拍擴散', 'zoom*2 cut*3 ripple swirl', 'swirl zoom', { pace: 1, td: .36, look: 'prism', lookA: 1, fx: { punch: .045 }, grade: { sat: 1.2, con: 1.05 }, vig: .3, ramp: .3 }),
  S('beat', 'led', '舞台大螢幕', 'LED 燈點、演唱會感', 'cut*4 tiles*2 flash pixel', 'tiles flash', { pace: .95, td: .32, look: 'led', fx: { punch: .05, flash: .3 }, grade: { sat: 1.3, con: 1.1 }, vig: .4 }),
  // 情感浪漫
  S('love', 'warm', '溫柔回憶', '慢慢淡入淡出、暖色、漏光', 'fade*5 blur*2 leak*2', 'leak fade', { pace: 2.1, td: .8, fx: { punch: .008 }, grade: { sat: .95, temp: .07, fade: .06, hi: [.03, .015, -.02], con: .97 }, kb: .12, vig: .35, grain: .03, leak: .22 }),
  S('love', 'dream', '夢幻光影', '柔光溶解、粉紫色、光暈', 'noise*3 blur*3 leak*2 fade', 'noise leak flash', { pace: 1.8, td: .75, fx: { punch: .012 }, grade: { sat: 1.05, con: .94, fade: .06, bri: .02, sh: [.04, 0, .06], hi: [.03, -.005, .03] }, kb: .12, vig: .25, grain: .01, leak: .3, glow: .45 }),
  S('love', 'love', '甜蜜告白', '飄愛心、愛心轉場、粉色', 'heart*3 fade*3 blur*2', 'heart', { pace: 1.7, td: .8, part: 'heart', partA: .9, fx: { punch: .02 }, grade: { sat: 1.05, con: .96, fade: .04, bri: .02, hi: [.04, 0, .015], sh: [.04, 0, .02] }, glow: .3, kb: .1 }),
  S('love', 'sakura', '櫻花飄落', '花瓣飛舞、日系粉嫩', 'fade*3 blur*2 push leak', 'leak fade', { pace: 1.8, td: .75, part: 'petal', partA: 1, fx: { punch: .01 }, grade: { sat: .98, con: .95, fade: .05, bri: .03, hi: [.03, .005, .02] }, glow: .25, kb: .11, vig: .15 }),
  S('love', 'snow', '初雪', '下雪、冷白柔光', 'fade*4 blur*2 noise', 'noise fade', { pace: 1.9, td: .85, part: 'snow', partA: 1, fx: { punch: .008 }, grade: { sat: .88, con: .98, temp: -.045, fade: .05, bri: .01 }, glow: .25, kb: .1 }),
  S('love', 'rain', '雨天心情', '下雨、水波、憂鬱藍', 'fade*4 ripple*2 blur', 'ripple', { pace: 2, td: .9, look: 'water', lookA: .25, part: 'rain', partA: 1, grade: { sat: .72, con: 1.04, temp: -.06, fade: .05, bri: -.03 }, vig: .5, grain: .02, kb: .1 }),
  S('love', 'star', '星光閃閃', '閃爍星芒、夜空感', 'fade*3 star rays blur*2', 'star rays', { pace: 1.7, td: .75, part: 'sparkle', partA: 1, fx: { punch: .015 }, grade: { sat: 1.08, con: 1.04, sh: [.02, .01, .06] }, glow: .4, vig: .35 }),
  S('love', 'wedding', '婚禮純白', '柔光、散景、白色質感', 'fade*4 rays*2 blur*2', 'rays fade', { pace: 2, td: .9, look: 'soft', lookA: .5, part: 'bokeh', partA: .8, grade: { sat: .9, con: .95, fade: .06, bri: .05, hi: [.02, .015, 0] }, deco: 'goldline', kb: .1, vig: 0 }),
  S('love', 'mist', '朦朧柔焦', '慢推、柔焦、像夢一樣', 'blur*4 fade*3', 'blur', { pace: 2.3, td: 1, look: 'soft', lookA: .8, grade: { sat: .85, con: .93, fade: .08, bri: .02 }, kb: .16, vig: .3, grain: .02, ramp: .2 }),
  // 電影質感
  S('film', 'film', '電影感', '上下黑邊、青橘色調、穩穩推進', 'cut*3 fade*3 black*2 blur', 'black zoom flash', { pace: 1.7, td: .7, fx: { punch: .012 }, grade: { sat: .92, con: 1.14, sh: [-.03, .01, .04], hi: [.04, .012, -.035] }, kb: .1, grid: 0, vig: .5, grain: .035, bars: 1 }),
  S('film', 'noir', '黑白電影', '高反差黑白、強烈光影', 'cut*3 fade*3 black*2', 'black', { pace: 1.8, td: .7, grade: { sat: 0, con: 1.32, bri: -.02 }, grid: 0, vig: .75, grain: .06, bars: 1, kb: .1 }),
  S('film', 'hk', '港風膠片', '綠紅撞色、顆粒、慵懶', 'fade*2 cut*4 leak blur', 'leak black', { pace: 1.5, td: .55, fx: { punch: .01 }, grade: { sat: 1.12, con: 1.1, temp: .035, fade: .05, sh: [-.015, .045, .03], hi: [.07, .015, -.05] }, vig: .55, grain: .07, leak: .18, glow: .2 }),
  S('film', 'golden', '落日金光', '金色光束、逆光感', 'fade*3 rays*3 leak', 'rays', { pace: 1.8, td: .8, part: 'rays', partA: .6, grade: { sat: 1.08, con: 1.04, temp: .09, hi: [.05, .02, -.04] }, vig: .35, kb: .12, glow: .25 }),
  S('film', 'thriller', '冷調懸疑', '藍綠冷色、暗角、黑場', 'black*3 cut*3 fade glitch', 'black glitch', { pace: 1.5, td: .6, fx: { punch: .02, shake: .004 }, grade: { sat: .65, con: 1.2, temp: -.05, bri: -.04, sh: [-.03, .02, .05] }, vig: .8, grain: .05, bars: 1 }),
  S('film', 'epic', '史詩預告', '大黑邊、重拍震撼、火星', 'black*3 cut*3 flash zoom', 'flash zoom black', { pace: 1.35, td: .55, part: 'ember', partA: .9, fx: { punch: .05, shake: .012, flash: .4 }, grade: { sat: .9, con: 1.25, sh: [-.02, 0, .03], hi: [.06, .02, -.05] }, vig: .65, grain: .03, bars: 1, ramp: .4, kb: .14 }),
  S('film', 'mini', '移軸小世界', '上下模糊像模型', 'cut*4 fade*2 push', 'zoom', { pace: 1.4, td: .45, look: 'mini', grade: { sat: 1.2, con: 1.08, bri: .02 }, kb: .06, vig: .2 }),
  // 復古懷舊
  S('retro', 'retro', '復古錄影帶', '褪色顆粒、掃描線、錄影時間', 'roll*2 cut*4 leak glitch', 'roll leak', { pace: 1.2, td: .4, fx: { punch: .015, rgb: .003, shake: .002 }, grade: { sat: .78, con: .94, fade: .1, temp: .05, sh: [.02, 0, .03], hi: [.04, .03, -.03] }, kb: .06, ramp: .1, vig: .5, grain: .09, scan: .1, deco: 'vhs' }),
  S('retro', 'dv', 'DV 觀景窗', '錄影框、REC 紅點、電量', 'cut*5 flash tv', 'tv flash', { pace: 1.2, td: .35, fx: { punch: .02 }, grade: { sat: .95, con: 1.04, bri: .01 }, vig: .25, grain: .04, scan: .05, deco: 'rec' }),
  S('retro', 'ccd', 'CCD 數位相機', '魚眼、偏色、閃光燈', 'flash*4 cut*4', 'flash', { pace: 1.1, td: .3, look: 'fisheye', lookA: .55, fx: { punch: .03, flash: .3 }, grade: { sat: 1.12, con: 1.12, temp: -.02, bri: .03, sh: [0, .01, .04] }, vig: .4, grain: .05, deco: 'date' }),
  S('retro', 'strip', '膠捲底片', '左右底片孔、捲動換片', 'roll*4 cut*2 leak', 'roll', { pace: 1.3, td: .5, fx: { punch: .01 }, grade: { sat: .9, con: 1.06, temp: .04, fade: .05 }, vig: .45, grain: .06, leak: .15, deco: 'film', grid: 0 }),
  S('retro', 'oldfilm', '老電影', '默片黑白、刮痕、跳動', 'black*2 cut*3 fade*2', 'black', { pace: 1.5, td: .55, look: 'old', grade: { con: 1.12 }, vig: .85, grain: .08, kb: .04, grid: 0 }),
  S('retro', 'y2k', '千禧 Y2K', '粉藍雙色、閃亮星星', 'star*2 cut*3 pixel flash', 'star flash', { pace: 1, td: .35, part: 'sparkle', partA: 1, fx: { punch: .04, rgb: .004 }, grade: { sat: 1.2, con: 1.02, bri: .03, sh: [.06, 0, .09], hi: [.02, .03, .06] }, glow: .4, vig: .1, deco: 'y2k' }),
  S('retro', 'cctv', '監視器', '綠色夜視、時間碼、雜訊', 'cut*5 glitch*2 tv', 'glitch tv', { pace: 1.3, td: .35, look: 'cctv', fx: { rgb: .002 }, grade: { con: 1.1 }, vig: .5, grain: .08, deco: 'cctv', grid: 0 }),
  S('retro', 'pixel', '八位元遊戲', '像素方塊、遊戲介面', 'pixel*4 cut*3 tiles', 'pixel', { pace: 1, td: .4, look: 'pixel', fx: { punch: .03 }, grade: { sat: 1.3, con: 1.08 }, vig: 0, deco: 'game' }),
  S('retro', 'polaroid', '旅行相本', '拍立得白框、換頁滑動', 'push*4 fade*2 whip', 'whip push', { pace: 1.5, td: .5, fx: { punch: .015 }, grade: { sat: 1.02, temp: .03, fade: .03 }, kb: .07, grid: .25, grain: .02, frame: 1 }),
  // Vlog 日常
  S('vlog', 'vlog', '活力 Vlog', '滑動、圓形展開、明亮清爽', 'push*3 circle*2 cut*3 doors strips', 'circle doors spin', { pace: 1.15, td: .42, fx: { punch: .025 }, grade: { sat: 1.1, bri: .03, con: 1.02, temp: .015 }, grid: .35, ramp: .25, vig: .08 }),
  S('vlog', 'clean', '簡約乾淨', '只照節拍切換、不加特效', 'cut*8 fade', 'cut', { td: .35, kb: .06, grid: .12, vig: 0 }),
  S('vlog', 'jp', '日系清新', '低對比、偏青、透亮', 'fade*3 cut*4 push', 'fade', { pace: 1.6, td: .55, grade: { sat: .88, con: .9, bri: .06, fade: .04, temp: -.015, sh: [0, .015, .025] }, vig: 0, kb: .07, grid: .15 }),
  S('vlog', 'kr', '韓系奶油', '奶油暖白、柔光、慢節奏', 'fade*3 cut*3 blur', 'fade', { pace: 1.6, td: .6, look: 'soft', lookA: .28, grade: { sat: .9, con: .93, bri: .04, temp: .035, fade: .06, hi: [.02, .012, -.005] }, vig: .05, kb: .08, deco: 'round' }),
  S('text', 'mag', '雜誌封面', '大標題、月號、條碼', 'cut*3 push*3 diag*2', 'diag push', { pace: 1.4, td: .5, fx: { punch: .015 }, grade: { sat: 1.02, con: 1.1 }, vig: .25, deco: 'mag', grid: 0, tf: 'black', tx: [['t', '大標題', '我的日常'], ['s', '右上小字', '特別企劃']] }),
  S('vlog', 'scrap', '手帳拼貼', '紙膠帶、手繪小物', 'push*3 bounce*2 cut*2 flip', 'bounce flip', { pace: 1.4, td: .55, fx: { punch: .015 }, grade: { sat: 1.02, con: .98, temp: .02, fade: .03 }, deco: 'scrap', frame: 2, grid: .2, vig: 0 }),
  S('vlog', 'card', '3D 相片', '照片立體浮起、慢慢轉動', 'flip*2 push*2 fade*2 cube', 'cube flip', { pace: 1.6, td: .6, fx: { punch: .015 }, grade: { sat: 1.06, con: 1.04 }, frame: 3, grid: 0, vig: .35 }),
  S('vlog', 'cube', '立體方塊', '3D 翻轉、方塊換頁', 'cube*4 flip*3 tiles', 'cube tiles', { pace: 1.4, td: .6, fx: { punch: .02 }, grade: { sat: 1.1, con: 1.06 }, vig: .2, grid: .15 }),
  S('vlog', 'food', '美食暖調', '鮮豔暖色、近拍推進', 'cut*4 zoom*2 circle', 'zoom circle', { pace: 1.2, td: .4, fx: { punch: .025 }, grade: { sat: 1.25, con: 1.08, temp: .05, bri: .02 }, kb: .16, vig: .3 }),
  S('text', 'white', '留白相框', '白色相框、簡約質感', 'fade*3 cut*3 push', 'push', { pace: 1.5, td: .5, grade: { sat: .97, con: 1.02, fade: .02 }, vig: 0, deco: 'white', grid: .15, tf: 'kai', tx: [['t', '下方文字', '生活紀錄']] }),
  // 藝術創意
  S('art', 'comic', '漫畫', '網點、描邊、色塊', 'cut*4 diag*2 bounce strips', 'flash diag', { pace: 1.1, td: .35, look: 'comic', lookA: 1, fx: { punch: .05 }, grade: { sat: 1.1 }, vig: 0, deco: 'comic' }),
  S('art', 'sketch', '鉛筆素描', '線稿、紙張質感', 'fade*3 noise*2 cut*2', 'noise', { pace: 1.6, td: .6, look: 'sketch', vig: .15 }),
  S('art', 'ink', '水墨國風', '墨色暈染、宣紙', 'noise*4 fade*3 ripple', 'noise', { pace: 1.9, td: .9, look: 'ink', vig: .1, deco: 'seal', kb: .1, tf: 'song', tx: [['t', '印章字（2 個字）', '浮生']] }),
  S('art', 'oil', '油畫', '筆觸、濃郁色彩', 'fade*3 noise*2 cut', 'noise', { pace: 1.7, td: .7, look: 'oil', grade: { sat: 1.1, con: 1.05 }, vig: .3 }),
  S('art', 'pop', '普普四格', '四格重複、撞色', 'cut*5 tiles*2 flash', 'tiles flash', { pace: 1, td: .35, look: 'pop', fx: { punch: .03 }, vig: 0, grid: 0 }),
  S('art', 'kaleido', '萬花筒', '六角對稱、迷幻', 'swirl*3 spin*2 ripple fade', 'swirl spin', { pace: 1.3, td: .6, look: 'kaleido', fx: { punch: .05 }, grade: { sat: 1.3, con: 1.08 }, vig: .3 }),
  S('art', 'mirror', '鏡像世界', '左右對稱', 'ripple*2 fade*2 cut*3', 'ripple', { pace: 1.3, td: .5, look: 'mirror', fx: { punch: .03 }, grade: { sat: 1.1, con: 1.08 }, vig: .35 }),
  S('art', 'duo', '雙色海報', '紫橘雙色調、海報感', 'cut*4 diag*3 strips', 'diag flash', { pace: 1.1, td: .35, look: 'duo', ca: [.16, .05, .42], cb: [1, .66, .28], fx: { punch: .035 }, vig: 0 }),
  S('art', 'water', '水底世界', '水波折射、氣泡、藍綠', 'ripple*4 fade*2', 'ripple', { pace: 1.6, td: .8, look: 'water', lookA: 1, part: 'bubble', partA: .8, grade: { sat: 1.05, temp: -.04, sh: [-.03, .04, .08] }, vig: .4 }),
  S('art', 'thermal', '熱感應', '紅外線熱像色', 'cut*5 glitch*2 pixel', 'glitch', { pace: 1, td: .3, look: 'thermal', fx: { punch: .04, rgb: .003 }, vig: .2, grain: .03 }),
  // 節慶主題
  S('fest', 'bday', '生日派對', '彩帶紙花、三角旗', 'star*2 bounce*2 push*2 circle', 'star bounce', { pace: 1.3, td: .5, part: 'confetti', partA: 1, fx: { punch: .03 }, grade: { sat: 1.18, bri: .03, con: 1.02, temp: .02 }, deco: 'bday', vig: 0 }),
  S('fest', 'cny', '新春喜慶', '大紅金色、金粉', 'doors*3 circle*2 fade*2', 'doors flash', { pace: 1.4, td: .55, part: 'ember', partA: .8, fx: { punch: .025 }, grade: { sat: 1.18, con: 1.06, temp: .06, sh: [.05, -.01, -.02] }, deco: 'cny', vig: .3 }),
  S('fest', 'xmas', '聖誕節', '下雪、紅綠燈串', 'fade*3 star*2 circle', 'star', { pace: 1.5, td: .6, part: 'snow', partA: .9, fx: { punch: .015 }, grade: { sat: 1.08, con: 1.03, temp: .03 }, deco: 'xmas', glow: .25, vig: .35 }),
  S('fest', 'val', '情人節', '愛心、玫瑰紅、柔光', 'heart*4 blur*2 fade', 'heart', { pace: 1.6, td: .75, part: 'heart', partA: 1, fx: { punch: .02 }, grade: { sat: 1.1, con: 1, sh: [.06, -.01, .02], hi: [.03, 0, .01] }, deco: 'loveframe', glow: .3, vig: .3 }),
  S('fest', 'grad', '畢業青春', '紙花、陽光、光束', 'rays*2 push*2 fade*3 bounce', 'rays', { pace: 1.4, td: .55, part: 'confetti', partA: .55, fx: { punch: .02 }, grade: { sat: 1.1, bri: .03, temp: .03 }, glow: .25, vig: .1 }),
  S('fest', 'baby', '寶貝成長', '泡泡、奶油色、圓角框', 'circle*3 bounce*2 fade*3', 'circle', { pace: 1.6, td: .6, part: 'bubble', partA: .9, fx: { punch: .015 }, grade: { sat: 1.02, con: .95, bri: .04, temp: .03, fade: .04 }, deco: 'round', vig: 0 }),
  S('fest', 'party', '派對狂歡', '彩紙、霓虹色、閃光', 'cut*4 flash*2 spin tiles', 'spin flash', { pace: .9, td: .3, part: 'confetti', partA: .9, fx: { punch: .07, shake: .008, flash: .4, rgb: .004 }, grade: { sat: 1.3, con: 1.1, sh: [.04, -.01, .07] }, ramp: .5, vig: .3, leak: .25 }),
  // 卡點（v1.4 加）
  S('beat', 'flashw', '閃白卡點', '重拍閃白、俐落有力', 'flash*4 cut*5 zoom', 'flash', { pace: .8, td: .22, fx: { punch: .06, flash: .75, shake: .004 }, grade: { sat: 1.12, con: 1.1 }, ramp: .4, vig: .2 }),
  S('beat', 'stutter', '抽幀快閃', '超快連切、一拍好幾張', 'cut*8 flash', 'flash zoom', { pace: .45, td: .15, fx: { punch: .07, shake: .01, rgb: .004, flash: .3 }, grade: { sat: 1.1, con: 1.12 }, grid: .1, ramp: .3, vig: .25 }),
  S('beat', 'zoomin', '推近衝擊', '每拍往前推、放大衝擊', 'zoom*6 cut*2 stretch', 'zoom', { pace: .9, td: .3, fx: { punch: .1, shake: .006 }, grade: { sat: 1.1, con: 1.1 }, kb: .26, ramp: .5, vig: .3 }),
  S('beat', 'kpop', '韓團舞台', '舞台光束、閃光、彩光', 'cut*4 flash*2 zoom*2 tiles', 'flash zoom', { pace: .8, td: .26, part: 'rays', partA: .5, fx: { punch: .06, flash: .5, rgb: .004 }, grade: { sat: 1.25, con: 1.12, sh: [.05, -.01, .09] }, leak: .25, glow: .3, vig: .45 }),
  // 文字模板（文字和字型都可以改）
  S('text', 'daily', '我的日常', '手寫大標題、小太陽、日期', 'fade*3 push*3 cut*2', 'push fade', { pace: 1.4, td: .5, grade: { sat: .95, con: .95, bri: .04, fade: .03, temp: .02 }, vig: 0, kb: .07, grid: .15, deco: 'daily', tf: 'yozai', tx: [['t', '大標題', '我的日常'], ['s', '英文小字', 'MY DAILY LIFE'], ['d', '日期', '@date']] }),
  S('text', 'weekend', '週末碎片', '貼紙大字、標籤、活潑', 'bounce*3 push*2 cut*3 circle', 'bounce circle', { pace: 1.1, td: .4, fx: { punch: .03 }, grade: { sat: 1.12, bri: .03, con: 1.03 }, vig: 0, grid: .25, deco: 'weekend', tf: 'popg', tx: [['t', '大標題', '週末碎片'], ['s', '標籤', 'WEEKEND']] }),
  S('text', 'happy', '今日份快樂', '對話框貼紙、粉嫩愛心', 'circle*3 bounce*2 fade*2', 'circle', { pace: 1.3, td: .5, part: 'heart', partA: .4, grade: { sat: 1.05, con: .96, bri: .04, hi: [.03, 0, .015] }, vig: 0, deco: 'happy', tf: 'fen', tx: [['t', '對話框文字', '今日份快樂'], ['s', '上面小字', 'TODAY']] }),
  S('text', 'travel', '旅行日記', '地點、日期、飛機航線', 'push*3 whip*2 fade*2 cut', 'whip push', { pace: 1.3, td: .45, fx: { punch: .02 }, grade: { sat: 1.08, con: 1.04, temp: .02 }, kb: .1, vig: .15, deco: 'travel', tf: 'kai', tx: [['t', '大標題', '旅行日記'], ['loc', '地點', '台灣・某個好地方'], ['d', '日期', '@date']] }),
  S('text', 'note', '手帳便條', '橫線便條紙、手寫一句話', 'fade*3 push*2 flip', 'flip push', { pace: 1.6, td: .55, grade: { sat: .98, con: .97, temp: .03, fade: .03 }, vig: 0, kb: .08, deco: 'note', tf: 'jason5', tx: [['t', '手寫內容', '今天也是很棒的一天'], ['d', '日期', '@date']] }),
  S('text', 'vday', 'VLOG 第幾天', '超大空心字、天數標籤', 'cut*4 zoom*2 whip*2', 'zoom whip', { pace: 1, td: .35, fx: { punch: .04, shake: .004 }, grade: { sat: 1.1, con: 1.08 }, vig: .15, grid: .2, deco: 'vday', tf: 'mantou', tx: [['t', '大字', 'VLOG'], ['s', '小標', 'DAY 01']] }),
  S('text', 'news', '新聞快報', '標題條、跑馬燈、LIVE', 'cut*5 push*2 strips', 'strips flash', { pace: 1.1, td: .3, fx: { punch: .02 }, grade: { sat: 1.05, con: 1.08 }, vig: .1, deco: 'news', tf: 'black', tx: [['tag', '紅色標籤', '快訊'], ['t', '標題', '今天發生了一件好事'], ['s', '跑馬燈', '記者在現場為您帶來最新消息，請持續鎖定']] }),
  S('text', 'cal', '日曆日記', '撕頁日曆、今日一句', 'fade*3 push*3 cut*2', 'push', { pace: 1.4, td: .5, grade: { sat: 1, con: 1, bri: .02 }, vig: 0, deco: 'cal', tf: 'black', tx: [['d', '日期（年.月.日）', '@date'], ['t', '今日一句', '好好生活']] }),
  S('text', 'post', '社群貼文', '頭像、帳號、按讚、留言', 'push*4 cut*3 fade', 'push', { pace: 1.3, td: .4, grade: { sat: 1.05, con: 1.02 }, vig: 0, grid: 0, deco: 'post', tf: 'black', tx: [['t', '帳號名稱', 'my.daily'], ['s', '按讚數', '2,026 個讚'], ['c', '貼文內容', '記錄生活的每一天']] }),
  S('text', 'ticket', '回憶車票', '車票、起訖站、條碼', 'push*3 roll*2 fade*2', 'roll push', { pace: 1.4, td: .5, grade: { sat: .95, con: 1.02, temp: .04, fade: .04 }, vig: .25, grain: .03, deco: 'ticket', tf: 'kai', tx: [['t', '車次', '回憶號'], ['a', '出發站', '現在'], ['b', '抵達站', '永遠'], ['d', '日期', '@date']] }),
  // MV 歌詞（選了會套用歌詞樣式和字型，第 4 步可以再改）
  S('mv', 'mvcine', '電影 MV', '寬銀幕、字幕在下、慢慢推進', 'fade*4 black*2 cut*2', 'black fade', { pace: 2, td: .8, grade: { sat: .9, con: 1.12, sh: [-.03, .01, .04], hi: [.04, .012, -.035] }, kb: .1, grid: 0, vig: .45, grain: .03, bars: 1, deco: 'mvtitle', tf: 'song', tx: [['t', '歌名', '@song'], ['s', '歌手', '@artist']], lyr: { ly: 'sub', font: 'song', pos: 'bottom', size: .9, col: '#ffffff', hi: '#ffd27a' } }),
  S('mv', 'mvktv', 'KTV 伴唱', '逐字變色、左上歌名', 'fade*3 cut*4 push', 'fade', { pace: 1.6, td: .6, grade: { sat: 1.05, con: 1.03 }, vig: .2, kb: .08, deco: 'ktvbox', tf: 'round', tx: [['t', '歌名', '@song'], ['s', '歌手', '@artist']], lyr: { ly: 'ktv', font: 'round', pos: 'bottom', size: 1, col: '#ffffff', hi: '#38b6ff' } }),
  S('mv', 'mvplayer', '音樂播放器', '播放器卡片、進度條跟著走', 'fade*3 push*3 cut*2', 'push', { pace: 1.5, td: .5, grade: { sat: 1.02, con: 1.02 }, vig: .15, kb: .08, deco: 'player', tf: 'black', tx: [['t', '歌名', '@song'], ['s', '歌手', '@artist']], lyr: { ly: 'sub', font: 'black', pos: 'mid', size: .9, col: '#ffffff', hi: '#ffffff' } }),
  S('mv', 'mvhand', '手寫情歌', '手寫歌詞柔光飄入、花瓣', 'fade*4 blur*2 leak', 'leak fade', { pace: 2, td: .85, part: 'petal', partA: .6, grade: { sat: .95, con: .95, temp: .06, fade: .05, hi: [.03, .015, -.02] }, kb: .12, vig: .3, grain: .02, leak: .2, glow: .25, lyr: { ly: 'soft', font: 'jason5', pos: 'mid', size: 1.1, col: '#fff8ec', hi: '#ffb36b' } }),
  S('mv', 'mvneon', '霓虹夜 MV', '霓虹發光字、夜店色', 'cut*3 zoom*2 glitch fade', 'zoom flash', { pace: 1.1, td: .35, look: 'neon', lookA: .35, part: 'sparkle', partA: .4, fx: { punch: .04, rgb: .003, flash: .2 }, grade: { sat: 1.2, con: 1.08, sh: [.05, -.02, .1] }, vig: .5, glow: .3, lyr: { ly: 'neon', font: 'black', pos: 'mid', size: 1.1, col: '#ffffff', hi: '#ff3fd8' } }),
  S('mv', 'mvbig', '大字卡點 MV', '歌詞超大字跟著節拍跳', 'cut*5 zoom*2 whip flash', 'zoom flash', { pace: .9, td: .28, fx: { punch: .06, shake: .008, flash: .35 }, grade: { sat: 1.1, con: 1.12 }, ramp: .5, vig: .35, lyr: { ly: 'big', font: 'mantou', pos: 'mid', size: 1, col: '#ffffff', hi: '#d4ff3a' } }),
  S('mv', 'mvroll', '滾動歌詞', '三行歌詞捲動、背景柔焦', 'fade*4 blur*3', 'blur', { pace: 2.2, td: 1, look: 'soft', lookA: .55, grade: { sat: .9, con: .92, bri: -.06 }, kb: .12, vig: .55, lyr: { ly: 'roll', font: 'black', pos: 'mid', size: 1, col: '#d9dde3', hi: '#ffffff' } }),
  S('mv', 'mvancient', '古風 MV', '直排詩句、水墨淡彩、印章', 'noise*3 fade*3 ripple', 'noise', { pace: 2, td: .9, look: 'ink', lookA: .45, grade: { sat: .8, con: 1, fade: .05 }, vig: .25, kb: .1, deco: 'seal', tf: 'song', tx: [['t', '印章字（2 個字）', '浮生']], lyr: { ly: 'vert', font: 'kai', pos: 'bottom', size: 1, col: '#fdf7ea', hi: '#e0b060' } }),
  S('mv', 'mvmemo', '黑白回憶 MV', '黑白膠片、打字機歌詞', 'fade*3 black*2 cut*2', 'black', { pace: 1.9, td: .75, look: 'old', lookA: .6, grade: { sat: 0, con: 1.12 }, vig: .7, grain: .07, kb: .08, grid: 0, lyr: { ly: 'type', font: 'song', pos: 'bottom', size: .9, col: '#f2efe6', hi: '#ffffff' } }),
  S('mv', 'mvbox', '色塊字幕 MV', '明亮清爽、色塊字幕', 'push*3 cut*3 circle*2', 'circle', { pace: 1.2, td: .45, fx: { punch: .025 }, grade: { sat: 1.1, bri: .03, con: 1.02 }, vig: .05, grid: .2, lyr: { ly: 'box', font: 'black', pos: 'bottom', size: .9, col: '#ffffff', hi: '#ffde3b' } }),
  S('mv', 'mvpop', '逐字彈跳 MV', '歌詞一個字一個字彈出', 'cut*4 bounce*2 zoom', 'bounce zoom', { pace: 1, td: .35, part: 'confetti', partA: .25, fx: { punch: .04 }, grade: { sat: 1.18, con: 1.04, bri: .02 }, vig: .1, lyr: { ly: 'pop', font: 'popg', pos: 'bottom', size: 1.1, col: '#ffffff', hi: '#ff4f7b' } }),
  // 其他（v1.4 加）
  S('love', 'memory', '回憶殺', '褪色慢速、漏光、懷念', 'fade*4 blur*2 leak*2', 'leak', { pace: 2.2, td: .95, look: 'soft', lookA: .35, grade: { sat: .55, con: .95, fade: .1, temp: .05 }, kb: .12, vig: .5, grain: .05, leak: .3, ramp: .3 }),
  S('vlog', 'summer', '夏日汽水', '透亮青藍、氣泡、清涼', 'circle*3 push*3 cut*2 ripple', 'circle ripple', { pace: 1.2, td: .45, part: 'bubble', partA: .6, fx: { punch: .025 }, grade: { sat: 1.12, con: 1, bri: .05, temp: -.04, sh: [0, .02, .04] }, glow: .2, vig: 0, grid: .25 }),
  S('film', 'night', '城市夜景', '霓虹散景、藍紫夜色', 'fade*3 cut*3 blur leak', 'leak blur', { pace: 1.5, td: .6, part: 'bokeh', partA: .7, grade: { sat: 1.15, con: 1.1, temp: -.03, bri: -.02, sh: [.03, 0, .08], hi: [.05, .01, .03] }, glow: .35, vig: .5, grain: .02 }),
  // 剪映風（v2.1 加）：散景泡泡、衝鏡、拉絲、燒灼、色散、毛玻璃、疊影、震屏
  S('beat', 'cinema', '青橘大片', '青橘調色、散景泡泡、甩鏡拉絲（像剪映自動成片）', 'lens*3 streak*2 zblur*2 double cut*2', 'lens zblur streak', { pace: 1.15, td: .5, look: 'tealorange', lookA: .9, fx: { punch: .03, shake: .003 }, grade: { sat: 1.12, con: 1.12, sh: [-.02, .015, .04], hi: [.03, .01, -.03] }, kb: .12, ramp: .5, vig: .35 }),
  S('beat', 'impact', '衝鏡卡點', '重拍衝進畫面、震屏、閃白', 'zblur*4 shake*2 cut*3 flash', 'zblur shake flash', { pace: .85, td: .32, fx: { punch: .08, shake: .012, rgb: .004, flash: .45 }, grade: { sat: 1.15, con: 1.14 }, kb: .16, ramp: .6, vig: .3 }),
  S('beat', 'lightspeed', '光速拉絲', '畫面拉成光條、色散、速度感', 'streak*4 whip*2 chroma cut*2', 'streak chroma', { pace: .95, td: .4, fx: { punch: .05, rgb: .004 }, grade: { sat: 1.15, con: 1.1 }, kb: .14, ramp: .7, vig: .3 }),
  S('beat', 'rgbshake', '色散震屏', '紅藍錯開、畫面抖動、街舞感', 'chroma*3 shake*3 cut*3 glitch', 'chroma shake', { pace: .8, td: .3, fx: { punch: .06, shake: .01, rgb: .008, flash: .2 }, grade: { sat: 1.1, con: 1.15 }, vig: .35, grain: .02, ramp: .4 }),
  S('film', 'bokeh', '散景鏡頭', '畫面糊開變一圈圈光斑再清楚', 'lens*5 fade*2 double', 'lens', { pace: 1.5, td: .7, fx: { punch: .015 }, grade: { sat: 1.05, con: 1.06, hi: [.03, .015, -.01] }, kb: .12, vig: .3, glow: .2 }),
  S('film', 'flare', '光暈鏡頭', '鏡頭光暈慢慢飄、散景轉場', 'lens*2 fade*3 rays double', 'lens rays', { pace: 1.6, td: .7, part: 'flare', partA: .9, grade: { sat: 1.05, con: 1.06, temp: .04, hi: [.04, .02, -.03] }, kb: .12, vig: .3 }),
  S('film', 'double', '雙重曝光', '兩個畫面疊在一起慢慢換', 'double*5 fade*2', 'double', { pace: 1.8, td: 1, grade: { sat: .95, con: 1.08, fade: .03 }, kb: .14, vig: .3 }),
  S('retro', 'burn', '膠片燒灼', '橘紅燒片轉場、膠片光暈、刮痕', 'burn*4 fade*2 cut*2', 'burn', { pace: 1.4, td: .75, look: 'halation', lookA: .8, part: 'dust', partA: .7, grade: { sat: .95, con: 1.1, temp: .05, fade: .04, hi: [.04, .01, -.03] }, vig: .5, grain: .05, kb: .1 }),
  S('love', 'frost', '毛玻璃', '像隔著霧玻璃慢慢清楚、柔和', 'frost*4 fade*2 blur', 'frost', { pace: 1.8, td: .8, look: 'soft', lookA: .3, grade: { sat: .95, con: .96, bri: .02, fade: .03 }, kb: .1, vig: .25 }),
];
export const styleOf = id => STYLES.find(s => s.id === id) || STYLES[0];

// ---------- 自己換特效（像剪映）：不換就跟風格走 ----------
export const TRN_NAME = { cut: '直接切', fade: '淡入淡出', whip: '甩鏡', zoom: '推拉', spin: '旋轉', flash: '閃白', black: '黑場', glitch: '故障', leak: '漏光', circle: '圓形展開', blur: '模糊', push: '推移', roll: '上下捲', doors: '開門', noise: '雲霧溶解', strips: '百葉條', cube: '立體方塊', flip: '翻轉', heart: '愛心', star: '星星', ripple: '水波', pixel: '像素', clock: '時鐘掃', diag: '斜切', swirl: '漩渦', tv: '電視關機', rays: '光芒', tiles: '翻牌', stretch: '拉伸', bounce: '彈跳落下', lens: '散景泡泡', zblur: '衝鏡', streak: '光速拉絲', burn: '膠片燒灼', chroma: '色散', frost: '毛玻璃', double: '疊影', shake: '震屏' };
export const NEW_TRN = ['lens', 'zblur', 'streak', 'burn', 'chroma', 'frost', 'double', 'shake'];
const MIX = [...NEW_TRN, 'whip', 'zoom', 'spin', 'flash', 'glitch', 'ripple', 'swirl', 'leak'];
export const LOOK_NAME = { tealorange: '青橘大片', halation: '膠片光暈', grid9: '九屏', grid6: '六屏', soft: '柔焦', mini: '移軸', prism: '稜鏡', neon: '霓虹描邊', fisheye: '魚眼', water: '水波', mirror: '鏡像', kaleido: '萬花筒', tri: '三分屏', pop: '普普四格', comic: '漫畫', sketch: '素描', ink: '水墨', oil: '油畫', duo: '雙色', pixel: '像素', led: 'LED 燈點', thermal: '熱感應', cctv: '監視器', old: '老電影' };
const LOOK_A = { tealorange: .9, halation: .8, soft: .6, prism: .6, neon: .7, water: .5, fisheye: .55 };
export const PART_NAME = { flare: '鏡頭光暈', dust: '膠片刮痕', sweep: '掃光', bokeh: '光斑', sparkle: '星光', snow: '下雪', rain: '下雨', petal: '花瓣', heart: '愛心', confetti: '彩帶', ember: '火星', bubble: '泡泡', speed: '速度線', rays: '光束' };
export const FILTERS = {
  orig: ['原色', null],
  teal: ['青橘大片', G({ sat: 1.12, con: 1.14, sh: [-.03, .02, .05], hi: [.05, .015, -.04] }), 'tealorange'],
  vivid: ['鮮豔', G({ sat: 1.32, con: 1.08 })],
  film: ['膠片', G({ sat: .95, con: 1.1, temp: .04, fade: .04, hi: [.04, .01, -.03] })],
  jp: ['日系清新', G({ sat: .88, con: .9, bri: .06, fade: .04, temp: -.015, sh: [0, .015, .025] })],
  cream: ['奶油', G({ sat: .9, con: .93, bri: .04, temp: .035, fade: .05 })],
  warm: ['暖陽', G({ sat: 1.08, temp: .08, hi: [.04, .02, -.03] })],
  cold: ['冷藍', G({ sat: .9, con: 1.06, temp: -.07, sh: [-.01, .01, .04] })],
  hk: ['港風', G({ sat: 1.12, con: 1.1, temp: .035, fade: .05, sh: [-.015, .045, .03], hi: [.07, .015, -.05] })],
  retro: ['復古褪色', G({ sat: .72, con: .95, fade: .1, temp: .05 })],
  sunset: ['落日金', G({ sat: 1.1, con: 1.04, temp: .1, hi: [.06, .02, -.05] })],
  forest: ['森林綠', G({ sat: 1.05, con: 1.06, sh: [-.02, .03, 0], hi: [0, .03, -.02] })],
  night: ['霓虹夜', G({ sat: 1.2, con: 1.12, temp: -.03, bri: -.03, sh: [.03, -.01, .07] })],
  bw: ['黑白', G({ sat: 0, con: 1.25 })],
  hd: ['高清通透', G({ sat: 1.08, con: 1.14, bri: .02 })],
  colorful: ['多彩世界', G({ sat: 1.45, con: 1.05 })],
  moody: ['低調光影', G({ sat: .85, con: 1.22, bri: -.06, sh: [-.01, 0, .02] })],
  afterglow: ['晚霞', G({ sat: 1.1, temp: .06, hi: [.06, .01, 0], sh: [.03, 0, .05] })],
  dusk: ['暮色粉紫', G({ sat: 1.02, fade: .04, sh: [.04, -.01, .07], hi: [.05, 0, .03] })],
  pinknight: ['冷夜粉橘', G({ sat: 1.08, con: 1.08, temp: -.02, sh: [0, 0, .06], hi: [.07, .02, -.02] })],
  autumn: ['秋紋暖影', G({ sat: .9, temp: .07, fade: .05, hi: [.05, .02, -.04] })],
  backlight: ['逆光綠葉', G({ sat: 1.05, con: .97, bri: .04, sh: [0, .02, 0], hi: [.02, .04, -.02] })],
  wkw: ['港片墨綠', G({ sat: 1.05, con: 1.15, temp: .02, sh: [-.01, .05, .02], hi: [.06, .04, -.05] })],
  milk: ['濃奶油', G({ sat: .85, con: .9, bri: .06, temp: .04, fade: .06, hi: [.03, .02, 0] })],
};
/** 套上自己換的轉場、畫面特效、氛圍、濾鏡（opt.trSel / lookSel / partSel / filt；空的＝跟風格） */
export function effStyle(opt = {}) {
  const own = (o, k) => k && Object.hasOwn(o, k), st = styleOf(opt.style), t = opt.trSel === 'mix' || own(TRN_NAME, opt.trSel) ? opt.trSel : '', lk = opt.lookSel === 'none' || own(LOOK, opt.lookSel) ? opt.lookSel : '', pt = opt.partSel === 'none' || own(PART, opt.partSel) ? opt.partSel : '', f = own(FILTERS, opt.filt) ? FILTERS[opt.filt] : null;
  if (!t && !lk && !pt && !f) return st;
  const o = { ...st, fx: { ...st.fx } };
  if (t === 'mix') { o.trans = MIX.map(x => [x, 1]); o.drop = NEW_TRN.slice(); o.td = Math.max(st.td, .4); }
  else if (t && TRN_NAME[t]) { o.trans = [[t, 1]]; o.drop = [t]; if (t !== 'cut') o.td = Math.max(st.td, t === 'flash' || t === 'glitch' || t === 'shake' || t === 'chroma' ? .26 : .4); }
  if (f) { o.grade = f[1] || G({}); if (opt.filt === 'orig') { o.vig = 0; o.grain = 0; } if (f[2] && !lk && !st.look) { o.look = f[2]; o.lookA = .55; } }
  if (lk === 'none') o.look = undefined; else if (lk && LOOK[lk]) { o.look = lk; o.lookA = LOOK_A[lk] ?? 1; if (lk === 'duo' && !st.ca) { o.ca = [.16, .05, .42]; o.cb = [1, .66, .28]; } }
  if (pt === 'none') o.part = undefined; else if (pt && PART[pt]) { o.part = pt; o.partA = .9; }
  return o;
}
