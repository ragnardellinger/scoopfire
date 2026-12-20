// The water-bomber, rear chase view, dead centre: wide wing root, small
// canopy, twin red floats, prop discs on the wing. Skimming throws two
// short spray arcs off the floats; a drop hangs a water curtain ahead
// of the plane, never over it.
import { VIEW_W, clamp, deg, seededRandom } from './config.js';
import { fireGeometry } from './world.js';

export function planePos(state) {
  return {
    x: VIEW_W / 2 + state.px * 190,
    y: clamp(486 - state.alt * 2.05, 292, 492),
  };
}

const YELLOW = '#ffc21f';
const YELLOW_DARK = '#e09a10';
const RED = '#d92b1f';
const INK = '#12262e';

export function drawPlaneShadow(ctx, state) {
  const p = planePos(state);
  const drop = clamp(1 - state.alt / 110, 0.25, 1);
  ctx.beginPath();
  ctx.ellipse(p.x, Math.min(688, p.y + 150 + state.alt * 0.9), 210 * drop, 20 * drop, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(6,40,54,${0.34 * drop})`;
  ctx.fill();
}

function sprayArc(ctx, state, x, y, side) {
  const t = state.time;
  const reach = 175;
  const dropY = 96;
  // Short bright arc off the float, ending well short of any buoy line.
  ctx.lineCap = 'round';
  for (const [width, alpha] of [[13, 0.35], [7, 0.75], [3, 0.95]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + side * reach * 0.55, y - 26, x + side * reach, y + dropY);
    ctx.strokeStyle = `rgba(235,250,255,${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // Droplets peeling off the arc.
  const r = seededRandom(4242);
  ctx.fillStyle = 'rgba(240,252,255,0.9)';
  for (let i = 0; i < 52; i++) {
    const f = (r() + t * 0.9) % 1;
    const qx = x + side * reach * (2 * f * 0.55 * (1 - f) + f * f);
    const qy = y + 2 * f * (1 - f) * -26 + f * f * dropY + r() * 14 - 4;
    ctx.beginPath();
    ctx.arc(qx, qy, 1.6 + r() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Foam burst where the float kisses the lake.
  ctx.beginPath();
  ctx.ellipse(x + side * 12, y + 44, 58, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240,252,255,0.75)';
  ctx.fill();
}

export function drawCurtain(ctx, state) {
  const c = state.curtain;
  if (!c) return;
  const p = planePos(state);
  const fg = fireGeometry(state);
  const fall = clamp(c.t / 0.85, 0, 1);
  const topY = p.y + 46;
  const botY = topY + (fg.baseY + 10 - topY) * (0.25 + 0.75 * fall);
  const topW = 175;
  const botW = 175 + 330 * fall;
  const driftX = state.wind * 120 * fall;
  const cxTop = p.x;
  const cxBot = p.x + driftX + (c.laneX - p.x) * fall * 0.55;
  // Translucent sheet with falling streaks, ahead/below the plane.
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  g.addColorStop(0, 'rgba(110,215,250,0.88)');
  g.addColorStop(1, 'rgba(50,175,235,0.55)');
  ctx.beginPath();
  ctx.moveTo(cxTop - topW / 2, topY);
  ctx.lineTo(cxTop + topW / 2, topY);
  ctx.lineTo(cxBot + botW / 2, botY);
  ctx.lineTo(cxBot - botW / 2, botY);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  const r = seededRandom(909);
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const f = r();
    const sx = cxTop + (f - 0.5) * topW;
    const ex = cxBot + (f - 0.5) * botW;
    const len = 0.35 + r() * 0.6;
    ctx.beginPath();
    ctx.moveTo(sx, topY);
    ctx.lineTo(sx + (ex - sx) * len, topY + (botY - topY) * len);
    ctx.strokeStyle = `rgba(240,252,255,${0.35 + r() * 0.45})`;
    ctx.lineWidth = 2 + r() * 3;
    ctx.stroke();
  }
  // Splash crown where the sheet lands.
  if (fall > 0.55) {
    ctx.beginPath();
    ctx.ellipse(cxBot, botY + 6, botW * 0.4, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(240,252,255,0.55)';
    ctx.fill();
  }
}

export function drawPlane(ctx, state) {
  const p = planePos(state);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(deg(state.bank));
  const bob = Math.sin(state.time * 2.1) * 3 + Math.sin(state.time * 5.3) * 1.2;
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(state.time * 1.7) * 0.012);
  // Squash & stretch: climb stretches, descent/drag squashes, bank widens.
  const stretch = 1 + Math.max(-0.05, Math.min(0.07, state.vy * 0.0022));
  const squash = 1 - (stretch - 1) * 0.7 + Math.abs(state.bank) * 0.0006;
  ctx.scale(squash, stretch);
  // Exhaust puffs + wingtip vortex trails: the machine is working.
  const ex = seededRandom(606);
  for (let i = 0; i < 14; i++) {
    const f = (ex() + state.time * 1.5) % 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * 118 + (ex() - 0.5) * 18, 6 + f * 88, 3 + f * 11, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(70,58,66,${0.20 * (1 - f)})`;
      ctx.fill();
    }
  }
  if (Math.abs(state.bank) > 9 || state.throttle > 0.85) {
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (const [w, a] of [[7, 0.16], [3.5, 0.4]]) {
        ctx.beginPath();
        ctx.moveTo(side * 298, -42);
        ctx.quadraticCurveTo(side * 330, 30, side * 300, 128);
        ctx.strokeStyle = `rgba(255,240,220,${a})`;
        ctx.lineWidth = w;
        ctx.stroke();
      }
    }
  }

  // Spray first so it trails behind the floats.
  if (state.skimming) {
    sprayArc(ctx, state, -96, 58, -1);
    sprayArc(ctx, state, 96, 58, 1);
  }

  // Main wing: long blade, slight dihedral, red tips, dark outline.
  const wing = (side) => {
    ctx.beginPath();
    ctx.moveTo(side * 30, -34);
    ctx.lineTo(side * 292, -58);
    ctx.lineTo(side * 300, -30);
    ctx.lineTo(side * 34, 2);
    ctx.closePath();
    ctx.fillStyle = YELLOW;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
    // Red tip cap.
    ctx.beginPath();
    ctx.moveTo(side * 238, -52);
    ctx.lineTo(side * 292, -58);
    ctx.lineTo(side * 300, -30);
    ctx.lineTo(side * 242, -24);
    ctx.closePath();
    ctx.fillStyle = RED;
    ctx.fill();
    // Aileron line + panel shading.
    ctx.beginPath();
    ctx.moveTo(side * 70, -12);
    ctx.lineTo(side * 292, -38);
    ctx.strokeStyle = 'rgba(18,38,46,0.4)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  };
  wing(-1);
  wing(1);

  // Engine nacelles + blurred prop discs on the wing.
  for (const side of [-1, 1]) {
    const nx = side * 118;
    ctx.beginPath();
    ctx.ellipse(nx, -28, 46, 40, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(230,245,250,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,38,46,0.22)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(nx, -20, 17, 27, 0, 0, Math.PI * 2);
    ctx.fillStyle = YELLOW_DARK;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    // Spinning prop: three blurred blade arcs inside the disc.
    ctx.save();
    ctx.translate(nx, -28);
    ctx.rotate(state.time * 38 + side);
    ctx.strokeStyle = 'rgba(30,24,20,0.5)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      ctx.beginPath();
      ctx.arc(0, 0, 34, b * 2.09, b * 2.09 + 1.15);
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(nx, -26, 7, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
  }

  // Fuselage from behind: wide at the wing root, tapering to the tail,
  // belly tank doors visible under the hull.
  ctx.beginPath();
  ctx.moveTo(-60, -44);
  ctx.quadraticCurveTo(-62, 16, -38, 64);
  ctx.quadraticCurveTo(-18, 90, 0, 90);
  ctx.quadraticCurveTo(18, 90, 38, 64);
  ctx.quadraticCurveTo(62, 16, 60, -44);
  ctx.quadraticCurveTo(44, -72, 0, -72);
  ctx.quadraticCurveTo(-44, -72, -60, -44);
  ctx.closePath();
  const fg2 = ctx.createLinearGradient(-58, 0, 58, 0);
  fg2.addColorStop(0, YELLOW_DARK);
  fg2.addColorStop(0.5, '#ffd34d');
  fg2.addColorStop(1, YELLOW_DARK);
  ctx.fillStyle = fg2;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  // Red cheatline + tank doors (open while dropping).
  ctx.fillStyle = RED;
  ctx.fillRect(-56, 22, 112, 15);
  ctx.fillStyle = '#8a5a10';
  const door = state.curtain ? 16 : 3;
  ctx.fillRect(-30 - door, 58, 28, 24);
  ctx.fillRect(2 + door, 58, 28, 24);
  ctx.strokeStyle = 'rgba(18,38,46,0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-30 - door, 58, 28, 24);
  ctx.strokeRect(2 + door, 58, 28, 24);
  // Panel lines, rivets, sunset rim light down the left flank.
  ctx.strokeStyle = 'rgba(18,38,46,0.4)';
  ctx.lineWidth = 2;
  for (const py of [-26, 2, 46]) {
    ctx.beginPath();
    ctx.moveTo(-54, py);
    ctx.quadraticCurveTo(0, py + 9, 54, py);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(18,38,46,0.5)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.arc(-44 + i * 11, -30, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-44 + i * 11, 50, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-58, -40);
  ctx.quadraticCurveTo(-62, 20, -36, 66);
  ctx.strokeStyle = 'rgba(255,170,90,0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Blinking nav lights on the wingtips.
  const blink = Math.sin(state.time * 6) > 0.35;
  if (blink) {
    for (const [lx, col] of [[-300, '#ff4a3c'], [300, '#51ff7a']]) {
      const lg2 = ctx.createRadialGradient(lx, -44, 1, lx, -44, 22);
      lg2.addColorStop(0, col);
      lg2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg2;
      ctx.beginPath(); ctx.arc(lx, -44, 22, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Small canopy, high and dark — not an egg.
  ctx.beginPath();
  ctx.ellipse(0, -52, 16, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#14304a';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-5, -57, 6, 3.5, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(190,230,250,0.85)';
  ctx.fill();

  // Tail fin + stabilizer at the back.
  ctx.beginPath();
  ctx.moveTo(-20, -62);
  ctx.quadraticCurveTo(-14, -94, 2, -100);
  ctx.quadraticCurveTo(18, -88, 20, -62);
  ctx.closePath();
  ctx.fillStyle = YELLOW;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-13, -84);
  ctx.quadraticCurveTo(-6, -98, 2, -100);
  ctx.quadraticCurveTo(12, -92, 15, -82);
  ctx.closePath();
  ctx.fillStyle = RED;
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 12, 74);
    ctx.lineTo(side * 108, 58);
    ctx.lineTo(side * 112, 76);
    ctx.lineTo(side * 14, 90);
    ctx.closePath();
    ctx.fillStyle = YELLOW;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  // Twin red floats on struts — the scoops that kiss the lake.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 34, 44);
    ctx.lineTo(side * 96, 74);
    ctx.moveTo(side * 30, 76);
    ctx.lineTo(side * 96, 82);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 68, 66);
    ctx.lineTo(side * 128, 66);
    ctx.quadraticCurveTo(side * 138, 92, side * 118, 104);
    ctx.lineTo(side * 76, 104);
    ctx.quadraticCurveTo(side * 60, 88, side * 68, 66);
    ctx.closePath();
    ctx.fillStyle = RED;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(side > 0 ? 76 : -124, 72, 48, 7);
  }
  ctx.restore();
}
