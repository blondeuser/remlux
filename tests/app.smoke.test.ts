// Boots the whole app in jsdom with default inputs and checks the headline numbers.
// These are a regression guard while the legacy script is split into modules:
// if a refactor changes any of them, the maths changed, not just the code layout.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

const text = (id: string) => (document.getElementById(id)?.textContent ?? '').replace(/\s+/g, ' ').trim();

beforeAll(async () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('<script'));
  // jsdom has no canvas; the app only needs these two calls
  HTMLCanvasElement.prototype.getContext = (() => ({
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: () => {},
  })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  window.scrollTo = () => {};
  localStorage.clear();
  await import('../src/legacy/app.js');
});

describe('REMLUX default room (6 × 4.5 × 2.8 m, 4 × 3 grid, 800 lm, 36°)', () => {
  it('shows the headline result', () => {
    expect(text('kpi')).toBe('330 lx avg · U 0.74 · 12 lights');
  });

  it('writes the expected spec summary lines', () => {
    const sum = (document.getElementById('sumTxt') as HTMLTextAreaElement).value;
    expect(sum).toContain('Room: 6 x 4.5 m, ceiling 2.8 m, calculated at 0 m above floor');
    expect(sum).toContain('Spread on plane: beam (50%) diameter 1.82 m, field (10%) diameter 3.52 m');
    expect(sum).toContain('Lux (direct light only): average 330, min 244, max 378, uniformity 0.74');
  });

  it('computes the wall scallop peak', () => {
    expect(text('wMax')).toBe('405 lx peak');
  });

  it('suggests a 4 × 3 grid for 300 lx', () => {
    document.getElementById('sugBtn')!.click();
    expect(text('sug')).toContain('4 × 3 grid (12 fixtures) gives about 332 lx');
  });
});

describe('linear strip', () => {
  it('is drawn, dragged, adds light and power, and Reset removes it', async () => {
    const ov = document.getElementById('ov')!;
    ov.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 450 }) as DOMRect;
    const tap = (clientX: number, clientY: number) => ov.dispatchEvent(new MouseEvent('pointerdown', { clientX, clientY, bubbles: true }));
    document.getElementById('linDraw')!.click();
    tap(50, 20);
    tap(550, 20);  // 5 m cove, 0.2 m from the wall
    expect(text('kpi')).toMatch(/12 lights · 1 strip$/);
    expect(parseInt(text('kpi'), 10)).toBeGreaterThan(330);
    const sum = (document.getElementById('sumTxt') as HTMLTextAreaElement).value;
    expect(sum).toContain('S1 cove: 5 m, 10 W/m, 100 lm/W');
    expect(sum).toContain('Power: 170 W total');
    const drag = async (sel: string, from: [number, number], to: [number, number]) => {
      ov.querySelector(sel)!.dispatchEvent(new MouseEvent('pointerdown', { clientX: from[0], clientY: from[1], bubbles: true }));
      ov.dispatchEvent(new MouseEvent('pointermove', { clientX: to[0], clientY: to[1], bubbles: true }));
      ov.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
      await new Promise(done => requestAnimationFrame(done));
    };
    const saved = () => JSON.parse(localStorage.getItem('dlc:last')!).linears[0];
    await drag('[data-sm="0"]', [300, 20], [300, 120]);  // whole strip 1 m down
    expect([saved().x1, saved().y1, saved().x2, saved().y2].map(v => +v.toFixed(2))).toEqual([.5, 1.2, 5.5, 1.2]);
    await drag('[data-se="0:1"]', [550, 120], [450, 120]);  // right end 1 m in
    expect(saved().x2).toBeCloseTo(4.5);
    document.getElementById('resetBtn')!.click();
    expect(text('kpi')).toBe('330 lx avg · U 0.74 · 12 lights');
  });
});
