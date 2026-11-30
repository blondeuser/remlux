// Linear / cove lights: draw strips on the floor plan (click start, click end) and edit them in a list.
// The strips themselves live in the app state; this file only draws and edits them.
import { stripLength, stripWatts, type Strip } from '../engine';

export interface LinearOptions {
  svg: SVGSVGElement;
  get: () => Strip[];
  /** Strips changed: recalculate. */
  changed: () => void;
  /** Pointer event to plan metres (snapped and clamped). */
  toPlan: (e: PointerEvent) => [number, number];
  /** Called before drawing starts (show the plan). */
  begin: () => void;
}

const num = (v: number) => +v.toFixed(2);

export function initLinear(o: LinearOptions) {
  const btn = document.getElementById('linDraw')!;
  const list = document.getElementById('linList')!;
  let drawing = false;
  let start: [number, number] | null = null;
  let hover: [number, number] | null = null;

  const line = (x1: number, y1: number, x2: number, y2: number, extra: string) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" vector-effect="non-scaling-stroke" stroke-linecap="round" pointer-events="none" ${extra}/>`;
  const preview = () => start
    ? line(start[0], start[1], (hover || start)[0], (hover || start)[1], 'stroke="var(--accent)" stroke-width="2" stroke-opacity=".7"')
    : '';

  // invisible wide targets: drag the line to move the strip, an end dot to change that end
  const handles = (s: Strip, i: number, r: number) =>
    `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" data-sm="${i}" stroke="transparent" stroke-width="16" vector-effect="non-scaling-stroke" style="cursor:move"/>` +
    [[s.x1, s.y1], [s.x2, s.y2]].map(([x, y], end) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#16161e" stroke-width="1" vector-effect="non-scaling-stroke" pointer-events="none"/>` +
      `<circle cx="${x}" cy="${y}" r="${r * 3}" data-se="${i}:${end}" fill="transparent" style="cursor:grab"/>`).join('');

  /** SVG for the plan overlay, in plan metres. r = end dot radius; 0 hides the handles. */
  const overlay = (r: number) => o.get().map((s, i) =>
    line(s.x1, s.y1, s.x2, s.y2, 'stroke="#16161e" stroke-width="4"') +
    line(s.x1, s.y1, s.x2, s.y2, `stroke="#fff" stroke-width="2"${s.cove ? ' stroke-dasharray="6 4"' : ''}`) +
    (r && !drawing ? handles(s, i, r) : ''),
  ).join('') + `<g id="linPreview">${preview()}</g>`;

  const render = () => {
    btn.setAttribute('aria-pressed', String(drawing));
    btn.textContent = drawing ? (start ? 'Click the end point' : 'Click the start point') : '+ Draw strip';
    if (list.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement) return;
    list.innerHTML = o.get().map((s, i) => `<div class="mt-2.5 border-t border-rule pt-2" data-strip="${i}">
      <div class="flex items-center justify-between gap-2"><b>S${i + 1} · ${num(stripLength(s))} m · ${num(stripWatts(s))} W</b><button class="chip" type="button" data-lin="del" aria-label="Remove strip S${i + 1}">×</button></div>
      <div class="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Strip S${i + 1} direction"><button class="chip" type="button" data-lin="cove" aria-pressed="${s.cove}">Cove (up)</button><button class="chip" type="button" data-lin="down" aria-pressed="${!s.cove}">Down</button></div>
      <div class="grid grid-cols-2 gap-2">
        <label class="mt-2">W/m<input type="number" inputmode="decimal" step="0.5" min="0" data-k="wpm" value="${s.wpm}"></label>
        <label class="mt-2">lm/W<input type="number" inputmode="decimal" step="5" min="0" data-k="lmw" value="${s.lmw}"></label>
      </div></div>`).join('');
  };

  const stop = () => {
    drawing = false;
    start = hover = null;
    o.svg.style.cursor = '';
  };

  btn.addEventListener('click', () => {
    if (drawing) stop();
    else {
      drawing = true;
      o.svg.style.cursor = 'crosshair';
      o.begin();
    }
    o.changed();
  });

  // end = null moves the whole strip, 0 / 1 moves that end
  let drag: { s: Strip; from: Strip; at: [number, number]; end: number | null } | null = null;
  let queued = false;
  const move = (e: PointerEvent) => {
    const { s, from, at, end } = drag!;
    const p = o.toPlan(e);
    if (end === null) {
      const [, , L, W] = o.svg.getAttribute('viewBox')!.split(' ').map(Number);
      const clamp = (d: number, a: number, b: number, max: number) => Math.min(max - Math.max(a, b), Math.max(-Math.min(a, b), d));
      const dx = clamp(p[0] - at[0], from.x1, from.x2, L), dy = clamp(p[1] - at[1], from.y1, from.y2, W);
      Object.assign(s, { x1: from.x1 + dx, y1: from.y1 + dy, x2: from.x2 + dx, y2: from.y2 + dy });
    } else {
      const [ox, oy] = end ? [s.x1, s.y1] : [s.x2, s.y2];
      if (Math.hypot(p[0] - ox, p[1] - oy) < .1) return;
      Object.assign(s, end ? { x2: p[0], y2: p[1] } : { x1: p[0], y1: p[1] });
    }
    if (!queued) {
      queued = true;
      requestAnimationFrame(() => { queued = false; o.changed(); });
    }
  };
  const drop = () => { drag = null; };
  o.svg.addEventListener('pointerup', drop);
  o.svg.addEventListener('pointercancel', drop);

  // capture phase + stopImmediatePropagation: while drawing or dragging a strip, the light and corner dragging must not react
  o.svg.addEventListener('pointerdown', e => {
    if (!drawing) {
      const t = (e.target as Element).closest<SVGElement>('[data-sm],[data-se]');
      if (!t) return;
      const [i, end] = (t.dataset.se ?? t.dataset.sm!).split(':').map(Number);
      const s = o.get()[i];
      drag = { s, from: { ...s }, at: o.toPlan(e), end: t.dataset.se ? end : null };
      e.stopImmediatePropagation();
      e.preventDefault();
      o.svg.setPointerCapture?.(e.pointerId);
      return;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    const p = o.toPlan(e);
    if (!start) start = p;
    else if (Math.hypot(p[0] - start[0], p[1] - start[1]) >= .1) {
      // new strips copy the previous one's rating
      const last = o.get().at(-1);
      o.get().push({ x1: start[0], y1: start[1], x2: p[0], y2: p[1], wpm: last?.wpm ?? 10, lmw: last?.lmw ?? 100, cove: last?.cove ?? true });
      stop();
    }
    o.changed();
  }, true);
  o.svg.addEventListener('pointermove', e => {
    if (drag) return move(e);
    if (!start) return;
    hover = o.toPlan(e);
    const g = o.svg.querySelector('#linPreview');
    if (g) g.innerHTML = preview();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawing) { stop(); o.changed(); }
  });

  list.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-lin]');
    if (!b) return;
    const i = +b.closest<HTMLElement>('[data-strip]')!.dataset.strip!;
    if (b.dataset.lin === 'del') o.get().splice(i, 1);
    else o.get()[i].cove = b.dataset.lin === 'cove';
    o.changed();
  });
  list.addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    const k = t.dataset.k as 'wpm' | 'lmw' | undefined;
    if (!k) return;
    o.get()[+t.closest<HTMLElement>('[data-strip]')!.dataset.strip!][k] = Math.max(0, +t.value || 0);
    t.blur();
    o.changed();
  });

  return { overlay, render };
}
