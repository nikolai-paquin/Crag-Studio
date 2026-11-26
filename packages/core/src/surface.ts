// The rock's colour and finish at a point, on the CPU, in solid space (no flat picture is wrapped round the piece).
// It knows the rock it is on: each bed and each block has its own slight tint, so colour bands follow the beds.
// The mottle is lattice noise (K. Perlin, "An image synthesizer", SIGGRAPH 1985) at two sizes; nothing finer is
// baked, since the fine grain is to come from a tiling ground pack at run time (PLAN.md, section 3, "Near detail").
// Colours are mixed in linear light and stored as sRGB (IEC 61966-2-1, 1999).
import { type Mass, blockAt } from './mass';
import { unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** A linear value 0..1 as an sRGB byte. */
export const toSrgb8 = (c: number) => { const v = c <= 0 ? 0 : c >= 1 ? 1 : c; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
const hex = (h: string) => [1, 3, 5].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));

/** Writes linear red, green, blue and roughness for a point just inside the surface into `out`. */
export type Shade = (x: number, y: number, z: number, out: Float64Array) => void;

export function createShade(r: Recipe, m: Mass): Shade {
  const light = hex(r.surface.colour), dark = hex(r.surface.colourDark), vary = r.surface.tintVary;
  const block = new Int32Array(3), s1 = (m.seed ^ 0x27d4eb2f) | 0, s2 = (m.seed ^ 0x165667b1) | 0, s3 = (m.seed ^ 0x3c6ef372) | 0;
  return (x, y, z, out) => {
    blockAt(m, x, y, z, block);
    const mottle = 0.5 + 0.32 * vnoise(x * 2.1, y * 2.1, z * 2.1, s1) + 0.18 * vnoise(x * 7.3, y * 7.3, z * 7.3, s2);
    const bed = unit1(block[0], s3) - 0.5, piece = unit3(block[0], block[1], block[2], s3) - 0.5;
    const t = Math.min(1, Math.max(0, mottle + vary * (0.7 * bed + 0.25 * piece)));
    const gain = 1 + vary * (0.3 * bed + 0.12 * piece);
    for (let c = 0; c < 3; c++) out[c] = (dark[c] + (light[c] - dark[c]) * t) * gain;
    out[3] = Math.min(1, Math.max(0.6, 0.88 - 0.1 * (t - 0.5)));
  };
}
