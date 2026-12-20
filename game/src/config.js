// SCOOPFIRE tuning + palette. One valley, one lake, three fire fronts,
// six houses. Distances are metres along the run; altitude is metres
// above the water, and the skim band is where the tank can fill.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const HORIZON = 302;
export const SKIM_MIN = 3;        // below this the floats drag and hull pays
export const SKIM_MAX = 15;       // above this the scoop misses the water
export const ALT_MAX = 90;
export const TANK_MAX = 100;
export const HULL_MAX = 3;
export const HOUSE_COUNT = 6;
export const SORTIE_MAX = 9;      // passes before last light takes the valley
export const REFIT_COUNT = 2;     // one refit choice after each of the first two fronts
export const FRONT_LANES = [-0.62, 0, 0.62]; // left / centre / right fire front
export const RUN_LENGTH = 1500;   // metres lake-edge to fire line per pass

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (d) => (d * Math.PI) / 180;

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const PALETTES = {
  day: {
    skyTop: '#342a63', skyMid: '#a04a72', skyLow: '#ff9a3c', sun: '#ffe9b0',
    mountFar: '#6e5570', mountNear: '#4a3d55', haze: 'rgba(255,180,130,',
    fieldA: '#5d7038', fieldB: '#7a7a3a', fieldC: '#b3813e', fieldD: '#42552e',
    shore: '#c99a62', lake: '#12808f', lakeDeep: '#0a5568', lakeFoam: '#ffe2b8',
    tree: '#274a2e', treeDark: '#162e20', rock: '#7a6a5e',
    cloud: 'rgba(255,190,170,0.9)', houseWall: '#f7e3c0', houseRoof: '#93301f',
  },
  dusk: {
    skyTop: '#2c3a6e', skyMid: '#8a5a7a', skyLow: '#f29a4a', sun: '#ffd9a0',
    mountFar: '#5a5a7e', mountNear: '#3c4a5e', haze: 'rgba(240,190,160,',
    fieldA: '#3a6e3e', fieldB: '#557f42', fieldC: '#9a8a4a', fieldD: '#2e5c3e',
    shore: '#b89a6e', lake: '#1a7a99', lakeDeep: '#0e5a7a', lakeFoam: '#cdeef5',
    tree: '#1a4630', treeDark: '#102e22', rock: '#6e6658',
    cloud: 'rgba(255,214,190,0.88)', houseWall: '#f7e3c0', houseRoof: '#93301f',
  },
  night: {
    skyTop: '#0c1838', skyMid: '#24365e', skyLow: '#7a4a4a', sun: '#f4ead0',
    mountFar: '#2e3e5e', mountNear: '#1e2e42', haze: 'rgba(150,170,210,',
    fieldA: '#24482e', fieldB: '#2e5c36', fieldC: '#5e5c36', fieldD: '#1e4030',
    shore: '#7a6e52', lake: '#0e5a7a', lakeDeep: '#083e5c', lakeFoam: '#a8dcea',
    tree: '#122e22', treeDark: '#0a2018', rock: '#4e4a42',
    cloud: 'rgba(180,195,225,0.75)', houseWall: '#e8d8b8', houseRoof: '#7a2a1c',
  },
};

export const INK = '#12262e';
export const AMBER = '#ffb020';
export const WARN = '#ff5a3c';
export const WATER = '#4fd2f2';
