import { clamp } from './maths.js';

// English keywords match whole words with an optional plural "s"; Chinese keywords match as substrings, so none is a
// single character: 简 alone would take 我的简历 (my resume) for a short version.
const keys = (en, zh) => new RegExp(`(?<![a-z0-9])(?:${en.join('|')})s?(?![a-z0-9])|${zh.join('|')}`, 'i');

export const CUTS = [   // segs: [channel, seconds]; each cut adds up to the length it quotes
  { keys: keys(['30', 'short', 'quick', 'brief', 'fast', 'hurry', 'busy'], ['快速', '快点', '快一点', '尽快', '简短', '简单', '简版', '短一点', '短点', '最短']), segs: [[1, 14], [5, 10], [7, 6]] },
  { keys: keys(['ai', 'agent', 'llm', 'model', 'gpt', 'claude'], ['智能', '模型']), segs: [[1, 26], [3, 16], [5, 12], [7, 6]] },
  { keys: keys(['app', 'ios', 'iphone', 'mobile', 'phone', 'swift'], ['手机', '应用']), segs: [[2, 24], [5, 15], [7, 6]] },
  { keys: keys(['every', 'everything', 'all', 'full', 'whole', 'tour', 'two minute'], ['全部', '所有', '完整']), segs: [[1, 26], [2, 20], [3, 18], [4, 18], [5, 18], [6, 12], [7, 8]] }
];
export const FALLBACK = 3;

export const total = (cut) => cut.segs.reduce((n, s) => n + s[1], 0);

export function findCut(text) {
  const t = String(text).trim();
  return t ? CUTS.findIndex((c) => c.keys.test(t)) : -1;
}

export const mmss = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

// Each segment holds its last frame for the final 8 percent of its time.
export const seatFraction = (at, d) => clamp(at / (d * 0.92));

// After `used` seconds: segment index and seconds into it. A boundary belongs to the next segment.
export function locate(cut, used) {
  let rest = used;
  for (let i = 0; i < cut.segs.length; i++) {
    if (rest < cut.segs[i][1]) return { i, at: rest };
    rest -= cut.segs[i][1];
  }
  return { i: cut.segs.length, at: 0 };
}

// While a cut plays, the Next bumper names the next segment's channel for the last 3.5 seconds of a
// segment, and nothing (0) otherwise: after the last segment's start there is no next one.
export function nextInCut(cut, used) {
  const { i, at } = locate(cut, used);
  const next = cut.segs[i + 1];
  return next && at >= cut.segs[i][1] - 3.5 ? next[0] : 0;
}
