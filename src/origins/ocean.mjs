import { triplePressure } from './atmosphere.mjs';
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
    if (depth < 2 || sky.ice[k] > 0 || sky.boiling[k] || sky.sublimating?.[k] ||
        sky.hydrostatic?.[k]<=triplePressure) continue;
    layer[k] = Math.min(oceanDepth,depth / 2);
    upper[k] = lower[k] = sky.temperature[k];
  }
  let wet=0;
  for (let k=0;k<n;k++) if (layer[k]) wet++;
  const cells=new Uint32Array(wet);
  for (let k=0,i=0;k<n;k++) if (layer[k]) cells[i++]=k;
  return { layer,cells,upper,lower,east:f(),south:f(),heat:f(),velocity:new Float32Array(n*2) };
}

// Compress the fixed liquid mask once. A self link denotes a closed
// face. Both solvers use the same face depths, drag and stability bound.
export function oceanPlan(ocean,flow,hours) {
  const {width,faces,steps}=flow;
  const dx=flow.miles??span/width;
  const {layer,cells,east,south}=ocean;
  const n=cells.length;
  if (!ocean.plan) {
    const ids=new Int32Array(layer.length).fill(-1);
    for(let i=0;i<n;i++) ids[cells[i]]=i;
    const neighbors=new Uint32Array(4*n), weights=new Float64Array(2*n);
    for(let i=0;i<n;i++) {
      const k=cells[i];
      const adjacent=[k%width===width-1?-1:k+1,k+width,k%width?k-1:-1,k-width];
      for(let axis=0;axis<4;axis++) {
        const j=ids[adjacent[axis]];
        neighbors[4*i+axis]=j>=0?j:i;
        if(axis<2 && j>=0) weights[2*i+axis]=drift*clamp(Math.min(layer[k],layer[cells[j]])/5);
      }
    }
    ocean.plan={neighbors,weights,target:new Float64Array(n*2),start:new Float64Array(n)};
  }
  const {weights,target,start}=ocean.plan;
  const speedScale=dx*steps/(flow.hours??24);
  let maxSpeed=0;
  for(let i=0;i<n;i++) {
    const k=cells[i];
    start[i]=ocean.upper[k];
    const u=target[2*i]=weights[2*i]*faces[4*k]*speedScale;
    const v=target[2*i+1]=weights[2*i+1]*faces[4*k+1]*speedScale;
    maxSpeed=Math.max(maxSpeed,Math.abs(u),Math.abs(v),Math.abs(east[k]),Math.abs(south[k]));
  }
  const count=Math.max(1,Math.ceil(hours),Math.ceil(5*hours*maxSpeed/dx));
  const dt=hours/count;
  return Object.assign(ocean.plan,{count,rate:dt/dx,gain:1-Math.exp(-dt/response),hours});
}

export function oceanDiagnostics(ocean,plan,width) {
  const {layer,cells,east,south,upper,velocity,heat}=ocean;
  for (let i=0;i<cells.length;i++) {
    const k=cells[i];
    velocity[2*k]=0.5*(east[k]+(k%width?east[k-1]:0));
    velocity[2*k+1]=0.5*(south[k]+(k>=width?south[k-width]:0));
    heat[k]=(upper[k]-plan.start[i])*layer[k]*heatCapacity/(plan.hours*3600);
  }
}

export function advanceOcean(ocean,flow,hours=24) {
  const {layer,cells,upper,lower,east,south}=ocean;
  if (!cells.length) return;
  const plan=oceanPlan(ocean,flow,hours);
  const {target,neighbors,count,gain,rate}=plan;
  const scratch=ocean.work ??=Array.from({length:3},()=>new Float64Array(cells.length));
  const [dUpper,dLower,net]=scratch;
  function exchange(i,j,speed) {
    const k=cells[i],m=cells[j];
    const q=speed*rate*Math.min(layer[k],layer[m]);
    const surface=q*upper[q>0?k:m],deep=q*lower[q>0?m:k];
    net[i]-=q;net[j]+=q;
    dUpper[i]-=surface;dUpper[j]+=surface;
    dLower[i]+=deep;dLower[j]-=deep;
  }
  for(let step=0;step<count;step++){
    dUpper.fill(0);dLower.fill(0);net.fill(0);
    for(let i=0;i<cells.length;i++){
      const k=cells[i];
      east[k]+=gain*(target[2*i]-east[k]);
      south[k]+=gain*(target[2*i+1]-south[k]);
      if(east[k]) exchange(i,neighbors[4*i],east[k]);
      if(south[k]) exchange(i,neighbors[4*i+1],south[k]);
    }
    for(let i=0;i<cells.length;i++){
      const k=cells[i];
      const vertical=net[i]*(net[i]>0?upper[k]:lower[k]);
      upper[k]+=(dUpper[i]-vertical)/layer[k];
      lower[k]+=(dLower[i]+vertical)/layer[k];
    }
  }
  oceanDiagnostics(ocean,plan,flow.width);
}

export function oceanContent(ocean) {
  let joules=0;
  for (let i=0;i<ocean.cells.length;i++) {
    const k=ocean.cells[i];
    joules+=ocean.layer[k]*heatCapacity*(ocean.upper[k]+ocean.lower[k]-546.3);
  }
  return joules;
}

// Validate before committing so a failed dispatch can retry on the CPU
// from the untouched initial state. Bound whole-basin heat drift as flux.
export function applyOcean(ocean,flow,plan,result) {
  const {cells,upper,lower,east,south,layer}=ocean;
  if (result.length!==4*cells.length) throw Error('Incomplete ocean field');
  let drift=0;
  for(let i=0;i<cells.length;i++) {
    const k=cells[i], j=4*i;
    const a=upper[k]+result[j], b=lower[k]+result[j+1];
    if(!Number.isFinite(a+b+result[j+2]+result[j+3]) || a<270 || b<270 ||
       a>500 || b>500 || Math.abs(result[j+2])>1 || Math.abs(result[j+3])>1)
      throw Error('Invalid ocean field');
    drift+=layer[k]*(result[j]+result[j+1]);
  }
  if (Math.abs(drift*heatCapacity/(plan.hours*3600*layer.length))>0.0001)
    throw Error('Ocean heat drift outside tolerance');
  for(let i=0;i<cells.length;i++) {
    const k=cells[i], j=4*i;
    upper[k]+=result[j];
    lower[k]+=result[j+1];
    east[k]=result[j+2];
    south[k]=result[j+3];
  }
  oceanDiagnostics(ocean,plan,flow.width);
}
