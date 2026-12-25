import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { setPlayer } from './speech';
import { CLIPS } from './voice.clips';
import { VOICE_HTML } from './voicePage';

const SOURCE = { html: VOICE_HTML };

/** Android: plays the coach's recorded words from an invisible web view. Until it is ready, the phone's voice speaks. */
export function VoicePlayer() {
  const web = useRef<WebView<object>>(null);
  const [life, setLife] = useState(0);
  useEffect(() => () => setPlayer(null), []);

  const ended = useRef<(() => void) | null>(null);
  const over = () => {
    ended.current?.();
    ended.current = null;
  };
  const run = (js: string) => web.current?.injectJavaScript(`voice.${js};true`);
  const player = {
    play: (text: string) => {
      if (!(text in CLIPS)) return false;
      run(`play(${JSON.stringify(text)})`);
      return true;
    },
    line: (clip: string, onEnd: () => void) => {
      over();
      ended.current = onEnd;
      run(`line(${JSON.stringify(clip)})`);
    },
    stop: () => {
      over();
      run('stop()');
    },
    close: () => {
      over();
      run('close()');
    },
  };

  return (
    <View
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
    >
      <WebView<object>
        key={life}
        ref={web}
        source={SOURCE}
        originWhitelist={['*']}
        mediaPlaybackRequiresUserAction={false}
        onMessage={(e) => {
          if (e.nativeEvent.data === 'ready') return setPlayer(player);
          if (e.nativeEvent.data === 'over') return over();
          over();
          console.warn('Recorded voice failed, using the phone voice');
          setPlayer(null);
        }}
        onRenderProcessGone={() => {
          over();
          setPlayer(null);
          setLife((n) => n + 1);
        }}
      />
    </View>
  );
}
