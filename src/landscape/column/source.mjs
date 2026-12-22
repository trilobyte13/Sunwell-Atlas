import { configure } from '../climate/parameters.mjs';
import { geometry,illuminate } from '../climate/forcing.mjs';
import { well,budget } from '../season/sun.mjs';
import { timeline } from '../season/events.mjs';
import { streak } from '../season/study.mjs';
import { efficacy,scatter,point } from '../descent/light.mjs';

export const sites={
  harbor:{type:'F',yearDays:720,depth:150,distance:1061},
  coast:{type:'G',yearDays:360,depth:50,distance:900}
};

// Record the actual basin and finite-disk contacts only once per site.
// Retain the visible components and nonradiative exhaust separately.
export function record({distance,...input},refine=1) {
  const p=configure({...input,refine}),g=geometry(p);
  const s={...p.s,distanceMi:distance},basin=well(s,s),src=basin.src;
  const {year,period,star}=src;
  const steps=refine*Math.ceil(Math.max(256,year/1800,72*year/period));
  const bins=refine*Math.ceil(Math.max(64,year/10800,12*year/period));
  const dt=year/bins,incident=new Float64Array(bins*g.n);
  const before=timeline([src],-1.5*year,-year/2,steps);
  for(let i=1;i<before.length;i++) {
    const d=before[i]-before[i-1];
    basin.advance(before[i]-d/2,d,false);
  }
  const times=timeline([src],-year/2,year/2,steps);
  const radiation=new Float64Array(bins),rock=new Float64Array(bins),exhaust=new Float64Array(bins);
  const initial=basin.audit(),hidden=streak(),samples=[],signal={};
  const lm=efficacy(star.kelvin)*star.power;
  for(let i=1;i<times.length;i++) {
    const l=times[i-1],r=times[i],d=r-l;
    const prior=basin.b.led.vaporKg;
    const x=basin.advance((l+r)/2,d,true,signal);
    const kg=(basin.b.led.vaporKg-prior)/d;
    hidden.update(x.hidden,l,d);
    if(x.hidden)samples.push({l,r,lake:x.lake,beam:x.beam,hot:x.cloud,lumens:signal.lumens,
      shaft:lm*signal.open*(1-signal.cut)/2});
    let left=l,k=Math.max(0,Math.floor((l+year/2)/dt));
    while(left<r&&k<bins) {
      const end=Math.min(r,(k+1)*dt-year/2);
      if(end>left) {
        const weight=(end-left)/dt;
        illuminate(g,x.z,star.power*weight,incident,k*g.n);
        radiation[k]+=signal.basinW*weight;
        rock[k]+=kg*weight;
        exhaust[k]+=x.vapor*(1-s.vaporPct/100)*weight/d;
        left=end;
      }
      k++;
    }
  }
  const winter=hidden.read(),audit=budget(initial,basin.audit());
  const night=samples.filter(x=>x.l>=winter.begin&&x.r<=winter.end);
  // Horizontal illuminance from a pointlike isotropic cloud per lumen,
  // including direct light and the existing one-scatter atmosphere.
  const response=Array.from({length:17},(_,i)=>{
    const h=i*1000;
    return scatter(src.distance,h,s.opacity).isotropic+point(src.distance,h,s.opacity);
  });
  return {p,g,dt,bins,year,incident,winter,night,radiation,rock,exhaust,audit,response,distance};
}
