// Cockpit HUD: top mission bar with fire countdown, left sortie checklist,
// right airframe + decision panel, bottom instrument strip with lit dials.
// Panels hug the edges; the plane and the fire stay centre-frame.
import { VIEW_W, VIEW_H, AMBER, WARN, WATER, clamp, SORTIE_MAX } from './config.js';

function text(ctx, str, x, y, size, colour, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(14,16,28,0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,32,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function phasePrompt(state) {
  if (state.bannerT > 0) return { str: state.banner, colour: state.bannerColour };
  if (state.refitPending) return { str: 'REFIT — PRESS 1 · 2 · 3', colour: '#7ee787' };
  if (state.turnT > 0) return { str: 'TURNING BACK TO THE LAKE', colour: WATER };
  if (state.curtain) return { str: 'DROP AWAY!', colour: WATER };
  if (state.overLake && state.alt > 15 && state.tank < 95) return { str: 'DESCEND TO SKIM', colour: AMBER };
  if (state.skimming && state.tank < 95) return { str: 'SKIM TO FILL', colour: WATER };
  if (state.tank >= 95 && state.overLake) return { str: 'TANK FULL — CLIMB!', colour: '#7ee787' };
  if (state.tank > 8 && state.approach > 0.42) return { str: 'SPACE / CLICK — DROP!', colour: AMBER };
  if (state.tank > 8) return { str: 'CLIMB → LINE UP THE FRONT', colour: '#ffd34d' };
  return { str: 'SKIM TO FILL → CLIMB → DROP', colour: WATER };
}

function fireEta(state) {
  // Seconds until the hottest front starts eating roofs, from its growth.
  const hot = Math.max(...state.fronts.map((f) => (f.active ? f.intensity : 0)));
  if (hot <= 0) return null;
  const growth = 0.5 + state.elapsed / 240;
  return Math.max(0, (100 - hot) / growth);
}

function dial(ctx, x, y, r, frac, label, value, colour) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#10141f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,120,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
    ctx.lineTo(x + Math.cos(a) * (r - 1), y + Math.sin(a) * (r - 1));
    ctx.strokeStyle = 'rgba(230,220,200,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#e8dcc0';
  ctx.fill();
  text(ctx, label, x, y + r + 9, 10.5, '#c9b896', 'center', 700);
  text(ctx, value, x, y + r * 0.52, 13, '#ffffff', 'center');
}

export function drawHud(ctx, state) {
  // --- Top mission bar ---
  panelBox(ctx, 0, -12, VIEW_W, 66);
  text(ctx, 'SCOOPFIRE', 22, 16, 27, '#ffc21f', 'left', 900);
  text(ctx, `SORTIE ${Math.min(state.sortie, SORTIE_MAX)}/${SORTIE_MAX} · LAST LIGHT`, 22, 41, 12.5, '#e8c9a0', 'left', 700);
  const eta = fireEta(state);
  text(ctx, 'FIRE REACHES THE ROOFS IN', VIEW_W / 2, 13, 12, '#ffb59a', 'center', 700);
  const etaStr = eta === null ? '— : —' : `${Math.floor(eta / 60)}:${String(Math.floor(eta % 60)).padStart(2, '0')}`;
  const urgent = eta !== null && eta < 75;
  const pulse = urgent ? 0.75 + 0.25 * Math.sin(state.time * 7) : 1;
  ctx.globalAlpha = pulse;
  text(ctx, etaStr, VIEW_W / 2, 38, 30, urgent ? WARN : '#ff8a3c', 'center', 900);
  ctx.globalAlpha = 1;
  text(ctx, `SAVED ${state.saved}/6`, VIEW_W - 22, 16, 22, '#ffd34d', 'right', 900);
  text(ctx, `SCORE ${Math.round(state.scoreDisp)} · BEST ${state.best}`, VIEW_W - 22, 41, 13, '#e8c9a0', 'right', 700);

  // --- Left checklist panel ---
  panelBox(ctx, 14, 66, 204, 232);
  text(ctx, `FRONT ${Math.min(state.frontsOut + 1, 3)}/3 · GOALS`, 26, 84, 13, AMBER, 'left', 900);
  const goals = [
    ['Skim a full tank', state.skimmed >= 58],
    ['Drop on a front', state.hits >= 1],
    ['Front 1 out — 2 roofs', state.frontsOut >= 1],
    ['Beat the wind shift', state.frontsOut >= 2],
    ['Firewall down', state.frontsOut >= 3],
    ['All 6 houses saved', state.saved >= 6],
  ];
  goals.forEach(([label, done], i) => {
    const y = 106 + i * 24;
    ctx.strokeStyle = done ? '#7ee787' : 'rgba(230,220,200,0.6)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(26, y - 8, 15, 15);
    if (done) {
      ctx.beginPath();
      ctx.moveTo(28.5, y);
      ctx.lineTo(33, y + 5);
      ctx.lineTo(40, y - 6);
      ctx.strokeStyle = '#7ee787';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    text(ctx, label, 50, y, 14.5, done ? '#bfe8c8' : '#f0e6d2', 'left', done ? 700 : 600);
  });
  // Mini chart: lake, fire line, village, plane dot.
  ctx.fillStyle = '#0d2c3a';
  ctx.beginPath();
  ctx.roundRect(26, 252, 180, 38, 6);
  ctx.fill();
  ctx.fillStyle = '#12808f';
  ctx.fillRect(34, 266, 74, 10);
  ctx.fillStyle = '#ff7a26';
  ctx.fillRect(150, 260, 8, 22);
  ctx.fillStyle = '#ffd34d';
  for (let i = 0; i < 6; i++) ctx.fillRect(166 + (i % 3) * 12, 260 + Math.floor(i / 3) * 13, 8, 8);
  const dotX = 34 + state.approach * 128;
  ctx.beginPath();
  ctx.arc(dotX, 271 + state.px * 8, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  text(ctx, 'VALLEY CHART', 26, 244, 10.5, '#c9b896', 'left', 700);

  // --- Right airframe + decision panel ---
  panelBox(ctx, VIEW_W - 218, 66, 204, 232);
  text(ctx, 'AIRFRAME', VIEW_W - 206, 84, 13, AMBER, 'left', 900);
  text(ctx, `${Math.round((state.hull / 3) * 100)}%`, VIEW_W - 26, 84, 16, state.hull > 1 ? '#7ee787' : WARN, 'right', 900);
  // Mini top-view bomber diagram, tank shading = fill.
  const dx = VIEW_W - 116, dy = 128;
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = '#ffc21f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-52, -8, 104, 13);
  ctx.fillRect(-24, 24, 48, 8);
  ctx.fillStyle = `rgba(79,210,242,${0.25 + 0.7 * (state.tankDisp / 100)})`;
  ctx.beginPath();
  ctx.ellipse(0, 6, 8, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d92b1f';
  ctx.fillRect(-52, -8, 12, 13);
  ctx.fillRect(40, -8, 12, 13);
  ctx.restore();
  const windArrow = state.wind > 0.12 ? '→' : state.wind < -0.12 ? '←' : '·';
  const rows = [
    ['TANK', `${Math.round(state.tankDisp)}%`, WATER],
    ['WIND', `${windArrow} ${Math.round(Math.abs(state.wind) * 22)} kt`, '#f0e6d2'],
    ['REFITS', `${state.refitsUsed}/2 used`, '#f0e6d2'],
  ];
  rows.forEach(([k, v, col], i) => {
    text(ctx, k, VIEW_W - 206, 172 + i * 22, 13, '#c9b896', 'left', 700);
    text(ctx, v, VIEW_W - 26, 172 + i * 22, 14.5, col, 'right', 800);
  });
  // Decision block: the choice the pilot is making right now.
  ctx.fillStyle = 'rgba(255,176,32,0.14)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W - 206, 240, 180, 36, 6);
  ctx.fill();
  const decision = state.refitPending
    ? ['1 BIG TANK', '2 FAST SCOOP · 3 REPAIR']
    : state.skimming
      ? ['DECISION: HOLD THE SKIM', 'drag = hull damage']
      : state.tank > 60
        ? ['DECISION: DROP LOW', 'tight spread, aim upwind']
        : ['DECISION: FILL FIRST', 'empty drops save no one'];
  text(ctx, decision[0], VIEW_W - 116, 252, 13, '#ffd34d', 'center', 900);
  text(ctx, decision[1], VIEW_W - 116, 268, 11.5, '#e8c9a0', 'center', 600);

  // --- Bottom instrument strip ---
  const y = VIEW_H - 92;
  panelBox(ctx, 0, y, VIEW_W, 104);
  // Tank bar with lerped fill + slosh highlight.
  text(ctx, 'TANK', 24, y + 22, 17, '#ffffff');
  const barX = 92, barW = 230;
  ctx.fillStyle = '#1c2438';
  ctx.beginPath(); ctx.roundRect(barX, y + 10, barW, 24, 5); ctx.fill();
  const fill = clamp(state.tankDisp / 100, 0, 1);
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, '#1e9fd8');
  grad.addColorStop(1, '#6fe3ff');
  ctx.fillStyle = grad;
  if (fill > 0.01) {
    ctx.beginPath(); ctx.roundRect(barX, y + 10, barW * fill, 24, 5); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(barX, y + 10, barW, 24, 5); ctx.stroke();
  text(ctx, `${Math.round(state.tankDisp)}%`, barX + barW + 12, y + 23, 19, WATER);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(34 + i * 24, y + 54, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = i < state.hull ? '#7ee787' : '#3a4a52';
    ctx.fill();
  }
  text(ctx, 'HULL', 92, y + 54, 12.5, '#c9b896', 'left', 700);
  text(ctx, `CAREER ${state.careerHouses} ROOFS · ${state.careerDrops} DROPS`, 24, y + 78, 12, '#9fb6c0', 'left', 700);

  // Phase prompt centre — the decision in words, popping on change.
  const prompt = phasePrompt(state);
  const promptSize = prompt.str.length > 34 ? 19 : prompt.str.length > 26 ? 22 : 26;
  text(ctx, prompt.str, VIEW_W / 2, y + 26, promptSize, prompt.colour, 'center', 900);
  text(ctx, `ALT ${Math.round(state.alt)}m · ${Math.round(state.speedKt)}kt · HDG ${String(Math.round(state.heading)).padStart(3, '0')}° · BANK ${Math.round(state.bank)}°`,
    VIEW_W / 2, y + 54, 14.5, '#e8dcc0', 'center', 700);
  text(ctx, state.radio || '', VIEW_W / 2, y + 78, 13, '#a8d8b8', 'center', 600);

  // Lit dials right: speed, altitude, tank.
  dial(ctx, VIEW_W - 252, y + 40, 30, clamp(state.speedKt / 220, 0, 1), 'SPEED KT', `${Math.round(state.speedKt)}`, '#ffd34d');
  dial(ctx, VIEW_W - 162, y + 40, 30, clamp(state.alt / 90, 0, 1), 'ALT M', `${Math.round(state.alt)}`, WATER);
  dial(ctx, VIEW_W - 72, y + 40, 30, clamp(state.tankDisp / 100, 0, 1), 'TANK %', `${Math.round(state.tankDisp)}`, '#6fe3ff');

  // Drop-aim chevron on the fire line.
  if (state.mode === 'play' && state.tank > 8 && state.approach > 0.58 && !state.curtain) {
    const aimX = VIEW_W / 2 + (state.px + state.wind * 0.34) * 430;
    const aimY = 368 + Math.pow(state.approach, 1.25) * 184 - 16;
    ctx.beginPath();
    ctx.moveTo(aimX - 17, aimY - 20);
    ctx.lineTo(aimX + 17, aimY - 20);
    ctx.lineTo(aimX, aimY + 2);
    ctx.closePath();
    ctx.fillStyle = WATER;
    ctx.fill();
    ctx.strokeStyle = '#0a2432';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function panel(ctx, w, h) {
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 30;
  ctx.fillStyle = 'rgba(10,12,26,0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,32,0.75)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  return { x, y, w, h };
}

export function drawTitle(ctx, state) {
  const { x, y, w } = panel(ctx, 820, 452);
  text(ctx, 'SCOOPFIRE', VIEW_W / 2, y + 66, 82, '#ffc21f', 'center', 900);
  text(ctx, '9 sorties · 3 fronts · 2 refits · 6 houses', VIEW_W / 2, y + 118, 26, '#ffd34d', 'center');
  text(ctx, 'Skim the lake at last light, climb heavy, and drown', VIEW_W / 2, y + 158, 20, '#f0e6d2', 'center', 600);
  text(ctx, 'the fire front before it eats the village. Wind drifts', VIEW_W / 2, y + 186, 20, '#f0e6d2', 'center', 600);
  text(ctx, 'every drop — aim upwind, choose which front dies first.', VIEW_W / 2, y + 214, 20, '#f0e6d2', 'center', 600);
  const lines = [
    ['← → / A D or mouse', 'bank and line up'],
    ['↑ ↓ / W S', 'climb / descend to the skim band'],
    ['SPACE or click', 'drop the tank'],
    ['1 · 2 · 3', 'choose a refit between fronts'],
    ['SHIFT · P · H · M · R', 'boost · pause · help · mute · restart'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, x + 90, y + 262 + i * 33, 19, WATER, 'left');
    text(ctx, v, x + w - 90, y + 262 + i * 33, 19, '#f0e6d2', 'right', 600);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER or CLICK — TAKE OFF', VIEW_W / 2, y + 446, 24, '#7ee787', 'center');
  ctx.globalAlpha = 1;
  if (state.best > 0) text(ctx, `BEST ${state.best} · CAREER ${state.careerHouses} ROOFS SAVED`, VIEW_W / 2, y + 474, 15, '#c9b896', 'center', 700);
}

export function drawPauseHelp(ctx, state) {
  const { y } = panel(ctx, 740, state.mode === 'help' ? 500 : 300);
  text(ctx, state.mode === 'help' ? 'HOW TO FLY' : 'PAUSED', VIEW_W / 2, y + 54, 44, '#ffc21f', 'center', 900);
  const lines = state.mode === 'help' ? [
    'SKIM: hold 3–15 m over the lake to fill the tank.',
    'Too high and the scoop misses; too low and the floats',
    'drag — hull damage. A full tank climbs heavy and slow.',
    '',
    'DROP: SPACE / click over a fire front. Lower = tighter',
    'spread. Wind pushes the curtain sideways — watch the',
    'smoke lean, the target ring, and the blue aim chevron.',
    '',
    'Nine sorties before last light. Put out a front to save',
    'its two houses and earn a refit: 1 big tank, 2 fast',
    'scoop, 3 repair + firebreak. Save all 6 to win big.',
  ] : [
    'The fire waits for no one. (Well, it does right now.)',
    '',
    'P / H — back to flying      R — restart      M — mute',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, y + 112 + i * 31, 20, '#f0e6d2', 'center', 600);
  });
}

export function drawEnd(ctx, state) {
  const won = state.mode === 'win';
  const { y } = panel(ctx, 760, 480);
  text(ctx, won ? 'VILLAGE SAVED' : 'THE FIRE WON', VIEW_W / 2, y + 62, 56,
    won ? '#7ee787' : WARN, 'center', 900);
  text(ctx, state.rating, VIEW_W / 2, y + 112, 25, '#ffd34d', 'center');
  const rows = [
    ['Houses saved', `${state.saved} / 6`],
    ['Houses standing', `${state.houses.filter((h) => h.state !== 'lost').length} / 6`],
    ['Sorties flown', `${Math.min(state.sortie, SORTIE_MAX)} / ${SORTIE_MAX}`],
    ['Drops / direct hits', `${state.drops} / ${state.hits}`],
    ['Refits used', `${state.refitsUsed} / 2`],
    ['Tank skimmed', `${Math.round(state.skimmed)}%`],
    ['Score', `${state.score}`],
    ['Best', `${state.best}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, VIEW_W / 2 - 220, y + 162 + i * 33, 21, '#e8dcc0', 'left', 600);
    text(ctx, v, VIEW_W / 2 + 220, y + 162 + i * 33, 21, '#ffffff', 'right');
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER — FLY AGAIN', VIEW_W / 2, y + 452, 24, '#7ee787', 'center');
  ctx.globalAlpha = 1;
}
