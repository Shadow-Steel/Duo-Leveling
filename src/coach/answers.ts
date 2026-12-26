import { mainGoal, onTrack, reached, stateText, tidy, valueNow } from '../fit/goals';
import { possibleAt, sessionOn } from '../fit/week';
import { sessionsIn } from '../fit/recovery';
import { addDays, parseDay, weekStart } from '../logic';
import { STATS, Stat } from '../types';
import { bodyOn, hoursText, lastNights, restWeeks, trainedWith } from '../watch/body';
import { emptyWatch } from '../watch/data';
import { bmiFor, isAdult, round1, weightNow } from './body';
import { Area } from './injury';
import { LineId, LINES } from './lines';
import { Facts, insights, measuresOf, Plan, planFor, weightText } from './plan';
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
  if (p.session) lines.push(`${p.session.name}: about ${p.session.minutes} min`);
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

/** Will the main goal be reached in time, and how the others are doing. */
function goalReply(f: Facts): Reply {
  const { goals, main } = f.fit;
  const g = mainGoal(goals, main);
  if (!g) return { say: 'noGoals', text: LINES.noGoals };
  const m = measuresOf(f);
  const date = g.date && parseDay(g.date).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  const ok = onTrack(g, m);
  const first = reached(g, m)
    ? `You reached "${g.text}". Well done. Write the next one under Plan.`
    : g.kind !== 'number' || !date || ok === null
      ? `"${g.text}": ${stateText(g, m)}.`
      : ok
        ? `Yes, if you keep going like this. You are at ${stateText(g, m)}, on the line to ${date}.`
        : `Not quite yet. You are at ${stateText(g, m)}, a little behind the line to ${date}. Keep to your training days, or move the date under Plan.`;
  const others = goals.filter((x) => x !== g).map((x) => `${x.text}: ${stateText(x, m)}`);
  return { say: 'goals', text: [first, ...others].join('\n') };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/** "about an hour and a half" */
function aboutHours(min: number): string {
  const halves = Math.round(min / 30);
  const hours = Math.floor(halves / 2);
  if (halves < 2) return 'half an hour';
  if (halves % 2) return hours === 1 ? 'an hour and a half' : `${NUMBERS[hours] ?? hours} and a half hours`;
  return hours === 1 ? 'an hour' : `${NUMBERS[hours] ?? hours} hours`;
}

/** Last night next to the player's own usual. */
function sleepReply(f: Facts): Reply {
  const { today, watch = emptyWatch } = f;
  const say = 'sleep';
  if (!watch.on.includes('sleep'))
    return { say, text: "I can't see your sleep. Allow it under Your watch, or tell me with three taps." };
  const { sleep, usualSleep: usual, low } = bodyOn(watch, today);
  if (sleep === undefined)
    return {
      say,
      text: 'Last night has not arrived from your watch yet. You can also tell me with three taps on Today.',
    };
  const now = hoursText(sleep);
  if (usual === undefined) return { say, text: `${now}. A few more nights, and I know what is usual for you.` };
  const by = sleep - usual;
  if (low.includes('sleep')) {
    const short = lastNights(watch, today).filter((n) => n.min !== undefined && n.min < usual - 60).length;
    const what = `${now}, about ${aboutHours(-by)} less than your usual.`;
    return short > 1
      ? {
          say,
          text: `${what} That makes ${NUMBERS[short]} short nights in a week. Go to bed earlier for a few days. Your body does its repairs while you sleep.`,
        }
      : {
          say,
          text: `${what} One short night is no problem. Go to bed a little earlier tonight, and I go back to full sessions.`,
        };
  }
  return {
    say,
    text:
      by >= 30
        ? `${now}, about ${aboutHours(by)} more than your usual. Good.`
        : `${now}, close to your usual ${hoursText(usual)}. ${usual >= 420 ? 'Keep it like that.' : 'Aim for seven to nine hours, a little earlier each night.'}`,
  };
}

/** How the resting heart rate moved over the last weeks, when there are enough of them. */
function heartText(f: Facts): string | null {
  const weeks = f.watch ? restWeeks(f.watch, f.today) : [];
  const from = weeks.findIndex((v) => v !== undefined);
  const to = weeks.findLastIndex((v) => v !== undefined);
  if (from < 0 || to - from < 3) return null;
  const [a, b] = [weeks[from]!, weeks[to]!];
  const span = `in ${NUMBERS[to - from + 1]} weeks`;
  if (b <= a - 1)
    return `Your resting heart rate went from ${a} to ${b} ${span}. Your heart needs fewer beats for the same work.`;
  if (b >= a + 3)
    return `Your resting heart rate went up from ${a} to ${b} ${span}. Tiredness, stress or a cold can do that, so take it easy.`;
  return `Your resting heart rate stayed at about ${b} ${span}.`;
}

function fitterReply(f: Facts): Reply {
  const monday = weekStart(f.today);
  const trained = f.watch ? trainedWith(f.extras, f.watch) : f.extras;
  const sessions = (from: number) =>
    [0, 1, 2, 3].reduce((n, w) => n + sessionsIn(trained, addDays(monday, -7 * (from + w))), 0);
  const [now, before] = [sessions(0), sessions(4)];
  const reps = insights({ ...f, coach: { ...f.coach, forgot: [] } }).reps;
  const g = mainGoal(f.fit.goals, f.fit.main);
  const m = measuresOf(f);
  const heart = heartText(f);
  const out: string[] = heart ? [heart] : [];
  if (reps?.grown) {
    const [a, b] = [Math.round(reps.first.push), Math.round(reps.now.push)];
    out.push(a === b ? `You hold steady at about ${b} pushups a day.` : `You went from about ${a} to ${b} pushups a day.`);
  }
  if (g?.kind === 'number' && valueNow(g, m) !== g.from)
    out.push(`On "${g.text}" you went from ${tidy(g.from)} to ${tidy(valueNow(g, m))} ${g.unit}.`);
  if (now) out.push(`You did ${plural(now, 'training session')} in the last four weeks${before ? `, and ${before} in the four before` : ''}.`);
  return out.length
    ? { say: 'fitter', text: out.join(' ') }
    : { say: 'fitter', text: 'It is too early to say. After two weeks of quests and sessions I can show you.' };
}

function kitReply(f: Facts, q: string): Reply {
  const { places, own } = f.fit;
  const place = places.find((p) => q.toLowerCase().includes(p.name.toLowerCase())) ?? places[0];
  const n = possibleAt(place).length + own.filter((o) => o.place === place.id).length;
  const tip = place.kit.length ? '' : ' A resistance band would add an exercise for your back.';
  return { say: 'kit', text: `${plural(n, 'exercise')} with what you have at ${place.name}.${tip} You can change your equipment under Plan.` };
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
  if (is(/what (can|could) i (do|train)|equipment|dumb ?bell|kettle ?bell/i)) return kitReply(f, q);
  if (is(/weigh|\bbmi\b|\bfat\b|kilo|\bkgs?\b|diet|slim/i)) return weightReply(f);
  if (is(/tired|lazy|can.?t be bothered|don.?t (feel|want)|motivat|skip (it|today)|give up|no energy|bored/i))
    return {
      say: 'lazy',
      text: `${LINES.lazy}${streak > 1 ? ` You are on a streak of ${streak} days.` : ''}`,
    };
  if (is(/fitter|improv|getting (better|stronger)/i)) return fitterReply(f);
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
  if (is(/\bslept\b|(did|do) i sleep|my sleep|last night/i)) return sleepReply(f);
  if (is(/water|drink|thirst|hydrat/i)) return only('water');
  if (is(/sleep|\brest\b/i)) return only('sleep');
  if (is(/goal|doing|progress|in time/i)) return goalReply(f);
  if (is(/today|plan|workout|work out|train|exercise|\bdo\b/i))
    return { say: 'plan', text: cap(planText(planFor(f), f.profile.abExercise)) };
  if (is(/^(hi|hello|hey|yo)\b/i)) return only('hello');
  return only('unknown');
}
