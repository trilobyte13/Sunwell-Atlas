// One invocation per column. Match the order of operations in transportCPU.
struct Config { width: u32, height: u32, fallout: f32, pad: f32 }
@group(0) @binding(0) var<uniform> cfg: Config;
@group(0) @binding(1) var<storage,read> faces: array<vec4f>;
@group(0) @binding(2) var<storage,read> params: array<vec4f>;
@group(0) @binding(3) var<storage,read> prior: array<vec4f>;
@group(0) @binding(4) var<storage,read_write> result: array<vec4f>;
@group(0) @binding(5) var<storage,read_write> condensed: array<f32>;

fn flux(speed: vec3f, a: vec3f, b: vec3f) -> vec3f {
  return speed * select(a, b, speed < vec3f(0.0));
}

@compute @workgroup_size(8,8)
fn advance(@builtin(global_invocation_id) pos: vec3u) {
  if (pos.x >= cfg.width || pos.y >= cfg.height) { return; }
  let k = pos.y * cfg.width + pos.x;
  let column = prior[k].xyz;
  let p = params[k];
  var m = column;
  if (pos.x+1u < cfg.width) { m -= flux(faces[k].xzz, column, prior[k+1u].xyz); }
  if (pos.y+1u < cfg.height) { m -= flux(faces[k].yww, column, prior[k+cfg.width].xyz); }
  if (pos.x > 0u) { m += flux(faces[k-1u].xzz, prior[k-1u].xyz, column); }
  if (pos.y > 0u) { m += flux(faces[k-cfg.width].yww, prior[k-cfg.width].xyz, column); }
  let low = m.x + p.x;
  let lifted = low * p.w;
  let high = m.y + lifted;
  let lowExcess = max(0.0, low-lifted-p.y);
  let highExcess = max(0.0, high-p.z);
  condensed[k] += lowExcess + highExcess;
  let cloud = m.z + highExcess + lowExcess;
  let rain = cfg.fallout * cloud;
  result[k] = vec4f(low-lifted-lowExcess, high-highExcess, cloud-rain, prior[k].w+rain);
}
