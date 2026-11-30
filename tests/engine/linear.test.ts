import { describe, expect, it } from 'vitest';
import { directIlluminance, stripLumens, stripSources, stripWatts, type Strip } from '../../src/engine';

const strip: Strip = { x1: -1, y1: 0, x2: 1, y2: 0, wpm: 10, lmw: 100, cove: false };

// lumens landing on a very large plane 1 m below
const landed = (s: Strip, rho: number) => {
  const E = directIlluminance(stripSources([s], 1, rho, null), 1, null), d = .2, R = 25;
  let sum = 0;
  for (let x = -R + d / 2; x < R; x += d) for (let y = -R + d / 2; y < R; y += d) sum += E(x, y) * d * d;
  return sum;
};

describe('linear strips', () => {
  it('rates by W/m and lm/W', () => {
    expect(stripWatts(strip)).toBe(20);
    expect(stripLumens(strip)).toBe(2000);
  });

  it('a down strip puts its lumens on the plane', () => {
    expect(landed(strip, .8) / 2000).toBeCloseTo(1, 1);
  });

  it('a cove delivers lumens × ceiling reflectance', () => {
    expect(landed({ ...strip, cove: true }, .5) / 1000).toBeCloseTo(1, 1);
    expect(stripSources([{ ...strip, cove: true }], 1, 0, null)).toHaveLength(0);
  });

  it('keeps a strip on the wall line and drops one outside the room', () => {
    const room: [number, number][] = [[0, 0], [4, 0], [4, 4], [0, 4]];
    expect(stripSources([{ ...strip, x1: 0, x2: 4 }], 2, .8, room).length).toBeGreaterThan(0);
    expect(stripSources([{ ...strip, x1: 5, x2: 6 }], 2, .8, room)).toHaveLength(0);
  });
});
