import { CLIPS } from './voice.clips';

/** A page without a picture that plays the recorded words. */
export const VOICE_HTML = `<!doctype html><html><body><script>
const clips = ${JSON.stringify(CLIPS)};
const post = (m) => window.ReactNativeWebView.postMessage(m);
let ctx = null, buffers = {}, playing = [], order = 0;
const open = () => {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    // A silent sound that never ends keeps the output awake, so earphones don't swallow short words.
    const hum = ctx.createConstantSource(), off = ctx.createGain();
    off.gain.value = 0.00001;
    hum.connect(off).connect(ctx.destination);
    hum.start();
  }
  return ctx.resume();
};
window.voice = {
  async play(words) {
    voice.stop();
    const mine = order;
    // A phone that refuses to play leaves resume() hanging.
    const slow = setTimeout(() => post('failed'), 1500);
    await open();
    clearTimeout(slow);
    if (mine !== order || !ctx) return;
    let at = ctx.currentTime;
    for (const w of words) {
      const s = ctx.createBufferSource();
      s.buffer = buffers[w];
      s.connect(ctx.destination);
      s.start(at);
      at += s.buffer.duration;
      playing.push(s);
    }
  },
  stop() {
    order++;
    playing.splice(0).forEach((s) => s.stop());
  },
  close() {
    voice.stop();
    if (ctx) ctx.close();
    ctx = null;
  },
};
(async () => {
  const decoder = new OfflineAudioContext(1, 1, 48000);
  await Promise.all(Object.keys(clips).map(async (w) => {
    const bytes = Uint8Array.from(atob(clips[w]), (c) => c.charCodeAt(0));
    buffers[w] = await decoder.decodeAudioData(bytes.buffer);
  }));
  post('ready');
})().catch(() => post('failed'));
</script></body></html>`;
