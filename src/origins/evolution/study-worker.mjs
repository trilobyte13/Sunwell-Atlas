import { experiment } from './experiment.mjs';

self.onmessage = ({data}) => {
  try {
    const result = experiment(data.id,{...data.options,fields:true});
    const transfer = result.frames.flatMap(t => Object.values(t.map).map(a => a.buffer));
    self.postMessage({result},transfer);
  } catch (error) {
    self.postMessage({error:error.message});
  }
};
