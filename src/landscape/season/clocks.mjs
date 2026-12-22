import { types } from '../conduit/tracks.mjs';
import { history } from '../magma/parameters.mjs';
import { mile } from '../thermal/physics.mjs';

export const day=86400;
export const defaults=Object.freeze({
  type:'G',periodHr:24,yearDays:360,swing:150,distanceMi:500,radiusKm:150,
  turnKm:32,mixDepth:1500,speed:0.1,rise:1,closure:0.5,plumePct:0.1,gapM:250,
  vaporPct:1,opacity:0.1,threshold:0.1,background:0,refine:1,grid:1,
  neighbors:[],warmYears:1
});
export const neighborDefaults=Object.freeze({type:'M',periodHr:36,yearDays:420,
  swing:150,offset:0,phase:0,distanceMi:900,ridge:0});
export const limits={periodHr:[8,256],yearDays:[1,2922],swing:[0,300],distanceMi:[100,5000],
  radiusKm:[25,300],turnKm:[12,45],mixDepth:[100,10000],speed:[0,10],rise:[0.1,10],
  closure:[0,1],plumePct:[0,20],vaporPct:[0,100],opacity:[0,0.5],threshold:[0.001,100],
  background:[0,10000],offset:[-180,180],phase:[-180,180],ridge:[0,85],gapM:[0,5000]};

function validate(input,base) {
  for(const k of Object.keys(input)) if(!Object.hasOwn(base,k))throw RangeError('Unknown option '+k);
  const s={...base,...input};
  for(const [k,v] of Object.entries(s)) {
    const range=limits[k];
    if(range && (!Number.isFinite(v)||v<range[0]||v>range[1]))throw RangeError('Invalid '+k);
  }
  if(!types.includes(s.type))throw RangeError('Unknown stellar class');
  if(!Number.isInteger(s.periodHr)||!Number.isInteger(s.yearDays)||s.yearDays*24<=s.periodHr)
    throw RangeError('Use whole hours and Earth days. Each seasonal cycle must exceed its local day.');
  return s;
}
export function settings(input={}) {
  const s=validate(input,defaults);
  if(![1,2].includes(s.refine)||![1,2].includes(s.grid)||![0,1,2].includes(s.warmYears))throw RangeError('Invalid resolution');
  if(!Array.isArray(s.neighbors)||s.neighbors.length>2)throw RangeError('Choose up to two neighboring wells.');
  s.neighbors=s.neighbors.map(v=>validate(v,neighborDefaults));
  for(const v of [s,...s.neighbors])if(v.distanceMi*mile<3*s.radiusKm*1000)
    throw RangeError('Each observing distance must be at least three basin radii.');
  return s;
}

export function source(local,s) {
  const life=history(local.type,{expansion:20,solarK:5800});
  const star=life.at(life.knots[1][0]);
  const year=local.yearDays*day,period=local.periodHr*3600;
  const high=life.star.heightMi*mile,depth=s.turnKm*1000;
  const offset=(local.offset??0)*Math.PI/180,phase=(local.phase??0)/360;
  const amplitude=local.swing/100;
  // The Atlas exposure window has width 0.5*(1 - swing*cos(season))
  // around noon. Zero is local winter solstice. Extend its signed margin
  // to continuous height with a common slope at the rim. When the window
  // vanishes the daily oscillation can continue beneath the surface.
  function margin(t) {
    const u=t/period-phase;
    return 1-4*Math.abs(u-Math.round(u))-amplitude*Math.cos(2*Math.PI*t/year-offset);
  }
  function height(t) {
    const x=Math.max(-1,Math.min(1,margin(t)));
    if(x<=0)return depth*Math.sin(x*Math.PI/2);
    const k=Math.PI*depth/(2*high);
    return high*x*(k+x*(3-2*k+x*(k-2)));
  }
  return {star,height,margin,phase,amplitude,offset,year,period,depth,high,distance:local.distanceMi*mile,
    ridge:(local.ridge??0)*Math.PI/180};
}

export const experiments={
  winter:{},days:{yearDays:12},weeks:{yearDays:45},months:{yearDays:720},
  daily:{swing:0},fast:{speed:3},distant:{distanceMi:1000},
  spill:{gapM:5,warmYears:0},pair:{distanceMi:1000,neighbors:[{...neighborDefaults,offset:30}]},
  aligned:{distanceMi:1000,neighbors:[{...neighborDefaults,yearDays:360,periodHr:24}]},
  opposite:{distanceMi:1000,neighbors:[{...neighborDefaults,yearDays:360,offset:180}]},
  group:{distanceMi:1000,neighbors:[{...neighborDefaults,offset:35},{...neighborDefaults,type:'K',periodHr:56,yearDays:550,offset:-55,distanceMi:1400}]}
};
