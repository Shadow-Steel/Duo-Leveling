import React, { useEffect, useRef, useState } from 'react';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { GUIDE_HTML } from './source.generated';
import { FigureProps } from './types';

const SOURCE = { html: GUIDE_HTML };

/** Android: the figure runs in a transparent web view. The web version is Figure.web.tsx. */
export function Figure({ id, wrong, slow, playing, turn, onPhase, onReady }: FigureProps) {
  const web = useRef<WebView<object>>(null);
  const ready = useRef(false);
  const [life, setLife] = useState(0); // Android may end a web view's process to free memory; start a new one

  const run = (js: string) => {
    if (ready.current) web.current?.injectJavaScript(`${js};true`);
  };
  const show = () => run(`show(${JSON.stringify({ id, wrong, playing })})`);
  const speed = () => run(`fig.speed(${slow ? 0.4 : 1})`);

  useEffect(show, [id, wrong]);
  useEffect(speed, [slow]);
  useEffect(() => run(`fig.play(${playing})`), [playing]);
  useEffect(() => {
    if (turn) run(`fig.turn(${turn.angle})`);
  }, [turn]);

  const onMessage = (e: WebViewMessageEvent) => {
    const message = e.nativeEvent.data;
    if (message === 'ready') {
      ready.current = true;
      show();
      speed();
      onReady(true);
    } else if (message === 'none') onReady(false);
    else onPhase(Number(message));
  };

  return (
    <WebView<object>
      key={life}
      ref={web}
      source={SOURCE}
      originWhitelist={['*']}
      style={{ flex: 1, backgroundColor: 'transparent' }}
      scrollEnabled={false}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      textZoom={100}
      importantForAccessibility="no-hide-descendants"
      onMessage={onMessage}
      onRenderProcessGone={() => {
        ready.current = false;
        onReady(false);
        // Once is bad luck; a phone that does it again gets the still picture.
        if (!life) setLife(1);
      }}
    />
  );
}
