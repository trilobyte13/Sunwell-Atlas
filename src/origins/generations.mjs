import { clamp, random, sites, siteStrength } from './region.mjs';
import { carbonFraction, sigma, basal, pressureStock, emitterHeight, luminosity } from './atmosphere.mjs';

export const horizon=2000; // kyr
export const historyDefaults=Object.freeze({
  history:true,count:2,separation:500,seed:48,age:160,ratio:1,detail:384,days:2,weather:false,
});

// The outer survey always includes a margin beyond the last loaded column.
// All positions and physical length scales stay fixed when changing detail.
export function historyGrid(count,separation,detail) {
  const centers=sites({count,separation,age:0,seed:0,ratio:1});
  const halfX=Math.max(...centers.map(w=>Math.abs(w.x)));
  const halfY=Math.max(...centers.map(w=>Math.abs(w.y)));
  const miles=Math.max((halfX+180)*2,(halfY+180)*3.2);
  const width=Math.min(detail,8*Math.ceil(miles/12));
  return {miles,width,height:width*5/8};
}

// Fixed sites can be reoccupied after a cooling interval. The timeline
// depends only on the seed and the site, never elevation or requested age.
export function episodes(s,w) {
  const list=[{birth:w.birth,death:w.death,peak:w.peak}];
  for (let i=1;list.at(-1).death<horizon;i++) {
    const value=c=>random(s.seed,w.id,100+i*5+c);
    const birth=list.at(-1).death+5*(30+Math.floor(value(0)*41));
    if (birth>=horizon) break;
    const death=birth+5*(40+Math.floor(value(1)*41));
    const scale=s.count===2 && w.id===1?s.ratio:1;
    list.push({birth,death,peak:scale*(0.75+0.5*value(2))});
  }
  return list;
}

export function historySites(s) {
  return sites(s).map(w=>{
    const events=episodes(s,w);
    const generation=Math.max(0,events.findLastIndex(e=>e.birth<=s.age));
    const current=events[generation];
    return {...w,...current,power:siteStrength(current,s.age),generation:generation+1,
      nextBirth:events[generation+1]?.birth,events};
  });
}

// The remote CO2 reservoir belongs to one hex per site. Approximate
// each hex by an equal-area disk with annular midpoint quadrature.
// This keeps pressure independent of the visible chart or its resolution.
export function unitFlux(distance) {
  const d2=Math.max(emitterHeight**2/256,distance*distance);
  return luminosity*emitterHeight/(4*Math.PI**2*Math.sqrt(d2)*(d2+emitterHeight**2));
}

export function ambientPressure(spacing,powers) {
  const radius=spacing*Math.sqrt(Math.sqrt(3)/(2*Math.PI));
  const rings=Math.ceil(radius/2);
  let total=0;
  for (const power of powers) {
    if (!power) continue;
    let released=0;
    for (let i=0;i<rings;i++) {
      const flux=basal+0.63*power*unitFlux((i+0.5)*radius/rings);
      released+=(2*i+1)*carbonFraction((flux/sigma)**0.25);
    }
    total+=released;
  }
  return pressureStock*clamp(total/(rings*rings*powers.length));
}
