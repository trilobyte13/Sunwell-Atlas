// All kernels in a worker share one adapter and device. Keep their
// resource lifetimes separate so a failed optional pass can fall back.
let shared;

async function connect() {
  const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
  if (!adapter || adapter.info?.isFallbackAdapter) throw Error('No hardware adapter');
  const device=await adapter.requestDevice();
  const context={device,name:adapter.info?.vendor||'hardware',kernels:new Map()};
  device.lost.then(()=>{ shared=null; });
  return context;
}

export async function kernels(source,names) {
  const context=await (shared??=connect());
  if (!context.kernels.has(source)) {
    context.kernels.set(source,compile(context,source,names));
  }
  return context.kernels.get(source);
}

async function compile({device,name},source,names) {
  const module=device.createShaderModule({code:source});
  const info=await module.getCompilationInfo();
  const errors=info.messages.filter(m=>m.type==='error');
  if (errors.length)
    throw Error(errors.map(m=>'WGSL line '+m.lineNum+' · '+m.message).join('\n'));
  const entries=await Promise.all(Object.entries(names).map(async ([key,entryPoint])=>
    [key,await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}})]));
  return {device,name,...Object.fromEntries(entries)};
}

export function resources(device) {
  const owned=[];
  function buffer(size,usage,data) {
    size=Math.max(16,size);
    if (size>device.limits.maxBufferSize ||
        ((usage&GPUBufferUsage.STORAGE) && size>device.limits.maxStorageBufferBindingSize))
      throw Error('Grid exceeds device limits');
    const b=device.createBuffer({size,usage});
    owned.push(b);
    if (data?.byteLength) device.queue.writeBuffer(b,0,data);
    return b;
  }
  function group(kernel,bindings) {
    const entries=Object.entries(bindings).map(([index,b])=>({binding:+index,resource:{buffer:b}}));
    return device.createBindGroup({layout:kernel.getBindGroupLayout(0),entries});
  }
  return {buffer,group,destroy:()=>owned.forEach(b=>b.destroy())};
}
