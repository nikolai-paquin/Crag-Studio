// The rock's colour and finish at a point, on the CPU, in solid space (no flat picture is wrapped round the piece).
// It knows the rock it is on:
// - each bed and each block has its own slight tint;
// - fine bands a few centimetres thick lie along the beds, and within each bed they are tilted a little, each bed
//   its own way, as the laminae of cross-bedded sandstone are;
// - dark stains run down the steep faces in streaks, long down the face and narrow across it.
// - crystals, for a rock that has them (granite): space is cut into small cells, a little over a centimetre across
//   (larger on a large piece, whose maps could not hold cells so small) and a few much larger, and each cell is by lot a dark grain, a pale grain or the rock's own colour, in about the
//   shares of mica, feldspar and the rest in a granite;
// - lichen, in patches;
// - pits are darker inside than the rock round them, and a rock with a sheen is smoother all over.
// The mottle and the streaks are lattice noise (K. Perlin, "An image synthesizer", SIGGRAPH 1985); nothing finer is
// baked, since the fine grain is to come from a tiling ground pack at run time (PLAN.md, section 3, "Near detail").
// Colours are mixed in linear light and stored as sRGB (IEC 61966-2-1, 1999).
import { createPits } from './mass';
import type { V } from './kit';
import { hash3, unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** A linear value 0..1 as an sRGB byte. */
export const toSrgb8 = (c: number) => { const v = c <= 0 ? 0 : c >= 1 ? 1 : c; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
// (linear light: a dull yellow-green and a pale grey)
const GREEN_LICHEN = [0.22, 0.24, 0.05], PALE_LICHEN = [0.33, 0.34, 0.3];
const hex = (h: string) => [1, 3, 5].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));

/** Writes linear red, green, blue and roughness into `out` for a point just inside the surface, whose outward
 * direction there is (nx, ny, nz). */
export type Shade = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float64Array) => void;

/** `grain` is the size of the smallest thing worth colouring, metres: about two and a half texels of the piece's
 * largest maps. Crystals are drawn no smaller, since finer ones would only be noise in the picture (and bytes in the file). */
/** What the colour needs to know of the rock it is on: its seed, the direction its layers are stacked in, a
 * direction along them, and which piece of rock a place belongs to (three whole numbers, the first its layer). */
export interface About { seed: number; bedN: V; along: V; block(x: number, y: number, z: number, out: Int32Array): void }

export function createShade(r: Recipe, m: About, grain = 0.013): Shade {
  const cellA = Math.max(0.013, grain), cellB = 3.4 * cellA;
  const light = hex(r.surface.colour), dark = hex(r.surface.colourDark), vary = r.surface.tintVary, bands = r.surface.bands, stain = r.surface.stain;
  const block = new Int32Array(3), s1 = (m.seed ^ 0x27d4eb2f) | 0, s2 = (m.seed ^ 0x165667b1) | 0, s3 = (m.seed ^ 0x3c6ef372) | 0, s4 = (m.seed ^ 0x510e527f) | 0, s5 = (m.seed ^ 0x1f83d9ab) | 0;
  const bedN = m.bedN, along = m.along, speckle = r.surface.speckle ?? 0, sheen = r.surface.sheen ?? 0, pits = r.surface.pits ?? 0, pitted = pits > 0 ? createPits(m.seed) : null;
  const s6 = (m.seed ^ 0x5be0cd19) | 0, s7 = (m.seed ^ 0x6a09e667) | 0, s8 = (m.seed ^ 0x3956c25b) | 0, s9 = (m.seed ^ 0x59f111f1) | 0, lichen = r.surface.lichen ?? 0;
  return (x, y, z, nx, ny, nz, out) => {
    m.block(x, y, z, block);
    // (the rock is mostly its lighter colour, the darker one coming through in patches and bands: so its average sits
    // near the colour the recipe names, which is also the land's own rock colour)
    const mottle = 0.72 + 0.22 * vnoise(x * 2.1, y * 2.1, z * 2.1, s1) + 0.12 * vnoise(x * 7.3, y * 7.3, z * 7.3, s2);
    const bed = unit1(block[0], s3) - 0.5, piece = unit3(block[0], block[1], block[2], s3) - 0.5;
    // (the laminae: height through the bed, tilted by the bed's own angle, read at two thicknesses)
    const t = bedN[0] * x + bedN[1] * y + bedN[2] * z + (unit1(block[0], s4) - 0.5) * 0.5 * (along[0] * x + along[1] * y + along[2] * z);
    // (thin ones of uneven thickness, and broader bands a hand or two thick, both soft-edged)
    const fine = t * 60 + 2.5 * vnoise(x * 1.7, y * 1.7, z * 1.7, s4), broad = t * 7 + 0.8 * vnoise(x * 0.9, y * 0.9, z * 0.9, s5);
    const soft = (v: number, s: number) => { const i = Math.floor(v), f = v - i, e = f * f * (3 - 2 * f); return unit1(i, s) * (1 - e) + unit1(i + 1, s) * e - 0.5; };
    const lamina = 0.35 * soft(fine, s4) + 0.65 * soft(broad, s5);
    const k = Math.min(1, Math.max(0, mottle + vary * (0.7 * bed + 0.25 * piece) + bands * 0.55 * lamina));
    const gain = 1 + vary * (0.3 * bed + 0.12 * piece);
    // (stains: only on steep faces, in streaks that run down)
    const steep = 1 - Math.min(1, Math.abs(ny) * 1.6), streak = vnoise(x * 5.1 + nz * 3, y * 0.45, z * 5.1 + nx * 3, s5) * 0.6 + vnoise(x * 13, y * 1.1, z * 13, s2) * 0.4;
    const stained = stain * steep * Math.min(1, Math.max(0, (streak + 0.15) * 2.4));
    for (let c = 0; c < 3; c++) out[c] = (dark[c] + (light[c] - dark[c]) * k) * gain * (1 - 0.55 * stained);
    let rough = 0.88 - 0.1 * (k - 0.5) - 0.12 * stained;
    if (speckle > 0) {
      // (the cells lie askew, along neither beds nor joints: the same turn the broken faces' lattice has)
      const qx = 0.6 * x + 0.64 * y + 0.48 * z, qy = -0.8 * x + 0.48 * y + 0.36 * z, qz = -0.6 * y + 0.8 * z;
      const fineLot = hash3(Math.floor(qx / cellA), Math.floor(qy / cellA), Math.floor(qz / cellA), s6) / 4294967296, bigLot = hash3(Math.floor(qx / cellB), Math.floor(qy / cellB), Math.floor(qz / cellB), s7) / 4294967296;
      // (dark grains an eighth of the rock, pale ones a third; one large cell in twelve a pale crystal of its own)
      const darken = fineLot < 0.125 ? speckle : 0, pale = bigLot < 0.085 || fineLot > 0.67 ? speckle * (bigLot < 0.085 ? 0.7 : 0.45) : 0;
      for (let c = 0; c < 3; c++) { const v = out[c] * (1 - 0.6 * darken); out[c] = v + (Math.min(1, light[c] * 1.5 + 0.12) - v) * (darken ? 0 : pale); }
      rough -= 0.22 * darken;
    }
    if (lichen > 0) {
      // Lichen: crusts in ragged streaks a hand or two wide, drawn out down the rock where water runs, each patch
      // by lot yellow-green or pale grey (the map lichens and the crustose greys of bare rock). It lies on the
      // surface, so it hides the rock's own colour where it is thick.
      const patch = vnoise(x * 3.1, y * 0.45, z * 3.1, s8) + 0.7 * vnoise(x * 9.7, y * 1.6, z * 9.7, s9) + 0.4 * vnoise(x * 23, y * 9, z * 23, s8), cover = (patch - (0.95 - 0.9 * lichen)) / 0.3;
      if (cover > 0) {
        const share = 0.6 * (cover > 1 ? 1 : cover * cover * (3 - 2 * cover)), pale = vnoise(x * 0.8, y * 0.8, z * 0.8, s9) > 0.1;
        for (let c = 0; c < 3; c++) out[c] += ((pale ? PALE_LICHEN[c] : GREEN_LICHEN[c]) - out[c]) * share;
        rough += 0.06 * share;
      }
    }
    if (pitted) { const p = pits * pitted(x, y, z); for (let c = 0; c < 3; c++) out[c] *= 1 - 0.45 * p; rough += 0.08 * p; }
    out[3] = Math.min(1, Math.max(0.3, Math.max(0.55, rough) - 0.3 * sheen));
  };
}
