import '@fontsource-variable/geist';
import './styles.css';
import fontUrl from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';
import { decodeCode, encodeCode, generate, type Board } from './lib/board';
import type { Mode } from './lib/components';
import { boardRows, boardSvg } from './ui/board-svg';
import { mathsHtml, ordinal, plural, simpleHtml } from './ui/explain';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const els = {
  code: $('code'),
  finding: $('finding'),
  controls: $<HTMLFormElement>('controls'),
  board: $('board'),
  rows: $('rows'),
  simple: $('simple'),
  maths: $('maths'),
  status: $('status'),
};

let current: Board | null = null;

function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function selectedMode(): Mode {
  const v = new FormData(els.controls).get('mode');
  return v === '6' ? '6' : '4';
}

function show(board: Board, push: boolean) {
  current = board;
  const code = encodeCode(board.mode, board.seed);
  const url = new URL(location.href);
  url.searchParams.set('b', code);
  if (push) history.pushState({ code }, '', url);
  else history.replaceState({ code }, '', url);

  const radio = els.controls.querySelector<HTMLInputElement>(`input[value="${board.mode}"]`);
  if (radio) radio.checked = true;

  document.title = `Board ${code} · Fair Catan board`;
  els.code.textContent = code;
  els.board.innerHTML = boardSvg(board);
  els.rows.innerHTML = boardRows(board).map((r) => `<li>${r}</li>`).join('');
  renderBalance(board);
}

function renderBalance(b: Board) {
  const m = b.metrics;
  const picks = m.draftValues.length;
  const lo = Math.min(...m.production), hi = Math.max(...m.production);

  els.finding.textContent =
    `Every resource pays ${lo === hi ? lo : `${lo}–${hi}`} of 36 rolls. ` +
    `The first and the ${ordinal(picks)} starting pick are ${plural(m.startSpread, 'pip')} apart.`;

  els.simple.innerHTML = simpleHtml(b);
  els.maths.innerHTML = mathsHtml(b);
}

function say(text: string) {
  els.status.textContent = text;
}

// ---------- actions ----------

els.controls.addEventListener('submit', (e) => {
  e.preventDefault();
  show(generate(selectedMode(), newSeed()), true);
  say('');
});
els.controls.addEventListener('change', () => {
  if (current && selectedMode() !== current.mode) show(generate(selectedMode(), newSeed()), true);
});

$('level').addEventListener('change', (e) => {
  const maths = (e.target as HTMLInputElement).value === 'maths';
  els.simple.hidden = maths;
  els.maths.hidden = !maths;
});

$('share').addEventListener('click', async () => {
  if (!current) return;
  const url = location.href;
  const title = `Catan board ${encodeCode(current.mode, current.seed)}`;
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    say('Link copied.');
  } catch {
    say(`Copy this link: ${url}`);
  }
});

$('print').addEventListener('click', () => window.print());

$('save').addEventListener('click', async () => {
  if (!current) return;
  say('Preparing the image…');
  try {
    const code = encodeCode(current.mode, current.seed);
    const fontCss = await inlineFont();
    const svg = boardSvg(current, { caption: `Board ${code} · ${location.host}`, fontCss });
    const png = await svgToPng(svg, 2000);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(png);
    a.download = `catan-board-${code}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    say('Image saved.');
  } catch {
    say('The image could not be made in this browser. Use Print instead.');
  }
});

async function inlineFont(): Promise<string> {
  try {
    const buf = await (await fetch(fontUrl)).arrayBuffer();
    let bin = '';
    new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
    return `@font-face{font-family:"Geist Variable";font-weight:100 900;src:url(data:font/woff2;base64,${btoa(bin)}) format("woff2")}`;
  } catch {
    return '';
  }
}

function svgToPng(svg: string, width: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = width / img.naturalWidth;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png');
    };
    img.onerror = reject;
    const sized = svg.replace('<svg ', `<svg width="${width}" `);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  });
}

// ---------- start ----------

function fromUrl(): Board | null {
  const code = new URL(location.href).searchParams.get('b');
  const parsed = code ? decodeCode(code) : null;
  return parsed ? generate(parsed.mode, parsed.seed) : null;
}

window.addEventListener('popstate', () => {
  const b = fromUrl();
  if (b) show(b, false);
});

const initial = fromUrl();
if (!initial && new URL(location.href).searchParams.has('b')) say('That board code was not recognised, so here is a new board.');
show(initial ?? generate('4', newSeed()), false);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}
