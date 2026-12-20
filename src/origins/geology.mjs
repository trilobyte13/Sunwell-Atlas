// Distances in miles on the map, elevations in metres, time in kyr.
// The two sites are independent of water depth, crust height and each other.
export const defaults = Object.freeze({
  age: 160, days: 2, separation: 110, ratio: 1, seed: 48, width: 112, height: 70,
});
export const span = 336;
export const stepKyr = 5;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sq = x => x * x;

export function sites({ age, separation, ratio }) {
  function well(side, birth, death, power) {
    const strength = clamp((age - birth) / 15) * clamp((death - age) / 20);
    return {
      name: side < 0 ? 'West' : 'East', x: side * separation / 2, y: 0,
      birth, death, power: strength * power,
    };
  }
  return [well(-1, 5, 255, 1), well(1, 65, 425, ratio)];
}

// Basement roughness doubles as a spatially correlated strength variation.
function noise(seed, x, y) {
  // Fixed integer hashing keeps the relief reproducible across browsers.
  function lattice(i, j) {
    let h = seed ^ Math.imul(i, 0x1f1f1f1f) ^ Math.imul(j, 0x568722e3);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  }
  const smooth = t => t*t*(3-2*t);
  let weight = 0.50, sum = 0;
  for (let scale = 52; scale > 3; scale *= 0.5) {
    const a = x / scale, b = y / scale, i = Math.floor(a), j = Math.floor(b);
    const u = smooth(a-i), v = smooth(b-j);
    sum += weight * ((1-v)*((1-u)*lattice(i,j) + u*lattice(i+1,j))
      + v*((1-u)*lattice(i,j+1) + u*lattice(i+1,j+1)));
    [x,y] = [0.8*x - 0.6*y + 83,0.6*x + 0.8*y - 43];
    weight *= 0.61;
  }
  return sum;
}

export function coordinates(config, k) {
  const { width, height } = config;
  const dx = span / width;
  return [(k % width + 0.5 - width / 2) * dx,
    (Math.floor(k / width) + 0.5 - height / 2) * dx];
}

// A well couples heat into a broad patch of mantle. A narrower volcanic
// shield can build above it. No fault directions or plate boundaries are
// prescribed. Horizontal scale and uplift rate are scenario parameters.
function shape(config, site) {
  const count = config.width * config.height;
  const plume = new Float32Array(count), shield = plume.slice();
  for (let k = 0; k < count; k++) {
    const [x, y] = coordinates(config, k);
    const r = Math.hypot(x - site.x, y);
    const rough = noise(config.seed + 11, x, y);
    plume[k] = Math.exp(-sq(r / 53));
    const flank = Math.exp(-sq((r - 24) / 17));
    const hole = 1 - Math.exp(-sq(r / 14));
    shield[k] = (1 + rough * 0.52) * 1.55 * flank * hole;
  }
  return { plume, shield };
}

// Thin-plate kinematics: bending of a hot dome stretches the upper skin.
// Approximate tensile strain by -halfThickness * minimum principal
// curvature. This diagnoses extension, not a resolved rupture or plate.
export function tension(support, k, width) {
  if (k < width || k >= support.length - width || !(k % width) || k % width === width-1) return 0;
  const dx = span * 1609.344 / width;
  const xx = support[k-1] - 2 * support[k] + support[k+1];
  const yy = support[k-width] - 2 * support[k] + support[k+width];
  const xy = (support[k-width-1] + support[k+width+1] - support[k-width+1] - support[k+width-1]) / 4;
  const smallest = (xx + yy - Math.hypot(xx - yy, 2 * xy)) / (2 * dx * dx);
  return Math.max(0, -3000 * smallest);
}

// A sealed survey basin uses an inventory in water-equivalent metres.
// Its free surface moves when the seafloor rises or founders.
export function waterLevel(z, volume) {
  let lo = Infinity, hi = -Infinity;
  for (const v of z) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  hi += volume / z.length;
  for (let step = 0; step < 36; step++) {
    const mid = (lo + hi) / 2;
    let total = 0;
    for (const v of z) total += Math.max(0, mid - v);
    if (total < volume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// Diffusive hillslope transport. Every exported metre is deposited in a
// neighbor. Use the same previous surface for every edge in a step.
export function weather(z, width, changes) {
  changes.fill(0);
  function edge(i, j) {
    const q = (z[i] - z[j]) * 0.018;
    changes[i] -= q;
    changes[j] += q;
  }
  for (let k = 0; k < z.length; k++) {
    if (k % width) edge(k - 1, k);
    if (k >= width) edge(k - width, k);
  }
}

export function evolve(config) {
  const { width, height, seed, age } = config;
  const n = width * height;
  const field = () => new Float64Array(n);
  const basement = field(), crust = field(), heat = field(), extension = field();
  const support = field(), peak = field(), strength = field();
  const z = field(), changes = field(), sediment = field(), sinking = field();
  const bands = sites(config).map(site => shape(config, site));
  let volume = 0;
  for (let k = 0; k < n; k++) {
    const [x, y] = coordinates(config, k);
    basement[k] = z[k] = -3900 + 1100 * noise(seed, x, y);
    volume -= z[k];
    strength[k] = 0.001 * (1 + noise(seed + 23, x, y) * 0.72);
  }
  for (let time = stepKyr; time <= age; time += stepKyr) {
    const wells = sites({ ...config, age: time });
    for (let k = 0; k < n; k++) {
      let mantle = 0, rock = 0;
      for (let j = 0; j < wells.length; j++) {
        const f = Math.sqrt(wells[j].power);
        mantle += f * bands[j].plume[k];
        rock += f * bands[j].shield[k];
      }
      // Thermal support decays after shutdown. Distant unheated crust
      // has no reason to subduct merely because it is cool.
      heat[k] += (1 - Math.exp(-stepKyr / 45)) * (mantle - heat[k]);
      support[k] = 1850 * heat[k];
      peak[k] = Math.max(peak[k], support[k]);
      sinking[k] = peak[k] - support[k];
      // Net construction, with increasing load compensation at height.
      crust[k] += stepKyr * 23 * rock / (1 + crust[k] / 7000);
    }
    for (let k = 0; k < n; k++) {
      extension[k] = tension(support, k, width) / strength[k];
      z[k] = basement[k] + crust[k] + sediment[k] + support[k];
    }
    weather(z, width, changes);
    for (let k = 0; k < n; k++) {
      sediment[k] += changes[k];
      z[k] += changes[k];
    }
  }
  const level = waterLevel(z, volume);
  const depth = field();
  for (let k = 0; k < n; k++) {
    z[k] -= level;
    depth[k] = Math.max(0, -z[k]);
  }
  return { z, depth, heat, sediment, sinking, extension, level, volume };
}
