// HUD: one flat strip along the bottom — tank bar, phase prompt, village
// counter, small instruments. Title / pause / help / debrief overlays
// keep the world visible behind them; nothing covers the plane in play.
import { VIEW_W, VIEW_H, AMBER, WARN, WATER, clamp } from './config.js';

const STRIP_H = 62;

function text(ctx, str, x, y, size, colour, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function phasePrompt(state) {
  if (state.bannerT > 0) return { str: state.banner, colour: state.bannerColour };
  if (state.turnT > 0) return { str: 'TURNING BACK TO THE LAKE', colour: WATER };
  if (state.curtain) return { str: 'DROP AWAY!', colour: WATER };
  if (state.overLake && state.alt > 15 && state.tank < 95) return { str: 'DESCEND TO SKIM', colour: AMBER };
  if (state.skimming && state.tank < 95) return { str: 'SKIM TO FILL', colour: WATER };
  if (state.tank >= 95 && state.overLake) return { str: 'TANK FULL — CLIMB!', colour: '#7ee787' };
  if (state.tank > 8 && state.approach > 0.42) return { str: 'SPACE / CLICK — DROP!', colour: AMBER };
  if (state.tank > 8) return { str: 'CLIMB → LINE UP THE FRONT', colour: '#ffd34d' };
  return { str: 'SKIM TO FILL → CLIMB → DROP', colour: WATER };
}

export function drawHud(ctx, state) {
  const y = VIEW_H - STRIP_H;
  ctx.fillStyle = 'rgba(10,24,32,0.92)';
  ctx.fillRect(0, y, VIEW_W, STRIP_H);
  ctx.fillStyle = 'rgba(255,194,31,0.85)';
  ctx.fillRect(0, y, VIEW_W, 3);

  // Tank bar, left.
  text(ctx, 'TANK', 26, y + 24, 25, '#ffffff');
  const barX = 118;
  const barW = 270;
  ctx.fillStyle = '#1c3644';
  ctx.fillRect(barX, y + 12, barW, 24);
  const fill = clamp(state.tank / 100, 0, 1);
  const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  grad.addColorStop(0, '#1e9fd8');
  grad.addColorStop(1, '#6fe3ff');
  ctx.fillStyle = grad;
  ctx.fillRect(barX, y + 12, barW * fill, 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, y + 12, barW, 24);
  text(ctx, `${Math.round(state.tank)}%`, barX + barW + 14, y + 25, 25, WATER);
  // Hull pips under the tank label.
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(36 + i * 26, y + 49, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < state.hull ? '#7ee787' : '#3a4a52';
    ctx.fill();
  }
  text(ctx, 'HULL', 118, y + 49, 14, '#9fb6c0');

  // Phase prompt, centre — the decision, in words.
  const prompt = phasePrompt(state);
  const promptSize = prompt.str.length > 34 ? 20 : prompt.str.length > 26 ? 23 : 27;
  text(ctx, prompt.str, VIEW_W / 2 + 55, y + 25, promptSize, prompt.colour, 'center');
  const windArrow = state.wind > 0.12 ? '→' : state.wind < -0.12 ? '←' : '·';
  const windKt = Math.round(Math.abs(state.wind) * 22);
  text(ctx, `WIND ${windArrow} ${windKt}kt   ALT ${Math.round(state.alt)}m   ${Math.round(state.speedKt)}kt   HDG ${String(Math.round(state.heading)).padStart(3, '0')}°`,
    VIEW_W / 2 + 55, y + 50, 15, '#c8dde6', 'center', 700);

  // Village counter + score, right.
  text(ctx, `VILLAGE  ${state.saved}/6 SAVED`, VIEW_W - 26, y + 24, 25, '#ffd34d', 'right');
  const standing = state.houses.filter((h) => h.state !== 'lost').length;
  text(ctx, `${standing} standing · SCORE ${state.score}`, VIEW_W - 26, y + 50, 15, '#c8dde6', 'right', 700);

  // Drop-aim chevron on the fire line: where the water will land,
  // wind drift included. Only when a drop is actually on.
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
  ctx.fillStyle = 'rgba(8,22,30,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,194,31,0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  return { x, y, w, h };
}

export function drawTitle(ctx, state) {
  const { x, y, w } = panel(ctx, 780, 430);
  text(ctx, 'SCOOPFIRE', VIEW_W / 2, y + 72, 84, '#ffc21f', 'center', 900);
  text(ctx, 'Skim the lake. Drown the fire. Save 6 houses.', VIEW_W / 2, y + 128, 27, '#ffffff', 'center');
  text(ctx, 'Fill your tank low over the water, climb heavy, and drop', VIEW_W / 2, y + 172, 20, '#c8dde6', 'center', 600);
  text(ctx, 'on the fire front before it eats the village. Wind drifts', VIEW_W / 2, y + 200, 20, '#c8dde6', 'center', 600);
  text(ctx, 'every drop — aim upwind, choose which front to save first.', VIEW_W / 2, y + 228, 20, '#c8dde6', 'center', 600);
  const lines = [
    ['← → / A D or mouse', 'bank and line up'],
    ['↑ ↓ / W S', 'climb / descend to the skim band'],
    ['SPACE or click', 'drop the tank'],
    ['SHIFT', 'boost      P pause · H help · M mute · R restart'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, x + 90, y + 282 + i * 34, 19, WATER, 'left');
    text(ctx, v, x + w - 90, y + 282 + i * 34, 19, '#e8f2f6', 'right', 600);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER or CLICK — TAKE OFF', VIEW_W / 2, y + 430 - 6, 24, '#7ee787', 'center');
  ctx.globalAlpha = 1;
  if (state.best > 0) text(ctx, `BEST ${state.best}`, VIEW_W / 2, y + 452, 16, '#9fb6c0', 'center', 700);
}

export function drawPauseHelp(ctx, state) {
  const { y } = panel(ctx, 720, state.mode === 'help' ? 470 : 300);
  text(ctx, state.mode === 'help' ? 'HOW TO FLY' : 'PAUSED', VIEW_W / 2, y + 58, 44, '#ffc21f', 'center', 900);
  const lines = state.mode === 'help' ? [
    'SKIM: hold 3–15 m over the lake to fill the tank.',
    'Too high and the scoop misses; too low and the floats',
    'drag — hull damage. A full tank climbs heavy and slow.',
    '',
    'DROP: SPACE / click over a fire front. Lower = tighter',
    'spread. Wind pushes the curtain sideways — watch the',
    'smoke drift and the blue aim chevron, aim upwind.',
    '',
    'Fire spreads toward the houses between passes. Put out',
    'a front to save its two houses. Save all 6 to win big.',
  ] : [
    'The fire waits for no one. (Well, it does right now.)',
    '',
    'P / H — back to flying      R — restart      M — mute',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, y + 118 + i * 31, 20, '#e8f2f6', 'center', 600);
  });
}

export function drawEnd(ctx, state) {
  const won = state.mode === 'win';
  const { y } = panel(ctx, 760, 460);
  text(ctx, won ? 'VILLAGE SAVED' : 'THE FIRE WON', VIEW_W / 2, y + 66, 58,
    won ? '#7ee787' : WARN, 'center', 900);
  text(ctx, state.rating, VIEW_W / 2, y + 118, 25, '#ffd34d', 'center');
  const rows = [
    ['Houses saved', `${state.saved} / 6`],
    ['Houses standing', `${state.houses.filter((h) => h.state !== 'lost').length} / 6`],
    ['Drops made', `${state.drops}`],
    ['Direct hits', `${state.hits}`],
    ['Tank skimmed', `${Math.round(state.skimmed)}%`],
    ['Score', `${state.score}`],
    ['Best', `${state.best}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, VIEW_W / 2 - 210, y + 172 + i * 34, 21, '#c8dde6', 'left', 600);
    text(ctx, v, VIEW_W / 2 + 210, y + 172 + i * 34, 21, '#ffffff', 'right');
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER — FLY AGAIN', VIEW_W / 2, y + 428, 24, '#7ee787', 'center');
  ctx.globalAlpha = 1;
}
