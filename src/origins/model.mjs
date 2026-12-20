import { defaults, evolve } from './geology.mjs';
import { surface } from './atmosphere.mjs';
import { circulation } from './winds.mjs';
import { runWeather } from './weather.mjs';
export { checkState } from './weather.mjs';

export function validate(config) {
  const s = { ...defaults, ...config };
  for (const [key, lo, hi, step] of [
    ['days', 1, 90, 1], ['age', 0, 350, 5], ['separation', 60, 180, 5], ['ratio', 0.25, 2, 0.05],
    ['seed', 0, 99999, 1], ['width', 32, 256, 1], ['height', 20, 160, 1],
  ]) {
    const x = s[key];
    if (!Number.isFinite(x) || x < lo || x > hi || Math.abs(Math.round(x/step) - x/step) > 1e-6)
      throw new RangeError('Invalid ' + key);
  }
  return s;
}

export function prepare(config,cache) {
  const s = validate(config);
  const ground = evolve(s,cache);
  const sky = surface(s, ground);
  const flow = circulation(s, ground, sky);
  return { s, ground, sky, flow };
}

export function simulate(config,accelerator,progress,cache) {
  return runWeather(prepare(config,cache),accelerator,progress);
}
