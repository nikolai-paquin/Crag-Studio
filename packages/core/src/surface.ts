// The rock's colour and finish at a point, on the CPU, in solid space (no flat picture is wrapped round the piece).
// It knows the rock it is on:
// - each bed and each block has its own slight tint;
// - fine bands a few centimetres thick lie along the beds, and within each bed they are tilted a little, each bed
//   its own way, as the laminae of cross-bedded sandstone are;
// - dark stains run down the steep faces in streaks, long down the face and narrow across it.
// - crystals, for a rock that has them (granite): space is cut into small cells, a little over a centimetre across
//   (larger on a large piece, whose maps could not hold cells so small) and a few much larger, and each cell is by lot a dark grain, a pale grain or the rock's own colour, in about the
//   shares of mica, feldspar and the rest in a granite;
// - lichen, in colonies (lichen.ts);
// - ice, for a rock that is clear: pale blue where it is solid, milky white where it is full of bubbles or cracked;
// - pits are darker inside than the rock round them, and a rock with a sheen is smoother all over.
// The mottle and the streaks are lattice noise (K. Perlin, "An image synthesizer", SIGGRAPH 1985); nothing finer is
// baked, since the fine grain is to come from a tiling ground pack at run time (PLAN.md, section 3, "Near detail").
// - what the rock is made of, where that shows: pebbles set in it (conglomerate), bands folded (gneiss) or swept in
//   tilted sets (dune sandstone), dark nodules in lines along the beds (the flint of chalk), and veins, which are
//   thin sheets of another mineral cutting through everything else;
// - covers, lying on the rock whatever it is: desert varnish and soot on its faces, a water line with dark wet rock
//   below it, salt low down, moss on its tops and snow on anything that faces up.
// - covers of rock in the sea: the bands of a shore between the tides (black lichen above high water, barnacles
//   below it, mussels below them, brown weed lowest), after T. A. Stephenson and A. Stephenson, "The universal
//   features of zonation between tide-marks on rocky coasts" (Journal of Ecology, 1949); pink coralline crusts in
//   the shade; silt on what faces up; the black crust of the deep sea floor. All are colour and finish only: the
//   animals and plants themselves are not this tool's to make.
// Desert varnish and how it lies follow R. I. Dorn, "Rock varnish" (in "Geochemical Sediments and Landscapes",
// 2007); the rest are plain observation of where water, salt and plants are found on rock.
// Colours are mixed in linear light and stored as sRGB (IEC 61966-2-1, 1999).
import { createLichen } from './lichen';
import { createPits } from './mass';
import type { V } from './kit';
import { hash3, unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** A linear value 0..1 as an sRGB byte. */
export const toSrgb8 = (c: number) => { const v = c <= 0 ? 0 : c >= 1 ? 1 : c; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
// (linear light: ice that is clear and solid, a little blue, and ice that is milky with bubbles or cracks. Clear ice
// is drawn letting light through, so its colour tints what is seen through it: kept pale)
const CLEAR_ICE = [0.42, 0.68, 0.86], MILKY_ICE = [0.76, 0.82, 0.88];
// (linear light: moss, snow, varnish, soot, salt, flint)
const MOSS = [0.06, 0.11, 0.025], SNOW = [0.86, 0.88, 0.92], VARNISH = [0.035, 0.022, 0.016], SOOT = [0.012, 0.012, 0.013], SALT = [0.72, 0.71, 0.67], FLINT = [0.03, 0.03, 0.035];
// (linear light: the black lichen of the splash zone, barnacle shell, mussel shell, green and brown weed, coralline crust, silt, manganese crust)
const SPLASH = [0.02, 0.02, 0.018], BARNACLE = [0.5, 0.48, 0.42], MUSSEL = [0.018, 0.022, 0.04], GREEN_WEED = [0.05, 0.1, 0.02], BROWN_WEED = [0.075, 0.05, 0.018], CORALLINE = [0.36, 0.23, 0.25], SILT = [0.36, 0.33, 0.26], CRUST = [0.022, 0.017, 0.015];

/** A pebble at a place, for a rock that has them: 0 between pebbles, rising to 1 at the middle of one. Space is cut
 * into cells and each holds one pebble or none, of its own size, a little off its cell's middle. `out` takes a
 * number of the pebble's own, for its colour. The colour and the grain both read it, so a pebble is a bump where it is a blot. */
export function pebbleAt(x: number, y: number, z: number, seed: number, size: number, out?: Float64Array): number {
  const i = Math.floor(x / size), j = Math.floor(y / size), k = Math.floor(z / size), h = hash3(i, j, k, seed);
  if ((h & 255) > 190) return 0;
  const cx = (i + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.3) * size, cy = (j + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.3) * size, cz = (k + 0.5 + ((h >>> 24) / 255 - 0.5) * 0.3) * size;
  const rad = size * (0.22 + 0.16 * ((h & 63) / 63)), d2 = ((x - cx) * (x - cx) + (y - cy) * (y - cy) * 1.6 + (z - cz) * (z - cz)) / (rad * rad);
  if (out) out[0] = (h >>> 12 & 1023) / 1023;
  return d2 >= 1 ? 0 : 1 - d2;
}

/** A colour '#rrggbb' as linear red, green and blue, 0 to 1. */
export const hex = (h: string) => [1, 3, 5].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255));

/** Writes linear red, green, blue and roughness into `out` for a point just inside the surface, whose outward
 * direction there is (nx, ny, nz). `open` is how open to the sky the point is, 1 (the default) on an open face and
 * toward 0 deep in a hollow (the bake's occlusion); only lichen and ice read it. */
export type Shade = (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float64Array, open?: number) => void;

/** `grain` is the size of the smallest thing worth colouring, metres: about two and a half texels of the piece's
 * largest maps. Crystals are drawn no smaller, since finer ones would only be noise in the picture (and bytes in the file). */
/** What the colour needs to know of the rock it is on: its seed, the direction its layers are stacked in, a
 * direction along them, and which piece of rock a place belongs to (three whole numbers, the first its layer). */
export interface About { seed: number; bedN: V; along: V; block(x: number, y: number, z: number, out: Int32Array): void }

/** Which crystal a place belongs to, as a number of the crystal's own from 0 to 1. Space is cut into cells with a
 * middle in each, a little off its cell's own, and a place belongs to the nearest middle (S. Worley, "A cellular
 * texture basis function", 1996): so a crystal has several straight sides at any angles, as a grain in a rock has,
 * and not the four of a square. */
function crystal(x: number, y: number, z: number, cell: number, seed: number): number {
  const gx = Math.floor(x / cell - 0.5), gy = Math.floor(y / cell - 0.5), gz = Math.floor(z / cell - 0.5);
  let best = 1e9, lot = 0;
  for (let n = 0; n < 8; n++) {
    const i = gx + (n & 1), j = gy + ((n >> 1) & 1), k = gz + (n >> 2), h = hash3(i, j, k, seed);
    const dx = x / cell - (i + 0.5 + ((h & 255) / 255 - 0.5) * 0.5), dy = y / cell - (j + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.5), dz = z / cell - (k + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.5), q = dx * dx + dy * dy + dz * dz;
    if (q < best) { best = q; lot = hash3(i, j, k, seed ^ 0x2545f491) / 4294967296; }
  }
  return lot;
}

/** `top` is the height of the piece's top above its ground line, metres (lichen reads it: some species keep to the top). */
export function createShade(r: Recipe, m: About, grain = 0.013, top = 1): Shade {
  const cellA = Math.max(0.013, grain), cellB = 3.4 * cellA;
  const light = hex(r.surface.colour), dark = hex(r.surface.colourDark), vary = r.surface.tintVary, bands = r.surface.bands, stain = r.surface.stain;
  const block = new Int32Array(3), s1 = (m.seed ^ 0x27d4eb2f) | 0, s2 = (m.seed ^ 0x165667b1) | 0, s3 = (m.seed ^ 0x3c6ef372) | 0, s4 = (m.seed ^ 0x510e527f) | 0, s5 = (m.seed ^ 0x1f83d9ab) | 0;
  const bedN = m.bedN, along = m.along, speckle = r.surface.speckle ?? 0, sheen = r.surface.sheen ?? 0, pits = r.surface.pits ?? 0, pitted = pits > 0 ? createPits(m.seed) : null;
  const s6 = (m.seed ^ 0x5be0cd19) | 0, s7 = (m.seed ^ 0x6a09e667) | 0, s8 = (m.seed ^ 0x3956c25b) | 0, s9 = (m.seed ^ 0x59f111f1) | 0, lichen = r.surface.lichen ?? 0;
  const q = r.surface, moss = q.moss ?? 0, snow = q.snow ?? 0, wet = q.wet ?? 0, varnish = q.varnish ?? 0, salt = q.salt ?? 0, soot = q.soot ?? 0, waterline = q.waterline ?? 0;
  const veins = q.veins ?? 0, ore = q.ore ?? 0, vein = hex(q.veinColour ?? '#e8e2d2'), pebbles = q.pebbles ?? 0, fold = q.fold ?? 0, crossBed = q.crossBed ?? 0, flint = q.flint ?? 0;
  const pebble = Math.max(0.05, 3 * cellA), which = new Float64Array(1), tide = q.tide ?? 0, splash = q.splash ?? 0, barnacles = q.barnacles ?? 0, mussels = q.mussels ?? 0, algae = q.algae ?? 0, coralline = q.coralline ?? 0, silt = q.silt ?? 0, crust = q.crust ?? 0;
  const sea = splash + barnacles + mussels + algae + coralline + silt + crust > 0, covered = moss + snow + wet + varnish + salt + soot + waterline > 0 || sea;
  const lichens = lichen > 0 ? createLichen(lichen, q.lichenSize ?? 0.14, m.seed, cellA, top) : null, crustFinish = new Float64Array(1), clear = q.clear ?? 0;
  return (x, y, z, nx, ny, nz, out, open = 1) => {
    m.block(x, y, z, block);
    // (the rock is mostly its lighter colour, the darker one coming through in patches and bands: so its average sits
    // near the colour the recipe names, which is also the land's own rock colour)
    const mottle = 0.72 + 0.22 * vnoise(x * 2.1, y * 2.1, z * 2.1, s1) + 0.12 * vnoise(x * 7.3, y * 7.3, z * 7.3, s2);
    const bed = unit1(block[0], s3) - 0.5, piece = unit3(block[0], block[1], block[2], s3) - 0.5;
    // (the laminae: height through the bed, tilted by the bed's own angle, read at two thicknesses)
    let t = bedN[0] * x + bedN[1] * y + bedN[2] * z + (unit1(block[0], s4) - 0.5) * 0.5 * (along[0] * x + along[1] * y + along[2] * z);
    // (folded bands wander up and down as they run; cross-beds are tilted far more, each set its own way, and sweep)
    if (fold > 0) t += fold * (0.22 * vnoise(x * 1.1, y * 1.1, z * 1.1, s6) + 0.07 * vnoise(x * 3.7, y * 3.7, z * 3.7, s7));
    if (crossBed > 0) t += crossBed * ((unit1(block[0], s9) - 0.5) * 1.1 * (along[0] * x + along[1] * y + along[2] * z) + 0.12 * vnoise(x * 0.6, y * 0.6, z * 0.6, s8));
    // (thin ones of uneven thickness, and broader bands a hand or two thick, both soft-edged)
    const fine = t * 60 + 2.5 * vnoise(x * 1.7, y * 1.7, z * 1.7, s4), broad = t * 7 + 0.8 * vnoise(x * 0.9, y * 0.9, z * 0.9, s5);
    const soft = (v: number, s: number) => { const i = Math.floor(v), f = v - i, e = f * f * (3 - 2 * f); return unit1(i, s) * (1 - e) + unit1(i + 1, s) * e - 0.5; };
    const lamina = 0.35 * soft(fine, s4) + 0.65 * soft(broad, s5);
    const k = Math.min(1, Math.max(0, mottle + vary * (0.7 * bed + 0.25 * piece) + bands * (0.55 + 0.5 * fold + 0.3 * crossBed) * lamina));
    const gain = 1 + vary * (0.3 * bed + 0.12 * piece);
    // (stains: only on steep faces, in streaks that run down)
    const steep = 1 - Math.min(1, Math.abs(ny) * 1.6), streak = vnoise(x * 5.1 + nz * 3, y * 0.45, z * 5.1 + nx * 3, s5) * 0.6 + vnoise(x * 13, y * 1.1, z * 13, s2) * 0.4;
    const stained = stain * steep * Math.min(1, Math.max(0, (streak + 0.15) * 2.4));
    for (let c = 0; c < 3; c++) out[c] = (dark[c] + (light[c] - dark[c]) * k) * gain * (1 - 0.55 * stained);
    let rough = 0.88 - 0.1 * (k - 0.5) - 0.12 * stained, shine = 0;
    if (pebbles > 0) {
      // (each pebble a stone of its own colour: paler, darker or redder than the paste it sits in, and smoother)
      const p = pebbleAt(x, y, z, s6, pebble, which);
      if (p > 0.08) { const w = which[0], tone = 0.55 + 0.9 * w; for (let c = 0; c < 3; c++) out[c] += pebbles * ((c === 0 && w > 0.7 ? 1.25 : 1) * (dark[c] + (light[c] - dark[c]) * w) * tone - out[c]); rough -= 0.2 * pebbles; }
    }
    if (flint > 0) {
      // (flint: dark knobbly nodules, a hand or two across, in lines along the bedding about a pace apart)
      const line = t / 0.9, near = Math.abs(line - Math.floor(line) - 0.5) * 0.9, lump = vnoise(x * 5.5, y * 5.5, z * 5.5, s7);
      if (near < 0.05 + 0.04 * lump && lump > 0.55 - 0.5 * flint) { for (let c = 0; c < 3; c++) out[c] = FLINT[c]; rough = 0.5; }
    }
    if (veins > 0) {
      // Veins: two sets of thin sheets, each set parallel and slanting its own way across the beds, wavering, some
      // thick and some hair-thin; the second set is sparser. Ore shines.
      for (let set = 0; set < 2; set++) {
        const a = set ? -0.5 * x + 0.7 * y + 0.51 * z : 0.64 * x + 0.45 * y + 0.62 * z, apart = (set ? 1.7 : 1) * (2.4 - 1.9 * veins);
        const at = a / apart + 0.35 * vnoise(x * 0.8, y * 0.8, z * 0.8, set ? s8 : s9), i = Math.floor(at), wide = (0.006 + 0.03 * veins * unit1(i + set * 77, s6) * unit1(i + set * 77, s6)) * (0.6 + 0.6 * vnoise(x * 2.3, y * 2.3, z * 2.3, s7));
        if (unit1(i + set * 31, s7) < 0.25 + 0.75 * veins && Math.abs(at - i - 0.5) * apart < wide) { for (let c = 0; c < 3; c++) out[c] = vein[c] * (0.85 + 0.3 * vnoise(x * 9, y * 9, z * 9, s2)); rough = 0.55 - 0.25 * ore; shine = ore; }
      }
    }
    if (speckle > 0) {
      // (the cells lie askew, along neither beds nor joints: the same turn the broken faces' lattice has)
      const qx = 0.6 * x + 0.64 * y + 0.48 * z, qy = -0.8 * x + 0.48 * y + 0.36 * z, qz = -0.6 * y + 0.8 * z;
      const fineLot = crystal(qx, qy, qz, cellA, s6), bigLot = crystal(qx, qy, qz, cellB, s7);
      // (dark grains an eighth of the rock, pale ones a third; one large cell in twelve a pale crystal of its own)
      const darken = fineLot < 0.125 ? speckle : 0, pale = bigLot < 0.085 || fineLot > 0.67 ? speckle * (bigLot < 0.085 ? 0.7 : 0.45) : 0;
      for (let c = 0; c < 3; c++) { const v = out[c] * (1 - 0.6 * darken); out[c] = v + (Math.min(1, light[c] * 1.5 + 0.12) - v) * (darken ? 0 : pale); }
      rough -= 0.22 * darken;
    }
    if (pitted) { const p = pits * pitted(x, y, z); for (let c = 0; c < 3; c++) out[c] *= 1 - 0.45 * p; rough += 0.08 * p; }
    let finish = Math.min(1, Math.max(0.3, Math.max(0.55, rough) - 0.3 * sheen - 0.25 * shine));
    if (clear > 0) {
      // Ice that lets light through: smooth and pale blue where it is solid, milky white and rougher where it is full
      // of bubbles (in bands along its layers, as glacier ice's foliation is, and in patches) or broken (in its cracks
      // and hollows, where the sky is shut out). The rough parts also blur what is seen through them.
      const bubbles = 0.45 + 1.1 * lamina + 0.4 * vnoise(x * 1.9, y * 1.9, z * 1.9, s7) + 0.2 * vnoise(x * 7.7, y * 7.7, z * 7.7, s8);
      const milk = Math.min(1, Math.max(0, (bubbles - 0.5) / 0.45 + 1.8 * (0.9 - open)));
      for (let c = 0; c < 3; c++) out[c] += (CLEAR_ICE[c] + (MILKY_ICE[c] - CLEAR_ICE[c]) * milk - out[c]) * clear;
      finish += (0.05 + 0.55 * milk - finish) * clear;
    }
    if (lichens) {
      // Lichen: colonies of crust, each its own species, grown out until they meet (lichen.ts). It lies on the surface
      // and hides the rock's own colour where it grows.
      const got = lichens.paint(x, y, z, ny, open, out, crustFinish);
      if (got > 0) finish += (crustFinish[0] - finish) * got;
    }
    if (covered) {
      const steepness = 1 - Math.min(1, Math.abs(ny) * 1.6), patch = vnoise(x * 1.3, y * 1.3, z * 1.3, s8) + 0.5 * vnoise(x * 4.1, y * 4.1, z * 4.1, s9);
      const lay = (colour: number[], share: number) => { const w = share <= 0 ? 0 : share >= 1 ? 1 : share; for (let c = 0; c < 3; c++) out[c] += (colour[c] - out[c]) * w; return w; };
      if (varnish > 0) {
        // (desert varnish: a dark skin on steep faces that have stood long, in broad curtains hung from the top,
        // glossier than the rock)
        const curtain = vnoise(x * 0.9 + nz * 2, y * 0.12, z * 0.9 + nx * 2, s6) * 0.7 + vnoise(x * 3.3, y * 0.4, z * 3.3, s7) * 0.3, w = lay(VARNISH, 0.85 * varnish * steepness * (curtain + 0.25 + 0.5 * varnish) * 2.2);
        finish -= 0.2 * w;
      }
      if (soot > 0) { const w = lay(SOOT, 0.9 * soot * (0.55 + 0.6 * patch + (ny < 0 ? 0.5 : 0))); finish += (0.95 - finish) * w; }
      if (waterline > 0) {
        // (rock standing in water: dark and wet below the line, a pale rim of dried scum at it, damp a little above)
        const line = waterline + 0.04 * vnoise(x * 2.2, 0.3, z * 2.2, s6), under = y < line ? 1 : y < line + 0.25 ? 1 - (y - line) / 0.25 : 0, rim = Math.abs(y - line - 0.03);
        for (let c = 0; c < 3; c++) out[c] *= 1 - 0.5 * under;
        finish += (0.3 - finish) * 0.8 * under;
        if (rim < 0.035) { lay(SALT, 0.5 * (1 - rim / 0.035)); finish = Math.max(finish, 0.7); }
      }
      if (wet > 0) { const w = wet * (0.6 + 0.4 * Math.min(1, Math.max(0, patch + 0.6))); for (let c = 0; c < 3; c++) out[c] *= 1 - 0.42 * w; finish += (0.3 - finish) * 0.85 * w; }
      if (salt > 0) { const low = y < 0.3 ? 1 : y < 2.2 ? 1 - (y - 0.3) / 1.9 : 0, w = lay(SALT, salt * low * (patch + 0.2 + 0.6 * salt) * 1.6); finish += (0.9 - finish) * w; }
      if (moss > 0) {
        // (moss: on what faces up and in the damp near the ground, in cushions with ragged edges)
        const up = ny > 0.25 ? Math.min(1, (ny - 0.25) / 0.4) : 0, damp = y < 0.6 ? 0.5 * (1 - (y < 0 ? 0 : y) / 0.6) : 0, w = lay(MOSS, ((up + damp) * (0.5 + moss) + patch - (1.25 - 1.3 * moss)) / 0.25);
        if (w > 0) { const tuft = 0.75 + 0.5 * vnoise(x * 37, y * 37, z * 37, s6); for (let c = 0; c < 3; c++) out[c] *= 1 + (tuft - 1) * w; finish += (0.97 - finish) * w; }
      }
      if (sea) {
        // The sea's covers. Between the tides each keeps to a band of its own, its edges ragged; with no tide given
        // each lies wherever it would on rock that never dries. `at` is the height as a share of the tide, 0 at
        // low water and 1 at high.
        const at = tide > 0 ? (y + 0.12 * tide * (patch - 0.2)) / tide : 0.5, band = (lo: number, hi: number) => (tide > 0 ? Math.min(1, Math.max(0, Math.min(at - lo, hi - at) / 0.08)) : 1);
        if (crust > 0) {
          // (the crust: black-brown, in rounded knobs a thumb across, duller between them than on them)
          const knob = vnoise(x / (4 * cellA), y / (4 * cellA), z / (4 * cellA), s7), w = lay(CRUST, crust * (0.75 + 0.5 * patch + 0.5 * crust));
          for (let c = 0; c < 3; c++) out[c] *= 1 + 0.5 * w * knob;
          finish += (0.62 - 0.12 * knob - finish) * w;
        }
        if (splash > 0 && tide > 0) { const w = lay(SPLASH, 0.9 * splash * Math.min(1, Math.max(0, Math.min(at - 0.98, 1.1 + 0.5 * splash - at) / 0.1)) * (0.8 + 0.4 * patch)); finish += (0.9 - finish) * w; }
        if (coralline > 0) {
          // (coralline crust: thin pink-white skins with paler edges, thickest where it is shaded and low)
          const shade = (ny < 0.2 ? 1 : ny < 0.7 ? 1 - (ny - 0.2) / 0.5 : 0) * 0.5 + 0.5, skin = 0.8 * vnoise(x * 4.3, y * 4.3, z * 4.3, s6) + 0.6 * vnoise(x * 11, y * 11, z * 11, s7), cover = (skin * shade - (0.8 - 1.1 * coralline)) / 0.3;
          if (cover > 0) { const w = lay(CORALLINE, 0.6 * band(-1, 0.45) * (cover > 1 ? 1 : cover)), rim = cover < 0.5 ? 0.5 * (1 - cover / 0.5) : 0; for (let c = 0; c < 3; c++) out[c] += (0.6 - out[c]) * rim * w; finish += (0.72 - finish) * w; }
        }
        if (mussels > 0) {
          // (mussels: packed beds, blue-black and a little glossy, each shell a finger long and lying its own way)
          const bed = (patch + 0.5 * vnoise(x * 6.1, y * 6.1, z * 6.1, s6) - (0.75 - 1.2 * mussels)) / 0.15, w = band(0.2, 0.62) * (bed <= 0 ? 0 : bed >= 1 ? 1 : bed);
          if (w > 0) { const shell = hash3(Math.floor(x / (4 * cellA) + 0.2 * z / cellA), Math.floor(y / (2.4 * cellA)), Math.floor(z / (2.4 * cellA) - 0.2 * x / cellA), s8) / 4294967296, v = lay(MUSSEL, 0.95 * w); for (let c = 0; c < 3; c++) out[c] *= 1 + v * (shell - 0.4) * 0.9; finish += (0.42 + 0.3 * shell - finish) * v; }
        }
        if (barnacles > 0) {
          // (barnacles: a pale crust of small cones, dense in places and thin in others, each with a dark middle)
          const crowd = (patch + 0.6 * vnoise(x * 5.3, y * 5.3, z * 5.3, s7) - (0.7 - 1.3 * barnacles)) / 0.35, w = band(0.5, 1.02) * (crowd <= 0 ? 0 : crowd >= 1 ? 1 : crowd);
          if (w > 0) {
            // (two lots of cells laid over one another, so the shells crowd and overlap and no rows show; each shell
            // sits off the middle of its cell and is its own size)
            const c = 2 * cellA;
            for (let lot = 0; lot < 2; lot++) {
              const u = (0.6 * x + 0.64 * y + 0.48 * z) / c + 0.37 * lot, v = (-0.8 * x + 0.48 * y + 0.36 * z) / c + 0.61 * lot, t = (-0.6 * y + 0.8 * z) / c + 0.23 * lot;
              const h = hash3(Math.floor(u), Math.floor(v), Math.floor(t), lot ? s8 : s9), one = (h >>> 8) / 16777216;
              if (one > 0.25 + 0.7 * w) continue;
              const fu = u - Math.floor(u) - 0.5 - 0.3 * ((h & 15) / 15 - 0.5), fv = v - Math.floor(v) - 0.5 - 0.3 * (((h >>> 4) & 15) / 15 - 0.5), ft = t - Math.floor(t) - 0.5, size = 0.1 + 0.12 * one / (0.25 + 0.7 * w), off = (fu * fu + fv * fv + ft * ft) / size;
              if (off < 1) { const got = lay(BARNACLE, 0.9 * (off > 0.6 ? (1 - off) / 0.4 : 1)), tone = off < 0.12 ? 0.55 : 0.85 + 0.3 * one; for (let k = 0; k < 3; k++) out[k] *= 1 + got * (tone - 1); finish += (0.95 - finish) * got; }
            }
          }
        }
        if (algae > 0) {
          // (weed: a green slick on what faces up, and brown wrack low on the shore, darker and wetter)
          const up = ny > 0.1 ? Math.min(1, (ny - 0.1) / 0.5) : 0, film = lay(GREEN_WEED, 0.55 * band(-1, 1.05) * ((up * (0.3 + 0.7 * algae) + 0.6 * patch - (1.15 - 1.1 * algae)) / 0.4));
          const brown = tide > 0 ? lay(BROWN_WEED, 0.65 * band(-1, 0.3) * ((patch + 0.3 - (1 - 1.1 * algae)) / 0.4)) : 0;
          finish += (0.38 - finish) * Math.max(film, brown);
        }
        if (silt > 0) { const w = lay(SILT, (ny - (1.05 - 0.6 * silt) + 0.25 * patch) / 0.25); finish += (0.97 - finish) * w; }
      }
      if (snow > 0) { const w = lay(SNOW, (ny - (0.85 - 0.75 * snow) + 0.12 * patch) / 0.12); finish += (0.6 - finish) * w; }
    }
    out[3] = Math.min(1, Math.max(clear > 0 ? 0.04 : 0.2, finish));
  };
}
