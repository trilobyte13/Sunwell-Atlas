import { study } from './study.mjs';

self.onmessage=({data})=>{
  try {
    const result=study(data,true,percent=>self.postMessage({percent}));
    self.postMessage({result});
  } catch(error) {self.postMessage({error:error.message});}
};
