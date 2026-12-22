import { study } from './study.mjs';

self.onmessage=({data})=>{
  try {
    const result=study(data,true,(done,total)=>self.postMessage({done,total}));
    self.postMessage({result});
  } catch(error) {
    self.postMessage({error:error.message});
  }
};
