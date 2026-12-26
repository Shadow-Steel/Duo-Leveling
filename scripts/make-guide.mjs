// Android shows the 3D technique figure in a web view, which needs three.js and the figure as text.
// Runs after npm install, and after a change to src/guide/mannequin.js with: npm run fx
import { readFileSync, writeFileSync } from 'node:fs';

const three = readFileSync('public/three-r128.min.js', 'utf8');
const figure = readFileSync('src/guide/mannequin.js', 'utf8').replace(/^export /gm, '');
const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}#box{position:fixed;inset:0}</style>
</head><body><div id="box"></div><script>${three}</script><script>${figure}
const say = (m) => window.ReactNativeWebView.postMessage(String(m));
const fig = createFigure(THREE), box = document.getElementById('box');
const show = ({ id, wrong, playing }) => fig.show(id, { wrong, play: playing, restart: true, turn: true, on: say });
let works = false;
try { works = fig.mount(box, { id: 'pushup', play: false }); } catch {}
say(works ? 'ready' : 'none');</script></body></html>`;
writeFileSync('src/guide/source.generated.ts', `export const GUIDE_HTML = ${JSON.stringify(html)};\n`);
