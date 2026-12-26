import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Chips, Note, Seg } from '../components/kit';
import { ExerciseId, EXERCISES } from '../fit/exercises';
import { MISTAKES, STILLS } from '../fit/stills';
import { useFlow } from '../flow/context';
import { useCalm } from '../flow/Stage';
import { colors, display } from '../theme';
import { Figure } from './Figure';

const SIDE = 0;
const FRONT = 90;

/** The moving figure of an exercise. Phones that can't draw it show a still picture. */
export function GuideView({ id, compare }: { id: ExerciseId; compare?: boolean }) {
  const { covered } = useFlow();
  const calm = useCalm();
  const [wrong, setWrong] = useState(false);
  const [phase, setPhase] = useState(0);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [works, setWorks] = useState<boolean | null>(null);
  const [turn, setTurn] = useState<{ angle: number } | null>(null);
  useEffect(() => {
    if (calm) setPlaying(false);
  }, [calm]);
  useEffect(() => {
    setWrong(false);
    setPhase(0);
  }, [id]);

  const e = EXERCISES[id];
  const moving = works !== false;
  return (
    <>
      <View
        style={s.view}
        accessible
        accessibilityRole="image"
        accessibilityLabel={wrong ? `The common mistake: ${e.mistake}` : `${e.name}, shown by a moving figure`}
      >
        <LinearGradient colors={['#152848', '#1D3565', '#0A1120']} locations={[0, 0.42, 1]} style={StyleSheet.absoluteFill} />
        {works ? null : <Image source={(wrong ? MISTAKES : STILLS)[id]} style={s.still} resizeMode="contain" />}
        {covered || !moving ? null : (
          <View style={StyleSheet.absoluteFill}>
            <Figure
              id={id}
              wrong={wrong}
              slow={slow}
              playing={playing}
              turn={turn}
              onPhase={setPhase}
              onReady={setWorks}
            />
          </View>
        )}
        <Text style={s.caption}>{wrong || !works ? '' : (e.cues[phase] ?? '')}</Text>
      </View>
      {compare ? (
        <View style={{ marginTop: 14 }}>
          <Seg
            label="What to show"
            options={[['right', 'Right way'], ['wrong', 'Common mistake']] as const}
            value={wrong ? 'wrong' : 'right'}
            bad="wrong"
            onChange={(v) => {
              setWrong(v === 'wrong');
              setPlaying(!calm);
              setTurn(null);
            }}
          />
          {moving ? (
            <Chips
              style={s.tools}
              grow
              options={[['side', 'Side'], ['front', 'Front'], ['slow', 'Slow'], ['stop', playing ? 'Pause' : 'Play']] as const}
              value={[
                ...(turn ? [turn.angle === SIDE ? ('side' as const) : ('front' as const)] : []),
                ...(slow ? ['slow' as const] : []),
              ]}
              onChange={(v) => {
                if (v === 'side') setTurn({ angle: SIDE });
                else if (v === 'front') setTurn({ angle: FRONT });
                else if (v === 'slow') setSlow(!slow);
                else setPlaying(!playing);
              }}
            />
          ) : null}
          {moving ? <Text style={s.hint}>Turn the figure with your finger.</Text> : null}
          {wrong ? <Note bad>{e.mistake}</Note> : null}
        </View>
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  view: { height: 300, marginHorizontal: -16, overflow: 'hidden', backgroundColor: colors.bg },
  still: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  caption: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 10,
    textAlign: 'center',
    color: colors.text,
    fontFamily: display,
    fontSize: 17,
    lineHeight: 22,
    textShadowColor: '#000',
    textShadowRadius: 8,
    pointerEvents: 'none',
  },
  hint: { color: colors.textDim, fontSize: 13, textAlign: 'center', marginTop: 10 },
  tools: { marginTop: 10, flexWrap: 'nowrap' },
});
