// A baseline JPEG encoder, written from the standard: ITU-T Recommendation T.81 (ISO/IEC 10918-1), "Digital
// compression and coding of continuous-tone still images" (1992), in the JFIF wrapping (E. Hamilton, "JPEG File
// Interchange Format", version 1.02, 1992). Three components (Y, Cb, Cr) at full resolution each, 8 x 8 blocks, the
// forward cosine transform of the standard's annex A.3.3 done directly, the example quantisation tables of its
// annex K.1 scaled by a quality from 1 to 100 (the scaling the Independent JPEG Group's software made customary),
// and Huffman tables built for the picture itself by the procedure of annex K.2, so no stock table is needed.
// The same picture always gives the same bytes. No DOM, no canvas, no dependencies.

const LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99];
const CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99,
  ...new Array<number>(32).fill(99)];

// The zigzag order: the 64 coefficients read along the anti-diagonals, turning at each edge.
const ZIGZAG = (() => {
  const out: number[] = [];
  for (let s = 0; s < 15; s++) for (let i = 0; i <= s; i++) {
    const y = s & 1 ? i : s - i, x = s - y;
    if (x < 8 && y < 8) out.push(y * 8 + x);
  }
  return out;
})();
const COS = (() => { const t = new Float64Array(64); for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) t[u * 8 + x] = Math.cos(((2 * x + 1) * u * Math.PI) / 16) * (u ? 0.5 : Math.SQRT1_2 / 2); return t; })();

/** Huffman code lengths for symbols with the given counts, none longer than 16 bits (T.81, annex K.2, figures K.1 to
 * K.4): `bits[n]` symbols of each length n, and the symbols in order of length. */
function huffman(count: Uint32Array): { bits: number[]; values: number[]; code: Uint16Array; size: Uint8Array } {
  const freq = new Float64Array(257), codesize = new Int32Array(257), others = new Int32Array(257).fill(-1);
  for (let i = 0; i < 256; i++) freq[i] = count[i];
  freq[256] = 1; // (a spare symbol, so no real code is all ones)
  for (;;) {
    let v1 = -1, v2 = -1;
    for (let i = 0; i <= 256; i++) if (freq[i] > 0 && (v1 < 0 || freq[i] <= freq[v1])) v1 = i;
    for (let i = 0; i <= 256; i++) if (freq[i] > 0 && i !== v1 && (v2 < 0 || freq[i] <= freq[v2])) v2 = i;
    if (v2 < 0) break;
    freq[v1] += freq[v2]; freq[v2] = 0;
    for (codesize[v1]++; others[v1] >= 0;) { v1 = others[v1]; codesize[v1]++; }
    others[v1] = v2;
    for (codesize[v2]++; others[v2] >= 0;) { v2 = others[v2]; codesize[v2]++; }
  }
  const bits = new Array<number>(34).fill(0);
  for (let i = 0; i <= 256; i++) if (codesize[i]) bits[codesize[i]]++;
  for (let i = 32; i > 16; i--) while (bits[i] > 0) {
    let j = i - 2;
    while (!bits[j]) j--;
    bits[i] -= 2; bits[i - 1]++; bits[j + 1] += 2; bits[j]--;
  }
  let top = 16;
  while (!bits[top]) top--;
  bits[top]--;
  const values: number[] = [];
  for (let len = 1; len <= 32; len++) for (let i = 0; i < 256; i++) if (codesize[i] === len) values.push(i);
  const code = new Uint16Array(256), size = new Uint8Array(256);
  let c = 0, k = 0;
  for (let len = 1; len <= 16; len++) { for (let n = 0; n < bits[len]; n++) { code[values[k]] = c++; size[values[k++]] = len; } c <<= 1; }
  return { bits: bits.slice(0, 17), values, code, size };
}

/** A JPEG of an RGB or RGBA picture (alpha is dropped). `quality` 1..100. */
export function encodeJPEG(data: Uint8Array, width: number, height: number, channels: 3 | 4, quality = 85): Uint8Array {
  const q = Math.min(100, Math.max(1, Math.round(quality))), scale = q < 50 ? 5000 / q : 200 - 2 * q;
  const table = (base: number[]) => base.map((v) => Math.min(255, Math.max(1, Math.floor((v * scale + 50) / 100))));
  const tables = [table(LUMA), table(CHROMA)];
  const bw = Math.ceil(width / 8), bh = Math.ceil(height / 8), blocks = bw * bh;
  // Every block of every component, transformed and quantised, in zigzag order.
  const coef = new Int16Array(blocks * 3 * 64), block = new Float64Array(64), tmp = new Float64Array(64);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) for (let comp = 0; comp < 3; comp++) {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const px = Math.min(width - 1, bx * 8 + x), py = Math.min(height - 1, by * 8 + y), i = (py * width + px) * channels;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      block[y * 8 + x] = comp === 0 ? 0.299 * r + 0.587 * g + 0.114 * b - 128 : comp === 1 ? -0.168736 * r - 0.331264 * g + 0.5 * b : 0.5 * r - 0.418688 * g - 0.081312 * b;
    }
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let x = 0; x < 8; x++) s += block[y * 8 + x] * COS[u * 8 + x]; tmp[y * 8 + u] = s; }
    const qt = tables[comp ? 1 : 0], at = ((by * bw + bx) * 3 + comp) * 64;
    for (let k = 0; k < 64; k++) {
      const u = ZIGZAG[k] & 7, v = ZIGZAG[k] >> 3;
      let s = 0;
      for (let y = 0; y < 8; y++) s += tmp[y * 8 + u] * COS[v * 8 + y];
      coef[at + k] = Math.round(s / qt[ZIGZAG[k]]);
    }
  }
  // Two passes over the blocks: the first counts the symbols, the second writes them with the codes built from the counts.
  const counts = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]; // DC luma, DC chroma, AC luma, AC chroma
  const out: number[] = [];
  let acc = 0, held = 0;
  const put = (code: number, size: number) => {
    acc = (acc << size) | code; held += size;
    while (held >= 8) { const byte = (acc >> (held - 8)) & 255; out.push(byte); if (byte === 255) out.push(0); held -= 8; }
    acc &= (1 << held) - 1;
  };
  const category = (v: number) => { let a = v < 0 ? -v : v, n = 0; while (a) { n++; a >>= 1; } return n; };
  let codes: ReturnType<typeof huffman>[] = [];
  const scan = (write: boolean) => {
    const last = [0, 0, 0];
    const emit = (t: number, symbol: number, extra: number, extraBits: number) => {
      if (!write) { counts[t][symbol]++; return; }
      put(codes[t].code[symbol], codes[t].size[symbol]);
      if (extraBits) put(extra, extraBits);
    };
    for (let b = 0; b < blocks; b++) for (let comp = 0; comp < 3; comp++) {
      const at = (b * 3 + comp) * 64, dcT = comp ? 1 : 0, acT = comp ? 3 : 2;
      const diff = coef[at] - last[comp];
      last[comp] = coef[at];
      const n = category(diff);
      emit(dcT, n, diff < 0 ? diff + (1 << n) - 1 : diff, n);
      let run = 0;
      for (let k = 1; k < 64; k++) {
        const v = coef[at + k];
        if (!v) { run++; continue; }
        while (run > 15) { emit(acT, 0xf0, 0, 0); run -= 16; }
        const s = category(v);
        emit(acT, (run << 4) | s, v < 0 ? v + (1 << s) - 1 : v, s);
        run = 0;
      }
      if (run) emit(acT, 0, 0, 0);
    }
  };
  scan(false);
  codes = counts.map(huffman);

  const head: number[] = [];
  const marker = (m: number, body: number[]) => head.push(0xff, m, ((body.length + 2) >> 8) & 255, (body.length + 2) & 255, ...body);
  head.push(0xff, 0xd8);
  marker(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 2, 0, 0, 1, 0, 1, 0, 0]); // JFIF 1.02, square pixels
  marker(0xdb, [0, ...ZIGZAG.map((z) => tables[0][z])]);
  marker(0xdb, [1, ...ZIGZAG.map((z) => tables[1][z])]);
  marker(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]);
  [0x00, 0x01, 0x10, 0x11].forEach((id, t) => marker(0xc4, [id, ...codes[t].bits.slice(1, 17), ...codes[t].values]));
  marker(0xda, [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0]);
  scan(true);
  if (held) put((1 << (8 - held)) - 1, 8 - held); // (the last byte is filled with ones)
  out.push(0xff, 0xd9);
  const file = new Uint8Array(head.length + out.length);
  file.set(head);
  file.set(out, head.length);
  return file;
}
