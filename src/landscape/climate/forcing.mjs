import { mile } from '../thermal/physics.mjs';
import { sky,efficacy } from '../descent/light.mjs';
import { well,budget } from '../season/sun.mjs';
import { timeline } from '../season/events.mjs';
import { streak } from '../season/study.mjs';

export function geometry({s,scale}) {
  const inner=s.radiusKm*1000,outer=Math.max(12e6,4*Math.round(2600*scale)*mile);
  const n=s.grid*Math.ceil(14*Math.log(outer/inner));
  const edge=Float64Array.from({length:n+1},(_,i)=>inner*(outer/inner)**(i/n));
  const area=new Float64Array(n),r=new Float64Array(n),deposition=new Float64Array(n);
  let sum=0;
  for(let i=0;i<n;i++) {
    const a=edge[i],b=edge[i+1];
    area[i]=Math.PI*(b-a)*(b+a);
    r[i]=(a+b)/2;
    // Effective atmospheric absorption per unit area outside the rim.
    // Normalize across annuli so this never adds more than the assigned power.
    deposition[i]=Math.exp(-(r[i]-inner)/150000);
    sum+=deposition[i]*area[i];
  }
  for(let i=0;i<n;i++)deposition[i]/=sum;
  return {n,edge,r,area,deposition};
}

// Integral of a point source's positive vertical component over each
// annulus. The fraction landing inside the basin belongs to the well.
export function illuminate(grid,z,powerDt,target,offset=0) {
  if(z<=0)return;
  let last=z/Math.sqrt(z*z+grid.edge[0]**2);
  for(let i=0;i<grid.n;i++) {
    const next=z/Math.sqrt(z*z+grid.edge[i+1]**2);
    target[offset+i]+=powerDt*.5*(last-next)/grid.area[i];
    last=next;
  }
}

export function forcing(params,grid,progress) {
  const {c,s,star,distances}=params;
  const basin=well(s,s),src=basin.src,year=src.year;
  const bins=s.refine*Math.ceil(Math.max(64,year/10800,12*year/src.period)),dt=year/bins;
  const steps=s.refine*Math.ceil(Math.max(256,year/1800,72*year/src.period));
  const incident=new Float64Array(bins*grid.n),basinHeat=new Float64Array(bins);
  const lm=star.power*efficacy(star.kelvin);
  const sites=distances.map(distanceMi=>{
    const optics=sky({distanceMi,opacity:s.opacity,refine:1,plumeK:2200,plumeKm:10,lakeK:1500});
    return {optics,night:streak(),minimum:Infinity};
  });
  progress?.(8);
  const prior=timeline([src],-1.5*year,-year/2,steps);
  for(let j=1;j<prior.length;j++) {
    const d=prior[j]-prior[j-1];
    basin.advance(prior[j]-d/2,d,false);
    if(j%8192===0)progress?.(8+Math.floor(18*j/prior.length));
  }
  const before=basin.audit(),times=timeline([src],-year/2,year/2,steps);
  const hidden=streak();
  for(let i=1;i<times.length;i++) {
    const left=times[i-1],d=times[i]-left;
    hidden.update(src.height(left+d/2)<=-star.radius,left,d);
  }
  const winter=hidden.read();
  const signal={};
  let midMelt=0;
  for(let i=1;i<times.length;i++) {
    let left=times[i-1];
    const right=times[i],d=right-left,t=left+d/2;
    basin.advance(t,d,false,signal);
    if(left<=0&&right>0)midMelt=basin.b.melt[0];
    if(signal.hidden && t>=winter.begin && t<=winter.end) {
      for(const p of sites) {
        const a=p.optics;
        const lux=signal.open*lm*a.rim.beam(signal.cut)+signal.lumens*a.rim.lake+signal.plumeW*a.plumePerW;
        p.minimum=Math.min(p.minimum,lux);
        p.night.update(lux<=s.threshold,left,d);
      }
    }
    // Split on thermal bin edges. Do not drop or duplicate any exposure
    // when a contact falls between two climate steps.
    let k=Math.max(0,Math.floor((left+year/2)/dt));
    while(left<right && k<bins) {
      const end=Math.min(right,(k+1)*dt-year/2);
      if(end>left) {
        const weight=(end-left)/dt;
        illuminate(grid,signal.z,star.power*weight,incident,k*grid.n);
        basinHeat[k]+=signal.basinW*weight*c.capture/100;
        left=end;
      }
      k++;
    }
    if(i%8192===0)progress?.(26+Math.floor(24*i/times.length));
  }
  const audit=budget(before,basin.audit());
  const stations=sites.map(({night,minimum},i)=>({
    distance:distances[i],dark:night.read(),minimum:Number.isFinite(minimum)?minimum:null
  }));
  return {dt,bins,incident,basinHeat,year,winter,stations,audit,midMelt};
}
