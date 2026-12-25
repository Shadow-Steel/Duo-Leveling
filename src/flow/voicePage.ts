import { CLIPS } from './voice.clips';

/** A page without a picture that plays the recorded words. */
export const VOICE_HTML = `<!doctype html><html><body><script>
const clips = ${JSON.stringify(CLIPS)};
const post = (m) => window.ReactNativeWebView.postMessage(m);
let ctx = null, buffers = {}, playing = null, order = 0;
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
  play: (text) => start(() => buffers[text]),
  // A whole sentence. The sound output is let go when it ends, unless something else has started.
  line: (clip) => start(() => decode(clip), () => { post('over'); voice.close(); }),
  stop() {
    order++;
    if (playing) playing.stop();
    playing = null;
  },
  close() {
    voice.stop();
    if (ctx) ctx.close();
    ctx = null;
  },
};
const start = async (sound, onEnd) => {
  voice.stop();
  const mine = order;
  // A phone that refuses to play leaves resume() hanging.
  const slow = setTimeout(() => post('failed'), 1500);
  await open();
  clearTimeout(slow);
  const buffer = await sound();
  if (mine !== order || !ctx) return;
  playing = ctx.createBufferSource();
  playing.buffer = buffer;
  playing.connect(ctx.destination);
  if (onEnd) playing.onended = () => mine === order && onEnd();
  playing.start();
};
const decoder = new OfflineAudioContext(1, 1, 48000);
const decode = (clip) => decoder.decodeAudioData(Uint8Array.from(atob(clip), (c) => c.charCodeAt(0)).buffer);
(async () => {
  await Promise.all(Object.keys(clips).map(async (w) => {
    buffers[w] = await decode(clips[w]);
  }));
  post('ready');
})().catch(() => post('failed'));
</script></body></html>`;
