import shader from './transport.wgsl';
import { kernels, resources } from './device.mjs';

// One worker runs one weather period at a time. Reuse the pipeline,
// uploads, ping-pong storage and readback for the entire grid lifetime.
function allocate({device,pipeline,start,heat}, bytes) {
  const { STORAGE, UNIFORM, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
  const {buffer,group,destroy}=resources(device);
  const header=buffer(32,UNIFORM|COPY_DST);
  const wind=buffer(bytes,STORAGE|COPY_DST), rates=buffer(bytes,STORAGE|COPY_DST);
  const fields=[buffer(bytes,STORAGE|COPY_SRC|COPY_DST),buffer(bytes,STORAGE|COPY_SRC)];
  const exchange=buffer(bytes,STORAGE|COPY_SRC|COPY_DST);
  const readback=buffer(3*bytes,COPY_DST|MAP_READ);
  const inputs=buffer(bytes,STORAGE|COPY_DST);
  const air=[buffer(bytes,STORAGE|COPY_SRC),buffer(bytes,STORAGE|COPY_SRC)];
  const initGroups=fields.map(field=>group(start,{0:header,2:inputs,3:field,4:air[0],5:exchange}));
  const heatGroups=air.map((field,i)=>group(heat,{0:header,1:wind,3:field,4:air[1-i]}));
  const groups=fields.map((field,i)=>group(pipeline,{
    0:header,1:wind,2:rates,3:field,4:fields[1-i],5:exchange,
  }));
  return {bytes,header,wind,rates,fields,exchange,readback,groups,inputs,air,initGroups,heatGroups,destroy};
}

export async function transportGPU(flow) {
  const context=await kernels(shader,{pipeline:'advance',start:'heatStart',heat:'mixAir'});
  const { device,pipeline,start,heat,name }=context;
  const {width,height,faces,params,steps,hours,fallout,initial,exchange}=flow;
  const bytes=faces.byteLength;
  if (context.grid?.bytes!==bytes) {
    context.grid?.destroy();
    context.grid=null;
    context.grid=allocate(context,bytes);
  }
  const g=context.grid;
  const header=new Uint32Array([width,height,0,0,0,0,0,0]);
  new Float32Array(header.buffer).set([fallout,hours/steps,1/steps],2);
  const queue=device.queue;
  // Submit both solvers together so there is still one synchronization.
  const thermal=flow.heatInput;
  if (thermal) queue.writeBuffer(g.inputs,0,thermal);
  queue.writeBuffer(g.header,0,header);
  queue.writeBuffer(g.wind,0,faces);
  queue.writeBuffer(g.rates,0,params);
  queue.writeBuffer(g.exchange,0,exchange);
  const encoder=device.createCommandEncoder();
  if (initial) queue.writeBuffer(g.fields[0],0,initial);
  else encoder.clearBuffer(g.fields[0]);
  const pass=encoder.beginComputePass();
  pass.setPipeline(pipeline);
  for (let i=0;i<steps;i++) {
    pass.setBindGroup(0,g.groups[i%2]);
    pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));
  }
  if (thermal) {
    pass.setPipeline(start);
    pass.setBindGroup(0,g.initGroups[steps%2]);
    pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));
    pass.setPipeline(heat);
    for (let i=0;i<steps;i++) {
      pass.setBindGroup(0,g.heatGroups[i%2]);
      pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));
    }
  }
  pass.end();
  if (thermal) encoder.copyBufferToBuffer(g.air[steps%2],0,g.readback,2*bytes,bytes);
  encoder.copyBufferToBuffer(g.fields[steps%2],0,g.readback,0,bytes);
  encoder.copyBufferToBuffer(g.exchange,0,g.readback,bytes,bytes);
  queue.submit([encoder.finish()]);
  await g.readback.mapAsync(GPUMapMode.READ);
  try {
    const mapped=g.readback.getMappedRange();
    const state=new Float32Array(mapped,0,bytes/4).slice();
    exchange.set(new Float32Array(mapped,bytes,bytes/4));
    const mixed=thermal ? new Float32Array(mapped,2*bytes).slice() : null;
    return {state,name,mixed};
  } finally {
    g.readback.unmap();
  }
}
