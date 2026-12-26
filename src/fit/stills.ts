import type { ImageSourcePropType } from 'react-native';
import type { ExerciseId } from './exercises';

// A still picture of every exercise: for lists, and for phones that can't draw the moving figure.

export const STILLS: Record<ExerciseId, ImageSourcePropType> = {
  pushup: require('../../assets/guides/pushup.webp'),
  situp: require('../../assets/guides/situp.webp'),
  squat: require('../../assets/guides/squat.webp'),
  lunge: require('../../assets/guides/lunge.webp'),
  bridge: require('../../assets/guides/bridge.webp'),
  plank: require('../../assets/guides/plank.webp'),
  press: require('../../assets/guides/press.webp'),
  deadlift: require('../../assets/guides/deadlift.webp'),
  row: require('../../assets/guides/row.webp'),
  superman: require('../../assets/guides/superman.webp'),
  pullup: require('../../assets/guides/pullup.webp'),
  goblet: require('../../assets/guides/goblet.webp'),
  swing: require('../../assets/guides/swing.webp'),
  bench: require('../../assets/guides/bench.webp'),
  curl: require('../../assets/guides/curl.webp'),
  bandrow: require('../../assets/guides/bandrow.webp'),
  stepup: require('../../assets/guides/stepup.webp'),
  backsquat: require('../../assets/guides/backsquat.webp'),
};

/** The common mistake. */
export const MISTAKES: Record<ExerciseId, ImageSourcePropType> = {
  pushup: require('../../assets/guides/pushup-x.webp'),
  situp: require('../../assets/guides/situp-x.webp'),
  squat: require('../../assets/guides/squat-x.webp'),
  lunge: require('../../assets/guides/lunge-x.webp'),
  bridge: require('../../assets/guides/bridge-x.webp'),
  plank: require('../../assets/guides/plank-x.webp'),
  press: require('../../assets/guides/press-x.webp'),
  deadlift: require('../../assets/guides/deadlift-x.webp'),
  row: require('../../assets/guides/row-x.webp'),
  superman: require('../../assets/guides/superman-x.webp'),
  pullup: require('../../assets/guides/pullup-x.webp'),
  goblet: require('../../assets/guides/goblet-x.webp'),
  swing: require('../../assets/guides/swing-x.webp'),
  bench: require('../../assets/guides/bench-x.webp'),
  curl: require('../../assets/guides/curl-x.webp'),
  bandrow: require('../../assets/guides/bandrow-x.webp'),
  stepup: require('../../assets/guides/stepup-x.webp'),
  backsquat: require('../../assets/guides/backsquat-x.webp'),
};
