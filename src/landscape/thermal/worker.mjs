import { runThermal } from './model.mjs';

self.onmessage=({data})=>{
  try {
    const result=runThermal(data,{fields:true,progress:(cycle,total)=>self.postMessage({cycle,total})});
    const buffers=result.frames.flatMap(f=>Object.values(f.map).map(a=>a.buffer));
    self.postMessage({result},buffers);
  } catch(error) {
    self.postMessage({error:error.message});
  }
};
