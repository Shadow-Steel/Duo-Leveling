import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { FX_HTML } from './source.generated';
import { FxHandle, FxProps } from './types';

const SOURCE = { html: FX_HTML };

/** Android: the drawing engine runs in a transparent web view. The web version is FxView.web.tsx. */
export const FxView = forwardRef<FxHandle, FxProps>(function FxView({ scene, style, label }, ref) {
  const web = useRef<WebView<object>>(null);
  const ready = useRef(false);
  const waiting = useRef<string[]>([]);
  const current = useRef(scene);
  current.current = scene;
  const [life, setLife] = useState(0); // Android may end a web view's process to free memory; start a new one

  const run = (js: string) => {
    if (ready.current) web.current?.injectJavaScript(`${js};true`);
    else waiting.current.push(js);
  };
  const setScene = (reset = false) => run(`fx.set(${JSON.stringify(current.current)},${reset})`);

  const key = JSON.stringify(scene);
  useEffect(() => {
    if (ready.current) setScene();
  }, [key]);

  useImperativeHandle(ref, () => ({
    play: (name, args) => run(`fx.play(${JSON.stringify(name)},${JSON.stringify(args)})`),
    reset: () => setScene(true),
  }));

  return (
    <View
      style={style}
      pointerEvents="none"
      accessible={!!label}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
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
        onMessage={() => {
          ready.current = true;
          setScene();
          waiting.current.splice(0).forEach(run);
        }}
        onRenderProcessGone={() => {
          ready.current = false;
          setLife((n) => n + 1);
        }}
      />
    </View>
  );
});
