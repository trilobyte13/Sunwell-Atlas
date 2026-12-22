import { day } from '../season/clocks.mjs';
import { mile } from '../thermal/physics.mjs';
import { configure } from './parameters.mjs';
import { geometry,forcing } from './forcing.mjs';
import { freezing,iceEnergy,columnModel } from './balance.mjs';

function observer(station,grid,climate,f,sea,frames) {
  const distance=station.distance*mile,r=grid.r;
  const high=r.findIndex(x=>x>=distance),low=high-1;
  const w=(distance-r[low])/(r[high]-r[low]);
  const read=a=>a[low]+(a[high]-a[low])*w;
  const {dark}=station;
  const q={...station,solar:read(climate.mean),basin:read(grid.deposition)*climate.lake,
    min:Infinity,max:-Infinity,mean:0,freeze:0,winterLow:Infinity,darkLow:Infinity,
    ice:0,iceDays:0,boiled:false,series:[]};
  const stride=Math.ceil(f.bins/900);
  let start,prev,initialIce,initialWater,bottom=Infinity,top=-Infinity;
  function record(k) {
    const t=f.dt*k-f.year/2,x=read(climate.temp);
    const ice=sea?((1-w)*Math.max(0,-climate.water[low])+w*Math.max(0,-climate.water[high]))/iceEnergy:0;
    const water=sea?freezing+((1-w)*Math.max(0,climate.water[low])+w*Math.max(0,climate.water[high]))/climate.waterCapacity:null;
    if(!k) {start=prev=x;initialIce=ice;initialWater=water;}
    const at=when=>x+(x-prev)*(when-t)/f.dt;
    if(k) {
      q.mean+=(prev+x)*.5/f.bins;
      if(x<freezing&&prev<freezing)q.freeze+=f.dt;
      else if(x<freezing||prev<freezing)q.freeze+=f.dt*(freezing-Math.min(x,prev))/Math.abs(x-prev);
      if(ice>0)q.iceDays+=f.dt;
      if(t>=0&&t-f.dt<0)q.mid=at(0);
      if(t>=f.winter.begin && t-f.dt<f.winter.end) {
        q.winterLow=Math.min(q.winterLow,at(Math.max(t-f.dt,f.winter.begin)),at(Math.min(t,f.winter.end)));
      }
      if(dark.longest && t>=dark.begin && t-f.dt<dark.end) {
        q.darkLow=Math.min(q.darkLow,at(Math.max(t-f.dt,dark.begin)),at(Math.min(t,dark.end)));
      }
    }
    if(x<q.min)q.coldTime=t;
    q.min=Math.min(q.min,x);q.max=Math.max(q.max,x);
    q.ice=Math.max(q.ice,ice);
    if(frames) {
      bottom=Math.min(bottom,x);top=Math.max(top,x);
      if(k%stride===0||k===f.bins) {
        q.series.push({day:t/day,temp:x,water,ice,bottom,top});
        bottom=Infinity;top=-Infinity;
      }
    }
    if(k===f.bins) {
      q.drift=x-start;q.iceDelta=ice-initialIce;q.waterDrift=sea?water-initialWater:0;
      q.boiled=read(climate.loss)>0;
      if(!dark.longest)q.darkLow=null;
      if(!f.winter.longest)q.winterLow=null;
    }
    prev=x;
  }
  return {q,record};
}

export function study(input={},frames=false,progress) {
  const p=configure(input),grid=geometry(p);
  const f=forcing(p,grid,progress);
  const climate=columnModel(p.c,grid,f);
  for(let i=0;i<p.c.cycles;i++) {
    progress?.(50+Math.floor(40*i/p.c.cycles));
    climate.cycle();
  }
  progress?.(90);
  const stations=f.stations.map(site=>observer(site,grid,climate,f,p.c.sea,frames));
  const observe=k=>{for(const site of stations)site.record(k);};
  observe(0);
  const budget=climate.cycle(observe);
  return {c:p.c,star:p.star,radius:p.s.radiusKm,year:f.year,dt:f.dt,rings:grid.n,
    winter:f.winter,budget,basin:f.audit,midMelt:f.midMelt,rows:stations.map(x=>x.q)};
}

export function matches(q,days=30,minF=0,maxF=104) {
  const fahrenheit=k=>1.8*k-459.67;
  return q.dark.longest>=days*day && fahrenheit(q.min)>=minF && fahrenheit(q.max)<=maxF &&
    !q.boiled && Math.max(Math.abs(q.drift),Math.abs(q.waterDrift))<1 && Math.abs(q.iceDelta)<.1;
}
