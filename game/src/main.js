// SCOOPFIRE — skim the lake, drown the fire, save 6 houses.
// Flight model and state machine: each pass runs lake -> fire line ->
// turn back. Skimming in the altitude band fills the tank, a full tank
// climbs heavy, and the drop drifts with the wind onto one of three
// fire fronts that spread toward six houses between passes.
import {
  VIEW_W, VIEW_H, SKIM_MIN, SKIM_MAX, ALT_MAX, TANK_MAX, HULL_MAX,
  FRONT_LANES, RUN_LENGTH, SORTIE_MAX, clamp, AMBER, WARN, WATER,
} from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld, fireGeometry } from './world.js';
import { drawPlane, drawPlaneShadow, drawCurtain, planePos } from './plane.js';
import { drawHud, drawTitle, drawPauseHelp, drawEnd } from './hud.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function loadBest() {
  try { return Number(localStorage.getItem('scoopfire-best')) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('scoopfire-best', String(v)); } catch { /* private mode */ }
}
function loadCareer() {
  try {
    const c = JSON.parse(localStorage.getItem('scoopfire-career') || '{}');
    return { houses: c.houses || 0, drops: c.drops || 0 };
  } catch { return { houses: 0, drops: 0 }; }
}
function saveCareer() {
  try {
    localStorage.setItem('scoopfire-career',
      JSON.stringify({ houses: state.careerHouses, drops: state.careerDrops }));
  } catch { /* private mode */ }
}

function freshFronts() {
  return FRONT_LANES.map((lane, i) => ({
    lane,
    intensity: i === 1 ? 80 : i === 0 ? 38 : 0,
    active: i !== 2,
    out: false,
  }));
}
function freshHouses() {
  return Array.from({ length: 6 }, (_, i) => ({
    state: 'threatened', health: 100, front: Math.floor(i / 2),
  }));
}

const state = {
  mode: 'title', time: 0, frozen: Boolean(shot), elapsed: 0,
  scroll: 0, runDist: 1180, approach: 0.21, turnT: 0,
  px: 0, bank: 0, alt: 8, vy: 0, throttle: 0.66, speedKt: 118, heading: 42,
  tank: 42, hull: HULL_MAX, skimming: true, overLake: true, dragT: 0,
  fronts: freshFronts(), houses: freshHouses(), saved: 0, frontsOut: 0,
  wind: 0.32, windShifted: false, palette: 'day', steam: 0,
  curtain: null, drops: 0, hits: 0, skimmed: 0, score: 0, best: loadBest(),
  banner: '', bannerT: 0, bannerColour: AMBER, rating: '', shake: 0,
  muted: false, igniteT: 0,
  sortie: 1, refitsUsed: 0, refitPending: false, tankCap: TANK_MAX, scoopRate: 27,
  tankDisp: 42, scoreDisp: 0, particles: [], floaters: [], flash: 0,
  radio: 'TOWER: Scoopfire, valley is yours. Last light in nine sorties.',
  careerHouses: loadCareer().houses, careerDrops: loadCareer().drops,
};

function banner(text, colour = AMBER, seconds = 2.6) {
  state.banner = text;
  state.bannerColour = colour;
  state.bannerT = seconds;
}

function burst(x, y, n, colours, speed = 160, life = 0.9, size = 4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: life * (0.5 + Math.random() * 0.8), maxLife: life,
      size: size * (0.5 + Math.random()), colour: colours[i % colours.length],
    });
  }
}
function floater(x, y, str, colour = '#ffd34d', size = 30) {
  state.floaters.push({ x, y, str, colour, size, t: 0 });
}
function radioSay(msg) { state.radio = msg; }

function startRun() {
  Object.assign(state, {
    mode: 'play', elapsed: 0, scroll: 0, runDist: 1180, approach: 0.21, turnT: 0,
    px: 0, bank: 0, alt: 8, vy: 0, throttle: 0.66, heading: 42,
    tank: 42, hull: HULL_MAX, skimming: true, overLake: true, dragT: 0,
    fronts: freshFronts(), houses: freshHouses(), saved: 0, frontsOut: 0,
    wind: 0.32, windShifted: false, palette: 'day', steam: 0,
    curtain: null, drops: 0, hits: 0, skimmed: 0, score: 0, rating: '', shake: 0, igniteT: 0,
    sortie: 1, refitsUsed: 0, refitPending: false, tankCap: TANK_MAX, scoopRate: 27,
    tankDisp: 42, scoreDisp: 0, particles: [], floaters: [], flash: 0,
    radio: 'TOWER: Scoopfire, valley is yours. Last light in nine sorties.',
  });
  banner('SKIM TO FILL → CLIMB → DROP', WATER, 3.2);
  audio.unlock();
  audio.click();
  announce('Scoopfire started. Skim the lake to fill your tank.');
}

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function endRun(won) {
  state.mode = won ? 'win' : 'loss';
  const standing = state.houses.filter((h) => h.state !== 'lost').length;
  if (won && state.saved === 6) state.rating = 'PERFECT — EVERY ROOF STILL STANDS';
  else if (won && state.saved >= 4) state.rating = 'THE VILLAGE ENDURES';
  else if (won) state.rating = 'ASHES, BUT THE FIRE IS OUT';
  else if (standing > 0) state.rating = 'THE BOMBER WENT DOWN SWINGING';
  else state.rating = 'NOTHING LEFT TO SAVE';
  state.score += state.saved * 250 + (won ? 500 : 0);
  if (state.score > state.best) {
    state.best = state.score;
    saveBest(state.best);
  }
  if (won) audio.win(); else audio.houseLost();
  announce(won ? `Village saved. ${state.saved} of 6 houses saved.` : 'The fire won.');
}

function dropTank() {
  if (state.mode !== 'play' || state.curtain || state.turnT > 0) return;
  if (state.tank < 8) {
    banner('TANK EMPTY — SKIM THE LAKE', WARN, 1.8);
    return;
  }
  const amount = state.tank;
  state.tank = 0;
  state.drops++;
  state.careerDrops++;
  saveCareer();
  state.shake = Math.max(state.shake, 0.35);
  const aimLane = state.px + state.wind * 0.34;
  state.curtain = {
    t: 0, amount, aimLane, alt: state.alt, resolved: false,
    laneX: VIEW_W / 2 + aimLane * 430,
  };
  audio.drop();
}

function resolveDrop() {
  const c = state.curtain;
  if (!c || c.resolved) return;
  c.resolved = true;
  // Nearest live front to where the water actually lands.
  let best = null;
  let bestDist = Infinity;
  for (const front of state.fronts) {
    if (!front.active || front.intensity <= 0) continue;
    const d = Math.abs(c.aimLane - front.lane);
    if (d < bestDist) { bestDist = d; best = front; }
  }
  const radius = 0.4 + c.alt / 260; // higher drop, wider weaker spread
  const accuracy = best ? clamp(1 - bestDist / (radius * 1.7), 0, 1) : 0;
  const damage = c.amount * accuracy * (c.alt < 26 ? 1.02 : 0.82);
  if (best && damage > 10) {
    state.hits++;
    best.intensity = Math.max(0, best.intensity - damage);
    state.score += Math.round(damage * 10);
    state.steam = Math.min(1, state.steam + 0.75);
    state.flash = 0.55;
    state.shake = Math.max(state.shake, 0.8);
    const hitX = VIEW_W / 2 + best.lane * 430;
    burst(hitX, 470, 70, ['#bfefff', '#6fe3ff', '#ffffff', '#ffb35c'], 240, 1.1, 5);
    floater(hitX, 400, `+${Math.round(damage * 10)}`, '#7ee787', 38);
    radioSay(damage > 45 ? 'TOWER: Direct hit! That front is buckling.' : 'TOWER: Splash on target, fire knocked back.');
    audio.splashHit();
    if (best.intensity <= 0 && !best.out) extinguish(best);
    else banner(damage > 45 ? 'DIRECT HIT — FRONT BUCKLING' : 'SPLASH — FIRE KNOCKED BACK', WATER, 2);
  } else {
    banner('MISSED — AIM UPWIND OF THE FRONT', WARN, 2.2);
    floater(VIEW_W / 2 + c.aimLane * 430, 430, 'MISS', WARN, 30);
    radioSay('TOWER: Wide. Watch the smoke lean, aim upwind.');
  }
}

function extinguish(front) {
  front.out = true;
  front.active = false;
  state.frontsOut++;
  let newlySaved = 0;
  for (const house of state.houses) {
    if (house.front === state.fronts.indexOf(front) && house.state !== 'lost') {
      if (house.state !== 'saved') newlySaved++;
      house.state = 'saved';
    }
  }
  state.saved = state.houses.filter((h) => h.state === 'saved').length;
  state.careerHouses += newlySaved;
  saveCareer();
  burst(VIEW_W / 2 + front.lane * 430, 430, 90, ['#7ee787', '#ffd34d', '#bfefff'], 260, 1.3, 5);
  floater(VIEW_W / 2 + front.lane * 430, 360, 'FRONT OUT +500', '#7ee787', 34);
  state.score += 500 + newlySaved * 300;
  state.steam = 1;
  audio.saved();
  if (state.frontsOut >= 3) {
    endRun(true);
    return;
  }
  if (state.refitsUsed < 2) {
    state.refitPending = true;
    radioSay('CREW: Front out. Refit ready — 1 big tank, 2 fast scoop, 3 repair.');
  }
  // Escalation: the next front ignites, wind shifts, light fades.
  const next = state.fronts.find((f) => !f.active && !f.out);
  if (next) {
    state.igniteT = 2.2;
    state.pendingFront = next;
  }
  if (!state.windShifted) {
    state.windShifted = true;
    state.wind = -0.55;
    state.palette = 'dusk';
    banner('FRONT OUT! WIND SHIFT — AIM THE OTHER WAY', AMBER, 3.4);
    audio.alarm();
  } else {
    state.palette = 'night';
    banner('FRONT OUT! FINAL FIREWALL AHEAD', WARN, 3.4);
    audio.alarm();
  }
  announce(`Fire front extinguished. ${state.saved} of 6 houses saved.`);
}

function chooseRefit(n) {
  if (!state.refitPending) return;
  state.refitPending = false;
  state.refitsUsed++;
  if (n === 1) {
    state.tankCap = 140;
    banner('REFIT: BIG TANK 140%', '#7ee787', 2.6);
    radioSay('CREW: Big tank fitted. Heavier climb, bigger drops.');
  } else if (n === 2) {
    state.scoopRate = 44;
    banner('REFIT: FAST SCOOP', '#7ee787', 2.6);
    radioSay('CREW: Fast scoop fitted. Fill in one low pass.');
  } else {
    state.hull = Math.min(3, state.hull + 1);
    for (const h of state.houses) if (h.state !== 'lost') h.health = Math.min(100, h.health + 45);
    banner('REFIT: REPAIR + FIREBREAK', '#7ee787', 2.6);
    radioSay('CREW: Hull patched, firebreak dug around the roofs.');
  }
  audio.saved();
}

function update(dt) {
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.mode !== 'play') {
    state.scroll += dt * 26; // world drifts behind title / debrief
    audio.engine(0, 0, false, 0, 0);
    return;
  }
  state.elapsed += dt;
  state.tankDisp += (state.tank - state.tankDisp) * Math.min(1, dt * 7);
  state.scoreDisp += (state.score - state.scoreDisp) * Math.min(1, dt * 5);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.vx *= (1 - dt * 1.6);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.t += dt; f.y -= dt * 46; }
  state.floaters = state.floaters.filter((f) => f.t < 1.5);
  if (state.skimming && Math.random() < 0.7) {
    const pp = planePos(state);
    burst(pp.x + (Math.random() < 0.5 ? -96 : 96), pp.y + 92, 2, ['#eafcff', '#bfefff'], 90, 0.6, 3.4);
  }
  if (state.steam > 0) state.steam = Math.max(0, state.steam - dt * 0.14);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);

  if (state.igniteT > 0) {
    state.igniteT -= dt;
    if (state.igniteT <= 0 && state.pendingFront) {
      const f = state.pendingFront;
      f.active = true;
      f.intensity = state.frontsOut >= 2 ? 96 : 72;
      state.pendingFront = null;
      banner(state.frontsOut >= 2 ? 'FIREWALL — ONE FRONT, SIX ROOFS' : 'NEW FRONT IGNITED', WARN, 3);
    }
  }

  // --- Flight controls: bank steers, climb fights tank weight. ---
  const heavy = state.tank / state.tankCap;
  let bankTarget = 0;
  if (input.down('a', 'arrowleft')) bankTarget -= 34;
  if (input.down('d', 'arrowright')) bankTarget += 34;
  if (input.mouse.seen && bankTarget === 0) {
    bankTarget = clamp((input.mouse.x / VIEW_W - 0.5) * 64, -34, 34);
  }
  state.bank += (bankTarget - state.bank) * Math.min(1, dt * 5);
  state.px = clamp(state.px + (state.bank / 34) * dt * 0.62, -1.05, 1.05);

  let climb = 0;
  if (input.down('w', 'arrowup')) climb += 1;
  if (input.down('s', 'arrowdown')) climb -= 1;
  if (input.mouse.seen && climb === 0) {
    const targetAlt = clamp(78 - (input.mouse.y / VIEW_H) * 86, 4, ALT_MAX);
    climb = clamp((targetAlt - state.alt) / 26, -1, 1);
  }
  const climbRate = climb > 0 ? 23 * (1 - heavy * 0.42) : 24;
  state.vy += (climb * climbRate - state.vy) * Math.min(1, dt * 3.2);
  state.alt = clamp(state.alt + state.vy * dt, 0, ALT_MAX);

  const boost = input.down('shift');
  state.throttle += ((boost ? 1 : 0.66) - state.throttle) * Math.min(1, dt * 2);
  const drag = state.skimming ? 0.82 : 1;
  const speed = (88 + state.throttle * 52 - heavy * 16) * drag; // m/s along run
  state.speedKt = speed * 1.55;
  state.scroll += speed * dt * 2.6;

  // --- The pass: lake, then fire line, then the turn back. ---
  if (state.turnT > 0) {
    state.turnT -= dt;
    state.bank = 42 * Math.sin((2.2 - state.turnT) / 2.2 * Math.PI);
    state.alt += (26 - state.alt) * dt * 1.4;
    if (state.turnT <= 0) {
      state.sortie++;
      if (state.sortie > SORTIE_MAX) {
        banner('LAST LIGHT — THE VALLEY GOES DARK', WARN, 3);
        endRun(false);
        return;
      }
      radioSay(`TOWER: Sortie ${state.sortie} of ${SORTIE_MAX}. ${SORTIE_MAX - state.sortie + 1} passes of light left.`);
      state.runDist = RUN_LENGTH;
      state.heading = state.heading === 42 ? 222 : 42;
      banner(state.tank > 60 ? 'LINED UP — FRONT AHEAD' : 'BACK OVER THE LAKE — SKIM', WATER, 2.2);
    }
  } else {
    state.runDist -= speed * dt;
    if (state.runDist <= 0) {
      state.turnT = 2.2;
      state.runDist = 0;
    }
  }
  state.approach = clamp(1 - state.runDist / RUN_LENGTH, 0, 1);
  state.overLake = state.approach < 0.5 && state.turnT <= 0;

  // --- Skimming: the altitude band is the risk. ---
  state.skimming = state.overLake && state.alt >= SKIM_MIN && state.alt <= SKIM_MAX;
  if (state.skimming && state.tank < state.tankCap) {
    const gain = Math.min(state.tankCap - state.tank, state.scoopRate * dt);
    state.tank += gain;
    state.skimmed += gain;
    state.score += Math.round(gain * 0.6);
    if (state.tank >= state.tankCap) { banner('TANK FULL — CLIMB!', '#7ee787', 1.8); floater(planePos(state).x, planePos(state).y - 130, 'TANK FULL', '#7ee787', 28); }
  }
  if (state.overLake && state.alt < SKIM_MIN) {
    // Floats dragging: spray, shake, hull pays if you linger.
    state.skimming = true;
    state.shake = Math.min(1, state.shake + dt * 3);
    state.dragT += dt;
    if (state.dragT > 1.15) {
      state.dragT = 0;
      state.hull--;
      audio.scrape();
      banner('FLOATS DRAGGING — HULL DAMAGE', WARN, 2);
      if (state.hull <= 0) { endRun(false); return; }
    }
  } else {
    state.dragT = Math.max(0, state.dragT - dt);
  }

  // --- Water curtain falls, then resolves where it lands. ---
  if (state.curtain) {
    state.curtain.t += dt;
    if (state.curtain.t >= 0.85) resolveDrop();
    if (state.curtain && state.curtain.t > 1.35) state.curtain = null;
  }

  // --- Fire spreads toward the houses between passes. ---
  const growth = 0.5 + state.elapsed / 240;
  for (const front of state.fronts) {
    if (!front.active || front.intensity <= 0) continue;
    front.intensity = Math.min(100, front.intensity + growth * dt);
  }
  for (const house of state.houses) {
    if (house.state === 'saved' || house.state === 'lost') continue;
    const front = state.fronts[house.front];
    house.state = front.active && front.intensity > 52 ? 'threatened' : 'safe';
    if (front.active && front.intensity > 62) {
      house.health -= (front.intensity - 62) * 0.045 * dt;
      if (house.health <= 0) {
        house.state = 'lost';
        audio.houseLost();
        banner('A HOUSE IS GONE', WARN, 2.6);
        announce('A house burned down.');
        if (state.houses.every((h) => h.state === 'lost')) { endRun(false); return; }
      }
    }
  }

  const fireProximity = clamp(state.approach - 0.4, 0, 1)
    * clamp(state.fronts.reduce((a, f) => a + f.intensity, 0) / 160, 0, 1);
  audio.engine(state.throttle, heavy, true, state.skimming ? 1 : 0, fireProximity);
}

const input = createInput(canvas, VIEW_W, VIEW_H, {
  onKey(k) {
    if (k === 'm') {
      state.muted = audio.toggleMute();
      banner(state.muted ? 'MUTED' : 'SOUND ON', WATER, 1.2);
      return;
    }
    if (state.mode === 'title' || state.mode === 'win' || state.mode === 'loss') {
      if (k === 'enter' || k === ' ') startRun();
      return;
    }
    if (k === 'p') {
      state.mode = state.mode === 'pause' ? 'play' : 'pause';
    } else if (k === 'h') {
      state.mode = state.mode === 'help' ? 'play' : 'help';
    } else if (k === 'r') {
      startRun();
    } else if (k === ' ' && state.mode === 'play') {
      dropTank();
    } else if (['1', '2', '3'].includes(k) && state.mode === 'play') {
      chooseRefit(Number(k));
    }
  },
  onPointer() {
    if (state.mode === 'title' || state.mode === 'win' || state.mode === 'loss') startRun();
    else if (state.mode === 'play') dropTank();
  },
  onInteract() { audio.unlock(); },
});

// Deterministic screenshot states: the game's own frozen compositions.
function applyShot(name) {
  state.mode = 'play';
  state.time = 2.35;
  state.frozen = true;
  if (name === 'skim') {
    Object.assign(state, { approach: 0.17, runDist: RUN_LENGTH * 0.83, alt: 8, tank: 68, px: 0, bank: 0, skimming: true, overLake: true, wind: 0.32, palette: 'day', saved: 0, score: 1240 });
    Object.assign(state, { sortie: 3, refitsUsed: 1, tankDisp: 68, scoreDisp: 1240, radio: 'TOWER: Hold the skim, Scoopfire. Front centre is eating the treeline.' });
    state.fronts[0].intensity = 38;
    state.fronts[1].intensity = 82;
    state.fronts[2].intensity = 0;
  } else if (name === 'drop') {
    Object.assign(state, { approach: 0.8, runDist: RUN_LENGTH * 0.2, alt: 50, tank: 0, px: -0.08, bank: -6, skimming: false, overLake: false, wind: 0.32, palette: 'day', saved: 0, score: 2860, steam: 0.35 });
    state.fronts[0].intensity = 30;
    state.fronts[1].intensity = 74;
    Object.assign(state, { sortie: 4, refitsUsed: 1, tankDisp: 0, scoreDisp: 2860, flash: 0.3, radio: 'TOWER: Drop away! Wind is pushing it onto the front.' });
    state.curtain = { t: 0.68, amount: 96, aimLane: 0.03, alt: 50, resolved: false, laneX: VIEW_W / 2 + 14 };
    burst(VIEW_W / 2 + 14, 500, 46, ['#bfefff', '#6fe3ff', '#ffffff'], 210, 1.1, 5);
    floater(VIEW_W / 2 + 14, 408, '+740', '#7ee787', 38);
  } else if (name === 'saved') {
    Object.assign(state, { approach: 0.46, runDist: RUN_LENGTH * 0.54, alt: 42, tank: 18, px: 0.1, bank: 9, skimming: false, overLake: false, wind: -0.3, palette: 'dusk', saved: 4, score: 6420, steam: 1 });
    state.fronts[0].intensity = 0;
    state.fronts[0].out = true;
    state.fronts[1].intensity = 0;
    state.fronts[1].out = true;
    state.fronts[2].intensity = 26;
    state.fronts[2].active = true;
    state.houses.forEach((h, i) => { h.state = i < 4 ? 'saved' : 'safe'; });
    Object.assign(state, { sortie: 7, refitsUsed: 2, tankDisp: 18, scoreDisp: 6420, radio: 'TOWER: Two fronts out. Four roofs still standing. Beautiful flying.' });
    state.banner = 'VILLAGE SAVED — STEAM RISING';
    state.bannerColour = '#7ee787';
    state.bannerT = 9;
  } else if (name === 'night') {
    Object.assign(state, { approach: 0.52, runDist: RUN_LENGTH * 0.48, alt: 27, tank: 86, px: 0.22, bank: 13, skimming: false, overLake: false, wind: -0.58, palette: 'night', saved: 2, score: 5980 });
    state.fronts.forEach((f, i) => { f.active = true; f.intensity = [64, 92, 78][i]; });
    state.houses.forEach((h, i) => { h.state = i < 2 ? 'saved' : 'threatened'; });
    Object.assign(state, { sortie: 8, refitsUsed: 2, tankDisp: 86, scoreDisp: 5980, radio: 'TOWER: Wind shift! Firewall ahead, two sorties of light left.' });
    state.banner = 'WIND SHIFT — AIM LEFT OF THE FRONT';
    state.bannerColour = AMBER;
    state.bannerT = 9;
  } else if (name === 'title') {
    state.mode = 'title';
    Object.assign(state, { approach: 0.17, alt: 8, tank: 68, skimming: true, overLake: true });
  }
}
if (shot) applyShot(shot);

function render() {
  ctx.save();
  if (state.shake > 0 && !state.frozen) {
    ctx.translate((Math.random() - 0.5) * state.shake * 7, (Math.random() - 0.5) * state.shake * 5);
  }
  drawWorld(ctx, state);
  drawPlaneShadow(ctx, state);
  drawCurtain(ctx, state);
  drawPlane(ctx, state);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const scale = 1 + 0.5 * Math.exp(-f.t * 6);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    ctx.font = `900 ${Math.round(f.size * scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,16,28,0.85)';
    ctx.strokeText(f.str, f.x, f.y);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.str, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(190,240,255,${state.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawHud(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'pause' || state.mode === 'help') drawPauseHelp(ctx, state);
  else if (state.mode === 'win' || state.mode === 'loss') drawEnd(ctx, state);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__game = { state, startRun, dropTank, planePos, fireGeometry };
