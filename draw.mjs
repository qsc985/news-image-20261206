// draw.mjs — draws entry.png for news-image-20261206.
//
// A fresh, self-contained drawing program written for this edition.
// Pure Node standard library: an RGBA canvas, a hand-written 5x7 bitmap
// font, simple vector shapes, and a hand-rolled PNG encoder (zlib deflate
// + CRC32). No network, no randomness, no timestamps, no external files:
// the same run always writes the same bytes.
//
// The image sums up the world news of Sunday 6 December 2026 in six
// panels, each with a drawn pictogram, a short headline and a short
// factual sub-line, under a header naming the day.

import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;
const img = Buffer.alloc(W * H * 4);

// ---------------------------------------------------------------- colours

function hex(s) {
  const n = parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Blend colour `fg` over `bg` by amount t (0..1).
function mix(fg, bg, t) {
  return [
    Math.round(fg[0] * t + bg[0] * (1 - t)),
    Math.round(fg[1] * t + bg[1] * (1 - t)),
    Math.round(fg[2] * t + bg[2] * (1 - t)),
  ];
}

const PAPER = hex("#f6f1e7");
const INK = hex("#1c2733");
const WHITE = hex("#ffffff");
const NAVY = hex("#14213d");
const GOLD = hex("#f2c14e");
const BORDER = hex("#ddd5c2");

// ---------------------------------------------------------------- canvas

function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
  img[i + 3] = 255;
}

function fillRect(x, y, w, h, c) {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) setPx(xx, yy, c);
  }
}

function fillCircle(cx, cy, r, c) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPx(x, y, c);
    }
  }
}

// Outline of a circle, `t` pixels thick.
function ring(cx, cy, r, t, c) {
  for (let y = Math.floor(cy - r - t); y <= Math.ceil(cy + r + t); y++) {
    for (let x = Math.floor(cx - r - t); x <= Math.ceil(cx + r + t); x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (Math.abs(d - r) <= t / 2) setPx(x, y, c);
    }
  }
}

// Bresenham line, `t` pixels thick (drawn as a square brush).
function line(x0, y0, x1, y1, t, c) {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  const half = Math.floor(t / 2);
  for (;;) {
    fillRect(x - half, y - half, t, t, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillTriangle(x0, y0, x1, y1, x2, y2, c) {
  const minY = Math.max(0, Math.min(y0, y1, y2));
  const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const minX = Math.max(0, Math.min(x0, x1, x2));
  const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
  }
}

// Fill a polygon given as [x, y, x, y, ...] (scanline fill).
function fillPolygon(pts, c) {
  const n = pts.length / 2;
  let minY = H;
  let maxY = 0;
  for (let i = 0; i < n; i++) {
    minY = Math.min(minY, pts[i * 2 + 1]);
    maxY = Math.max(maxY, pts[i * 2 + 1]);
  }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const xs = [];
    for (let i = 0; i < n; i++) {
      const x0 = pts[i * 2];
      const y0 = pts[i * 2 + 1];
      const x1 = pts[((i + 1) % n) * 2];
      const y1 = pts[((i + 1) % n) * 2 + 1];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      fillRect(Math.ceil(xs[k]), y, Math.floor(xs[k + 1]) - Math.ceil(xs[k]) + 1, 1, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font

// Each glyph is 7 rows of 5 cells; '1' is ink, '0' is blank.
const FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
  ">": ["10000", "01000", "00100", "00010", "00100", "01000", "10000"],
  "<": ["00001", "00010", "00100", "01000", "00100", "00010", "00001"],
};

// Advance (pixels) per character at a given scale: 5 glyph columns + 1 gap.
function charAdvance(scale) {
  return 6 * scale;
}

function textWidth(s, scale) {
  if (s.length === 0) return 0;
  return s.length * charAdvance(scale) - scale;
}

function drawText(s, x, y, scale, color) {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch];
    if (g) {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (g[r][c] === "1") fillRect(cx + c * scale, y + r * scale, scale, scale, color);
        }
      }
    }
    cx += charAdvance(scale);
  }
}

function drawTextCentred(s, cx, y, scale, color) {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, color);
}

// Greedy word wrap: returns lines of at most `maxChars` characters.
function wrap(text, maxChars) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- pictograms

// Scales of justice, centred on (cx, cy), about 100 px tall.
function picScales(cx, cy) {
  const dark = hex("#1f2937");
  fillRect(cx - 2, cy - 38, 5, 78, dark); // post
  fillRect(cx - 38, cy - 38, 76, 5, dark); // beam
  fillCircle(cx, cy - 38, 6, dark); // knob
  fillRect(cx - 20, cy + 40, 40, 5, dark); // base
  // left pan
  line(cx - 38, cy - 33, cx - 52, cy - 6, 3, dark);
  line(cx - 38, cy - 33, cx - 24, cy - 6, 3, dark);
  fillTriangle(cx - 58, cy - 6, cx - 18, cy - 6, cx - 38, cy + 14, dark);
  // right pan
  line(cx + 38, cy - 33, cx + 24, cy - 6, 3, dark);
  line(cx + 38, cy - 33, cx + 52, cy - 6, 3, dark);
  fillTriangle(cx + 18, cy - 6, cx + 58, cy - 6, cx + 38, cy + 14, dark);
}

// Tunnel arch with a flame inside.
function picTunnel(cx, cy) {
  const wall = hex("#374151");
  const dark = hex("#111827");
  const orange = hex("#f97316");
  const yellow = hex("#facc15");
  fillCircle(cx, cy + 16, 36, wall);
  fillRect(cx - 36, cy + 16, 72, 24, wall);
  fillCircle(cx, cy + 16, 24, dark);
  fillRect(cx - 24, cy + 16, 48, 24, dark);
  // flame
  fillPolygon(
    [cx - 11, cy + 38, cx - 15, cy + 14, cx - 6, cy + 22, cx, cy - 2, cx + 6, cy + 20, cx + 13, cy + 10, cx + 11, cy + 38],
    orange,
  );
  fillPolygon([cx - 5, cy + 38, cx - 6, cy + 22, cx, cy + 10, cx + 6, cy + 24, cx + 5, cy + 38], yellow);
}

// Rocket climbing, with a small flame.
function picRocket(cx, cy) {
  const body = hex("#0f766e");
  const nose = hex("#134e4a");
  const flame = hex("#f97316");
  const gold = hex("#f59e0b");
  fillRect(cx - 11, cy - 30, 22, 52, body); // body
  fillTriangle(cx - 11, cy - 30, cx + 11, cy - 30, cx, cy - 48, nose); // nose
  fillTriangle(cx - 11, cy - 4, cx - 11, cy + 22, cx - 26, cy + 22, body); // left fin
  fillTriangle(cx + 11, cy - 4, cx + 11, cy + 22, cx + 26, cy + 22, body); // right fin
  fillCircle(cx, cy - 8, 6, WHITE); // window
  fillTriangle(cx - 7, cy + 22, cx + 7, cy + 22, cx, cy + 44, flame); // flame
  // two small stars
  fillRect(cx - 44, cy - 34, 4, 12, gold);
  fillRect(cx - 48, cy - 30, 12, 4, gold);
  fillRect(cx + 40, cy + 18, 4, 12, gold);
  fillRect(cx + 36, cy + 22, 12, 4, gold);
}

// Mountain with a mine entrance at its foot.
function picMine(cx, cy) {
  const rock = hex("#78716c");
  const snow = WHITE;
  const dark = hex("#1c1917");
  const gold = hex("#f59e0b");
  fillTriangle(cx - 50, cy + 40, cx, cy - 42, cx + 50, cy + 40, rock);
  fillTriangle(cx - 16, cy - 20, cx, cy - 42, cx + 16, cy - 20, snow); // snow cap
  fillCircle(cx, cy + 40, 17, dark); // mine mouth
  fillRect(cx - 17, cy + 40, 34, 6, dark);
  // a gold nugget / lamp dot
  fillCircle(cx - 34, cy + 28, 5, gold);
}

// Ukrainian flag on a pole.
function picFlag(cx, cy) {
  const blue = hex("#2563eb");
  const yellow = hex("#facc15");
  const pole = hex("#475569");
  fillRect(cx - 46, cy - 34, 4, 76, pole); // pole
  fillRect(cx - 42, cy - 30, 88, 30, blue); // top half
  fillRect(cx - 42, cy + 0, 88, 30, yellow); // bottom half
  fillRect(cx - 42, cy - 30, 88, 3, hex("#1d4ed8"));
  fillRect(cx - 42, cy + 27, 88, 3, hex("#eab308"));
}

// Satellite firing a dashed beam at a small missile below.
function picSatellite(cx, cy) {
  const body = hex("#64748b");
  const panel = hex("#2563eb");
  const red = hex("#b3261e");
  fillRect(cx - 48, cy - 10, 30, 20, panel); // left panel
  fillRect(cx + 18, cy - 10, 30, 20, panel); // right panel
  fillRect(cx - 14, cy - 14, 28, 28, body); // body
  fillCircle(cx, cy, 5, WHITE); // lens
  fillRect(cx - 2, cy - 24, 4, 10, body); // antenna
  // dashed beam down to the missile
  for (let i = 0; i < 4; i++) {
    line(cx + 6 + i * 6, cy + 18 + i * 7, cx + 10 + i * 6, cy + 22 + i * 7, 3, red);
  }
  // small missile
  fillTriangle(cx + 30, cy + 44, cx + 44, cy + 44, cx + 37, cy + 28, red);
  fillRect(cx + 35, cy + 44, 4, 8, red);
}

// ---------------------------------------------------------------- layout

const PANELS = [
  {
    accent: "#b3261e",
    tag: "UNITED STATES",
    headline: ["FORT HOOD GUNMAN", "EXECUTED"],
    sub: "FIRST US MILITARY EXECUTION SINCE 1961, FOR THE 2009 FORT HOOD SHOOTING.",
    pic: picScales,
  },
  {
    accent: "#c2410c",
    tag: "CHINA",
    headline: ["TUNNEL FIRE", "KILLS 26"],
    sub: "A TRUCK BLAZE TRAPS TRAVELLERS IN AN EXPRESSWAY TUNNEL IN FUJIAN.",
    pic: picTunnel,
  },
  {
    accent: "#0f766e",
    tag: "MIDDLE EAST",
    headline: ["SAUDI COALITION", "HITS BACK"],
    sub: "RIYADH VOWS A DECISIVE RESPONSE AS HOUTHIS THREATEN ITS CITIES.",
    pic: picRocket,
  },
  {
    accent: "#6d28d9",
    tag: "PAKISTAN",
    headline: ["MINE ATTACK ENDS", "8 HOSTAGES DEAD"],
    sub: "GUNMEN KILLED AT REKO DIQ; VICTIMS INCLUDE 1 AUSTRALIAN, 2 SOUTH AFRICANS.",
    pic: picMine,
  },
  {
    accent: "#1d4ed8",
    tag: "UKRAINE WAR",
    headline: ["MI6: 600,000", "RUSSIANS KILLED"],
    sub: "SPY CHIEF PUTS THE TOLL AT 1.6M CASUALTIES IN A DOHA FORUM SPEECH.",
    pic: picFlag,
  },
  {
    accent: "#334155",
    tag: "SPACE",
    headline: ["CHINA TESTED A", "SPACE INTERCEPTOR"],
    sub: "SATELLITE FIRED AT A MISSILE IN ORBIT, REUTERS REPORTS; RESULT UNCLEAR.",
    pic: picSatellite,
  },
];

function drawPanel(p, x, y, w, h) {
  const accent = hex(p.accent);
  fillRect(x, y, w, h, WHITE);
  // thin border
  fillRect(x, y, w, 1, BORDER);
  fillRect(x, y + h - 1, w, 1, BORDER);
  fillRect(x, y, 1, h, BORDER);
  fillRect(x + w - 1, y, 1, h, BORDER);
  // accent strip on top
  fillRect(x, y, w, 8, accent);

  // pictogram disc, left
  const pcx = x + 82;
  const pcy = y + 72;
  fillCircle(pcx, pcy, 56, mix(accent, WHITE, 0.12));
  ring(pcx, pcy, 56, 2, mix(accent, WHITE, 0.35));
  p.pic(pcx, pcy);

  // region tag, right of the disc
  drawText(p.tag, x + 156, y + 64, 2, accent);
  fillRect(x + 156, y + 86, textWidth(p.tag, 2), 3, mix(accent, WHITE, 0.4));

  // headline, full width, scale 3
  let hy = y + 140;
  for (const ln of p.headline) {
    drawText(ln, x + 24, hy, 3, INK);
    hy += 26;
  }

  // sub-line, full width, scale 2, wrapped at 36 chars
  let sy = y + 202;
  for (const ln of wrap(p.sub, 36)) {
    drawText(ln, x + 24, sy, 2, hex("#3d4a58"));
    sy += 17;
  }
}

// ---------------------------------------------------------------- compose

fillRect(0, 0, W, H, PAPER);

// header
fillRect(0, 0, W, 118, NAVY);
fillRect(0, 114, W, 4, GOLD);
drawTextCentred("SUNDAY 6 DECEMBER 2026", W / 2, 26, 4, WHITE);
drawTextCentred("THE WORLD IN ONE IMAGE", W / 2, 72, 2, GOLD);

// grid: 2 columns x 3 rows
const MARGIN = 24;
const GAP = 16;
const PW = (W - MARGIN * 2 - GAP) / 2;
const PH = 278;
for (let i = 0; i < PANELS.length; i++) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const x = MARGIN + col * (PW + GAP);
  const y = 134 + row * (PH + GAP);
  drawPanel(PANELS[i], x, y, PW, PH);
}

// ---------------------------------------------------------------- PNG encode

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // colour type RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

// Raw scanlines: one filter byte (0 = none) per row.
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  img.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

writeFileSync("entry.png", png);
const digest = createHash("sha256").update(png).digest("hex");
console.log(`entry.png: ${png.length} bytes, ${W}x${H}, sha256=${digest}`);
