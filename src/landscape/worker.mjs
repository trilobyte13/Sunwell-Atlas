import { comparison } from './survey.mjs';
import { chain } from './chain.mjs';

self.onmessage=({data:{kind,options}})=>{
  try {
    const solve=kind==='survey'?comparison:chain;
    const result=solve({...options,fields:true},(step,total)=>self.postMessage({step,total}));
    const maps=kind==='survey'?result.stages:result.trials.map(t=>t.frame);
    self.postMessage({result},maps.flatMap(m=>Object.values(m.map).map(a=>a.buffer)));
  } catch(error) {
    self.postMessage({error:error.message});
  }
};
