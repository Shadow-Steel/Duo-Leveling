import React, { useEffect, useRef } from 'react';
import { createFigure, Figure as Fig } from './mannequin';
import { FigureProps } from './types';

declare global {
  interface Window {
    THREE?: unknown;
  }
}

const LIBRARY = 'three-r128.min.js'; // in public/, kept on the phone by the service worker

let loading: Promise<Fig> | null = null;
/** Phones allow only a few 3D views, so there is one figure and it moves from page to page. */
function loadFigure(): Promise<Fig> {
  loading ??= new Promise<Fig>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(LIBRARY, document.baseURI).href;
    script.onload = () => resolve(createFigure(window.THREE));
    script.onerror = () => {
      script.remove();
      loading = null; // try again next time, there may be a signal by then
      reject(new Error('No 3D library'));
    };
    document.head.append(script);
  });
  return loading;
}

export function Figure({ id, wrong, slow, playing, turn, onPhase, onReady }: FigureProps) {
  const box = useRef<HTMLDivElement>(null);
  const fig = useRef<Fig | null>(null);
  const now = useRef({ id, wrong, slow, playing, onPhase, onReady });
  now.current = { id, wrong, slow, playing, onPhase, onReady };

  useEffect(() => {
    let gone = false;
    loadFigure()
      .then((f) => {
        if (gone || !box.current) return;
        const p = now.current;
        const on = (phase: number) => now.current.onPhase(phase);
        const works = f.mount(box.current, { id: p.id, wrong: p.wrong, play: p.playing, restart: true, turn: true, on });
        if (works) {
          f.speed(p.slow ? 0.4 : 1);
          fig.current = f;
        }
        p.onReady(works);
      })
      .catch(() => !gone && now.current.onReady(false));
    return () => {
      gone = true;
      fig.current?.unmount();
      fig.current = null;
    };
  }, []);

  useEffect(() => {
    const on = (phase: number) => now.current.onPhase(phase);
    fig.current?.show(id, { wrong, play: now.current.playing, restart: true, turn: true, on });
  }, [id, wrong]);
  useEffect(() => void fig.current?.speed(slow ? 0.4 : 1), [slow]);
  useEffect(() => void fig.current?.play(playing), [playing]);
  useEffect(() => {
    if (turn) fig.current?.turn(turn.angle);
  }, [turn]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} />;
}
