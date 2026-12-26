import type { Area as BodyArea } from '../coach/injury';

// The exercises the plan can use, with how to do them. The steps follow the source named in each entry.

export const AREAS = ['push', 'pull', 'legs', 'core', 'run', 'move', 'rest'] as const;
export type Area = (typeof AREAS)[number];
/** The areas that strength sessions are made of. */
export type LiftArea = 'push' | 'pull' | 'legs' | 'core';
export const LIFT_AREAS: LiftArea[] = ['push', 'pull', 'legs', 'core'];
export const isLift = (a: Area): a is LiftArea => (LIFT_AREAS as Area[]).includes(a);

export const AREA_NAMES: Record<Area, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  core: 'Core',
  run: 'Stamina',
  move: 'Mobility',
  rest: 'Recovery',
};

export const MUSCLES = ['Legs', 'Chest', 'Shoulders', 'Arms', 'Core', 'Back'] as const;
export type Muscle = (typeof MUSCLES)[number];

/** What people can own. `ask` is what the app wants to know about it. */
export const KIT = {
  dumbbell: { name: 'Dumbbells', ask: 'Weights you have, in kg' },
  kettlebell: { name: 'Kettlebell', ask: 'Weights you have, in kg' },
  bar: { name: 'Pull-up bar' },
  band: { name: 'Resistance band' },
  bench: { name: 'Weight bench' },
  step: { name: 'Sturdy step or stairs' },
  barbell: { name: 'Barbell and rack', ask: 'Weights you use, bar included, in kg' },
  cardio: { name: 'Treadmill or bike' },
} as const satisfies Record<string, { name: string; ask?: string }>;
export type Kit = keyof typeof KIT;
export const KITS = Object.keys(KIT) as Kit[];
export const asksWeight = (k: Kit): string | undefined => (KIT[k] as { ask?: string }).ask;

export interface Exercise {
  name: string;
  area: LiftArea;
  squat?: true; // variations of the same movement: one of them a session is enough
  needs?: Kit[][]; // any one of these sets of equipment
  load?: 0 | 1 | 2; // which of the owned weights to take: light, middle or heavy
  muscles: string;
  hits: Muscle[];
  reps: number; // or seconds
  hold?: true; // counted in seconds
  sides?: true; // the reps are for each side
  strain: Partial<Record<BodyArea, 1 | 2 | 3>>; // how hard it works each area, see coach/injury.ts
  cues: [string, string, string, string]; // one for each part of a repetition
  how: string[];
  mistake: string;
  safe: string[];
  easier: string;
  harder: string;
  source?: [name: string, url: string];
  video?: [id: string, title: string]; // NASM's own channel on YouTube
}

const ACE = 'https://www.acefitness.org/resources/everyone/exercise-library/';

const LIST = {
  pushup: {
    name: 'Push-up',
    area: 'push',
    muscles: 'Chest, triceps, shoulders',
    hits: ['Chest', 'Arms', 'Shoulders'],
    reps: 10,
    strain: { Shoulder: 2, Elbow: 2, Wrist: 3, Chest: 2, Neck: 1, 'Upper back': 1, 'Lower back': 1 },
    cues: ['Lower, elbows angled back', 'Chest just above the floor', 'Press the floor away', 'Long, straight body'],
    how: [
      'Hands under your shoulders, a little wider than them. Legs long, feet together.',
      'Tighten your stomach and glutes so head, back and legs make one line.',
      'Bend your elbows and lower until your chest almost touches the floor.',
      'Press up until your arms are straight, still in one line.',
    ],
    mistake: 'The hips sag and the elbows point straight out. That loads the lower back and shoulders.',
    safe: [
      "Keep it smooth. Don't drop down or snap up.",
      'Wrist pain? Make fists, or lean on a table or wall.',
      'Stop the set when your hips start to sag.',
    ],
    easier: 'On your knees, or against a wall',
    harder: 'Three seconds down',
    source: ['ACE push-up', `${ACE}41/push-up/`],
    video: ['WDIpL0pjun0', 'How to do a Push-Up'],
  },
  situp: {
    name: 'Sit-up',
    area: 'core',
    muscles: 'Stomach',
    hits: ['Core'],
    reps: 12,
    strain: { 'Lower back': 2, Neck: 2, Hip: 2, 'Upper back': 1 },
    cues: ['Breathe out and curl up', 'Tall at the top', 'Roll down slowly', 'Shoulders touch the floor'],
    how: [
      'Lie on your back, knees bent, feet flat on the floor.',
      'Cross your arms on your chest and tuck your chin a little.',
      'Breathe out and curl up, one part of your back at a time.',
      'Breathe in and roll down with control.',
    ],
    mistake: 'Hands pull the head forward and the feet lift. That strains the neck and lower back.',
    safe: [
      'Arms on your chest protect your neck.',
      'Slow beats fast. Speed moves the work from your stomach to your hips.',
      'Back problems? Choose the plank or the crunch.',
    ],
    easier: 'Crunch: lift only your shoulder blades',
    harder: 'Pause for two seconds halfway down',
    source: ['ACE crunch', `${ACE}52/crunch/`],
  },
  squat: {
    name: 'Squat',
    area: 'legs',
    squat: true,
    muscles: 'Thighs, glutes',
    hits: ['Legs'],
    reps: 12,
    strain: { Knee: 2, Hip: 2, Ankle: 1, 'Lower back': 1 },
    cues: ['Hips back, then down', 'Heels stay on the floor', 'Push through your heels', 'Stand tall'],
    how: [
      'Feet a little wider than your hips, toes turned slightly out.',
      'Tighten your stomach, lift your chest and send your hips back.',
      'Lower until your thighs are about level with the floor, or as far as is comfortable.',
      'Press through your heels to stand up.',
    ],
    mistake: 'The knees fall inwards and the back rounds. Keep each knee over its second toe.',
    safe: [
      'Knees follow your toes, never inwards.',
      'Go only as deep as your back stays straight and your heels stay down.',
      'Hold a chair for balance if you need it.',
    ],
    easier: 'Sit down to a chair and stand up',
    harder: 'Hold a dumbbell at your chest',
    source: ['ACE bodyweight squat', `${ACE}135/bodyweight-squat/`],
    video: ['nfX7IFK9UNI', 'How to do a Goblet Squat'],
  },
  lunge: {
    name: 'Lunge',
    area: 'legs',
    muscles: 'Thighs, glutes',
    hits: ['Legs'],
    reps: 8,
    sides: true,
    strain: { Knee: 3, Hip: 2, Ankle: 2, 'Lower back': 1 },
    cues: ['Step out, heel first', 'Hips drop straight down', 'Push off the front foot', 'Back to standing'],
    how: [
      'Stand tall with your feet together and your stomach tight.',
      'Step forward and land on your heel first.',
      'Drop your hips straight down until the front thigh is about level.',
      'Push off the front foot to come back.',
    ],
    mistake: 'The body leans and the hips push forward, so the front knee slides far past the toes.',
    safe: [
      'Drop down, not forward.',
      'Keep your body upright and still, without swaying.',
      'Practise standing on one leg first.',
    ],
    easier: 'Hold a wall, and go halfway',
    harder: 'Carry dumbbells',
    source: ['ACE forward lunge', `${ACE}94/forward-lunge/`],
  },
  bridge: {
    name: 'Glute bridge',
    area: 'legs',
    muscles: 'Glutes, back of the thighs',
    hits: ['Legs'],
    reps: 15,
    strain: { 'Lower back': 1, Hip: 1, Knee: 1, Neck: 1 },
    cues: ['Breathe out, hips up', 'Squeeze your glutes', 'Lower slowly', 'Rest your back'],
    how: [
      'Lie on your back, knees bent, feet flat and hip-width apart.',
      'Tighten your stomach so your lower back rests flat.',
      'Breathe out, press your heels down and lift your hips.',
      'Stop when knees, hips and shoulders line up. Lower slowly.',
    ],
    mistake: 'The hips push too high and the lower back arches.',
    safe: ['Feel it in your glutes, not in your lower back.', 'Keep your hips level.', 'Keep your neck relaxed.'],
    easier: 'Lift halfway',
    harder: 'One leg at a time',
    source: ['ACE glute bridge', `${ACE}49/glute-bridge/`],
    video: ['lHXShY-FivU', 'How to do a Single-Leg Floor Bridge'],
  },
  plank: {
    name: 'Plank',
    area: 'core',
    muscles: 'Stomach, back',
    hits: ['Core'],
    reps: 30,
    hold: true,
    strain: { Shoulder: 1, Elbow: 1, 'Lower back': 1, Neck: 1, Chest: 1 },
    cues: ['Breathe in', 'Hold the line', 'Breathe out', 'Hold the line'],
    how: [
      'Elbows straight under your shoulders, forearms on the floor.',
      'Stretch your legs back and pull your toes towards your shins.',
      'Tighten your stomach and lift into one straight line.',
      'Hold and keep breathing. Lower gently.',
    ],
    mistake: 'The hips sag towards the floor and the lower back takes the load.',
    safe: [
      'Pain in your lower back? Stop, and ask a doctor if it stays.',
      'Never hold your breath.',
      'Three good 20 second holds beat one bad minute.',
    ],
    easier: 'On your knees',
    harder: 'Lift one foot',
    source: ['ACE front plank', `${ACE}32/front-plank/`],
    video: ['mwlp75MS6Rg', 'How to do a Plank'],
  },
  press: {
    name: 'Shoulder press',
    area: 'push',
    needs: [['dumbbell']],
    load: 0,
    muscles: 'Shoulders, triceps',
    hits: ['Shoulders', 'Arms'],
    reps: 10,
    strain: { Shoulder: 3, Elbow: 2, Wrist: 2, Neck: 2, 'Upper back': 1, 'Lower back': 1 },
    cues: ['Press straight up', 'Arms long, ribs down', 'Lower with control', 'Weights beside your shoulders'],
    how: [
      'Stand with your feet shoulder-width apart, a dumbbell beside each shoulder.',
      'Palms face forward, elbows under your wrists.',
      'Tighten your stomach and glutes, then press straight up.',
      'Pause, and lower with control.',
    ],
    mistake: 'The lower back arches to push the weight up. The weight is too heavy, or the stomach is loose.',
    safe: [
      'Start light. This one takes practice.',
      'Keep your ribs down and your lower back still.',
      'Both arms move the same distance.',
    ],
    easier: 'Sit on a chair with a back',
    harder: 'Two seconds up, three down',
    source: ['University of Sussex guide', 'https://www.sussex.ac.uk/sport/documents/standing-dumbbell-press.pdf'],
  },
  deadlift: {
    name: 'Romanian deadlift',
    area: 'legs',
    needs: [['dumbbell'], ['kettlebell'], ['barbell']],
    load: 2,
    muscles: 'Back of the thighs, glutes, back',
    hits: ['Legs', 'Back'],
    reps: 10,
    strain: { 'Lower back': 3, Hip: 2, Knee: 1, Wrist: 1, 'Upper back': 1 },
    cues: ['Hips back, back long', 'Feel the back of your legs', 'Drive your hips forward', 'Stand tall'],
    how: [
      'Stand tall, dumbbells against your thighs, knees slightly bent.',
      'Chest up, shoulder blades down, chin tucked.',
      'Push your hips back and let the weights slide down close to your legs.',
      'Stop near your knees or mid-shin, then drive your hips forward to stand.',
    ],
    mistake: 'The back rounds and the weights drift away from the legs. This is how backs get hurt.',
    safe: [
      'Learn it without weights first.',
      'Your knee bend stays the same all the way.',
      'Stop lowering when your back wants to round.',
    ],
    easier: 'Hands on hips, no weight',
    harder: 'Pause at the bottom',
    source: [
      'ACE Romanian deadlift',
      'https://www.acefitness.org/continuing-education/certified/may-2025/8865/the-ace-do-it-better-series-the-romanian-deadlift/',
    ],
    video: ['aa57T45iFSE', 'How to do a Dumbbell Romanian Deadlift'],
  },
  row: {
    name: 'Bent-over row',
    area: 'pull',
    needs: [['dumbbell'], ['kettlebell'], ['barbell']],
    load: 1,
    muscles: 'Back, biceps',
    hits: ['Back', 'Arms'],
    reps: 10,
    strain: { 'Lower back': 2, 'Upper back': 2, Elbow: 1, Wrist: 1, Shoulder: 1 },
    cues: ['Pull to your belly button', 'Squeeze your back', 'Lower slowly', 'Arms long, back flat'],
    how: [
      'Hold the dumbbells, bend your knees slightly and lean forward from your hips.',
      'Keep your back flat and let your arms hang.',
      'Pull the weights towards your belly button.',
      'Lower slowly without moving your back.',
    ],
    mistake: 'The body swings up and the back rounds to throw the weight.',
    safe: [
      'Only your arms move.',
      'If you have to swing, take a lighter weight.',
      'Tired back? Put one hand on a chair.',
    ],
    easier: 'One arm, other hand on a chair',
    harder: 'Hold for two seconds at the top',
    source: ['ACE bent-over row', `${ACE}12/bent-over-row/`],
  },
  superman: {
    name: 'Superman',
    area: 'pull',
    muscles: 'Back, glutes',
    hits: ['Back'],
    reps: 10,
    strain: { 'Lower back': 2, 'Upper back': 2, Neck: 1, Shoulder: 1 },
    cues: ['Breathe out and lift', 'Long, not high', 'Breathe in and lower', 'Rest'],
    how: [
      'Lie on your stomach, arms stretched overhead, palms facing each other.',
      'Look at the floor and tighten your stomach.',
      'Breathe out and lift arms and legs a few centimetres.',
      'Hold for a moment, breathe in and lower.',
    ],
    mistake: 'The chest and legs lift too high and the head tips back. That squeezes the lower back.',
    safe: [
      'A few centimetres is enough.',
      'Keep your head in line with your back.',
      'Put a small pillow under your hips if your back complains.',
    ],
    easier: 'One arm, then one leg',
    harder: 'Hold for three breaths',
    source: ['ACE supermans', `${ACE}9/supermans/`],
  },
  pullup: {
    name: 'Pull-up',
    area: 'pull',
    needs: [['bar']],
    muscles: 'Back, biceps',
    hits: ['Back', 'Arms'],
    reps: 5,
    strain: { Shoulder: 3, Elbow: 3, Wrist: 2, 'Upper back': 2, Neck: 1, Chest: 1 },
    cues: ['Elbows down to your sides', 'Chin over the bar', 'Lower all the way, slowly', 'Shoulders active'],
    how: [
      'Hold the bar a little wider than your shoulders, palms away from you.',
      'Pull your shoulder blades down before you bend your arms.',
      'Drive your elbows down until your chin is over the bar.',
      'Lower slowly until your arms are long.',
    ],
    mistake: 'The legs kick and the neck reaches for the bar. The swing does the work, and the shoulders pay for it.',
    safe: [
      'Check that the bar is fixed before you hang from it.',
      "Step down, don't drop.",
      'Stop when you need to swing.',
    ],
    easier: 'Jump up, then lower for five seconds',
    harder: 'Pause at the top',
    video: ['9yVGh3XbJ34', 'How to do a Pull-Up'],
  },
  goblet: {
    name: 'Goblet squat',
    area: 'legs',
    squat: true,
    needs: [['kettlebell'], ['dumbbell']],
    load: 2,
    muscles: 'Thighs, glutes',
    hits: ['Legs'],
    reps: 10,
    strain: { Knee: 2, Hip: 2, 'Lower back': 2, Ankle: 1, Wrist: 1 },
    cues: ['Sit down between your heels', 'Elbows close, chest up', 'Push through both feet', 'Stand tall'],
    how: [
      'Stand with your feet about shoulder-width apart. Hold the weight upright at your chest.',
      'Keep your elbows close to your ribs and your back straight.',
      'Lower as deep as your back stays straight.',
      'Push through both feet to stand up.',
    ],
    mistake: 'The back rounds and the heels lift, so the weight pulls you forward.',
    safe: [
      'Keep the weight close. Far away means heavy on your back.',
      'Heels stay on the floor.',
      'Learn the squat without weight first.',
    ],
    easier: 'A lighter weight, or down to a chair',
    harder: 'Pause for two seconds at the bottom',
    source: ['ACE goblet squat', `${ACE}362/goblet-squat/`],
    video: ['nfX7IFK9UNI', 'How to do a Goblet Squat'],
  },
  swing: {
    name: 'Kettlebell swing',
    area: 'legs',
    needs: [['kettlebell']],
    load: 1,
    muscles: 'Glutes, back of the thighs, back',
    hits: ['Legs', 'Back'],
    reps: 12,
    strain: { 'Lower back': 3, Hip: 2, Knee: 1, Shoulder: 1, Wrist: 1, 'Upper back': 1 },
    cues: ['Snap your hips forward', 'Chest height, no higher', 'Hips back, let it fall', 'Back stays long'],
    how: [
      'Stand behind the kettlebell, hips back, back long. Hold it with both hands.',
      'Swing it back through your legs.',
      'Snap your hips and knees straight and squeeze your glutes.',
      'Let the bell float to the middle of your chest, then send your hips back again.',
    ],
    mistake: 'The arms lift the bell overhead and the back bends. Your hips should do the work, not your arms.',
    safe: [
      'Learn the Romanian deadlift first.',
      'Keep people, pets and windows out of the way.',
      "Stop when you can't keep your back long.",
    ],
    easier: 'Romanian deadlift with the kettlebell',
    harder: 'A heavier bell, never a higher swing',
    source: [
      'ACE kettlebell article',
      'https://www.acefitness.org/resources/pros/expert-articles/5269/how-to-get-started-with-kettlebells/',
    ],
  },
  bench: {
    name: 'Dumbbell bench press',
    area: 'push',
    needs: [['dumbbell', 'bench']],
    load: 1,
    muscles: 'Chest, triceps, shoulders',
    hits: ['Chest', 'Arms', 'Shoulders'],
    reps: 10,
    strain: { Chest: 3, Shoulder: 2, Elbow: 2, Wrist: 2 },
    cues: ['Lower slowly beside your chest', 'Wrists straight', 'Press up', 'Feet flat on the floor'],
    how: [
      'Lie on the bench, feet flat on the floor, shoulder blades pulled down and back.',
      'Hold the weights above your chest with straight wrists.',
      'Lower them slowly towards the middle of your chest, elbows close.',
      'Press up without arching your lower back.',
    ],
    mistake: 'The hips lift off the bench, the lower back arches and the elbows point straight out.',
    safe: [
      'Use a real bench. A chair can tip over.',
      'Ask someone to stand by when the weight is new to you.',
      'Take a weight you can put down with control.',
    ],
    easier: 'The same on the floor',
    harder: 'Three seconds down',
    source: ['ACE chest press', `${ACE}19/chest-press/`],
    video: ['wOa4YyxyiKI', 'How to do an Alternating Dumbbell Bench Press'],
  },
  curl: {
    name: 'Biceps curl',
    area: 'pull',
    needs: [['dumbbell']],
    load: 0,
    muscles: 'Biceps',
    hits: ['Arms'],
    reps: 12,
    strain: { Elbow: 2, Wrist: 2, Shoulder: 1 },
    cues: ['Curl up, elbows still', 'Squeeze', 'Lower slowly', 'Arms long'],
    how: [
      'Stand tall, palms facing forward, elbows at your sides.',
      'Curl the weights towards your shoulders.',
      'Move only your lower arms. Your chest stays still.',
      'Lower slowly until your arms are long.',
    ],
    mistake: 'The body swings back and the elbows drift forward to throw the weight up.',
    safe: ['If you have to swing, take a lighter weight.', 'Keep your wrists straight.', 'Slow on the way down.'],
    easier: 'One arm at a time',
    harder: 'Pause halfway down',
    source: ['ACE bicep curl', `${ACE}70/bicep-curl/`],
  },
  bandrow: {
    name: 'Band row',
    area: 'pull',
    needs: [['band']],
    muscles: 'Back, biceps',
    hits: ['Back', 'Arms'],
    reps: 12,
    strain: { Elbow: 1, 'Upper back': 1, Shoulder: 1, Wrist: 1 },
    cues: ['Elbows back', 'Squeeze your shoulder blades', 'Let it go slowly', 'Arms long, stand tall'],
    how: [
      'Fix the band at chest height and step back until it is tight.',
      'Stand tall, knees slightly bent, feet hip-width apart.',
      'Lift your chest and pull your elbows back.',
      'Pause for two seconds, then straighten your arms slowly.',
    ],
    mistake: 'The body leans back and the shoulders creep up to your ears.',
    safe: [
      'Check the band for cracks before every session.',
      "Fix it to something that can't move or open.",
      'Never let go of a tight band.',
    ],
    easier: 'Stand closer',
    harder: 'Step further back',
    source: ['ACE high row', `${ACE}336/high-row/`],
  },
  stepup: {
    name: 'Step-up',
    area: 'legs',
    needs: [['step'], ['bench']],
    muscles: 'Thighs, glutes',
    hits: ['Legs'],
    reps: 8,
    sides: true,
    strain: { Knee: 2, Ankle: 2, Hip: 1 },
    cues: ['Push through the whole foot', 'Stand tall on top', 'Step down slowly', 'Whole foot on the step'],
    how: [
      'Stand in front of the step with your feet hip-width apart.',
      'Put one whole foot on it, knee over your second toe.',
      'Push up until you stand on top.',
      'Step back down slowly. Change sides after the set.',
    ],
    mistake: 'The body falls forward and the knee caves in. Keep the knee over the second toe.',
    safe: [
      'The step must not slide or tip. Test it first.',
      'Your foot and ankle stay straight.',
      'Start low. Knee height is the most you need.',
    ],
    easier: 'Use the lowest stair',
    harder: 'Carry dumbbells',
    source: ['ACE step-up', `${ACE}28/step-up/`],
  },
  backsquat: {
    name: 'Barbell squat',
    area: 'legs',
    squat: true,
    needs: [['barbell']],
    load: 0,
    muscles: 'Thighs, glutes',
    hits: ['Legs'],
    reps: 8,
    strain: { Knee: 3, 'Lower back': 3, Hip: 2, Ankle: 1, Neck: 1, 'Upper back': 1, Shoulder: 1, Wrist: 1 },
    cues: ['Sit back and down', 'Back straight, chest up', 'Press through your feet', 'Stand tall, breathe'],
    how: [
      'Set the bar in the rack just below shoulder height. Step under it and rest it across your upper back.',
      'Lift your chest, squeeze your shoulder blades, and step back with feet a little wider than your shoulders.',
      'Sit back into your hips and lower with a straight back.',
      'Press through your feet and push your hips forward to stand.',
    ],
    mistake: 'The knees fall inwards and the back rounds under the bar.',
    safe: ['Always use a rack with safety arms.', 'Start with the empty bar.', 'Learn the goblet squat first.'],
    easier: 'Goblet squat',
    harder: 'Pause at the bottom',
    source: ['ACE back squat', `${ACE}11/back-squat/`],
  },
} satisfies Record<string, Exercise>;

export type ExerciseId = keyof typeof LIST;
export const EXERCISES: Record<ExerciseId, Exercise> = LIST;
export const EXERCISE_IDS = Object.keys(LIST) as ExerciseId[];
export const isExercise = (id: string): id is ExerciseId => id in LIST;

/** The order in which a session picks from each area. The ones with equipment come first, so what you own shapes it. */
export const POOL: Record<LiftArea, ExerciseId[]> = {
  push: ['bench', 'pushup', 'press'],
  pull: ['pullup', 'row', 'bandrow', 'curl', 'superman'],
  legs: ['backsquat', 'goblet', 'deadlift', 'swing', 'squat', 'lunge', 'stepup', 'bridge'],
  core: ['plank', 'situp'],
};

/** The equipment set to use for this exercise here, `[]` when it needs none, or null when it can't be done. */
export function setupFor(id: ExerciseId, kit: Kit[]): Kit[] | null {
  const { needs } = EXERCISES[id];
  return needs ? (needs.find((set) => set.every((k) => kit.includes(k))) ?? null) : [];
}

export const needsText = (id: ExerciseId) =>
  (EXERCISES[id].needs ?? []).map((set) => set.map((k) => KIT[k].name.toLowerCase()).join(' and ')).join(', or ');

export const videoUrl = (e: Exercise) =>
  e.video
    ? `https://www.youtube.com/watch?v=${e.video[0]}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`NASM how to do a ${e.name.toLowerCase()}`)}`;

/** Before you start, from the NHS advice on when to talk to a doctor first. */
export const HEALTH_CHECK = [
  'A heart problem, a recent heart attack or a recent operation',
  'Chest pain, dizziness or fainting when you move',
  'You are pregnant or recently gave birth',
  'An injury, or a health problem that worries you',
  'You are not sure that you are fit enough to start',
];
