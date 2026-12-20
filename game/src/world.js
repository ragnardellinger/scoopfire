// The valley: one vanishing point, layered mountains in haze, patchwork
// fields with strata bands, a teal lake ribbon down the middle, shore
// rocks and pines sized by projection, six houses on the right bank, and
// the fire front — flickering tongues, embers, charred strip, drifting
// smoke — as the single glowing target ahead. Everything depth-placed
// goes through the same ground projection so the world stays coherent.
import { VIEW_W, VIEW_H, HORIZON, PALETTES, clamp, lerp, seededRandom } from './config.js';

const CX = VIEW_W / 2;

// Ground projection: d=0 at the bottom edge (under the plane), d=1 at
// the horizon. x is in valley units, -1..1 across the floor.
export function groundY(d) {
  return HORIZON + (VIEW_H - HORIZON) * Math.pow(1 - d, 1.55);
}
export function halfWidth(d) {
  return lerp(1020, 70, Math.pow(d, 0.75));
}
export function project(x, d) {
  return { x: CX + x * halfWidth(d), y: groundY(d), s: Math.pow(1 - d, 1.3) };
}

const rng = seededRandom(20261220);
const TREES = [];
for (let i = 0; i < 54; i++) {
  const side = rng() < 0.5 ? -1 : 1;
  TREES.push({ x: side * (0.52 + rng() * 0.62), off: rng(), h: 0.75 + rng() * 0.7 });
}
const ROCKS = [];
for (let i = 0; i < 20; i++) {
  const side = rng() < 0.5 ? -1 : 1;
  ROCKS.push({ x: side * (0.44 + rng() * 0.1), off: rng(), r: 0.6 + rng() * 0.9 });
}
const RIPPLES = [];
for (let i = 0; i < 42; i++) RIPPLES.push({ x: (rng() * 2 - 1) * 0.36, off: rng(), w: 0.5 + rng() });
const FLAME_SEEDS = [];
for (let i = 0; i < 64; i++) FLAME_SEEDS.push(rng());
const EMBERS = [];
for (let i = 0; i < 46; i++) EMBERS.push({ x: rng() * 2 - 1, off: rng(), sp: 0.5 + rng() });

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ridge(ctx, baseY, amp, colour, seed, haze, hazeAmt) {
  const r = seededRandom(seed);
  const pts = [[-40, baseY]];
  for (let x = -40; x <= VIEW_W + 40; x += 170) {
    pts.push([x + 85, baseY - amp * (0.4 + r() * 0.75)]);
    pts.push([x + 170, baseY - amp * (0.2 + r() * 0.35)]);
  }
  pts.push([VIEW_W + 40, baseY]);
  poly(ctx, pts, colour);
  // Strata lines + rim light so the ridge is rock, not a paper cut-out.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [px, py] of pts) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,190,140,0.20)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-40, baseY - amp * i * 0.22);
    for (let x = -40; x <= VIEW_W + 40; x += 90) ctx.lineTo(x, baseY - amp * i * 0.22 + Math.sin(x * 0.01 + seed + i) * 7);
    ctx.stroke();
  }
  const fr = seededRandom(seed * 7);
  ctx.fillStyle = 'rgba(20,34,26,0.35)';
  for (let i = 0; i < 130; i++) {
    const x = fr() * VIEW_W, y = baseY - fr() * amp * 0.55;
    ctx.beginPath(); ctx.arc(x, y, 2 + fr() * 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (hazeAmt > 0) poly(ctx, pts, `${haze}${hazeAmt})`);
}

export function fireGeometry(state) {
  const a = state.approach;
  return {
    baseY: lerp(368, 552, Math.pow(a, 1.25)),
    halfW: lerp(365, 600, Math.pow(a, 0.9)),
    height: lerp(152, 245, Math.pow(a, 0.9)),
  };
}

function drawSky(ctx, state, pal) {
  const t = state.time;
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.42, pal.skyMid);
  g.addColorStop(0.78, pal.skyLow);
  g.addColorStop(1, '#ffc46b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, HORIZON + 60);
  // Painterly horizontal cloud bands catching the last light.
  const bandR = seededRandom(31);
  for (let i = 0; i < 26; i++) {
    const y = 18 + bandR() * 230;
    const w = 120 + bandR() * 380;
    const x = ((bandR() * 1600 + t * (4 + bandR() * 7)) % 1700) - 220;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, 5 + bandR() * 9, 0, 0, Math.PI * 2);
    ctx.fillStyle = y > 170 ? 'rgba(255,170,120,0.28)' : 'rgba(90,60,110,0.30)';
    ctx.fill();
  }
  // Low sun left of centre, halo bleeding into the haze.
  const night = state.palette === 'night';
  const sunX = 408, sunY = night ? 92 : 252;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, night ? 130 : 340);
  glow.addColorStop(0, night ? 'rgba(240,235,210,0.5)' : 'rgba(255,210,130,0.85)');
  glow.addColorStop(0.35, 'rgba(255,160,80,0.35)');
  glow.addColorStop(1, 'rgba(255,160,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 360, sunY - 360, 720, 720);
  ctx.beginPath();
  ctx.arc(sunX, sunY, night ? 30 : 52, 0, Math.PI * 2);
  ctx.fillStyle = pal.sun;
  ctx.fill();
  if (night) {
    const r = seededRandom(777);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) ctx.fillRect(r() * VIEW_W, r() * 240, 2, 2);
  }
  // Layered cumulus at the edges, lit tops and violet bellies, drifting.
  const clouds = [[170, 128, 1.15], [1110, 96, 1.3], [1020, 178, 0.85], [300, 196, 0.6], [880, 140, 0.7]];
  for (const [cx0, y, sc] of clouds) {
    const x = cx0 + Math.sin(t * 0.05 + cx0) * 14;
    for (const [dy, col] of [[10, 'rgba(96,62,104,0.55)'], [0, pal.cloud], [-12, 'rgba(255,226,200,0.95)']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x, y + dy, 95 * sc, 24 * sc, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 44 * sc, y + 8 * sc + dy, 62 * sc, 18 * sc, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 50 * sc, y + 7 * sc + dy, 66 * sc, 19 * sc, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 4 * sc, y - 16 * sc + dy, 54 * sc, 21 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Birds heading home across the sunset.
  ctx.strokeStyle = 'rgba(40,26,48,0.8)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 173 + t * 26) % 1500) - 110;
    const by = 92 + (i % 3) * 26 + Math.sin(t * 2 + i * 2.1) * 5;
    const flap = Math.sin(t * 9 + i * 1.7) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap);
    ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }
  ridge(ctx, HORIZON + 6, 104, pal.mountFar, 41, pal.haze, 0.30);
  ridge(ctx, HORIZON + 10, 58, pal.mountNear, 97, pal.haze, 0.12);
}

function drawGround(ctx, state, pal) {
  ctx.fillStyle = pal.fieldD;
  ctx.fillRect(0, HORIZON - 4, VIEW_W, VIEW_H - HORIZON + 4);
  const phase = (state.scroll * 0.00045) % 1;
  const bands = 16;
  const fieldCols = [pal.fieldA, pal.fieldB, pal.fieldD, pal.fieldC];
  // Patchwork field bands scrolling under the plane, both banks.
  for (let i = bands - 1; i >= 0; i--) {
    const d0 = ((i / bands + phase) % 1);
    const d1 = d0 + 1 / bands;
    if (d1 > 1.02) continue;
    const y0 = groundY(Math.min(d0, 1));
    const y1 = groundY(Math.min(d1, 1));
    const w0 = halfWidth(d0);
    const w1 = halfWidth(Math.min(d1, 1));
    const lake0 = w0 * 0.42;
    const lake1 = w1 * 0.42;
    const band = Math.floor(i + Math.floor(state.scroll * 0.00045 * bands));
    for (const side of [-1, 1]) {
      // Two field patches per bank per band, split at a wandering seam.
      const seam = 0.68 + 0.1 * Math.sin(band * 1.7 + side);
      const cA = fieldCols[Math.abs(band + (side > 0 ? 1 : 0)) % 4];
      const cB = fieldCols[Math.abs(band * 2 + (side > 0 ? 3 : 1)) % 4];
      poly(ctx, [
        [CX + side * lake0, y0], [CX + side * w0 * seam, y0],
        [CX + side * w1 * seam, y1], [CX + side * lake1, y1],
      ], cA);
      poly(ctx, [
        [CX + side * w0 * seam, y0], [CX + side * w0 * 1.25, y0],
        [CX + side * w1 * 1.25, y1], [CX + side * w1 * seam, y1],
      ], cB);
      // Strata / plough lines inside the near patch.
      if (d0 < 0.55) {
        ctx.strokeStyle = 'rgba(0,0,0,0.07)';
        ctx.lineWidth = 2;
        for (let k = 1; k <= 2; k++) {
          const f = k / 3;
          ctx.beginPath();
          ctx.moveTo(CX + side * lerp(lake0, w0 * seam, f), y0);
          ctx.lineTo(CX + side * lerp(lake1, w1 * seam, f), y1);
          ctx.stroke();
        }
      }
    }
  }
  // Sandy shore strips hugging the lake ribbon.
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const d = i / 10;
      pts.push([CX + side * halfWidth(d) * 0.465, groundY(d)]);
    }
    for (let i = 10; i >= 0; i--) {
      const d = i / 10;
      pts.push([CX + side * halfWidth(d) * 0.415, groundY(d)]);
    }
    poly(ctx, pts, pal.shore);
  }
  // The lake: teal ribbon to the vanishing point, deep centre, foam edges.
  const lakePts = [];
  for (let i = 0; i <= 12; i++) {
    const d = i / 12;
    lakePts.push([CX - halfWidth(d) * 0.42, groundY(d)]);
  }
  for (let i = 12; i >= 0; i--) {
    const d = i / 12;
    lakePts.push([CX + halfWidth(d) * 0.42, groundY(d)]);
  }
  const lg = ctx.createLinearGradient(0, HORIZON, 0, VIEW_H);
  lg.addColorStop(0, pal.lakeDeep);
  lg.addColorStop(0.45, pal.lake);
  lg.addColorStop(1, pal.lakeDeep);
  poly(ctx, lakePts, lg);
  // Sun glitter + ripples scrolling toward the viewer.
  ctx.strokeStyle = pal.lakeFoam;
  for (const r of RIPPLES) {
    const d = (r.off + phase) % 1;
    if (d > 0.92) continue;
    const p = project(r.x, d);
    const w = (14 + 46 * p.s) * r.w;
    ctx.globalAlpha = 0.25 + 0.5 * p.s;
    ctx.lineWidth = 1.5 + 2.5 * p.s;
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y);
    ctx.lineTo(p.x + w / 2, p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Field texture: crop speckle and hedgerow dots, projection-sized.
  const speck = seededRandom(2024);
  for (let i = 0; i < 240; i++) {
    const d = (speck() + phase) % 1;
    if (d > 0.9) continue;
    const side = speck() < 0.5 ? -1 : 1;
    const p = project(side * (0.48 + speck() * 0.75), d);
    ctx.globalAlpha = 0.10 + 0.22 * p.s;
    ctx.fillStyle = speck() < 0.5 ? '#2e4420' : '#e8c884';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 3 + 15 * p.s, 1.5 + 5 * p.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Sun glitter path down the lake: broken orange streaks to the horizon.
  const glit = seededRandom(88);
  for (let i = 0; i < 70; i++) {
    const d = (glit() + phase * 1.4) % 1;
    if (d > 0.94) continue;
    const p = project(-0.14 + (glit() - 0.5) * 0.22 * (1 - d * 0.5), d);
    ctx.globalAlpha = (0.25 + 0.6 * p.s) * (0.6 + 0.4 * Math.sin(state.time * 6 + i * 2.4));
    ctx.strokeStyle = '#ffb35c';
    ctx.lineWidth = 1.5 + 3.5 * p.s;
    ctx.beginPath();
    ctx.moveTo(p.x - (8 + 34 * p.s) * glit(), p.y);
    ctx.lineTo(p.x + (8 + 34 * p.s) * glit(), p.y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Dirt road curving to the village on the right bank.
  ctx.strokeStyle = 'rgba(216,190,140,0.85)';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    const d = i / 10;
    const p = project(0.56 + 0.14 * Math.sin(d * 5), d);
    ctx.lineWidth = 3 + 15 * p.s;
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawProps(ctx, state, pal) {
  const phase = (state.scroll * 0.00045) % 1;
  const items = [];
  for (const t of TREES) items.push({ kind: 'tree', ...t, d: (t.off + phase) % 1 });
  for (const r of ROCKS) items.push({ kind: 'rock', ...r, d: (r.off + phase) % 1 });
  items.sort((a, b) => b.d - a.d);
  for (const it of items) {
    if (it.d > 0.94 || it.d < 0.015) continue;
    const p = project(it.x, it.d);
    if (p.x < -60 || p.x > VIEW_W + 60) continue;
    if (it.kind === 'rock') {
      const r = (5 + 26 * p.s) * it.r;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.rock;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x - r * 0.3, p.y - r * 0.25, r * 0.55, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
    } else {
      const h = (22 + 92 * p.s) * it.h;
      const w = h * 0.46;
      // Long sunset shadow, trunk, then layered canopy with lit edge.
      ctx.beginPath();
      ctx.ellipse(p.x + w * 0.5, p.y + 2, w * 0.85, h * 0.07, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(24,20,40,0.30)';
      ctx.fill();
      ctx.fillStyle = '#4a2e1c';
      ctx.fillRect(p.x - w * 0.07, p.y - h * 0.18, w * 0.14, h * 0.18);
      for (let tier = 0; tier < 4; tier++) {
        const ty = p.y - h * (0.10 + tier * 0.22);
        const tw = w * (1 - tier * 0.2);
        poly(ctx, [[p.x - tw / 2, ty], [p.x + tw / 2, ty], [p.x, ty - h * 0.4]],
          tier % 2 ? pal.treeDark : pal.tree);
        ctx.beginPath();
        ctx.moveTo(p.x, ty - h * 0.4);
        ctx.lineTo(p.x - tw / 2, ty);
        ctx.strokeStyle = 'rgba(255,170,100,0.45)';
        ctx.lineWidth = Math.max(1, 2.2 * p.s);
        ctx.stroke();
      }
    }
  }
}

export function housePositions(state) {
  const fg = fireGeometry(state);
  const s = lerp(0.72, 1.22, state.approach);
  const spots = [
    [872, 20], [968, 2], [1066, 24],
    [918, 74], [1020, 60], [1122, 82],
  ];
  return spots.map(([x, dy], i) => ({
    x: CX + (x - CX) * lerp(0.82, 1.06, state.approach),
    y: fg.baseY + dy * s + 34,
    s, i,
  }));
}

function drawHouse(ctx, state, pal, pos) {
  const house = state.houses[pos.i];
  const { x, y, s } = pos;
  const w = 74 * s;
  const h = 44 * s;
  // Shadow + garden patch.
  ctx.beginPath();
  ctx.ellipse(x, y + 3 * s, w * 0.62, 8 * s, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fill();
  if (house.state === 'lost') {
    // Charred shell: black walls, collapsed roof, thin smoke.
    ctx.fillStyle = '#2b2320';
    ctx.fillRect(x - w / 2, y - h * 0.72, w, h * 0.72);
    poly(ctx, [[x - w * 0.56, y - h * 0.7], [x - w * 0.1, y - h * 1.02], [x + w * 0.2, y - h * 0.68]], '#17120f');
    ctx.fillStyle = 'rgba(90,90,90,0.5)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 9 * s + state.wind * i * 6, y - h * (1.1 + i * 0.35), (7 + i * 5) * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = pal.houseWall;
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.strokeStyle = 'rgba(90,50,30,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y - h, w, h);
  // Roof with ridge highlight.
  poly(ctx, [[x - w * 0.58, y - h], [x + w * 0.58, y - h], [x, y - h * 1.52]], pal.houseRoof);
  poly(ctx, [[x, y - h * 1.52], [x + w * 0.58, y - h], [x + w * 0.3, y - h]], 'rgba(0,0,0,0.18)');
  // Chimney with a lazy smoke curl (someone lives here).
  ctx.fillStyle = '#8a5a44';
  ctx.fillRect(x + w * 0.22, y - h * 1.42, w * 0.13, h * 0.34);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const t = state.time;
  for (let i = 0; i < 3; i++) {
    const rise = ((t * 0.25 + i / 3 + pos.i * 0.17) % 1);
    ctx.beginPath();
    ctx.arc(x + w * 0.28 + rise * 22 * s + state.wind * rise * 18,
      y - h * 1.5 - rise * 34 * s, (4 + rise * 8) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lit windows + door: the reason to hurry.
  const lit = house.state === 'saved' ? '#ffe98a' : '#ffd34d';
  ctx.fillStyle = lit;
  ctx.fillRect(x - w * 0.36, y - h * 0.78, w * 0.2, h * 0.3);
  ctx.fillRect(x + w * 0.16, y - h * 0.78, w * 0.2, h * 0.3);
  ctx.fillStyle = '#6e4026';
  ctx.fillRect(x - w * 0.09, y - h * 0.52, w * 0.18, h * 0.52);
  if (house.state === 'threatened') {
    // Ember glow licking the roof edge.
    ctx.fillStyle = `rgba(255,${90 + Math.floor(60 * Math.sin(state.time * 9 + pos.i))},30,0.8)`;
    ctx.fillRect(x - w * 0.58, y - h - 3 * s, w * 1.16, 4 * s);
  }
}

function flameTongue(ctx, x, baseY, w, h, lean, colour) {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, baseY);
  ctx.quadraticCurveTo(x - w * 0.42, baseY - h * 0.55, x + lean, baseY - h);
  ctx.quadraticCurveTo(x + w * 0.42, baseY - h * 0.5, x + w / 2, baseY);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawFire(ctx, state, pal) {
  const fg = fireGeometry(state);
  const t = state.time;
  const total = state.fronts.reduce((a, f) => a + f.intensity, 0);
  if (total <= 0 && state.steam <= 0) return;
  // One glowing target: halo behind the whole front line.
  if (total > 0) {
    const glow = ctx.createRadialGradient(CX, fg.baseY - fg.height * 0.4, 40,
      CX, fg.baseY - fg.height * 0.4, fg.halfW * 1.25);
    glow.addColorStop(0, 'rgba(255,140,30,0.34)');
    glow.addColorStop(0.6, 'rgba(255,90,20,0.13)');
    glow.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(CX, fg.baseY - fg.height * 0.4, fg.halfW * 1.22, fg.height * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Charred strip the fire has already eaten, with ember cracks.
  poly(ctx, [
    [CX - fg.halfW * 1.08, fg.baseY + 26], [CX + fg.halfW * 1.08, fg.baseY + 26],
    [CX + fg.halfW * 0.94, fg.baseY - 8], [CX - fg.halfW * 0.94, fg.baseY - 8],
  ], '#241a14');
  const cr = seededRandom(555);
  ctx.fillStyle = 'rgba(255,110,30,0.85)';
  for (let i = 0; i < 26; i++) {
    const x = CX + (cr() * 2 - 1) * fg.halfW;
    const y = fg.baseY - 4 + cr() * 24;
    ctx.fillRect(x, y, 3 + cr() * 7, 2);
  }
  // Smoke columns drifting with the wind (the drop-aim tell).
  for (let f = 0; f < 3; f++) {
    const front = state.fronts[f];
    if (front.intensity <= 2) continue;
    const cx = CX + front.lane * fg.halfW;
    for (let i = 0; i < 7; i++) {
      const rise = ((t * 0.14 + i / 7 + f * 0.23) % 1);
      const x = cx + state.wind * rise * 190 + Math.sin(rise * 6 + f) * 16;
      const y = fg.baseY - fg.height * (0.55 + rise * 1.15);
      const r = (13 + rise * 34) * (0.6 + front.intensity / 130);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(52,46,48,${0.14 * (1 - rise)})`;
      ctx.fill();
    }
  }
  // Flame tongues per front: dark red back, orange mid, yellow core,
  // each flickering on its own phase and leaning with the wind.
  const layers = [
    { col: '#c22e12', hMul: 1.0, wMul: 1.15 },
    { col: '#f06414', hMul: 0.78, wMul: 0.95 },
    { col: '#ffa51f', hMul: 0.56, wMul: 0.75 },
    { col: '#ffe066', hMul: 0.36, wMul: 0.5 },
  ];
  for (const layer of layers) {
    for (let f = 0; f < 3; f++) {
      const front = state.fronts[f];
      if (front.intensity <= 2) continue;
      const cx = CX + front.lane * fg.halfW;
      const width = fg.halfW * 0.66;
      const baseH = fg.height * (0.35 + 0.75 * (front.intensity / 100)) * layer.hMul;
      const n = 19;
      for (let i = 0; i < n; i++) {
        const seed = FLAME_SEEDS[(f * 13 + i) % FLAME_SEEDS.length];
        const fx = cx - width / 2 + (i / (n - 1)) * width + (seed - 0.5) * 14;
        const edge = 1 - Math.abs(i / (n - 1) - 0.5) * 0.9;
        const flick = 0.82 + 0.3 * Math.sin(t * 8.5 + seed * 40 + i * 1.7)
          + 0.1 * Math.sin(t * 17 + seed * 90);
        const h = baseH * edge * flick * (0.7 + seed * 0.55);
        const w = (width / n) * 1.5 * layer.wMul;
        flameTongue(ctx, fx, fg.baseY + 6, w, h, state.wind * h * 0.22, layer.col);
      }
    }
  }
  // Target ring over the hottest front: the drop decision, drawn ahead.
  if (total > 0) {
    let hot = state.fronts[0];
    for (const f of state.fronts) if (f.intensity > hot.intensity) hot = f;
    const rx = CX + hot.lane * fg.halfW;
    const ry = fg.baseY - fg.height * 0.52;
    const pulse = 1 + 0.05 * Math.sin(t * 4.2);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(pulse, pulse * 0.62);
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,220,110,0.98)';
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -t * 46;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,150,60,0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
  // Embers riding the updraft.
  if (total > 0) {
    for (const e of EMBERS) {
      const rise = ((t * 0.22 * e.sp + e.off) % 1);
      const x = CX + e.x * fg.halfW * 0.92 + state.wind * rise * 150 + Math.sin(rise * 9 + e.off * 20) * 12;
      const y = fg.baseY - rise * fg.height * 1.5;
      ctx.globalAlpha = 0.9 * (1 - rise);
      ctx.fillStyle = rise < 0.4 ? '#ffd34d' : '#ff7a26';
      ctx.beginPath();
      ctx.arc(x, y, 2.6 - rise * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Steam where water has already won.
  if (state.steam > 0) {
    for (let i = 0; i < 16; i++) {
      const seed = FLAME_SEEDS[i * 3 % FLAME_SEEDS.length];
      const rise = ((t * 0.18 + seed) % 1);
      const x = CX + (seed * 2 - 1) * fg.halfW * 0.8 + state.wind * rise * 60;
      const y = fg.baseY - rise * fg.height * 0.9;
      ctx.beginPath();
      ctx.arc(x, y, 12 + rise * 24, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245,252,255,${0.26 * state.steam * (1 - rise)})`;
      ctx.fill();
    }
  }
}

export function drawWorld(ctx, state) {
  const pal = PALETTES[state.palette];
  drawSky(ctx, state, pal);
  drawGround(ctx, state, pal);
  drawFire(ctx, state, pal);
  drawProps(ctx, state, pal);
  // Village on the right bank, in front of the fire line it fears.
  const positions = housePositions(state);
  for (const pos of positions) drawHouse(ctx, state, pal, pos);
  // Depth haze so the far valley melts into the sky.
  const hz = ctx.createLinearGradient(0, HORIZON - 30, 0, HORIZON + 130);
  hz.addColorStop(0, `${pal.haze}0.22)`);
  hz.addColorStop(1, `${pal.haze}0)`);
  ctx.fillStyle = hz;
  ctx.fillRect(0, HORIZON - 30, VIEW_W, 160);
  drawAtmosphere(ctx, state);
}

function drawAtmosphere(ctx, state) {
  const t = state.time;
  // Drifting dust/ember motes in the sunset air, two depths.
  const r = seededRandom(424);
  for (let i = 0; i < 70; i++) {
    const depth = r();
    const x = ((r() * 1400 + t * (14 + depth * 46) * (1 + Math.abs(state.wind))) % 1400) - 60;
    const y = 60 + r() * 560 + Math.sin(t * (0.7 + depth) + i * 1.9) * 12;
    ctx.globalAlpha = 0.10 + depth * 0.4;
    ctx.fillStyle = depth > 0.72 ? '#ffd9a0' : '#ffe9c8';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + depth * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Foreground silhouettes rushing past the bottom corners (fast parallax).
  const phase = (state.scroll * 0.0016) % 1;
  ctx.fillStyle = 'rgba(16,26,24,0.92)';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const f = (i / 4 + phase) % 1;
      const x = side < 0 ? -30 + f * 190 : VIEW_W + 30 - f * 190;
      const h = 90 + f * 190;
      const w = 46 + f * 80;
      poly(ctx, [[x - w / 2, VIEW_H], [x + w / 2, VIEW_H], [x, VIEW_H - h]], 'rgba(16,26,24,0.92)');
      poly(ctx, [[x - w * 0.36, VIEW_H - h * 0.42], [x + w * 0.36, VIEW_H - h * 0.42], [x, VIEW_H - h * 1.14]], 'rgba(16,26,24,0.92)');
    }
  }
  // Vignette to seat the eye on the subject.
  const vg = ctx.createRadialGradient(CX, 380, 340, CX, 380, 860);
  vg.addColorStop(0, 'rgba(20,10,30,0)');
  vg.addColorStop(1, 'rgba(20,10,30,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
