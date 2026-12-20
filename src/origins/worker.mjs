import { simulate } from './model.mjs';
import { transportGPU } from './gpu.mjs';

self.onmessage = async ({ data: { id, config, gpu } }) => {
  try {
    const start = performance.now();
    const model = await simulate(config, gpu ? transportGPU : null, (day,days) => {
      if (days>2 && day<days) self.postMessage({id,progress:{day,days}});
    });
    const buffers = [model, model.sky, model.ground, model.ocean, model.weather, model.weather.mean].flatMap(obj =>
      Object.values(obj).filter(ArrayBuffer.isView).map(field => field.buffer));
    self.postMessage({ id, model, ms: performance.now() - start }, buffers);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
