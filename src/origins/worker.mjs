import { simulate } from './model.mjs';
import { transportGPU } from './gpu.mjs';

import { currentsGPU } from './sea-gpu.mjs';
import { geologyGPU } from './rock-gpu.mjs';

const geologyCache={};
// Allow the offline benchmarks to isolate each optional stage.
function solverFor(mode) {
  if (!mode) return null;
  const solver=flow=>transportGPU(flow);
  solver.heat=mode!=='water';
  // Synchronous readback dominates small wet masks. The benchmark
  // can still request a forced GPU run even in a nearly frozen sea.
  if (mode===true) solver.minWetCells=2048;
  if (mode===true || mode==='full' || mode==='geology') solver.geology=geologyGPU;
  if (mode===true || mode==='full' || mode==='ocean') solver.currents=currentsGPU;
  return solver;
}
self.onmessage = async ({ data: { id, config, gpu } }) => {
  try {
    const start = performance.now();
    const solver=solverFor(gpu);
    const model = await simulate(config, solver, (day,days,stage) => {
      if (days>2 && day<days) self.postMessage({id,progress:{day,days,stage}});
    },geologyCache);
    const buffers = [model, model.sky, model.ground, model.ocean, model.hydrology, model.weather, model.weather?.mean].filter(Boolean).flatMap(obj =>
      Object.values(obj).filter(ArrayBuffer.isView).map(field => field.buffer));
    self.postMessage({ id, model, ms: performance.now() - start }, buffers);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
