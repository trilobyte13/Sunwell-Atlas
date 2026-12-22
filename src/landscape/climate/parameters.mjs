import { settings,source } from '../season/clocks.mjs';
import { mile } from '../thermal/physics.mjs';

export const defaults=Object.freeze({
  type:'G',periodHr:24,yearDays:360,swing:150,threshold:0.1,opacity:0.1,speed:0.1,
  sea:70,depth:50,diffusion:0.1,emissivity:0.61,capture:10,geothermal:0.5,
  radiusKm:0,cycles:12,refine:1,extra:0
});
export const ranges={
  sea:[0,95],depth:[2,200],diffusion:[0,2],emissivity:[.4,1],capture:[0,100],
  geothermal:[0,20],cycles:[0,30],radiusKm:[0,300],extra:[0,5000]
};
export const presets={
  FmonthsDeep:{type:'F',yearDays:720,depth:150},
  coast:{},inland:{sea:0},shelf:{depth:10},deep:{depth:150},
  still:{diffusion:0},strong:{diffusion:.5},cold:{capture:0,geothermal:0},
  weeks:{yearDays:90},months:{yearDays:720},extreme:{periodHr:256,yearDays:2922}
};

export function configure(input={}) {
  const c={...defaults,...input};
  for(const key of Object.keys(c)) {
    if(!Object.hasOwn(defaults,key))throw RangeError('Unknown option '+key);
    const range=ranges[key],v=c[key];
    if(range && (!Number.isFinite(v)||v<range[0]||v>range[1]))throw RangeError('Invalid '+key);
  }
  if(!Number.isInteger(c.cycles))throw RangeError('Use whole prior cycles.');
  const {type,periodHr,yearDays,swing,threshold,opacity,speed,refine}=c;
  const p=settings({type,periodHr,yearDays,swing,threshold,opacity,speed,refine,grid:refine,distanceMi:1000});
  const star=source(p,p).star;
  // Compare similar flux scales across classes. Keep the G reference
  // radius and the 25 km floor of the basin model.
  const scale=Math.sqrt(star.power/52212123184110330);
  const radiusKm=c.radiusKm||Math.max(25,Math.round(150*scale));
  const s=settings({...p,radiusKm});
  const start=Math.ceil(3000*radiusKm/mile);
  if(c.extra && c.extra<start)throw RangeError('The observer must be at least '+start+' miles from this well.');
  const stations=[300,350,400,450,500,550,...Array.from({length:25},(_,i)=>600+25*i),880,885,890,895,
    1300,1450,1650,1900,2200,2600].map(x=>Math.round(x*scale));
  const distances=[...new Set([start,...stations.filter(v=>v>start),...([500,1000,c.extra].filter(v=>v>=start))])].sort((a,b)=>a-b);
  return {c,s,star,distances,scale};
}
