import { foundation, coordinates } from '../geology.mjs';
import { rock, columns, emplace, interval, relax, thermalLift, coldSupport, crustDepth, budget } from './columns.mjs';

export const radiusMi = 75;
export const scenarios = Object.freeze([
  {id:'A', title:'Nebula alone', distance:2, mode:'none'},
  {id:'B', title:'Basalt only', distance:2, mode:'basalt'},
  {id:'C', title:'Differentiation', distance:2, mode:'full'},
  {id:'D0', title:'Same center', distance:0, mode:'full'},
  {id:'D1', title:'One radius', distance:1, mode:'full'},
  {id:'D4', title:'Four radii', distance:4, mode:'full'},
]);

// Same volume even when a feeder moves off the grid center. The Gaussian
// falls to 1/e at one radius. No exclusion zone between the two pulses.
export function parcel(s, offset, offsetY=0) {
  const weights = new Float64Array(s.width*s.height);
  let sum = 0;
  for (let i=0;i<weights.length;i++) {
    const [x,y] = coordinates(s,i);
    const d2 = ((x-offset)**2+(y-offsetY)**2)/(radiusMi**2);
    if (d2>16) continue;
    weights[i] = Math.exp(-d2);
    sum += weights[i];
  }
  return normalizeParcel(s,weights,sum);
}

export function normalizeParcel(s,weights,sum) {
  if (!(sum>0)) throw Error('Empty feeder footprint');
  const areaCells = Math.PI*(radiusMi*s.width/s.miles)**2;
  const scale = areaCells * s.meltDepthM * rock.basalt / (sum*rock.meltFraction);
  for (let i=0;i<weights.length;i++) weights[i] *= scale;
  return weights;
}

// Newton steps on the piecewise linear volume function. Surface heights
// are relative to the same initial sea datum in every case.
export function ocean(z, volume) {
  let level = 0;
  for (let j=0;j<32;j++) {
    let water = 0, wet = 0;
    for (const h of z) if (h < level) {
      water += level-h;
      wet++;
    }
    const error = Math.abs(water-volume)/volume;
    if (error < 1e-11) return {level,error,wet};
    if (!wet) break;
    level += (volume-water)/wet;
  }
  throw Error('No sea level solution');
}

// Flood fill four-connected cells. Preserve the original mask for rendering.
export function largestBlock(mask,width) {
  const seen = mask.slice(), queue = new Uint32Array(mask.length);
  let largest = 0, tail;
  function visit(k) {
    if (seen[k]) { seen[k] = 0; queue[tail++] = k; }
  }
  for (let i=0;i<mask.length;i++) if (seen[i]) {
    tail = 0;
    visit(i);
    for (let j=0;j<tail;j++) {
      const k = queue[j];
      if (k%width) visit(k-1);
      if (k%width < width-1) visit(k+1);
      if (k>=width) visit(k-width);
      if (k+width<mask.length) visit(k+width);
    }
    largest = Math.max(largest,tail);
  }
  return largest;
}

export function observe(s,base,c,age,fields) {
  const n = base.basement.length;
  const field = () => new Float64Array(n);
  const raw = field(), equilibrated = field(), stable = new Uint8Array(n);
  const cold = field(), root = field(), light = field(), first = field();
  const basalt = field(), dense = field();
  const area = (s.miles/s.width)**2;
  const areaKm2 = area * 1.609344**2;
  const swell = 360*Math.min(1,age) * Math.exp(-Math.max(0,age-(s.swellEnd??41))/25);
  let total = 0, maxHeat = 0, top = -Infinity, bottom = Infinity;
  for (let i=0;i<n;i++) {
    const [x,y] = coordinates(s,i);
    const background = swell*Math.exp(-(x*x+y*y)/(330**2));
    const thermal = thermalLift(c.heat[i]);
    root[i] = c.root[i]/rock.root;
    light[i] = c.light[i]/rock.light;
    basalt[i] = c.basalt[i]/rock.basalt;
    dense[i] = c.dense[i]/rock.dense;
    first[i] = c.firstLight[i]/rock.light;
    cold[i] = coldSupport(c,i);
    equilibrated[i] = base.basement[i]+cold[i];
    raw[i] = base.basement[i]+background+thermal+crustDepth(c,i)-c.sag[i];
    top = Math.max(top,raw[i]);
    bottom = Math.min(bottom,raw[i]);
    total += cold[i]*areaKm2/1000;
    maxHeat = Math.max(maxHeat,thermal+background);
    if (root[i]>=rock.minimumRoot && c.strengthened[i]>=rock.minimumStrength*c.root[i]
        && thermal<100) stable[i] = 1;
  }
  const sea = ocean(raw,base.volume), coldSea = ocean(equilibrated,base.volume);
  const frame = {
    age, level:sea.level, coldLevel:coldSea.level, waterError:Math.max(sea.error,coldSea.error),
    high:top-sea.level, maxDepth:sea.level-bottom, landMi2:(n-sea.wet)*area,
    coldLandMi2:(n-coldSea.wet)*area, supportKm3:total, blockMi2:largestBlock(stable,s.width)*area,
    maxThermalM:maxHeat, budget:budget(c,areaKm2*1e6),
  };
  if (fields) {
    for (let i=0;i<n;i++) {
      raw[i] -= sea.level;
      equilibrated[i] -= coldSea.level;
    }
    frame.map = {bed:raw, cold, root, basalt, dense, light, first, stable, equilibrated};
  }
  return frame;
}

export function applyPulse(s,base,c,mass,{first=false,differentiate=true,strip=true}={}) {
  const steps = 20*s.refine;
  const full = interval(1/steps), half = interval(0.5/steps), quiet = interval(1);
  for (let i=0;i<mass.length;i++) {
    if (!mass[i]) {
      if (c.input[i]) relax(c,i,quiet);
      continue;
    }
    const wet = differentiate ? 0.85+0.15*base.roughness[i] : 0;
    const dm = mass[i]/steps;
    relax(c,i,half);
    for (let j=0;j<steps;j++) {
      emplace(c,i,dm,dm*rock.meltFraction*rock.energyPerMelt,wet,first,strip);
      relax(c,i,j===steps-1 ? half : full);
    }
  }
}

export function coolColumns(c,years) {
  const step = interval(years);
  for (let i=0;i<c.input.length;i++) if (c.input[i]) relax(c,i,step);
}

// Time since nebular onset in Myr. Constant delivery for 1 Myr per feeder.
// The two stellar tracks are deliberately held outside the geology budget.
export function experiment(id, {seed=48,width=192,meltDepthM=rock.referenceDepth,fields=false,refine=1}={}) {
  const scenario = scenarios.find(x => x.id===id);
  if (!scenario) throw RangeError('Unknown case');
  if (!Number.isInteger(seed) || seed<0 || seed>99999) throw RangeError('Invalid seed');
  if (![48,96,192,384,768].includes(width)) throw RangeError('Invalid grid width');
  if (![1,2,4].includes(refine)) throw RangeError('Invalid refinement');
  if (!(Number.isFinite(meltDepthM) && meltDepthM>=0 && meltDepthM<=50000)) throw RangeError('Invalid melt depth');
  const s = {seed,width,height:width*5/8,miles:1200,meltDepthM};
  const base = foundation(s), n = s.width*s.height, c = columns(n);
  const offset = scenario.distance*radiusMi/2;
  const frames = [];
  function capture(age) { frames.push(observe(s,base,c,age,fields)); }
  function pulse(first) {
    if (scenario.mode==='none') return;
    const mass = parcel(s,first ? -offset : offset);
    applyPulse({...s,refine},base,c,mass,{first,differentiate:scenario.mode==='full'});
  }
  function cool(years) {
    if (scenario.mode!=='none') coolColumns(c,years);
  }
  pulse(true);
  capture(1);
  cool(39);
  capture(40);
  pulse(false);
  capture(41);
  cool(10);
  capture(51);
  cool(90);
  capture(141);
  cool(200);
  capture(341);
  return {...scenario,...s,frames};
}
