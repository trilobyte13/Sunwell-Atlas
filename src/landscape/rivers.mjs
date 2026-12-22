import { drainage } from '../origins/drainage.mjs';
import { layer, move, excavate, thickness } from './rock.mjs';

// Distribute the load at a mouth over wet shelf cells within 55 km.
// The river's terminal cell is always included. Restrict the fan to
// water reachable without crossing a headland or an intervening island.
function fan(s,g,load,mouth) {
  const w=s.width, x0=mouth%w,y0=Math.floor(mouth/w);
  const seen=new Set([mouth]),queue=[mouth],weights=[];
  let total=0;
  for(let p=0;p<queue.length;p++) {
    const k=queue[p],x=k%w,y=Math.floor(k/w);
    const weight=Math.exp(-s.dx*Math.hypot(x-x0,y-y0)/24000);
    total+=weight;
    weights.push(weight);
    for(const j of [k-1,k+1,k-w,k+w]) {
      if(j<0 || j>=g.bed.length || seen.has(j) || g.bed[j]>=0 || Math.abs(j%w-x)>1) continue;
      if(s.dx*Math.hypot(j%w-x0,Math.floor(j/w)-y0)>55000) continue;
      seen.add(j); queue.push(j);
    }
  }
  const m=load.mafic[mouth]/total, f=load.felsic[mouth]/total;
  for(let p=0;p<queue.length;p++) {
    g.sediment.mafic[queue[p]]+=m*weights[p];
    g.sediment.felsic[queue[p]]+=f*weights[p];
  }
  g.marineVolume+=thickness(load,mouth);
}

// wetMyr is an explicit sensitivity scenario, not a rainfall forecast.
// Buried depressions trap sediment below their spill elevation. Transport
// uses old gradients so deposition cannot reroute this interval's water.
export function routeSediment(s,g,wetMyr,rain=null) {
  if(!wetMyr || !s.runoff) return;
  const z=g.bed;
  const {land,down,slope,distance,basin}=drainage(z,s.width);
  const units=new Float64Array(z.length);
  const load=layer(z.length), outlets=new Set();
  for(let p=land.length-1;p>=0;p--) {
    const k=land[p],j=down[k];
    // Optional local wet fraction weights contributing area upstream.
    // A dry cell may still receive runoff from an illuminated watershed.
    units[k]+=rain ? rain[k] : 1;
    const area=units[k];
    units[j]+=area;
    const ds=(distance[k]||1)*s.dx;
    const fall=slope[k]*distance[k];
    // Exponential integration of a linear slope term with fixed receiver.
    // sqrt(contributing area in m²) / reach length is dimensionless.
    // A coarse channel cell cannot incise its entire footprint at the
    // centerline rate. Scale by an assumed 8 km valley belt swept over
    // geological time. This is a subgrid area fraction, not river width.
    // On the rift grid the swept belt narrows with discharge upstream.
    // At 10,000 km² of contributing area it reaches its 8 km cap.
    // In small basins the integrated erosion then scales with A*fall,
    // independent of how many headwater cells the mesh produces.
    const width=rain ? Math.min(8000,0.08*Math.sqrt(area)*s.dx) : 8000;
    const fraction=Math.min(1,width/s.dx);
    const response=2.5*wetMyr*s.runoff*Math.sqrt(area)*s.dx/ds*fraction;
    const incision=Math.max(0,fall)*-Math.expm1(-response);
    if(basin[k]<0 && incision>0) {
      const cut=excavate(g,k,load,k,incision);
      g.riverVolume+=cut;
      g.cut[k]+=cut;
    }
    // Keep the physical catchment scale fixed across grids. Preserve
    // the earlier survey as an explicit native-cell control.
    const catchmentScale=rain ? 16093.44 : s.dx;
    const length=20000+180000*Math.min(1,Math.sqrt(area)*slope[k]/(0.04*catchmentScale));
    const retained=basin[k]>=0?1:-Math.expm1(-ds/length);
    move(load,k,g.sediment,k,retained);
    move(load,k,load,j,1);
    if(z[j]<0) outlets.add(j);
  }
  for(const k of outlets) if(thickness(load,k)>0) fan(s,g,load,k);
  for(const k of land) if(thickness(load,k)>1e-8) throw Error('Unrouted load at '+k);
}
