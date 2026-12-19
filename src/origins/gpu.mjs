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

// Retain one pipeline, keep intermediate water fields resident, read back once.
export async function transportGPU({ width, height, faces, params, steps, fallout }) {
  const { device, pipeline, name } = await (cached ??= init());
  const resources = [];
  function buffer(size, usage, values) {
    const b = device.createBuffer({ size, usage });
    resources.push(b);
    if (values) device.queue.writeBuffer(b, 0, values);
    return b;
  }
  const { STORAGE, UNIFORM, COPY_SRC, COPY_DST, MAP_READ } = GPUBufferUsage;
  const bytes = faces.byteLength;
  try {
    const header = new Uint32Array([width, height, 0, 0]);
    new Float32Array(header.buffer)[2] = fallout;
    const fixed = [buffer(16, UNIFORM | COPY_DST, header),
      buffer(bytes, STORAGE | COPY_DST, faces), buffer(bytes, STORAGE | COPY_DST, params)];
    const fields = [buffer(bytes, STORAGE | COPY_SRC), buffer(bytes, STORAGE | COPY_SRC)];
    const readback = buffer(bytes, COPY_DST | MAP_READ);
    const groups = fields.map((field, i) => device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [...fixed, field, fields[1-i]].map((b, binding) => ({ binding, resource: { buffer: b } })),
    }));
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    for (let i = 0; i < steps; i++) {
      pass.setBindGroup(0, groups[i % 2]);
      pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
    }
    pass.end();
    encoder.copyBufferToBuffer(fields[steps % 2], 0, readback, 0, bytes);
    device.queue.submit([encoder.finish()]);
    await readback.mapAsync(GPUMapMode.READ);
    const state = new Float32Array(readback.getMappedRange()).slice();
    readback.unmap();
    return { state, name };
  } finally {
    for (const resource of resources) resource.destroy();
  }
}
