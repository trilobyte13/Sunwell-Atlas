import { clamp, span } from './geology.mjs';

// Finite-volume exchange between a wind-driven surface layer and an equal
// return layer. Integrated in hours over one weather run, never across a
// 5,000-year geological discontinuity. Temperatures use kelvins.
export const heatCapacity = 4.18e6; // J/(m³ K)
const response = 12; // hours for velocity to approach wind-driven drift
const drift = 0.02;
export const oceanDepth = 12; // metres per layer

export function oceanStart(ground, sky) {
  const n = ground.z.length;
  const f = () => new Float64Array(n);
  const layer = f(), upper = f(), lower = f();
  for (let k=0; k<n; k++) {
    const depth = ground.depth[k];
    if (depth < 2 || sky.ice[k] > 0 || sky.boiling[k]) continue;
    layer[k] = Math.min(oceanDepth,depth / 2);
    upper[k] = lower[k] = sky.temperature[k];
  }
  return { layer, upper, lower, east:f(), south:f(), heat:f(), velocity:new Float32Array(n*2) };
}

// Face rates are metres of layer depth per hour. Surface convergence
// downwells locally. Upwelling closes the return at divergent cells.
export function advanceOcean(ocean, flow, hours=24) {
  const { width,height,faces,steps }=flow;
  const { layer,upper,lower,east,south,heat,velocity }=ocean;
  const n=width*height, dx=span/width;
  const scratch=ocean.work ??=Array.from({length:6},()=>new Float64Array(n));
  const [dUpper,dLower,net,start,targetX,targetY]=scratch;
  start.set(upper);
  targetX.fill(0);
  targetY.fill(0);
  const speedScale=drift*dx*steps/(flow.hours ?? 24);
  let maxSpeed=0;
  for(let k=0;k<n;k++){
    if(!layer[k]) continue;
    for (let axis=0;axis<2;axis++){
      if(axis===0 ? k%width===width-1 : k>=n-width) continue;
      const m=k+(axis===0 ? 1 : width), d=Math.min(layer[k],layer[m]);
      if(!d) continue;
      const v=faces[4*k+axis]*speedScale*clamp(d/5);
      (axis===0?targetX:targetY)[k]=v;
      maxSpeed=Math.max(maxSpeed,Math.abs(v),Math.abs(axis===0?east[k]:south[k]));
    }
  }
  const count=Math.max(1,Math.ceil(hours),Math.ceil(5*hours*maxSpeed/dx));
  const dt=hours/count, gain=1-Math.exp(-dt/response);
  function exchange(k,m,speed){
    const q=speed*dt/dx*Math.min(layer[k],layer[m]);
    const surface=q*upper[q>0?k:m], deep=q*lower[q>0?m:k];
    net[k]-=q;net[m]+=q;
    dUpper[k]-=surface;dUpper[m]+=surface;
    dLower[k]+=deep;dLower[m]-=deep;
  }
  for(let step=0;step<count;step++){
    dUpper.fill(0);dLower.fill(0);net.fill(0);
    for(let k=0;k<n;k++){
      east[k]+=gain*(targetX[k]-east[k]);
      south[k]+=gain*(targetY[k]-south[k]);
      if(east[k]) exchange(k,k+1,east[k]);
      if(south[k]) exchange(k,k+width,south[k]);
    }
    for(let k=0;k<n;k++){
      if(!layer[k]) continue;
      const vertical=net[k]*(net[k]>0?upper[k]:lower[k]);
      upper[k]+=(dUpper[k]-vertical)/layer[k];
      lower[k]+=(dLower[k]+vertical)/layer[k];
    }
  }
  for(let k=0;k<n;k++){
    velocity[2*k]=0.5*(east[k]+(k%width?east[k-1]:0));
    velocity[2*k+1]=0.5*(south[k]+(k>=width?south[k-width]:0));
    heat[k]=(upper[k]-start[k])*layer[k]*heatCapacity/(hours*3600);
  }
}

export function oceanContent(ocean) {
  let joules=0;
  for (let k=0;k<ocean.layer.length;k++)
    joules+=ocean.layer[k]*heatCapacity*(ocean.upper[k]+ocean.lower[k]-546.3);
  return joules;
}
