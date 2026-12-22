import { day,settings } from './clocks.mjs';
import { well,budget } from './sun.mjs';
import { timeline } from './events.mjs';
import { density } from '../magma/feeder.mjs';

export function streak() {
  let start=null,total=0,longest=0,begin=null,end=null;
  function update(yes,t,dt) {
    if(!yes) {start=null;return;}
    if(start===null)start=t;
    total+=dt;
    if(t+dt-start>longest) {begin=start;end=t+dt;longest=end-begin;}
  }
  return {update,read:()=>({total,longest,begin,end})};
}

// Locate the longest burial before thinning the display. A single daily
// dip can otherwise disappear between frames in a multi-year sequence.
function focusWindow(times,src) {
  const span=streak();
  for(let i=1;i<times.length;i++) {
    const t=times[i-1],dt=times[i]-t;
    span.update(src.height(t+dt/2)<=-src.star.radius,t,dt);
  }
  return span.read();
}

export function study(input={},fields=false,progress) {
  const s=settings(input),locals=[s,...s.neighbors],wells=locals.map(local=>well(local,s));
  const primary=wells[0],year=primary.src.year;
  const base=s.refine*Math.ceil(Math.max(256,year/1800,...wells.map(w=>72*year/w.src.period)));
  const sources=wells.map(w=>w.src);
  const clocks=Object.fromEntries(['hidden','sealed','own','all','dark','summer','boiling'].map(k=>[k,streak()]));
  // Carry heat through the preceding local seasons. Every source keeps
  // advancing on the same absolute time coordinate, including neighbors.
  for(let k=s.warmYears;k>0;k--) {
    const times=timeline(sources,(-k-.5)*year,(-k+.5)*year,base);
    for(let i=1;i<times.length;i++) {
      const dt=times[i]-times[i-1],t=times[i]-.5*dt;
      for(const w of wells)w.advance(t,dt,false);
      if(i%8192===0)progress?.(Math.round(100*(s.warmYears-k+i/times.length)/(1+s.warmYears)));
    }
  }
  const times=timeline(sources,-year/2,year/2,base),steps=times.length-1;
  const focus=fields?focusWindow(times,primary.src):null;
  const initial=wells.map(w=>w.audit());
  const frames=[];
  let min=Infinity,minimumOwn=Infinity,max=0,peak=0,mid=null,peakLoss=0;
  let blockMin=Infinity,blockMax=0,darkSeconds=0,blockStart=-year/2;
  let winter=null,run=null;
  const finish=()=>{
    if(run&&(!winter||run.duration>winter.duration))winter=run;
    run=null;
  };
  for(let i=1;i<=steps;i++) {
    const left=times[i-1],dt=times[i]-left,t=left+dt/2;
    const v=primary.advance(t,dt);
    const center=left<=0&&times[i]>0;
    const snapshot=fields&&(center || i===1 || i===steps || times[i]-blockStart>=year/3000 ||
      Math.abs(t)<=3.5*day || times[i]===focus.begin || (t>=focus.begin && t<=focus.end &&
      (left===focus.begin || times[i]===focus.end || times[i]-blockStart>=focus.longest/720)));
    const neighbors=[];
    let lux=v.lux+s.background,all=v.hidden;
    for(let j=1;j<wells.length;j++) {
      const u=wells[j].advance(t,dt);
      all=all&&u.screened;
      lux+=u.lux;
      if(snapshot||center)neighbors.push({z:u.z,lux:u.lux});
    }
    const dark=all&&lux<=s.threshold;
    clocks.hidden.update(v.hidden,left,dt);
    clocks.sealed.update(v.sealed,left,dt);
    clocks.own.update(v.hidden&&v.lux<=s.threshold,left,dt);
    clocks.all.update(all,left,dt);
    clocks.dark.update(dark,left,dt);
    clocks.summer.update(!v.hidden,left,dt);
    clocks.boiling.update(v.vapor>0,left,dt);
    if(!v.hidden)finish();
    else {
      if(!run)run={begin:left,duration:0,hit:0,dark:0,longest:0,current:0,
        minimum:Infinity,maximum:0,peak:0,boiling:0,firstNight:null};
      run.duration+=dt;run.hit+=v.hit;
      run.current=dark?run.current+dt:0;
      if(dark) {
        run.dark+=dt;
        if(run.firstNight===null)run.firstNight=left;
        run.longest=Math.max(run.longest,run.current);
      }
      if(v.vapor>0)run.boiling+=dt;
      run.minimum=Math.min(run.minimum,lux);
      run.maximum=Math.max(run.maximum,lux);
      run.peak=Math.max(run.peak,v.peak);
      min=Math.min(min,lux);
      minimumOwn=Math.min(minimumOwn,v.lux);
    }
    max=Math.max(max,lux);
    peak=Math.max(peak,v.peak);
    peakLoss=Math.max(peakLoss,v.gap);
    blockMin=Math.min(blockMin,lux);
    blockMax=Math.max(blockMax,lux);
    if(dark)darkSeconds+=dt;
    if(center||snapshot) {
      const f={...v,t,lux,local:v.lux,neighbors,dark,all,blockMin,blockMax,
        darkShare:darkSeconds/(times[i]-blockStart),rings:Array.from(primary.b.temp)};
      if(center)mid=f;
      if(snapshot) {
        frames.push(f);
        blockMin=Infinity;blockMax=0;darkSeconds=0;blockStart=times[i];
      }
    }
    if(i%8192===0)progress?.(Math.round(100*(s.warmYears+i/steps)/(1+s.warmYears)));
  }
  finish();
  const budgets=wells.map((w,i)=>budget(initial[i],w.audit()));
  const spans=Object.fromEntries(Object.entries(clocks).map(([k,c])=>[k,c.read()]));
  const summary={steps,dt:year/base,spans,year,mid,peak,peakLoss,winter,
    min:Number.isFinite(min)?min:null,minimumOwn:Number.isFinite(minimumOwn)?minimumOwn:null,max,
    vaporKm3:budgets[0].vaporKg/density/1e9,overflowKm3:budgets[0].overflowKg/density/1e9,
    moltenKm3:budgets[0].liquidKg/density/1e9};
  return {s,summary,budgets,frames};
}
