import { defaults, evolve } from './geology.mjs';
import { surface, circulation } from './atmosphere.mjs';
import { transportCPU, budget } from './transport.mjs';

export function validate(config) {
  const s = { ...defaults, ...config };
  for (const [key, lo, hi, step] of [
    ['age', 0, 350, 5], ['separation', 60, 180, 5], ['ratio', 0.25, 2, 0.05],
    ['seed', 0, 99999, 1], ['width', 32, 256, 1], ['height', 20, 160, 1],
  ]) {
    const x = s[key];
    if (!Number.isFinite(x) || x < lo || x > hi || Math.abs(Math.round(x/step) - x/step) > 1e-6)
      throw new RangeError('Invalid ' + key);
  }
  return s;
}

export function prepare(config) {
  const s = validate(config);
  const ground = evolve(s);
  const sky = surface(s, ground);
  const flow = circulation(s, ground, sky);
  return { s, ground, sky, flow };
}

export function checkState(state, evaporation) {
  if (state.length !== evaporation.length * 4 ||
      state.some(n => !Number.isFinite(n) || n < -1e-5)) throw Error('Invalid moisture field');
  const water = budget(state, evaporation);
  if (water.relativeError > 0.0002) throw Error('Moisture budget outside tolerance');
  return water;
}

// The reference model also runs in Node. Browser adapters are injected.
export async function simulate(config, accelerator) {
  const { s, ground, sky, flow } = prepare(config);
  let state, water, backend = 'CPU', fallback = '';
  if (accelerator && sky.gasFraction > 0) {
    try {
      const result = await accelerator(flow);
      water = checkState(result.state, sky.evaporation);
      state = result.state;
      backend = 'WebGPU · ' + result.name;
    } catch (error) {
      fallback = String(error.message);
    }
  }
  if (!state) {
    state = transportCPU(flow);
    water = checkState(state, sky.evaporation);
  }
  const { velocity, dominance, steps } = flow;
  return { s, ground, sky, velocity, dominance, steps, state, water, backend, fallback };
}
