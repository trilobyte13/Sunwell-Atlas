import shader from './rock.wgsl';
import { kernels,resources } from './device.mjs';
import { foundation,geologyKey,terrainSnapshot,diffusion,radius,relaxation } from './geology.mjs';
import { siteStrength,stepKyr } from './region.mjs';

function tiles(s,wells) {
  const cols=Math.ceil(s.width/8), rows=Math.ceil(s.height/8);
  const miles=s.miles/s.width;
  const lists=Array.from({length:cols*rows},()=>[]);
  for (const w of wells) {
    const cx=w.x/miles+s.width/2, cy=w.y/miles+s.height/2, r=radius/miles;
    const left=Math.max(0,Math.floor((cx-r)/8)),right=Math.min(cols-1,Math.floor((cx+r)/8));
    const top=Math.max(0,Math.floor((cy-r)/8)),bottom=Math.min(rows-1,Math.floor((cy+r)/8));
    for (let y=top;y<=bottom;y++) for (let x=left;x<=right;x++)
      lists[y*cols+x].push(w);
  }
  const offsets=new Uint32Array(lists.length+1);
  for (let i=0;i<lists.length;i++) offsets[i+1]=offsets[i]+lists[i].length;
  const links=new Float32Array(4*offsets[lists.length]);
  let i=0;
  for (const list of lists) for (const w of list) {
    links[i++]=w.x;
    links[i++]=w.y;
    links[i++]=w.id;
    i++;
  }
  return {offsets,links,cols,rows};
}

function allocate(context,s,key) {
  const {device,shapes,buildRock,erode}=context;
  const {buffer,group,destroy}=resources(device);
  const {UNIFORM,STORAGE,COPY_SRC,COPY_DST,MAP_READ}=GPUBufferUsage;
  try {
    const g=foundation(s), n=s.width*s.height, bytes=16*n;
    const {offsets,links,cols,rows}=tiles(s,g.wells);
    const header=new Uint32Array([s.width,s.height,cols,s.count,0,0,0,0]);
    new Float32Array(header.buffer).set([s.miles/s.width,radius,relaxation,diffusion(s)],4);
    const base=new Float32Array(2*n);
    for (let i=0;i<n;i++) {
      base[2*i]=g.basement[i];
      base[2*i+1]=g.roughness[i];
    }
    const table=new Float32Array(s.count*350/stepKyr);
    for (let step=0;step<table.length/s.count;step++)
      for (const well of g.wells)
        table[step*s.count+well.id]=Math.sqrt(siteStrength(well,stepKyr*(step+1)));
    const cfg=buffer(32,UNIFORM|COPY_DST,header);
    const input=v=>buffer(v.byteLength,STORAGE|COPY_DST,v);
    const bed=input(base), index=input(offsets), neighbors=input(links), strengths=input(table);
    const profiles=buffer(links.length/4*64*8,STORAGE);
    const rock=buffer(bytes,STORAGE|COPY_SRC|COPY_DST);
    const heights=buffer(8*n,STORAGE|COPY_SRC|COPY_DST);
    const readback=buffer(bytes+8,COPY_DST|MAP_READ);
    const common={0:cfg,1:bed,2:index,3:neighbors,4:profiles};
    return {key,g,bytes,cols,rows,rock,heights,readback,destroy,time:0,fresh:true,
      init:group(shapes,common),
      uplift:group(buildRock,{...common,5:strengths,6:rock,7:heights}),
      erosion:group(erode,{0:cfg,6:rock,7:heights})};
  } catch (error) { destroy(); throw error; }
}

function unpack(s,g,data) {
  const n=s.width*s.height;
  const heat=new Float64Array(n), support=new Float64Array(n), peak=new Float64Array(n);
  const z=new Float64Array(n), sediment=new Float64Array(n);
  let drift=0;
  if (data[4*n+1]!==s.age/stepKyr) throw Error('Incomplete terrain step');
  for (let k=0;k<n;k++) {
    const i=4*k;
    heat[k]=data[i];
    support[k]=1850*heat[k];
    peak[k]=Math.max(data[i+3],support[k]);
    sediment[k]=data[i+2];
    drift+=sediment[k];
    z[k]=g.basement[k]+data[i+1]+sediment[k]+support[k];
    if (!Number.isFinite(z[k]+peak[k]) || data[i]<0 || data[i+1]<0)
      throw Error('Invalid rock field');
  }
  if (Math.abs(drift)>n*0.0001) throw Error('Sediment balance failed');
  return terrainSnapshot(s,{...g,z,heat,support,peak,sediment});
}

export async function geologyGPU(s) {
  const c=await kernels(shader,{shapes:'shapes',buildRock:'buildRock',erode:'erode'});
  const key=geologyKey(s);
  if (c.grid?.key!==key) {
    c.grid?.destroy();
    c.grid=null;
    c.grid=allocate(c,s,key);
  }
  const a=c.grid;
  try {
    const command=c.device.createCommandEncoder();
    if (s.age<a.time) {
      command.clearBuffer(a.rock);
      command.clearBuffer(a.heights);
      a.time=0;
    }
    if (a.time<s.age) {
      const pass=command.beginComputePass();
      function dispatch(pipeline,group) {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0,group);
        pass.dispatchWorkgroups(a.cols,a.rows);
      }
      if (a.fresh) dispatch(c.shapes,a.init);
      for (let year=a.time;year<s.age;year+=stepKyr) {
        dispatch(c.buildRock,a.uplift);
        dispatch(c.erode,a.erosion);
      }
      pass.end();
    }
    command.copyBufferToBuffer(a.rock,0,a.readback,0,a.bytes);
    command.copyBufferToBuffer(a.heights,0,a.readback,a.bytes,8);
    c.device.queue.submit([command.finish()]);
    await a.readback.mapAsync(GPUMapMode.READ);
    try {
      const result=unpack(s,a.g,new Float32Array(a.readback.getMappedRange()));
      a.time=s.age;
      a.fresh=false;
      return result;
    } finally { a.readback.unmap(); }
  } catch (error) { a.destroy(); c.grid=null; throw error; }
}
