import { cp, conductivity, oceanK, year, temperature, fraction, viscosity, adiabatic, enhancement } from './physics.mjs';

export function state(grid) {
  const {w,n,dz,edges,mid,areas}=grid;
  const field=()=>new Float64Array(n);
  const radial=new Float64Array(w), vertical=new Float64Array(w);
  for(let x=0;x<w;x++) {
    vertical[x]=conductivity*areas[x]/dz;
    if(x+1<w) radial[x]=conductivity*2*Math.PI*edges[x+1]*dz/(mid[x+1]-mid[x]);
  }
  // Store changes from the starting profile. Short flashes otherwise
  // disappear in rounding against the initial energy of the whole mantle.
  return {delta:field(),radial,vertical,source:field(),t:field(),melt:field(),eta:field(),loss:field(),
    heat:field(),steps:0,elapsed:0,energy:{input:0,background:0,ocean:0,excess:0,convected:0}};
}

export function refresh(a,grid) {
  const {n,rows,w}=grid;
  for(let i=0;i<n;i++) {
    const m=rows[Math.floor(i/w)];
    const h=m.initial+a.delta[i];
    a.t[i]=temperature(m,h);
    a.melt[i]=fraction(m,h);
    a.eta[i]=viscosity(a.t[i],a.melt[i]);
  }
}

// Each internal face is evaluated once. The receiving cell gets exactly
// the outgoing watts. Extra mixing is symmetric across adjacent melt and
// upward for superadiabatic rock. A no-flux exterior closes the region.
function rates(a,grid,s) {
  const {n,w,areas,dz,mass,h}=grid;
  const {t,eta,melt,loss,heat,source,radial,vertical}=a;
  heat.set(source);
  loss.fill(0);
  let ocean=0,convected=0;
  const basal=s.background*0.0005;
  for(let i=0;i<n;i++) {
    const x=i%w, area=areas[x];
    heat[i]+=basal*area/h;
    if(i>=n-w) heat[i]+=basal*area;
    if(i<w) {
      const top=2*conductivity*area/dz;
      const power=top*(t[i]-oceanK);
      ocean+=power; heat[i]-=power; loss[i]+=top;
    }
    if(x+1<w) {
      const j=i+1;
      const mix=s.convection ? 31*Math.min(melt[i],melt[j]) : 0;
      const conduct=radial[x]*(1+mix);
      const power=conduct*(t[j]-t[i]);
      heat[i]+=power; heat[j]-=power;
      loss[i]+=conduct; loss[j]+=conduct;
    }
    if(i+w<n) {
      const j=i+w;
      const gradient=(t[j]-t[i])/dz;
      const excess=Math.max(0,gradient-adiabatic);
      const mix=s.convection ? Math.max(31*Math.min(melt[i],melt[j]),
        enhancement(excess,Math.max(eta[i],eta[j]))) : 0;
      const extra=vertical[x]*mix*excess*dz;
      const power=vertical[x]*(t[j]-t[i])+extra;
      heat[i]+=power; heat[j]-=power;
      loss[i]+=vertical[x]*(1+mix); loss[j]+=vertical[x]*(1+mix);
      // Report upward throughput through one section, never sum
      // inter-cell transfers into the external energy balance.
      if((Math.floor(i/w)+1)*dz===80000) convected+=extra;
    }
  }
  let bound=Infinity;
  for(let i=0;i<n;i++) bound=Math.min(bound,mass[i]*cp/loss[i]);
  return {seconds:0.24*bound/s.timeRefine,ocean,convected};
}

function integrate(a,grid,flow,dt) {
  const {n,mass,w,rows}=grid;
  const e=a.energy;
  e.ocean+=flow.ocean*dt;
  e.convected+=flow.convected*dt;
  for(let i=0;i<n;i++) {
    const change=a.delta[i]+a.heat[i]*dt/mass[i];
    const m=rows[Math.floor(i/w)], limit=m.limit-m.initial;
    if(change>limit) e.excess+=(change-limit)*mass[i];
    a.delta[i]=Math.min(limit,change);
  }
}

export function advance(a,grid,s,years,parts=null,input=0,baseline=null) {
  if(!years) {
    if(input) throw Error('Energy supplied in zero time');
    return;
  }
  const {n,radius}=grid;
  const duration=years*year;
  if(input>0) {
    if(!parts || parts.length!==n) throw Error('Missing source footprint');
    for(let i=0;i<n;i++) a.source[i]=parts[i]*input/duration;
  } else a.source.fill(0);
  a.energy.input+=input;
  a.energy.background+=s.background*0.001*Math.PI*radius**2*duration;
  if(baseline) baseline.energy.background+=s.background*0.001*Math.PI*baseline.grid.radius**2*duration;
  let remaining=duration;
  while(remaining>0) {
    refresh(a,grid);
    const flow=rates(a,grid,s);
    // A matched integration step prevents small timing differences from
    // creating false temperature anomalies far outside a heated column.
    if(baseline) refresh(baseline,baseline.grid);
    const ref=baseline && rates(baseline,baseline.grid,s);
    const dt=Math.min(remaining,flow.seconds,ref?.seconds??Infinity,
      input ? Math.max(200*year,duration/64)/s.timeRefine : Infinity);
    if(!(dt>0) || ++a.steps>2000000) throw Error('Unstable thermal step');
    integrate(a,grid,flow,dt);
    if(baseline) integrate(baseline,baseline.grid,ref,dt);
    remaining-=dt;
  }
  a.elapsed+=years;
  if(baseline) baseline.elapsed+=years;
}

export function balance(a,grid) {
  const {n,mass}=grid;
  let stored=0;
  for(let i=0;i<n;i++) stored+=a.delta[i]*mass[i];
  const {input,background,ocean,excess}=a.energy;
  const residual=input+background-ocean-excess-stored;
  const error=Math.abs(residual)/Math.max(1,input+background,Math.abs(ocean),Math.abs(stored));
  if(!Number.isFinite(error) || error>1e-7) throw Error('Thermal energy residual '+error);
  return {...a.energy,stored,error};
}
