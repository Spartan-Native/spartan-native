import { contrastRatio } from './color';
import { derivePalette } from './derive-palette';
import { paletteToCssVars } from './palette-css-vars';
import type { Skin } from '../contract/native-host';

const SKINS: Skin[] = ['win', 'w10', 'mac', 'macc', 'gtk', 'qt', 'cros'];
const ACCENTS = ['#0078D4', '#007AFF', '#3584E4', '#3DAEE9', '#9141AC', '#E66100', '#26A269', '#D56199'];

describe('derivePalette', () => {
  for (const skin of SKINS) {
    for (const scheme of ['light', 'dark'] as const) {
      it(`${skin} ${scheme}: text tokens reach WCAG contrast for every swatch`, () => {
        for (const accent of ACCENTS) {
          const p = derivePalette({ skin, accent, scheme });
          expect(contrastRatio(p.fg, p.bg)).toBeGreaterThanOrEqual(4.5);
          for (const ground of [p.bg, p.surfaceSolid, p.sidebar, p.muted]) {
            expect(contrastRatio(p.fgMuted, ground)).toBeGreaterThanOrEqual(4.5);
            expect(contrastRatio(p.accentText, ground)).toBeGreaterThanOrEqual(4.5);
          }
          for (const ground of [p.bg, p.surfaceSolid, p.sidebar, p.muted, p.control, p.hover]) {
            expect(contrastRatio(p.dangerText, ground)).toBeGreaterThanOrEqual(4.5);
          }
          expect(contrastRatio(p.secondaryFg, p.secondary)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(p.dangerFg, p.danger)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(p.successFg, p.success)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(p.warningFg, p.warning)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(p.primaryFg, p.primary)).toBeGreaterThanOrEqual(3);
        }
      });
    }
  }

  it('has eight categories, distinct and each at least 3:1 against the background', () => {
    for (const skin of SKINS) {
      for (const scheme of ['light', 'dark'] as const) {
        const first = derivePalette({ skin, accent: ACCENTS[0], scheme });
        const categories = (p: typeof first) => [
          p.category1,
          p.category2,
          p.category3,
          p.category4,
          p.category5,
          p.category6,
          p.category7,
          p.category8,
        ];
        expect(new Set(categories(first)).size).toBe(8);
        for (const accent of ACCENTS) {
          const p = derivePalette({ skin, accent, scheme });
          for (const color of categories(p)) expect(contrastRatio(color, p.bg)).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it('names the categories --sn-color-category-1 … -8', () => {
    const vars = paletteToCssVars(derivePalette({ skin: 'mac', accent: '#007AFF', scheme: 'light' }));
    expect(vars['--sn-color-category-1']).toBeDefined();
    expect(vars['--sn-color-category-8']).toBeDefined();
    expect(vars['--sn-color-fg-muted']).toBeDefined();
  });

  it('lightens the macOS dark accent only while the text on it stays readable', () => {
    for (const skin of ['mac', 'macc'] as const) {
      expect(derivePalette({ skin, scheme: 'dark', accent: '#0078d4' }).primary).toBe('#0078d4');
      expect(derivePalette({ skin, scheme: 'dark', accent: '#9141ac' }).primary).not.toBe('#9141ac');
    }
  });

  it('matches the design reference for Windows 11 light', () => {
    const p = derivePalette({ skin: 'win', accent: '#0078D4', scheme: 'light' });
    expect(p.primary).toBe('#0067b5');
    expect(p.surface).toBe(p.surfaceSolid);
  });

  it('is deterministic and falls back to the default accent on bad input', () => {
    const a = derivePalette({ skin: 'gtk', accent: 'nope', scheme: 'dark' });
    const b = derivePalette({ skin: 'gtk', accent: '#0078d4', scheme: 'dark' });
    expect(a).toEqual(b);
  });

  it('makes macOS surfaces translucent, and solid with reduced transparency', () => {
    const glassy = derivePalette({ skin: 'mac', accent: '#007AFF', scheme: 'light' });
    const solid = derivePalette({ skin: 'mac', accent: '#007AFF', scheme: 'light', reduceTransparency: true });
    expect(glassy.surface.startsWith('rgba(')).toBe(true);
    expect(solid.surface).toBe(solid.surfaceSolid);
    expect(solid.wall).toBe(solid.bg);
    expect(solid.glassHighlight).toBe('transparent');
  });

  it('exposes every token as a --sn-color-* variable', () => {
    const vars = paletteToCssVars(derivePalette({ skin: 'win', accent: '#0078D4', scheme: 'light' }));
    expect(vars['--sn-color-fg-muted']).toMatch(/^#/);
    expect(vars['--sn-color-primary-edge']).toMatch(/^#/);
    expect(Object.keys(vars).every((k) => k.startsWith('--sn-color-'))).toBe(true);
  });
});
