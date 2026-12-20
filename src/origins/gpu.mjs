import shader from './transport.wgsl';

let cached;
async function init() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter || adapter.info?.isFallbackAdapter) throw Error('No hardware adapter');
  const device = await adapter.requestDevice();
  device.lost.then(() => { cached = null; });
  const module = device.createShaderModule({ code: shader });
  const info = await module.getCompilationInfo();
  const errors = info.messages.filter(msg => msg.type === 'error');
  if (errors.length) {
    device.destroy();
    throw Error(errors.map(e => 'WGSL line ' + e.lineNum + ' · ' + e.message).join('\n'));
  }
  const pipeline = await device.createComputePipelineAsync({
    layout: 'auto',
    compute: { module, entryPoint: 'advance' },
  });
  return { device, pipeline, name: adapter.info?.vendor || 'hardware' };
}

// One worker runs one weather period at a time. Reuse the pipeline,
// uploads, ping-pong storage and readback for the entire grid lifetime.
function allocate({device,pipeline}, bytes) {
  const { STORAGE, UNIFORM, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
  const resources=[];
  function buffer(size,usage) {
    const b=device.createBuffer({size,usage});
    resources.push(b);
    return b;
  }
  const header=buffer(16,UNIFORM|COPY_DST);
  const wind=buffer(bytes,STORAGE|COPY_DST), rates=buffer(bytes,STORAGE|COPY_DST);
  const fields=[buffer(bytes,STORAGE|COPY_SRC|COPY_DST),buffer(bytes,STORAGE|COPY_SRC)];
  const exchange=buffer(bytes,STORAGE|COPY_SRC|COPY_DST);
  const readback=buffer(2*bytes,COPY_DST|MAP_READ);
  const groups=fields.map((field,i)=>device.createBindGroup({
    layout:pipeline.getBindGroupLayout(0),
    entries:[header,wind,rates,field,fields[1-i],exchange]
      .map((b,binding)=>({binding,resource:{buffer:b}})),
  }));
  return {bytes,header,wind,rates,fields,exchange,readback,groups,
    destroy:()=>resources.forEach(b=>b.destroy())};
}

export async function transportGPU(flow) {
  const context=await (cached ??= init());
  const { device,pipeline,name }=context;
  const {width,height,faces,params,steps,hours,fallout,initial,exchange}=flow;
  const bytes=faces.byteLength;
  if (context.grid?.bytes!==bytes) {
    context.grid?.destroy();
    context.grid=allocate(context,bytes);
  }
  const g=context.grid;
  const header=new Uint32Array([width,height,0,0]);
  new Float32Array(header.buffer).set([fallout,hours/steps],2);
  const queue=device.queue;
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
  pass.end();
  encoder.copyBufferToBuffer(g.fields[steps%2],0,g.readback,0,bytes);
  encoder.copyBufferToBuffer(g.exchange,0,g.readback,bytes,bytes);
  queue.submit([encoder.finish()]);
  await g.readback.mapAsync(GPUMapMode.READ);
  try {
    const mapped=g.readback.getMappedRange();
    const state=new Float32Array(mapped,0,bytes/4).slice();
    exchange.set(new Float32Array(mapped,bytes));
    return {state,name};
  } finally {
    g.readback.unmap();
  }
}
