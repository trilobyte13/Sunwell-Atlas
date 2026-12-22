import { sigma,fusion } from '../../origins/atmosphere.mjs';

export const freezing=273.15,boiling=373.15,iceEnergy=917*fusion;
const airCapacity=1.03e7,landCapacity=5.25e6,exchange=18;
const fourth=t=>t*t*t*t;

// The sea stores sensible heat above the melting point, then latent
// heat as ice. With ice present, solve the quasi-steady skin balance.
// At 273.15 K any surplus goes directly toward melting.
export function seaFlux(energy,capacity,land,shortwave,geo,rad) {
  const h=Math.max(0,-energy/iceEnergy);
  const flux=shortwave*(.73-.34*Math.min(1,h/.5))+geo;
  let t=freezing+Math.max(0,energy)/capacity;
  if(h>0) {
    const conduct=2.2/h;
    for(let j=0;j<6;j++) {
      const residual=flux+exchange*(land-t)+conduct*(freezing-t)-rad*fourth(t);
      if(j===0 && residual>=0)break;
      t+=residual/(exchange+conduct+4*rad*t*t*t);
      if(Math.abs(residual)<1e-6)break;
    }
  }
  const transfer=exchange*(land-t),escape=rad*fourth(t);
  return {transfer,escape,flux,net:flux+transfer-escape,skin:t};
}

// Backward Euler on a radial finite-volume mesh with insulated boundaries.
// The two adjacent cells share a face power in W/K and have different areas.
export function mixer(grid,capacity,diffusion,dt) {
  const {n,area,r,edge}=grid;
  const a=new Float64Array(n),inv=new Float64Array(n),b=new Float64Array(n);
  const factor=2*Math.PI*airCapacity*1e6*diffusion*dt/capacity;
  let inner=0;
  for(let i=0;i<n;i++) {
    const outer=i+1<n?factor*edge[i+1]/(r[i+1]-r[i]):0;
    a[i]=inner/area[i];
    const upper=outer/area[i];
    inv[i]=1/(1+upper+a[i]*(1-(i?b[i-1]:0)));
    b[i]=upper*inv[i];
    inner=outer;
  }
  return t=>{
    if(!diffusion)return;
    t[0]*=inv[0];
    for(let i=1;i<n;i++)t[i]=(t[i]+a[i]*t[i-1])*inv[i];
    for(let i=n-2;i>=0;i--)t[i]+=b[i]*t[i+1];
  };
}

export function columnModel(c,grid,forcing) {
  const {n,area,deposition}=grid;
  const {incident,basinHeat,bins,dt}=forcing;
  const ocean=c.sea/100,land=1-ocean;
  const capacity=airCapacity+land*landCapacity,waterCapacity=c.depth*4.1e6;
  const rad=c.emissivity*sigma;
  const mix=mixer(grid,capacity,c.diffusion,dt);
  const temp=new Float64Array(n),water=new Float64Array(n),loss=new Float64Array(n);
  const mean=new Float64Array(n);
  let lake=0;
  for(let k=0;k<bins;k++) {
    lake+=basinHeat[k]/bins;
    for(let i=0;i<n;i++)mean[i]+=incident[k*n+i]/bins;
  }
  for(let i=0;i<n;i++) {
    const absorbed=.7*mean[i]+c.geothermal+lake*deposition[i];
    temp[i]=Math.max(140,(absorbed/rad)**.25);
    if(ocean)water[i]=waterCapacity*Math.max(0,Math.min(boiling,temp[i])-freezing);
  }
  const energy=()=>{
    let e=0;
    for(let i=0;i<n;i++)e+=area[i]*(capacity*temp[i]+ocean*water[i]);
    return e;
  };
  function cycle(observe) {
    const initial=energy();
    let gains=0,escaped=0,steam=0;
    loss.fill(0);
    for(let k=0;k<bins;k++) {
      for(let i=0;i<n;i++) {
        const t=temp[i],solar=incident[k*n+i],basin=deposition[i]*basinHeat[k];
        let input=land*(.69*solar+c.geothermal)+basin;
        let outgoing=land*rad*fourth(t),rhs=input-outgoing;
        if(ocean) {
          const sea=seaFlux(water[i],waterCapacity,t,solar,c.geothermal,rad);
          rhs-=ocean*sea.transfer;
          input+=ocean*sea.flux;
          outgoing+=ocean*sea.escape;
          const limit=waterCapacity*(boiling-freezing);
          water[i]+=dt*sea.net;
          if(water[i]>limit) {
            const excess=water[i]-limit;
            steam+=excess*ocean*area[i];
            loss[i]+=excess;
            water[i]=limit;
          }
        }
        temp[i]+=dt*rhs/capacity;
        gains+=dt*input*area[i];
        escaped+=dt*outgoing*area[i];
      }
      mix(temp);
      if(observe)observe(k+1);
    }
    const stored=energy()-initial;
    const residual=Math.abs(gains-escaped-steam-stored)/Math.max(1,gains,escaped);
    if(!(residual<1e-7))throw Error('Surface energy imbalance '+residual);
    return {gains,escaped,steam,stored,residual};
  }
  return {temp,water,loss,waterCapacity,mean,lake,cycle};
}
