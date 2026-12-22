import { thirdGeneration } from './third.mjs';
import { province } from './province.mjs';

self.onmessage=({data:{kind,options}})=>{
  try {
    const study = kind==='province' ? province : thirdGeneration;
    const result=study({...options,fields:true});
    const buffers=new Set();
    function collect(node) {
      if(ArrayBuffer.isView(node)) buffers.add(node.buffer);
      else if(node && typeof node==='object') Object.values(node).forEach(collect);
    }
    collect(result);
    self.postMessage({result},Array.from(buffers));
  } catch(e) {
    self.postMessage({error:e.message});
  }
};
