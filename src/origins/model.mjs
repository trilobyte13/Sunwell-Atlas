import { historyDefaults, historyGrid, horizon } from './generations.mjs';
import { evolveHistory } from './history.mjs';
import { maxWells, survey } from './region.mjs';
import { defaults, evolve } from './geology.mjs';
import { surface } from './atmosphere.mjs';
import { circulation } from './winds.mjs';
import { runWeather } from './weather.mjs';
export { checkState } from './weather.mjs';

export function validate(config) {
  const s={...(config?.history?historyDefaults:defaults),...config};
  if (s.history) {
    if (!Number.isInteger(s.count)||s.count<1||s.count>7) throw new RangeError('Invalid count');
    if (![192,384,768].includes(s.detail)) throw new RangeError('Invalid detail');
    if (typeof s.weather!=='boolean') throw new RangeError('Invalid weather');
    Object.assign(s,historyGrid(s.count,s.separation,s.detail));
  } else {
    if (!Number.isInteger(s.count) || s.count<1 || s.count>maxWells) throw new RangeError('Invalid count');
    const area=survey(s.count,s.separation);
    s.miles=area.miles;
    if (config?.width===undefined) s.width=area.width;
    if (config?.height===undefined) s.height=area.height;
  }
  for (const [key, lo, hi, step] of [
    ['days', 1, s.history?7:90, 1], ['age', 0, s.history?horizon:350, 5],
    ['separation',s.history?300:60,s.history?3000:180,5], ['ratio', 0.25, 2, 0.05],
    ['seed', 0, 99999, 1], ['width', 32, s.history?768:320, 1], ['height', 20, s.history?480:200, 1],
  ]) {
    const x = s[key];
    if (!Number.isFinite(x) || x < lo || x > hi || Math.abs(Math.round(x/step) - x/step) > 1e-6)
      throw new RangeError('Invalid ' + key);
  }
  return s;
}

export function prepare(config,cache) {
  const s = validate(config);
  if (s.history) {
    const {ground,wells,pressure}=evolveHistory(s,cache);
    return initializeWeather(s,ground,wells,pressure);
  }
  const ground = evolve(s,cache);
  return initializeWeather(s,ground);
}

function initializeWeather(s,ground,wells,pressure) {
  const sky = surface(s,ground,wells,pressure);
  const flow = circulation(s, ground, sky);
  return { s, ground, sky, flow };
}

export async function simulate(config,accelerator,progress,cache) {
  const s=validate(config), start=performance.now();
  if (s.history) {
    const {ground,wells,pressure,history}=evolveHistory(s,cache,(year,until)=>progress?.(year,until,'geology'));
    const geology=performance.now()-start;
    if (!s.weather) return {s,ground,history,sky:{wells,pressure},
      engines:{geology:'CPU'},timings:{geology},fallback:''};
    const result=await runWeather(initializeWeather(s,ground,wells,pressure),accelerator,progress);
    result.history=history;
    result.engines.geology='CPU';
    result.timings.geology=geology;
    return result;
  }
  let ground, engine='CPU', failure='';
  if (accelerator?.geology && s.age>5) {
    try {
      ground=await accelerator.geology(s);
      engine='WebGPU';
    } catch (error) {
      failure=String(error.message||error);
    }
  }
  ground??=evolve(s,cache);
  const geologyMs=performance.now()-start;
  const result=await runWeather(initializeWeather(s,ground),accelerator,progress);
  result.engines.geology=engine;
  result.timings.geology=geologyMs;
  if (failure) result.fallback=[result.fallback,'Geology · '+failure].filter(Boolean).join(' / ');
  return result;
}
