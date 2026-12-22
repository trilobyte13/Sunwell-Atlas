import { study } from './study.mjs';

self.onmessage=({data})=>{
  try {self.postMessage({result:study(data)});}
  catch(error) {self.postMessage({error:error.message});}
};
