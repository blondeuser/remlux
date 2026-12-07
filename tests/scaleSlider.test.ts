import { describe, expect, it } from 'vitest';
import { syncScaleSlider } from '../src/ui/scaleSlider';

describe('colour scale slider', () => {
  it('shows the chosen lux, or what Auto resolved to', () => {
    document.body.innerHTML = '<input type="range" id="s" min="50" max="5000" step="50"><output id="sVal"></output>';
    const input = document.getElementById('s') as HTMLInputElement, text = () => document.getElementById('sVal')!.textContent;
    syncScaleSlider('s', 750, 300);
    expect([input.value, text()]).toEqual(['750', '750 lx']);
    syncScaleSlider('s', 'auto', 9000.4); // above the range: thumb at the end, text still true
    expect([input.value, text()]).toEqual(['5000', '9000 lx']);
  });
});
