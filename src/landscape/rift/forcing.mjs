import { random } from '../../origins/region.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { directLight, solarTrack } from '../../origins/evolution/stellar.mjs';
import { rock, thermalLift } from '../../origins/evolution/columns.mjs';

const mile = 1609.344;
export const presets = Object.freeze({
  M: emitter(3, 3300), K: emitter(7, 4600),
  G: Object.freeze(solarTrack()[1]), F: emitter(13, 6500)
});
function emitter(diameterMi, kelvin) {
  const luminosityW = Math.PI * (diameterMi * mile) ** 2 * sigma * kelvin ** 4;
  return Object.freeze({ diameterMi, kelvin, luminosityW });
}

export const defaults = Object.freeze({
  seed: 48, width: 384, spacing: 900, type: 'M', rate: 6, share: 0.35,
  runoff: 1, refine: 1, duty: 0.5, altitude: 90, absorption: 0.65, history: 'clustered'
});
export const generations = 7, intervalMyr = 5, coolingMyr = 60;
export function settings(input = {}) {
  const s = { ...defaults, ...input };
  if (typeof s.type !== 'string' || !Object.hasOwn(presets, s.type) ||
      !['clustered','staggered'].includes(s.history) ||
      !Number.isInteger(s.seed) || s.seed < 0 || s.seed > 99999 ||
      ![192,384,768].includes(s.width) || ![1,2,4].includes(s.refine))
    throw RangeError('Unrecognized stellar class, seed or grid');
  for (const [key, min, max] of [
    ['spacing',300,1500], ['rate',0,12], ['share',0,1], ['runoff',0,3],
    ['duty',0.05,1], ['altitude',20,2400], ['absorption',0.1,1]
  ]) {
    if (!Number.isFinite(s[key]) || s[key] < min || s[key] > max)
      throw RangeError('Invalid ' + key);
  }
  const miles = 3840;
  return { ...s, version: 1, height: s.width * 5 / 16, miles, dx: mile * miles / s.width,
    meltDepthM: rock.referenceDepth, viscosity: 3e20 };
}

// A seeded belt is an experimental boundary condition. The three emitters
// in each generation share a start time. Old scars never enter light sums.
export function catalog(s) {
  const phase = 2 * Math.PI * random(s.seed, 0, 111);
  const axis = x => 38 * Math.sin(x / 225 + phase) + 13 * Math.sin(x / 97 - phase);
  const waves = Array.from({length: generations}, (_,wave) =>
    Array.from({length: 3}, (_,pos) => {
      const id = wave * 3 + pos;
      // Translate whole older cohorts along strike. No change in their
      // projected spacing or the location of any last-generation star.
      const shift = s.history === 'staggered' ? [-3,1,-1,3,-2,2,0][wave]/7 : 0;
      const excursion = shift * Math.min(s.spacing,2*(1600-s.spacing));
      const x = (pos - 1) * s.spacing + excursion + (random(s.seed,id,112) - 0.5) * Math.min(160, s.spacing * 0.20);
      return { id, x, y: axis(x) + (random(s.seed,id,113) - 0.5) * 150, start: intervalMyr * wave };
    }));
  const nearest = waves.flatMap(sites => sites.map(p => Math.min(...sites.filter(q=>q!==p)
    .map(q => Math.hypot(p.x-q.x, p.y-q.y)))));
  return { axis, waves, minimum: Math.min(...nearest),
    mean: nearest.reduce((x,y)=>x+y,0) / nearest.length };
}

// Constant-height, intermittent light. This compares absorbed flux with
// blackbody losses. Fluxes add BEFORE calculating radiative temperature.
// No redistribution, atmospheric warming, phase changes or stellar aging.
export const limits = Object.freeze([273.15, 323.15, 373.15].map(t => sigma * t**4));
export function pairBand(s, type) {
  const star = presets[type];
  const center = 2 * directLight(star,0,s.altitude).wattsM2 * s.duty * s.absorption;
  // Invert the horizontal-plane irradiance at the midpoint of a pair.
  const crossing = flux => 2 * s.altitude * Math.sqrt(Math.max(0,(center / flux)**(2/3)-1));
  return { type, hot: crossing(limits[1]), cold: crossing(limits[0]), steam: crossing(limits[2]) };
}
export function illumination(s, sites) {
  const flux = new Float64Array(s.width*s.height);
  const unit = s.miles / s.width;
  const factor = directLight(presets[s.type],0,s.altitude).wattsM2 * s.duty * s.absorption;
  const dx2 = new Float64Array(s.width);
  for (const site of sites) {
    for (let x=0;x<s.width;x++) dx2[x] = (((x+0.5-s.width/2)*unit-site.x)/s.altitude)**2;
    for (let y=0;y<s.height;y++) {
      const a = 1 + (((y+0.5-s.height/2)*unit-site.y)/s.altitude)**2;
      for (let x=0;x<s.width;x++) {
        const d = a + dx2[x];
        flux[y*s.width+x] += factor / (d*Math.sqrt(d));
      }
    }
  }
  return flux;
}

export function diffusionKm(years, diffusivity=1e-6) {
  if (![years,diffusivity].every(x=>Number.isFinite(x) && x>=0)) throw RangeError('Invalid diffusion inputs');
  return Math.sqrt(diffusivity*years*31557600)/1000;
}

// Split only the residual heat of THIS cohort after extraction and cooling.
// A broad kernel represents lateral transport by mantle flow, not conduction.
// The original column ledger retains the total. Both fields cool at the same rate.
// Each equal feeder has a separable footprint. Lateral e-folding radii
// grow at 80 and 25 km/Myr, up to 340 and 125 miles respectively.
// Normalize each source inside the box to keep cooler boundary cells
// from stealing energy when the spacing changes.
export function distributeHeat(s, target, sites, energy, age) {
  const cell = s.miles/s.width;
  function profile(n,center,radius) {
    const a = new Float64Array(n);
    let sum = 0;
    for (let i=0;i<n;i++) {
      a[i]=Math.exp(-((((i+0.5-n/2)*cell-center)/radius)**2));
      sum+=a[i];
    }
    if (!(sum>0)) throw Error('Empty mantle footprint');
    for(let i=0;i<n;i++) a[i]/=sum;
    return a;
  }
  for (const site of sites) {
    const rx = Math.min(340,75+80*age/1.609344);
    const ry = Math.min(125,75+25*age/1.609344);
    const x = profile(s.width,site.x,rx), y=profile(s.height,site.y,ry);
    for(let row=0;row<s.height;row++) {
      const scale=y[row]*energy/sites.length;
      for(let col=0;col<s.width;col++) target[row*s.width+col]+=scale*x[col];
    }
  }
}

// Represent a column integral as an equivalent mean anomaly across
// a 150 km mantle layer. This is a proxy for rheology, not a geotherm.
export const deltaK = heat => thermalLift(heat)/(150000 * rock.expansion);
