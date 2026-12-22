import { study } from './study.mjs';

self.onmessage=({data})=>{
  try {
    const result=study(data,true,(done,total)=>self.postMessage({done,total}));
    const arrays=result.results.flatMap(r=>r.frames.flatMap(f=>
      [f.radii.buffer,f.heat.buffer,f.deposition.buffer]));
    self.postMessage({result},arrays);
  } catch(e) {
    self.postMessage({error:e.message});
  }
};
