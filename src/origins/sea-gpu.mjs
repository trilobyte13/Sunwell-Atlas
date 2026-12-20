import shader from './sea.wgsl';
import { kernels,resources } from './device.mjs';

// Reuse a power-of-two allocation across neighboring survey dates.
// Only the actual wet prefix is transferred or dispatched.
function allocate({device,ocean},n) {
  const {buffer,group,destroy}=resources(device);
  const {UNIFORM,STORAGE,COPY_SRC,COPY_DST,MAP_READ}=GPUBufferUsage;
  const capacity=2**Math.ceil(Math.log2(n)), bytes=capacity*16;
  const header=buffer(16,UNIFORM|COPY_DST), links=buffer(bytes,STORAGE|COPY_DST);
  const base=buffer(bytes,STORAGE|COPY_DST), wind=buffer(bytes/2,STORAGE|COPY_DST);
  const fields=[buffer(bytes,STORAGE|COPY_SRC|COPY_DST),buffer(bytes,STORAGE|COPY_SRC)];
  const completed=buffer(16,STORAGE|COPY_SRC|COPY_DST);
  const readback=buffer(bytes+4,COPY_DST|MAP_READ);
  const groups=fields.map((field,i)=>group(ocean,{
    0:header,1:links,2:base,3:wind,4:field,5:fields[1-i],6:completed,
  }));
  return {capacity,header,completed,links,base,wind,fields,readback,groups,destroy,
    temperatures:new Float32Array(4*capacity),forcing:new Float32Array(2*capacity),
    initial:new Float32Array(4*capacity)};
}

export async function currentsGPU(ocean,plan) {
  const c=await kernels(shader,{ocean:'currents'});
  const {device}=c, {cells,layer,upper,lower,east,south}=ocean;
  const n=cells.length, bytes=n*16;
  if (!c.grid || n>c.grid.capacity) {
    c.grid?.destroy();
    c.grid=null;
    c.grid=allocate(c,n);
  }
  const g=c.grid;
  const header=new Uint32Array([n,0,0,0]);
  new Float32Array(header.buffer).set([plan.rate,plan.gain],1);
  for (let i=0;i<n;i++) {
    const k=cells[i], j=4*i;
    g.temperatures[j]=upper[k]-273.15;
    g.temperatures[j+1]=lower[k]-273.15;
    g.temperatures[j+2]=layer[k];
    g.initial[j+2]=east[k];
    g.initial[j+3]=south[k];
  }
  g.forcing.set(plan.target);
  device.queue.writeBuffer(g.header,0,header);
  if (g.layout!==plan.neighbors) {
    device.queue.writeBuffer(g.links,0,plan.neighbors);
    g.layout=plan.neighbors;
  }
  device.queue.writeBuffer(g.base,0,g.temperatures.buffer,0,bytes);
  device.queue.writeBuffer(g.wind,0,g.forcing.buffer,0,bytes/2);
  device.queue.writeBuffer(g.fields[0],0,g.initial.buffer,0,bytes);
  const command=device.createCommandEncoder();
  command.clearBuffer(g.completed);
  const pass=command.beginComputePass();
  pass.setPipeline(c.ocean);
  for (let step=0;step<plan.count;step++) {
    pass.setBindGroup(0,g.groups[step%2]);
    pass.dispatchWorkgroups(Math.ceil(n/64));
  }
  pass.end();
  command.copyBufferToBuffer(g.fields[plan.count%2],0,g.readback,0,bytes);
  command.copyBufferToBuffer(g.completed,0,g.readback,bytes,4);
  device.queue.submit([command.finish()]);
  await g.readback.mapAsync(GPUMapMode.READ,0,bytes+4);
  try {
    const data=g.readback.getMappedRange(0,bytes+4);
    if (new Uint32Array(data,bytes,1)[0]!==plan.count) throw Error('Incomplete ocean step');
    return new Float32Array(data,0,4*n).slice();
  }
  finally { g.readback.unmap(); }
}
