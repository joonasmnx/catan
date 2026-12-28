// Randomised backtracking: a valid board by construction.
//
// Two phases, each a depth-first search over hexes in a random breadth-first
// order (so every hex is placed next to already-placed neighbours and a
// conflict is caught at once), trying values in a random order weighted by
// how many of each remain. A search that fails or runs past NODE_LIMIT is dropped
// and the tiles are drawn again from the same PRNG stream (deserts stay put), so
// tiles that cannot take the numbers never hang it and the result stays
// deterministic.

import { DESERT, MODES, RESOURCES, isRed, type Mode } from './components';
import { geometry } from './geometry';
import { shuffle, type Rng } from './prng';
import type { Layout } from './rules';

const NODE_LIMIT = 20_000;

export function randomValidLayout(mode: Mode, rng: Rng): Layout {
  const spec = MODES[mode];
  const n = geometry(mode).hexes.length;

  // Deserts first, uniformly at random: the desert is exempt from the rules,
  // so a search that placed it as a fallback would drift it to busy hexes.
  const deserts = shuffle(rng, range(n)).slice(0, spec.terrainCounts[DESERT]);
  for (;;) {
    const layout = attempt(mode, rng, deserts);
    if (layout) return layout;
  }
}

/** One draw of tiles and numbers around fixed deserts, or null if a search gave up. */
function attempt(mode: Mode, rng: Rng, deserts: number[]): Layout | null {
  const spec = MODES[mode];
  const geo = geometry(mode);
  const n = geo.hexes.length;
  const isDesert = new Set(deserts);
  const counts = [...spec.terrainCounts];
  counts[DESERT] = 0;
  const terrain = solve(
    rng,
    () => bfsOrder(rng, geo.neighbours, range(n).filter((h) => !isDesert.has(h))),
    counts,
    n,
    (h, t, placed) => geo.neighbours[h].every((nb) => placed[nb] !== t),
  );
  if (!terrain) return null;
  for (const h of deserts) terrain[h] = DESERT;

  const tokenValues = [...new Set(spec.tokens)].sort((a, b) => a - b);
  const tokenCounts = tokenValues.map((v) => spec.tokens.filter((t) => t === v).length);
  const land = range(n).filter((h) => terrain[h] !== DESERT);

  // 6s and 8s first. Each resource gets its even share (one extra for `spare`
  // random resources), on random tiles of that resource; redraw until no two
  // reds touch. Then which red is a 6 and which an 8 is shuffled,
  // until a resource with two reds has one of each.
  const reds = spec.tokens.filter(isRed);
  const floor = Math.floor(reds.length / RESOURCES.length);
  const spare = reds.length - floor * RESOURCES.length;
  let redHexes: number[];
  do {
    const extra = new Set(shuffle(rng, range(RESOURCES.length)).slice(0, spare));
    redHexes = RESOURCES.flatMap((_, t) =>
      shuffle(rng, land.filter((h) => terrain[h] === t)).slice(0, floor + (extra.has(t) ? 1 : 0)),
    );
  } while (redHexes.some((a) => redHexes.some((b) => a !== b && geo.neighbours[a].includes(b))));
  do shuffle(rng, reds);
  while (redHexes.some((a, i) => redHexes.some((b, j) => i < j && terrain[a] === terrain[b] && reds[i] === reds[j])));
  const preset = new Map(redHexes.map((h, i) => [h, tokenValues.indexOf(reds[i])]));
  const restCounts = tokenCounts.map((c, vi) => (isRed(tokenValues[vi]) ? 0 : c));

  const sameResource = range(n).map((h) => land.filter((o) => o !== h && terrain[o] === terrain[h]));
  const tokenIdx = solve(
    rng,
    () => bfsOrder(rng, geo.neighbours, land.filter((h) => !preset.has(h))),
    restCounts,
    n,
    (h, vi, placed) =>
      geo.neighbours[h].every((nb) => placed[nb] !== vi) && sameResource[h].every((o) => placed[o] !== vi),
    preset,
  );
  if (!tokenIdx) return null;
  const token = tokenIdx.map((vi, h) => (terrain[h] === DESERT ? 0 : tokenValues[vi]));
  return { terrain, token };
}

/**
 * Assign a value index to every hex in order() so that ok() holds, using each
 * value at most counts[value] times; null if the search fails.
 * `preset` hexes are fixed beforehand and must not appear in order().
 */
function solve(
  rng: Rng,
  order: () => number[],
  counts: number[],
  n: number,
  ok: (h: number, value: number, placed: number[]) => boolean,
  preset?: Map<number, number>,
): number[] | null {
  const seq = order();
  const placed = new Array<number>(n).fill(-1);
  preset?.forEach((v, h) => (placed[h] = v));
  const left = [...counts];
  let nodes = 0;

  const place = (i: number): boolean => {
    if (i === seq.length) return true;
    if (++nodes > NODE_LIMIT) return false;
    const h = seq[i];
    for (const v of weightedOrder(rng, left)) {
      if (!ok(h, v, placed)) continue;
      placed[h] = v;
      left[v]--;
      if (place(i + 1)) return true;
      placed[h] = -1;
      left[v]++;
      if (nodes > NODE_LIMIT) return false;
    }
    return false;
  };

  return place(0) ? placed : null;
}

/** Distinct values with stock left, in a random order weighted by stock. */
function weightedOrder(rng: Rng, left: number[]): number[] {
  const pool: number[] = [];
  left.forEach((c, v) => {
    for (let k = 0; k < c; k++) pool.push(v);
  });
  shuffle(rng, pool);
  return [...new Set(pool)];
}

/** Breadth-first order over `subset` from a random start, with neighbours shuffled. */
function bfsOrder(rng: Rng, neighbours: number[][], subset: number[]): number[] {
  const inSet = new Set(subset);
  const seen = new Set<number>();
  const out: number[] = [];
  const starts = shuffle(rng, [...subset]);
  for (const s of starts) {
    if (seen.has(s)) continue;
    seen.add(s);
    const queue = [s];
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi];
      out.push(u);
      for (const v of shuffle(rng, [...neighbours[u]])) {
        if (inSet.has(v) && !seen.has(v)) {
          seen.add(v);
          queue.push(v);
        }
      }
    }
  }
  return out;
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
