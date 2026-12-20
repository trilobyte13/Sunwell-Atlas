// Each 8x8 tile has a list of the wells that can affect its cells.
// Precompute radial profiles once and reuse them across geological time.
struct Grid {
  width:u32, height:u32, cols:u32, count:u32,
  miles:f32, radius:f32, relax:f32, diffusion:f32
}
@group(0) @binding(0) var<uniform> cfg:Grid;
@group(0) @binding(1) var<storage,read> base:array<vec2f>;
@group(0) @binding(2) var<storage,read> offsets:array<u32>;
@group(0) @binding(3) var<storage,read> links:array<vec4f>;
@group(0) @binding(4) var<storage,read_write> profiles:array<vec2f>;
@group(0) @binding(5) var<storage,read> strengths:array<f32>;
@group(0) @binding(6) var<storage,read_write> rock:array<vec4f>;
@group(0) @binding(7) var<storage,read_write> heights:array<vec2f>;

@compute @workgroup_size(8,8)
fn shapes(@builtin(global_invocation_id) p:vec3u,
          @builtin(workgroup_id) tile:vec3u,@builtin(local_invocation_index) lane:u32) {
  if (p.x>=cfg.width || p.y>=cfg.height) {return;}
  let k=p.y*cfg.width+p.x;
  let t=tile.y*cfg.cols+tile.x;
  let xy=(vec2f(p.xy)+0.5-0.5*vec2f(f32(cfg.width),f32(cfg.height)))*cfg.miles;
  for (var i=offsets[t];i<offsets[t+1u];i++) {
    let r=distance(xy,links[i].xy);
    let a=r/53.0;
    let b=(r-24.0)/17.0;
    let c=r/14.0;
    let shield=(1.0+base[k].y*0.52)*1.55*exp(-b*b)*(1.0-exp(-c*c));
    profiles[64u*i+lane]=select(vec2f(0.0),vec2f(exp(-a*a),shield),r<=cfg.radius);
  }
}

@compute @workgroup_size(8,8)
fn buildRock(@builtin(global_invocation_id) p:vec3u,
             @builtin(workgroup_id) tile:vec3u,@builtin(local_invocation_index) lane:u32) {
  if (p.x>=cfg.width || p.y>=cfg.height) {return;}
  let k=p.y*cfg.width+p.x;
  let t=tile.y*cfg.cols+tile.x;
  let step=u32(heights[k].y);
  var forcing=vec2f(0.0);
  for (var i=offsets[t];i<offsets[t+1u];i++) {
    forcing+=strengths[step*cfg.count+u32(links[i].z)]*profiles[i*64u+lane];
  }
  let old=rock[k];
  let heat=old.x+cfg.relax*(forcing.x-old.x);
  let support=1850.0*heat;
  let crust=old.y+115.0*forcing.y/(1.0+old.y/7000.0);
  rock[k]=vec4f(heat,crust,old.z,max(old.w,support));
  heights[k]=vec2f(base[k].x+crust+old.z+support,f32(step+1u));
}

// Read one immutable height field. Opposite edges contribute equal
// and opposite sediment fluxes. No material leaves the survey perimeter.
@compute @workgroup_size(8,8)
fn erode(@builtin(global_invocation_id) p:vec3u) {
  if (p.x>=cfg.width || p.y>=cfg.height) {return;}
  let k=p.y*cfg.width+p.x;
  let z=heights[k].x;
  var change=0.0;
  if (p.x>0u) {change+=heights[k-1u].x-z;}
  if (p.y>0u) {change+=heights[k-cfg.width].x-z;}
  if (p.x+1u<cfg.width) {change+=heights[k+1u].x-z;}
  if (p.y+1u<cfg.height) {change+=heights[k+cfg.width].x-z;}
  rock[k].z+=cfg.diffusion*change;
}
