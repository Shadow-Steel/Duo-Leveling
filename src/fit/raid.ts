import { addDays, DayTotal, isCleared, RestDays, totalsByDay, weekStart } from '../logic';
import { clearedDaysOf, daysBetween } from '../season';
import type { ExtraEntry, LogEntry, News, PlayerState } from '../types';

// The weekly raid: the whole party against one boss, from Monday to Sunday.

export const QUEST_DAMAGE = 10;
export const SESSION_DAMAGE = 30;
/** Two sessions and six quests from each member bring the boss down. */
const HP_EACH = 120;

export const BOSSES = ['Granite Warden', 'Ember Golem', 'Frost Titan', 'Storm Sentinel'] as const;
export const bossOf = (today: string) =>
  Math.floor(daysBetween('2026-01-05', weekStart(today)) / 7 + 4000) % BOSSES.length;

/** How long the snapshot of a member keeps the damage of a day. */
const RAID_DAYS = 14;

export const sessionDamage = (share: number) => Math.round(SESSION_DAMAGE * share);

export function damageByDay(extras: ExtraEntry[], today: string): Record<string, number> {
  const out: Record<string, number> = {};
  const from = addDays(today, -RAID_DAYS + 1);
  for (const { day, session } of extras)
    if (session && day >= from && day <= today)
      // One full session a day counts, so a boss can't be beaten in an afternoon.
      out[day] = Math.min(SESSION_DAMAGE, (out[day] ?? 0) + sessionDamage(session.share));
  return out;
}

export interface Raider {
  id: string;
  name: string;
  days: Map<string, DayTotal>;
  raid?: Record<string, number>;
  rest: RestDays;
}

export interface Raid {
  boss: number; // index into BOSSES
  hp: number;
  left: number;
  damage: { id: string; name: string; points: number }[]; // most first
  daysLeft: number; // today counts
}

export function raidOf(party: Raider[], today: string): Raid {
  const monday = weekStart(today);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  let hp = 0;
  const damage = party.map(({ id, name, days, raid, rest }) => {
    let points = 0;
    let training = 0;
    for (const d of week) {
      if (!rest.has(d) || d > today) training++;
      if (d > today) continue;
      if (isCleared(days.get(d))) points += QUEST_DAMAGE;
      points += Math.max(0, Math.min(SESSION_DAMAGE, Number(raid?.[d]) || 0));
    }
    // Days off for an injury make the boss a little weaker.
    hp += (HP_EACH * training) / 7;
    return { id, name, points };
  });
  hp = Math.max(QUEST_DAMAGE, Math.round(hp / 10) * 10);
  const total = damage.reduce((n, d) => n + d.points, 0);
  return {
    boss: bossOf(today),
    hp,
    left: Math.max(0, hp - total),
    damage: damage.sort((a, b) => b.points - a.points),
    daysLeft: 7 - daysBetween(monday, today),
  };
}

// ---- What the party did, and cheering for it -------------------------------------------

const MILESTONES = new Set([7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365]);
const FEED_DAYS = 3;
const MAX_FEED = 6;
export const MAX_CHEERS = 12;

const seconds = (iso: string) => Math.floor(Date.parse(iso) / 1000);

/** The latest news about this player. It tells what they did, never a goal or anything about their body. */
export function newsOf(
  logs: LogEntry[],
  extras: ExtraEntry[],
  playerId: string,
  today: string,
  streakOn: (day: string) => number,
): News[] {
  const out: News[] = [];
  const from = addDays(today, -FEED_DAYS + 1);
  const cleared = clearedDaysOf(totalsByDay(logs, playerId));
  for (let d = from; d <= today; d = addDays(d, 1)) {
    if (!cleared.has(d)) continue;
    const mine = logs.filter((l) => l.playerId === playerId && l.day === d);
    let [pushups, abs] = [0, 0];
    const done = mine.find((l) => {
      pushups += l.pushups;
      abs += l.abs;
      return isCleared({ pushups, abs });
    });
    if (!done || done.late) continue; // the party hears about late reps another way
    const streak = streakOn(d);
    out.push(MILESTONES.has(streak) ? [seconds(done.at), 'streak', streak] : [seconds(done.at), 'quest']);
  }
  for (const { day, at, name, session: s } of extras)
    if (s && day >= from && day <= today)
      out.push([seconds(at), 'session', s.kind === 'lift' ? name.toLowerCase() : s.kind]);
  return out.sort((a, b) => b[0] - a[0]).slice(0, MAX_FEED);
}

export function newsText([, kind, detail]: News): string {
  if (kind === 'quest') return 'cleared the daily quest';
  if (kind === 'streak') return `reached a ${detail} day streak`;
  if (detail === 'run') return 'finished a run';
  if (detail === 'move') return 'finished a mobility session';
  return `trained ${detail}`;
}

/** Names one piece of news of one member, so a cheer finds its way back. */
export const cheerId = (playerId: string, at: number) => `${playerId.slice(0, 8)}:${at}`;

/** Who cheered for this. */
export const cheeredBy = (id: string, others: PlayerState[]) =>
  others.filter((o) => Array.isArray(o.cheers) && o.cheers.includes(id)).map((o) => o.name);

export interface FeedItem {
  id: string;
  player: string;
  name: string;
  text: string;
  at: number;
}

/** Everyone's news, latest first. Snapshots come from other phones, so what isn't news is left out. */
export function feedOf(me: { id: string; name: string; feed: News[] }, others: PlayerState[], now = Date.now()): FeedItem[] {
  const oldest = now / 1000 - (FEED_DAYS + 1) * 86400;
  return [me, ...others]
    .flatMap(({ id, name, feed }) =>
      (Array.isArray(feed) ? feed : [])
        .filter((n) => Array.isArray(n) && typeof n[0] === 'number' && n[0] >= oldest)
        .slice(0, MAX_FEED)
        .map((n) => ({ id: cheerId(id, n[0]), player: id, name, text: newsText(n), at: n[0] })),
    )
    .sort((a, b) => b.at - a.at)
    .slice(0, 12);
}

/** Names of members who cheered for this player since their last snapshot. */
export function newCheers(playerId: string, before: PlayerState | undefined, after: PlayerState): boolean {
  const mine = `${playerId.slice(0, 8)}:`;
  return !!before && (after.cheers ?? []).some((c) => c.startsWith(mine) && !before.cheers?.includes(c));
}
