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
function shape(config,site,roughness) {
  const {width,height}=config, dx=span/width;
  // Beyond 541 miles even the wider Gaussian rounds to zero in a
  // Float32 field. Keep just the affected rectangle for each well.
  const lo=clamp(Math.floor((site.x-541)/dx+width/2),0,width);
  const hi=clamp(Math.ceil((site.x+541)/dx+width/2),0,width);
  const top=clamp(Math.floor(((site.y??0)-541)/dx+height/2),0,height);
  const bottom=clamp(Math.ceil(((site.y??0)+541)/dx+height/2),0,height);
  const plume=new Float32Array((hi-lo)*(bottom-top)), shield=plume.slice();
  let i=0;
  for(let row=top;row<bottom;row++) for(let col=lo;col<hi;col++) {
    const k=row*width+col;
    const [x,y]=coordinates(config,k);
    const r=Math.hypot(x-site.x,y-(site.y??0));
    plume[i]=Math.exp(-sq(r/53));
    const flank=Math.exp(-sq((r-24)/17)), hole=1-Math.exp(-sq(r/14));
    shield[i++]=(1+roughness[k]*0.52)*1.55*flank*hole;
  }
  return {lo,hi,top,bottom,plume,shield};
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

function initialize(config) {
  const {width,height,seed}=config, n=width*height;
  const field=()=>new Float64Array(n);
  const basement=field(), strength=field(), roughness=field();
  let volume=0;
  for (let k=0;k<n;k++) {
    const [x,y]=coordinates(config,k);
    basement[k]=-3900+1100*noise(seed,x,y);
    volume-=basement[k];
    strength[k]=0.001*(1+noise(seed+23,x,y)*0.72);
    roughness[k]=noise(seed+11,x,y);
  }
  const bands=sites(config).map(site=>shape(config,site,roughness));
  return {bands,basement,strength,volume,time:0,z:basement.slice(),crust:field(),
    heat:field(),support:field(),peak:field(),changes:field(),sediment:field(),
    mantle:field(),rock:field()};
}

// Hold one forward checkpoint per worker. The returned snapshot owns
// disjoint buffers so postMessage can transfer it without detaching the cache.
export function evolve(config,cache) {
  const {width,height,age,ratio,seed,separation}=config;
  const key=[width,height,ratio,seed,separation].join('/');
  const g=cache?.key===key && cache.state.time<=age ? cache.state : initialize(config);
  const {bands,basement,strength,volume,crust,heat,support,peak,changes,sediment,mantle,rock}=g;
  const n=g.z.length, relaxation=1-Math.exp(-stepKyr/45);
  for (let time=g.time+stepKyr;time<=age;time+=stepKyr) {
    const wells=sites({...config,age:time});
    mantle.fill(0);
    rock.fill(0);
    for (let j=0;j<wells.length;j++) {
      const f=Math.sqrt(wells[j].power);
      if (!f) continue;
      const {lo,hi,top,bottom,plume,shield}=bands[j];
      let i=0;
      for (let row=top;row<bottom;row++) {
        const end=row*width+hi;
        for (let k=row*width+lo;k<end;k++) {
          mantle[k]+=f*plume[i];
          rock[k]+=f*shield[i++];
        }
      }
    }
    for (let k=0;k<n;k++) {
      heat[k]+=relaxation*(mantle[k]-heat[k]);
      support[k]=1850*heat[k];
      peak[k]=Math.max(peak[k],support[k]);
      crust[k]+=stepKyr*23*rock[k]/(1+crust[k]/7000);
      g.z[k]=basement[k]+crust[k]+sediment[k]+support[k];
    }
    weather(g.z,width,changes);
    for (let k=0;k<n;k++) {
      sediment[k]+=changes[k];
      g.z[k]+=changes[k];
    }
    g.time=time;
  }
  if (cache) {cache.key=key;cache.state=g;}
  const level=waterLevel(g.z,volume);
  const z=g.z.slice(), depth=new Float64Array(n);
  const sinking=new Float64Array(n), extension=new Float64Array(n);
  // Diagnostic layers never influence a later step.
  for (let k=0;k<n;k++) {
    extension[k]=tension(support,k,width)/strength[k];
    sinking[k]=peak[k]-support[k];
    z[k]-=level;
    depth[k]=Math.max(0,-z[k]);
  }
  return {z,depth,heat:heat.slice(),sediment:sediment.slice(),sinking,extension,level,volume};
}
