// Only connected, liquid columns are submitted. link[k] holds the
// east/south/west/north compact indices. A self link is impermeable.
struct Params { cells:u32, rate:f32, gain:f32, pad:f32 }
@group(0) @binding(0) var<uniform> cfg:Params;
@group(0) @binding(1) var<storage,read> link:array<vec4u>;
@group(0) @binding(2) var<storage,read> base:array<vec4f>;
@group(0) @binding(3) var<storage,read> wind:array<vec2f>;
@group(0) @binding(4) var<storage,read> prior:array<vec4f>;
@group(0) @binding(5) var<storage,read_write> result:array<vec4f>;
@group(0) @binding(6) var<storage,read_write> completed:u32;

fn velocity(k:u32) -> vec2f {
  return prior[k].zw+cfg.gain*(wind[k]-prior[k].zw);
}

// Positive q flows out on the surface and back at depth. Use local
// temperature differences to avoid cancellation of large absolute fluxes.
fn exchange(t:vec2f, depth:f32, j:u32, speed:f32) -> vec3f {
  let q=speed*cfg.rate*min(depth,base[j].z);
  let difference=(base[j].xy+prior[j].xy)-t;
  return vec3f(max(-q,0.0)*difference.x,max(q,0.0)*difference.y,q);
}

@compute @workgroup_size(64)
fn currents(@builtin(global_invocation_id) id:vec3u) {
  let k=id.x;
  if (k>=cfg.cells) {return;}
  let t=base[k].xy+prior[k].xy;
  let depth=base[k].z;
  let adjacent=link[k];
  let v=velocity(k);
  var balance=vec3f(0.0);
  if (adjacent.x!=k) {balance+=exchange(t,depth,adjacent.x,v.x);}
  if (adjacent.y!=k) {balance+=exchange(t,depth,adjacent.y,v.y);}
  if (adjacent.z!=k) {balance+=exchange(t,depth,adjacent.z,-velocity(adjacent.z).x);}
  if (adjacent.w!=k) {balance+=exchange(t,depth,adjacent.w,-velocity(adjacent.w).y);}
  let vertical=max(vec2f(balance.z,-balance.z),vec2f(0.0))*(t.yx-t);
  let delta=prior[k].xy+(balance.xy+vertical)/depth;
  result[k]=vec4f(delta,v);
  if (k==0u) {completed+=1u;}
}
