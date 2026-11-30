// Linear LED strips and coves, rated in W/m: cut into short pieces that act as point sources.
import { edgeDist, inPoly } from './geometry';
import type { IntensityFn, Poly } from './types';

export interface Strip {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Power per metre, W/m. */
  wpm: number;
  /** Efficacy, lm/W. */
  lmw: number;
  /** true: shines up into a cove and reaches the plane by one ceiling bounce; false: shines straight down. */
  cove: boolean;
}

export type StripSource = [number, number, IntensityFn];

export const stripLength = (s: Strip): number => Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
export const stripWatts = (s: Strip): number => stripLength(s) * Math.max(0, s.wpm || 0);
export const stripLumens = (s: Strip): number => stripWatts(s) * Math.max(0, s.lmw || 0);

/**
 * Point sources for the strips, h metres above the work plane. Every piece is Lambertian,
 * I(γ) = Φ·cos γ / π. rho is the ceiling reflectance (0–1), used by coves only.
 */
// shortcut: a cove's bounce is placed on the drawn line instead of spread over the lit ceiling band,
// with no lip loss and no further bounces; model the ceiling patch if coves need DIALux-level accuracy.
export function stripSources(strips: readonly Strip[], h: number, rho: number, shape: Poly | null): StripSource[] {
  const out: StripSource[] = [], step = Math.max(.05, Math.min(.25, h / 5));
  const r = Math.max(0, Math.min(1, rho || 0));
  for (const s of strips) {
    const n = Math.max(1, Math.ceil(stripLength(s) / step));
    const phi = stripLumens(s) / n * (s.cove ? r : 1);
    if (!(phi > 0)) continue;
    const I: IntensityFn = c => c > 0 ? phi * c / Math.PI : 0;
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = s.x1 + (s.x2 - s.x1) * t, y = s.y1 + (s.y2 - s.y1) * t;
      if (shape && !inPoly(x, y, shape) && edgeDist(x, y, shape) > .01) continue;  // a strip on the wall line still counts
      out.push([x, y, I]);
    }
  }
  return out;
}
