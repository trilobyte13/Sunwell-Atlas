import { runRift } from './model.mjs';

self.onmessage=({data})=>{
  try {
    const result=runRift({...data,fields:true},(step,total)=>self.postMessage({step,total}));
    const buffers=[result.flux.buffer];
    for(const branch of [...result.active,...result.cooled]) {
      for(const a of Object.values(branch.map)) buffers.push(a.buffer);
    }
    self.postMessage({result},buffers);
  } catch(e) {
    self.postMessage({error:e.message});
  }
};
