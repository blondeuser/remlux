// The slider under each colour scale's preset chips. Its <input type="range" id="X"> and
// <output id="XVal"> are static markup, so a redraw never replaces the element being dragged.

/** Show the scale in use: a number of lux, or 'auto' with the lux Auto resolved to. */
export function syncScaleSlider(id: string, scale: string | number, autoTop: number): void {
  const input = document.getElementById(id) as HTMLInputElement | null, out = document.getElementById(id + 'Val');
  const v = scale === 'auto' ? autoTop : +scale;
  if (input) input.value = String(v); // the browser clamps the thumb to its range
  if (out) out.textContent = `${Math.round(v)} lx`;
}

/** Call `fn` with the chosen lux while the slider moves, at most once per frame. */
export function onScaleSlide(id: string, fn: (lux: number) => void): void {
  const input = document.getElementById(id) as HTMLInputElement | null;
  let frame = 0;
  input?.addEventListener('input', () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; fn(+input.value); }); });
}
