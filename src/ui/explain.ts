// The two explanations next to the board: plain words, and the maths. Every
// number comes from the board or from the constants the generator itself uses.

import type { Board } from '../lib/board';
import { DESERT, MODES, RESOURCES, pips } from '../lib/components';
import { BUDGET, THRESHOLD0 } from '../lib/optimise';
import { violations, type Violation } from '../lib/rules';
import { DIVERSITY_BONUS, SHARE, weights } from '../lib/score';
import { TERRAIN_NAME, TILE_COLOURS } from './board-svg';

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${s}`;
}
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const thousands = (n: number) => n.toLocaleString('en-GB');
const percent = (x: number) => `${Math.round(x * 100)}%`;

export function simpleHtml(b: Board): string {
  const spec = MODES[b.mode];
  const m = b.metrics;
  const deserts = spec.terrainCounts[DESERT];
  const tiles = spec.terrainCounts.reduce((a, c) => a + c, 0);
  const generic = spec.ports.filter((p) => p.resource === null).length;
  const picks = m.draftValues.length;

  const broken = new Set(violations(b.mode, b.layout).map((v) => v.kind));
  const rule = (kind: Violation['kind'], text: string) => {
    const ok = !broken.has(kind);
    return `<li class="${ok ? 'ok' : 'bad'}"><span class="mark-${ok ? 'ok' : 'bad'}">${ok ? 'Holds' : 'Broken'}</span><span>${text}</span></li>`;
  };

  const maxProd = Math.max(...m.production);
  const resources = RESOURCES.map((r, i) => {
    const numbers = b.layout.token.filter((_, h) => b.layout.terrain[h] === i).sort((x, y) => x - y);
    return `<li>
      <span class="swatch" style="background:${TILE_COLOURS[r]}"></span>
      <span class="res">${TERRAIN_NAME[r]}<span class="muted num"> · ${numbers.join(', ')}</span></span>
      <span class="num value">${m.production[i]}<span class="muted"> /36</span></span>
      <span class="meter"><span style="width:${Math.round((m.production[i] / maxProd) * 100)}%"></span></span>
    </li>`;
  }).join('');

  return `
    <h3>What this board has</h3>
    <p>${tiles} tiles, ${spec.tokens.length} numbers and ${spec.ports.length} harbours, the same pieces as in the box.
      ${deserts === 1 ? 'One tile is desert' : `${deserts} tiles are desert`} and gives nothing.
      ${generic} harbours trade 3:1, the other ${spec.ports.length - generic} trade 2:1. Harbours never move.</p>
    <p class="note">Below: the numbers each resource got, and how many of the 36 possible dice rolls pay it.</p>
    <ul class="production" id="production">${resources}</ul>

    <h3>Rules it never breaks</h3>
    <ul class="checks" id="checks">
      ${rule('same-resource', 'The same resource never touches itself')}
      ${rule('red-touch', 'A 6 or 8 never touches another 6 or 8')}
      ${rule('same-number', 'The same number never touches itself')}
      ${rule('repeat-number', 'No resource has the same number twice, anywhere on the board')}
      ${rule('red-spread', b.mode === '4' ? 'The four 6s and 8s are on four different resources' : 'Every resource has a 6 or an 8, and only one resource has two')}
      ${rule('wrong-counts', 'Only the official pieces are used')}
    </ul>

    <h3>What makes it fair</h3>
    <p>Many boards pass those rules, so the generator also looks for a fair one. It starts from a random board,
      tries ${thousands(BUDGET[b.mode])} swaps and shows the fairest board it found. Fair means, most important first:</p>
    <ol class="aims">
      <li><strong>Starting spots are close in value.</strong> Here the first and the ${ordinal(picks)} pick are ${plural(m.startSpread, 'pip')} apart. A pip is one dot under a number.</li>
      <li><strong>Every resource pays about the same.</strong> Here the best and worst are ${plural(m.productionSpread, 'roll')} in 36 apart.</li>
      <li><strong>High numbers are spread out.</strong> Here ${m.hotPairs === 1 ? '1 pair' : `${m.hotPairs} pairs`} of 5, 6, 8 and 9 touch.</li>
    </ol>
    <p class="note">The desert is placed at random and stays there. Harbours do not count towards fairness.</p>`;
}

export function mathsHtml(b: Board): string {
  const spec = MODES[b.mode];
  const m = b.metrics, s = b.start.metrics;
  const w = weights(b.mode);
  const picks = m.draftValues.length;
  const f = (...lines: string[]) => `<div class="formula">${lines.map((l) => `<p>${l}</p>`).join('')}</div>`;
  const row = (label: string, before: number, after: number) =>
    `<tr><th scope="row">${label}</th><td class="num muted">${thousands(before)}</td><td class="num">${thousands(after)}</td></tr>`;
  const v = (name: string, sub = '') => `<var>${name}</var>${sub && `<sub>${sub}</sub>`}`;
  const max = Math.max(...m.production), min = Math.min(...m.production);
  const reds = spec.tokens.filter((t) => t === 6 || t === 8).length;

  return `
    <h3>Dice</h3>
    <p>A tile with number ${v('n')} has ${v('n')}’s pips, the ways two dice can roll it.</p>
    ${f(`pips(${v('n')}) = 6 − |7 − ${v('n')}|`, `P(${v('n')}) = pips(${v('n')}) / 36`, `pips(6) = ${pips(6)}, so P(6) = ${pips(6)}/36`)}

    <h3>Hard constraints</h3>
    <p>${v('r', 'i')} is the resource and ${v('n', 'i')} the number of tile ${v('i')}. ${v('i')} ~ ${v('j')} means the tiles touch. Deserts are exempt.</p>
    ${f(
      `${v('i')} ~ ${v('j')} ⇒ ${v('r', 'i')} ≠ ${v('r', 'j')}`,
      `${v('i')} ~ ${v('j')} ⇒ ${v('n', 'i')} ≠ ${v('n', 'j')}`,
      `${v('i')} ~ ${v('j')} ⇒ not both ${v('n', 'i')}, ${v('n', 'j')} ∈ {6, 8}`,
      `${v('i')} ≠ ${v('j')}, ${v('r', 'i')} = ${v('r', 'j')} ⇒ ${v('n', 'i')} ≠ ${v('n', 'j')}`,
      `max ${v('c', 'r')} − min ${v('c', 'r')} ≤ 1`,
    )}
    <p class="note">${v('c', 'r')} is how many 6s and 8s resource ${v('r')} has. ${reds} of them over ${RESOURCES.length} resources.</p>

    <h3>Three measures</h3>
    ${f(`${v('G')} = max ${v('A', 'r')} − min ${v('A', 'r')}`)}
    <p class="note">Production gap. ${v('A', 'r')} is the sum of pips on resource ${v('r')}. Here ${max} − ${min} = ${m.productionSpread}.</p>
    ${f(`${v('D')} = ${v('V', '1')} − ${v('V', String(picks))}`)}
    <p class="note">Start gap. A corner is worth its pips plus ${DIVERSITY_BONUS} per different resource. Each of ${picks} picks takes the
      best free corner not next to a settlement. Here ${m.draftValues[0]} − ${m.draftValues[picks - 1]} = ${m.startSpread}. All picks:</p>
    <ol class="picks" id="picks" aria-label="Value of each pick in the setup">${m.draftValues.map((x) => `<li class="num">${x}</li>`).join('')}</ol>
    ${f(`${v('H')} = number of touching pairs with pips ≥ 4 on both`)}
    <p class="note">High pairs: 5, 6, 8 and 9. Here ${m.hotPairs}.</p>

    <h3>Score, lower is fairer</h3>
    ${f(
      `${v('S')} = ${w.start}${v('D')} + ${w.production}${v('G')} + ${w.hot}${v('H')}`,
      `<span id="sum">${w.start}·${m.startSpread} + ${w.production}·${m.productionSpread} + ${w.hot}·${m.hotPairs} = <strong>${thousands(m.score)}</strong></span>`,
    )}
    <p class="note">Each weight is 1000 × share ÷ σ. The shares are ${percent(SHARE.start)}, ${percent(SHARE.production)} and ${percent(SHARE.hot)};
      σ is that measure’s standard deviation on random valid boards.</p>
    <table class="compare" id="compare">
      <caption class="sr-only">This board against the random board it started from</caption>
      <thead><tr><th scope="col">Measure</th><th scope="col" class="num">Random start</th><th scope="col" class="num">This board</th></tr></thead>
      <tbody>
        ${row(`Start gap ${v('D')}`, s.startSpread, m.startSpread)}
        ${row(`Production gap ${v('G')}`, s.productionSpread, m.productionSpread)}
        ${row(`High pairs ${v('H')}`, s.hotPairs, m.hotPairs)}
        ${row(`Score ${v('S')}`, s.score, m.score)}
        ${row('Same resource two tiles apart, not scored', s.sameResourceNear, m.sameResourceNear)}
      </tbody>
    </table>

    <h3>Search</h3>
    <p>The code seeds a random generator. Deserts are drawn uniformly, then backtracking fills in tiles and numbers within the constraints.
      Then ${v('N')} = ${thousands(BUDGET[b.mode])} swaps are tried. Swap ${v('k')} is kept if no constraint breaks and</p>
    ${f(`Δ${v('S')} ≤ ⌊${THRESHOLD0}(${v('N')} − ${v('k')}) / ${v('N')}⌋`)}
    <p class="note">This is threshold accepting: small steps back are allowed early and none at the end. The lowest ${v('S')} seen is shown.
      It uses whole numbers only, so a code gives the same board in every browser.</p>`;
}
