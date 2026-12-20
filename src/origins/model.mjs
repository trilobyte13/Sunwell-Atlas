import { oceanStart } from './ocean.mjs';
import { surfaceDay, finishDay } from './energy.mjs';
import { defaults, evolve } from './geology.mjs';
import { surface, circulation, precipitation } from './atmosphere.mjs';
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

export function checkState(state, evaporation, initial) {
  if (state.length !== evaporation.length * 4 ||
      state.some(n => !Number.isFinite(n) || n < -1e-5)) throw Error('Invalid moisture field');
  const water = budget(state, evaporation, initial);
  if (water.relativeError > 0.0002) throw Error('Moisture budget outside tolerance');
  return water;
}

// A fresh geological date always replays the same spin-up. The second
// weather day inherits the ocean, vapor and suspended clouds of the first.
export async function simulate(config, accelerator) {
  const { s, ground, sky, flow: first } = prepare(config);
  const ocean = oceanStart(ground,sky);
  let state, water, flow, energy, backend = 'CPU', fallback = '';
  for (let day=0;day<2;day++) {
    const oceanBudget=surfaceDay(ground,sky,ocean,first);
    flow=circulation(s,ground,sky);
    if (state) {
      for(let i=3;i<state.length;i+=4) state[i]=0;
      flow.initial=state;
    }
    flow.condensation=new Float32Array(ground.z.length);
    let next;
    if (accelerator && sky.gasFraction > 0 && !fallback) {
      try {
        const result = await accelerator(flow);
        water = checkState(result.state, sky.evaporation, flow.initial);
        next = result.state;
        backend = 'WebGPU · ' + result.name;
      } catch (error) {
        fallback = String(error.message);
        backend = 'CPU';
        flow.condensation.fill(0);
      }
    }
    if (!next) {
      next = transportCPU(flow);
      water = checkState(next, sky.evaporation, flow.initial);
    }
    state=next;
    energy=finishDay(sky,flow,state,oceanBudget);
  }
  Object.assign(sky, precipitation(sky,state));
  const { velocity, dominance, steps } = flow;
  return { s, ground, sky, velocity, dominance, steps, state, water, energy,
    ocean:{velocity:ocean.velocity,heat:ocean.heat}, backend, fallback };
}
