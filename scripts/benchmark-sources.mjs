// Independent workload for scaling direct illumination. It does not
// measure multi-well mantle dynamics, atmospheric circulation or rendering.
import { radiation } from '../src/origins/radiation.mjs';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';

const width=200, height=200, dx=12, h=67.88, light=3.25e7;
const sources=Array.from({length:400},(_,i)=>({
  x:((i%20)*10-94.5)*dx,y:(Math.floor(i/20)*10-94.5)*dx,power:0.5+(i%11)*0.1,
}));

function reference(wells) {
  const field=new Float32Array(width*height);
  for (let k=0;k<field.length;k++) {
    const x=(k%width+0.5-width/2)*dx, y=(Math.floor(k/width)+0.5-height/2)*dx;
    for (const s of wells) {
      const r=Math.max(h/16,Math.hypot(x-s.x,y-s.y));
      field[k]+=s.power*light*h/(4*Math.PI**2*r*(r*r+h*h));
    }
  }
  return field;
}

function timed(fn,wells) {
  const start=performance.now();
  const field=fn(wells);
  return {field,ms:Math.round(performance.now()-start)};
}
for (const aligned of [true,false]) {
  const wells=aligned?sources:sources.map((s,i)=>({...s,x:s.x+0.5,y:s.y+Math.sin(i)}));
  const direct=timed(reference,wells);
  const grid=timed(w=>radiation(width,height,dx,w,h,light),wells);
  let maxError=0;
  for (let i=0;i<grid.field.length;i++)
    maxError=Math.max(maxError,Math.abs(grid.field[i]/direct.field[i]-1));
  assert(maxError<0.000005);
  console.log({aligned,stars:wells.length,cells:grid.field.length,referenceMs:direct.ms,optimizedMs:grid.ms,maxError});
}
