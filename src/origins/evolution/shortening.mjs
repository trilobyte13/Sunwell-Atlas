import { coordinates, random } from '../region.mjs';
import { parcel, radiusMi, normalizeParcel } from './experiment.mjs';

// Two competing hypotheses for magma delivery. Both spend the same mass.
// The preferred directions persist across generations. The fraction of
// supply going down each branch can change between pulses.
export function source(s,offset,generation,offsetY=0) {
  if (!s.fabric) return parcel(s,offset,offsetY);
  const angle = (random(s.seed,0,701)-0.5)*Math.PI;
  const bend = (0.4+0.5*random(s.seed,0,702)) * (random(s.seed,0,703)<0.5 ? -1 : 1);
  const share = 0.21+0.19*random(s.seed,generation,704);
  const branch = (random(s.seed,generation,705)-0.5)*1.8;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const ca=Math.cos(bend),sa=Math.sin(bend);
  const weights = new Float64Array(s.width*s.height);
  let sum=0;
  for (let i=0;i<weights.length;i++) {
    const [x,y] = coordinates(s,i);
    const u = ((x-offset)*cos+(y-offsetY)*sin)/radiusMi;
    const v = ((y-offsetY)*cos-(x-offset)*sin)/radiusMi;
    const a = (u-branch)*ca+v*sa;
    const b = v*ca-(u-branch)*sa;
    const primary = (u/1.58)**2+(v/0.62)**2;
    const secondary = (a/1.14)**2+(b/0.43)**2;
    if (primary>20 && secondary>20 && u*u+v*v>20) continue;
    // A diffuse component represents magma that avoids the fractures.
    weights[i] = 0.2*Math.exp(-u*u-v*v) + 0.8*((1-share)*Math.exp(-primary)
      + share*2*Math.exp(-secondary));
    sum += weights[i];
  }
  return normalizeParcel(s,weights,sum);
}

// Finite strain in a north-south section. Remap material between the old
// and new cell faces by interval overlap. Closed boundary, unit out-of-plane
// width. The imposed displacement is strongest near the old core and tapers
// smoothly to zero. No crust or heat is created during this diagnostic.
export function shorten(s,c,fraction) {
  if (!Number.isFinite(fraction) || fraction<0 || fraction>0.5) throw RangeError('Invalid shortening');
  if (!fraction) return;
  const w=s.width,h=s.height,scale=s.miles/w/(2*radiusMi);
  const stocks = [c.root,c.strengthened,c.inherited].filter(Boolean);
  const next = stocks.map(a=>new Float64Array(a.length));
  for(let col=0;col<w;col++) {
    const x=(col+0.5-w/2)*scale;
    function face(j) {
      const y=j-h/2;
      return j-y*fraction*Math.exp(-x*x-(y*scale)**2)*Math.cos(Math.PI*y/h)**2;
    }
    let start=0;
    for(let row=0;row<h;row++) {
      const end=row===h-1 ? h : face(row+1);
      const k=row*w+col;
      for(let dest=Math.floor(start);dest<end;dest++) {
        const weight=(Math.min(end,dest+1)-Math.max(start,dest))/(end-start);
        for(let j=0;j<stocks.length;j++) next[j][dest*w+col] += stocks[j][k]*weight;
      }
      start=end;
    }
  }
  stocks.forEach((a,j)=>a.set(next[j]));
}
