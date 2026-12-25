import { STATS, Stat } from '../types';
import { bmiFor, isAdult, round1, weightNow } from './body';
import { Area } from './injury';
import { LineId, LINES } from './lines';
import { Facts, goalShare, insights, Plan, planFor, weightText } from './plan';
import { HOW, lowestStat, statPoints, statValue } from './stats';

/** What the coach shows, and the recorded line it says with it. */
export interface Reply {
  text: string;
  say: LineId;
  hurt?: Area | 'somewhere'; // continue on the Injury page
}

const AREAS: [Area, RegExp][] = [
  ['Upper back', /upper back|shoulder blade/i],
  ['Lower back', /lower back|\bback\b|spine/i],
  ['Shoulder', /shoulder|rotator/i],
  ['Elbow', /elbow|forearm/i],
  ['Wrist', /wrist|\bhands?\b|thumb|finger/i],
  ['Chest', /chest|\bpecs?\b|\bribs?\b/i],
  ['Neck', /neck/i],
  ['Hip', /\bhips?\b|groin/i],
  ['Knee', /knee/i],
  ['Ankle', /ankle|\bfoot\b|\bfeet\b|heel|\bshins?\b|\btoes?\b/i],
];
const EMERGENCY =
  /chest.{0,20}(pain|tight|pressure|hurt|heavy)|(pain|tight|pressure).{0,20}chest|can.?t breathe|(hard|trouble|difficult\w*).{0,8}breath|short(ness)? of breath|faint|passed out|black(ed)? out/i;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function planText(p: Plan, abExercise: string): string {
  if (p.kind === 'rest') return LINES.rest;
  const [upper, core] = p.swap ?? ['Pushups', abExercise];
  const lines = [`${upper}: ${p.pushups}`, `${core}: ${p.abs}`];
  if (p.extra) lines.push(`${p.extra.name}: ${p.extra.amount} ${p.extra.unit}, for ${p.extra.stat}`);
  return [p.kind === 'recovery' ? 'Recovery quest today:' : 'Today:', ...lines].join('\n');
}

/** What the coach says first on the Coach page. */
export function greeting(f: Facts, clearedToday: boolean, now = new Date()): Reply {
  const only = (say: LineId): Reply => ({ say, text: LINES[say] });
  const i = insights(f);
  const plan = planFor(f, i);
  if (plan.kind === 'rest') return only('rest');
  if (clearedToday) return only('cleared');
  if (plan.kind === 'recovery') return only('recovery');
  if (i.hard?.day === now.getDay()) return only('hardDay');
  if (i.hour !== null && now.getHours() >= i.hour) return only('itsTime');
  if (i.reps?.grown && i.reps.now.push >= i.reps.first.push + 2) return only('climbing');
  if (i.lowest && plan.extra?.stat === i.lowest)
    return { say: 'extra', text: `${i.lowest} is your lowest stat, so I added a short extra for it.` };
  return only('together');
}

export function weightReply(f: Facts): Reply {
  const kg = weightNow(f.coach);
  if (!kg || !f.coach.age) return { say: 'noWeight', text: LINES.noWeight };
  if (!isAdult(f.coach, f.today)) return { say: 'young', text: LINES.young };
  const bmi = bmiFor(f.coach, f.today);
  const parts = [weightText(f) ?? `You weigh ${kg} kg. Add a weight goal and I'll track it.`];
  if (bmi) parts.push(`Your BMI is ${bmi.value}, ${bmi.band.toLowerCase()}.`);
  const first = f.coach.weights[0][1];
  if (f.coach.weights.length > 1 && first !== kg)
    parts.push(`That is ${round1(Math.abs(kg - first))} kg ${kg < first ? 'less' : 'more'} than your first entry.`);
  return { say: 'weight', text: parts.join(' ') };
}

function statReply(f: Facts, stat: Stat): Reply {
  const points = statPoints(f.logs, f.extras, f.profile.id);
  const value = Math.round(statValue(points[STATS.indexOf(stat)]));
  return {
    say: stat.toLowerCase() as LineId,
    text: `${stat} grows with ${HOW[stat]}. You are at ${value} of 100.`,
  };
}

/** Answers from the player's own data. Order matters: danger first, then pain, then everything else. */
export function answer(f: Facts, question: string, streak: number): Reply {
  const q = question.trim();
  const is = (r: RegExp) => r.test(q);
  const only = (say: LineId): Reply => ({ say, text: LINES[say] });

  if (is(EMERGENCY))
    return {
      say: 'emergency',
      text: 'Stop training now. If you have chest pain, trouble breathing or you fainted, call an ambulance: 112 from a mobile phone. Do not wait for it to pass.',
    };
  if (is(/hurt|pain|injur|sore|strain|sprain|ache|aching|twisted|swollen|numb|dizzy/i)) {
    if (is(/dizzy/i))
      return {
        say: 'dizzy',
        text: 'Stop training and sit or lie down. If it does not pass in a few minutes, or you also have chest pain, trouble breathing or you faint, call an ambulance: 112 from a mobile phone.',
      };
    const area = AREAS.find(([, r]) => r.test(q))?.[0];
    if (!area) return { ...only('whereHurt'), hurt: 'somewhere' };
    return {
      say: 'hurt',
      hurt: area,
      text: `I'll take care of your ${area.toLowerCase()}. First check the warning signs, then I'll change today's workout.`,
    };
  }
  if (is(/weigh|\bbmi\b|\bfat\b|kilo|\bkgs?\b|diet|slim/i)) return weightReply(f);
  if (is(/tired|lazy|can.?t be bothered|don.?t (feel|want)|motivat|skip (it|today)|give up|no energy|bored/i))
    return {
      say: 'lazy',
      text: `${LINES.lazy}${streak > 1 ? ` You are on a streak of ${streak} days.` : ''}`,
    };
  if (is(/speed|agil|stamina|strength|\bcore\b|disciplin|\bstats?\b|faster|stronger|endurance|cardio/i)) {
    const named = STATS.find((s) => q.toLowerCase().includes(s.toLowerCase().slice(0, 7)));
    const meant = is(/faster/i) ? 'Speed' : is(/stronger/i) ? 'Strength' : is(/endurance|cardio/i) ? 'Stamina' : null;
    return statReply(f, named ?? meant ?? lowestStat(statPoints(f.logs, f.extras, f.profile.id)));
  }
  if (is(/\babs\b|six.?pack|stomach|belly/i))
    return {
      say: 'abs',
      text: "Visible abs come from two things: stronger core muscles and less body fat. Keep your daily ab reps, add planks and leg raises, and stay active. You can't burn fat from one spot.",
    };
  if (is(/chest|\barms?\b|muscle|bigger|\blook/i))
    return {
      say: 'muscle',
      text: 'For more muscle, slow your pushups down: three seconds down, one second up. Add a few reps each week, eat enough protein and sleep well, because muscle grows while you rest.',
    };
  if (is(/water|drink|thirst|hydrat/i)) return only('water');
  if (is(/sleep|\brest\b/i)) return only('sleep');
  if (is(/goal|doing|progress/i)) {
    const goals = f.coach.goals;
    if (!goals.length) return only('noGoals');
    return { say: 'goals', text: goals.map((g) => `${g.text}: ${goalShare(g, f)}%`).join('\n') };
  }
  if (is(/today|plan|workout|work out|train|exercise|\bdo\b/i))
    return { say: 'plan', text: cap(planText(planFor(f), f.profile.abExercise)) };
  if (is(/^(hi|hello|hey|yo)\b/i)) return only('hello');
  return only('unknown');
}
