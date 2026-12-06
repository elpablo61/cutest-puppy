// Draw the Cutest Puppy — pure Node 22, zero dependencies.
// Procedural SDF rasterizer + hand-rolled PNG encoder (zlib + CRC32).
// Deterministic: no random, no Date, no network. 1024x1024 RGBA.
import fs from 'node:fs';
import zlib from 'node:zlib';

const W = 1024;
const H = 1024;

// ---------- tiny math helpers ----------
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type RGB = [number, number, number];

// SDFs return signed distance (negative = inside)
function sdCircle(px: number, py: number, cx: number, cy: number, r: number): number {
  return Math.hypot(px - cx, py - cy) - r;
}
function sdEllipse(px: number, py: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (px - cx) / rx;
  const dy = (py - cy) / ry;
  return (Math.hypot(dx, dy) - 1) * Math.min(rx, ry);
}
function sdRotEllipse(
  px: number, py: number, cx: number, cy: number, rx: number, ry: number, ang: number,
): number {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const dx = px - cx;
  const dy = py - cy;
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  return sdEllipse(lx, ly, 0, 0, rx, ry);
}
// Classic heart SDF (pointing down), scaled by k.
// Screen y grows downward, so flip y to keep the point at the bottom.
function sdHeart(px: number, py: number, cx: number, cy: number, k: number): number {
  const x = (px - cx) / k;
  const y = (cy - py) / k;
  const a = x * x + y * y - 1;
  return (a * a * a - x * x * y * y * y) * k * 0.55;
}
// Distance to a circle arc (lower half smile): center, radius, stroke half-width
function sdArc(px: number, py: number, cx: number, cy: number, r: number, a0: number, a1: number): number {
  const dx = px - cx;
  const dy = py - cy;
  let a = Math.atan2(dy, dx);
  if (a < 0) a += Math.PI * 2;
  const ac = clamp(a, a0, a1);
  const qx = cx + Math.cos(ac) * r;
  const qy = cy + Math.sin(ac) * r;
  return Math.hypot(px - qx, py - qy);
}

// ---------- palette ----------
const CREAM: RGB = [255, 243, 226]; // head
const CREAM_LIGHT: RGB = [255, 250, 240]; // muzzle / paw
const TAN_OUTLINE: RGB = [232, 178, 128]; // soft head outline
const EAR_BROWN: RGB = [166, 102, 58];
const EAR_DARK: RGB = [122, 72, 36];
const EAR_INNER: RGB = [196, 138, 84];
const EYE_DARK: RGB = [46, 27, 16];
const NOSE_DARK: RGB = [43, 24, 14];
const BLUSH: RGB = [245, 158, 158];
const HEART_RED: RGB = [232, 93, 93];
const HEART_DARK: RGB = [196, 58, 58];
const TUFT: RGB = [238, 199, 150];

// Layer: [r,g,b,alpha] starts as background; paint() blends a shape color over it.
let pr = 0; let pg = 0; let pb = 0; let pa = 0;
function paint(rgb: RGB, alpha: number): void {
  if (alpha <= 0) return;
  if (alpha >= 1) { pr = rgb[0]; pg = rgb[1]; pb = rgb[2]; pa = 1; return; }
  pr = mix(pr, rgb[0], alpha);
  pg = mix(pg, rgb[1], alpha);
  pb = mix(pb, rgb[2], alpha);
  pa = 1;
}
// Fill from an SDF: inside -> color, feather px soft edge
function fillSdf(d: number, feather: number, rgb: RGB, alpha = 1): void {
  paint(rgb, alpha * (1 - smoothstep(-feather, feather, d)));
}
// Stroke from an SDF distance-to-curve
function strokeSdf(d: number, halfW: number, feather: number, rgb: RGB, alpha = 1): void {
  paint(rgb, alpha * (1 - smoothstep(halfW - feather, halfW + feather, d)));
}

// ---------- render ----------
const img = Buffer.alloc(W * H * 4);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const px = x + 0.5;
    const py = y + 0.5;

    // Background: warm cream/peach radial glow, brightest behind the head
    const dx = px - 512;
    const dy = py - 470;
    const r = Math.hypot(dx, dy) / 720;
    const t = clamp(r, 0, 1);
    // center #FFEFD9 -> mid #FBD9B4 -> edge #F3BE90
    let br = mix(mix(255, 251, t), 243, t * t);
    let bg = mix(mix(239, 217, t), 190, t * t);
    let bb = mix(mix(217, 180, t), 144, t * t);
    pr = br; pg = bg; pb = bb; pa = 1;

    // ---- floppy ears (behind head) ----
    // left ear: outline, fill, inner
    fillSdf(sdRotEllipse(px, py, 218, 520, 108, 205, 0.42), 3, EAR_DARK);
    fillSdf(sdRotEllipse(px, py, 218, 520, 98, 195, 0.42), 3, EAR_BROWN);
    fillSdf(sdRotEllipse(px, py, 228, 540, 62, 150, 0.42), 4, EAR_INNER);
    // right ear
    fillSdf(sdRotEllipse(px, py, 806, 520, 108, 205, -0.42), 3, EAR_DARK);
    fillSdf(sdRotEllipse(px, py, 806, 520, 98, 195, -0.42), 3, EAR_BROWN);
    fillSdf(sdRotEllipse(px, py, 796, 540, 62, 150, -0.42), 4, EAR_INNER);

    // ---- head: soft tan outline then cream ----
    fillSdf(sdEllipse(px, py, 512, 545, 342, 322), 3, TAN_OUTLINE);
    fillSdf(sdEllipse(px, py, 512, 545, 330, 310), 3, CREAM);

    // ---- forehead tuft ----
    fillSdf(sdEllipse(px, py, 468, 252, 34, 52, ), 3, TUFT);
    fillSdf(sdEllipse(px, py, 512, 238, 36, 58), 3, TUFT);
    fillSdf(sdEllipse(px, py, 556, 252, 34, 52), 3, TUFT);

    // ---- muzzle ----
    fillSdf(sdEllipse(px, py, 512, 648, 158, 108), 4, CREAM_LIGHT);

    // ---- blush cheeks (soft, under the eyes) ----
    fillSdf(sdEllipse(px, py, 318, 622, 58, 36), 14, BLUSH, 0.6);
    fillSdf(sdEllipse(px, py, 706, 622, 58, 36), 14, BLUSH, 0.6);

    // ---- big glossy eyes ----
    for (const ex of [395, 629]) {
      fillSdf(sdCircle(px, py, ex, 505, 66), 2.5, EYE_DARK);
      // large white highlight (upper-left) — the key cute feature
      fillSdf(sdCircle(px, py, ex - 20, 482, 28), 2, [255, 255, 255]);
      // small secondary sparkle (lower-right)
      fillSdf(sdCircle(px, py, ex + 20, 528, 12), 1.5, [255, 255, 255]);
    }

    // ---- tiny nose with shine ----
    fillSdf(sdEllipse(px, py, 512, 612, 44, 30), 2.5, NOSE_DARK);
    fillSdf(sdEllipse(px, py, 498, 602, 12, 7), 1.5, [255, 255, 255], 0.85);

    // ---- smiling mouth: two arcs under the nose ----
    strokeSdf(sdArc(px, py, 470, 632, 36, Math.PI * 0.12, Math.PI * 0.88), 4.5, 2, NOSE_DARK);
    strokeSdf(sdArc(px, py, 554, 632, 36, Math.PI * 0.12, Math.PI * 0.88), 4.5, 2, NOSE_DARK);

    // ---- little paws peeking at the bottom edge ----
    for (const pawX of [398, 626]) {
      fillSdf(sdEllipse(px, py, pawX, 982, 102, 62), 3, TAN_OUTLINE);
      fillSdf(sdEllipse(px, py, pawX, 982, 92, 53), 3, CREAM_LIGHT);
    }
    // toe separators (thin vertical strokes on each paw)
    for (const tx of [372, 424, 600, 652]) {
      const d = Math.abs(px - tx);
      const inY = py > 946 && py < 992;
      if (inY) paint([122, 72, 36], (1 - smoothstep(1.5, 3.5, d)) * 0.8);
    }

    // ---- floating red heart near the right ear ----
    fillSdf(sdHeart(px, py, 822, 268, 52), 3, HEART_DARK);
    fillSdf(sdHeart(px, py, 822, 268, 46), 3, HEART_RED);
    fillSdf(sdCircle(px, py, 806, 250, 9), 1.5, [255, 255, 255], 0.7);

    const i = (y * W + x) * 4;
    img[i] = Math.round(clamp(pr, 0, 255));
    img[i + 1] = Math.round(clamp(pg, 0, 255));
    img[i + 2] = Math.round(clamp(pb, 0, 255));
    img[i + 3] = 255;
  }
}

// ---------- PNG encoder (RGBA, filter 0) ----------
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type RGBA
ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter none
  img.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(`${outDir}/entry.png`, png);
console.log(`wrote ${outDir}/entry.png (${png.length} bytes)`);
