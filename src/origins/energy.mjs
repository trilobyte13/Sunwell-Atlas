import { boilingPoint, gravity, latent, sigma, evaporationDemand, wetRoot, triplePressure } from './atmosphere.mjs';
import { extractLiquid, fusion } from './hydrology.mjs';
import { advanceOcean, oceanContent, heatCapacity } from './ocean.mjs';

const melting=273.15;

// Shortwave reflection and longwave blanketing are separate. The
// half-day illumination factors (2 and 0) preserve daily incident energy.
export function cloudFlux(basal, sun, emissivity, cover, light) {
  return {
    incoming:basal+light*sun*(1-0.44*cover),
    outgoing:emissivity*sigma*(1-0.16*cover),
  };
}

export function thermalStart(ground,sky,ocean) {
  const n=ground.z.length;
  const capacity=new Float64Array(n), sensibleShare=new Float64Array(n);
  const supply=new Float64Array(n);
  for (let k=0;k<n;k++) {
    supply[k]=ground.depth[k]*1000;
    capacity[k]=ground.depth[k] && !sky.ice[k] && !sky.sublimating?.[k]
      ? heatCapacity*(ocean.layer[k] || Math.min(12,ground.depth[k]))
      : 2.4e6;
    if (ground.z[k]>0)
      sensibleShare[k]=Math.max(0,1-sky.emissivity*sigma*sky.temperature[k]**4/sky.incidentHeat[k]);
  }
  return {capacity,sensibleShare,supply,phase:new Float64Array(n)};
}

// Implicit slab balance. The phase reservoir holds the heat of partial
// melting/freezing while the geological ice and current masks stay fixed.
function slab(input,rad,store,prior,phase,ice,wet,boil,limit) {
  const available=input+phase+store*prior;
  const residual=t=>available-rad*t**4-store*t;
  const atMelt=residual(melting);
  if ((ice && atMelt>0) || (wet && atMelt<0))
    return {t:melting,evap:0,phase:atMelt,boiling:false};
  if (wet) {
    const surplus=residual(boil);
    if (surplus>=evaporationDemand(boil) && surplus<=limit)
      return {t:boil,evap:surplus,phase:0,boiling:boil>melting};
    if (surplus>limit && surplus>=evaporationDemand(boil)) {
      const t=dryRoot(available-limit,rad,store,Math.max(prior,boil));
      return {t,evap:limit,phase:0,boiling:false};
    }
    const hi=wetRoot(available,rad,store,boil,limit,prior);
    return {t:hi,evap:Math.max(0,Math.min(limit,residual(hi))),phase:0,boiling:false};
  }
  return {t:dryRoot(available,rad,store,prior),evap:0,phase:0,boiling:false};
}

function dryRoot(available,rad,store,t) {
  for (let i=0;i<12;i++) {
    const change=(available-rad*t**4-store*t)/(store+4*rad*t**3);
    t+=change;
    if (Math.abs(change)<1e-8) break;
  }
  return t;
}

// A finite land slab first spends heat on existing snow. The remaining
// heat supports evaporation from a limited wet fraction of the surface.
function landSlab(h,k,flux,rad,store,prior,seconds,lowPressure) {
  const available=flux+prior*store;
  const surplus=Math.max(0,available-store*melting-rad*melting**4);
  if (lowPressure) {
    const demand=surplus*seconds/(fusion+latent);
    const mass=Math.min(h.snow[k],demand);
    h.snow[k]-=mass;
    h.evaporated+=mass;
    h.meltDemand[k]+=demand;
    const evap=mass*latent/seconds, meltingHeat=mass*fusion/seconds;
    return {t:dryRoot(available-evap-meltingHeat,rad,store,prior),evap,meltingHeat,phase:0,boiling:false};
  }
  const potential=surplus*seconds/fusion;
  h.meltDemand[k]+=potential;
  const melt=Math.min(potential,h.snow[k]);
  h.melt[k]=melt;
  h.snow[k]-=melt;
  const loss=melt*fusion/seconds;
  const warm=dryRoot(available-loss,rad,store,prior);
  const wet=h.lake[k]>0 ? 1 : Math.min(1,2*h.soil[k]/h.capacity[k]);
  const rate=Math.min(surplus-loss,wet*evaporationDemand(warm));
  const amount=extractLiquid(h,k,Math.max(0,rate)*seconds/latent);
  const evap=amount*latent/seconds;
  const t=evap>0 ? dryRoot(available-loss-evap,rad,store,warm) : warm;
  return {t,evap,meltingHeat:loss,phase:0,boiling:false};
}

export function surfaceStep(ground,sky,ocean,flow,thermal,light,land,previousOcean) {
  const seconds=flow.hours*3600;
  const start=previousOcean??oceanContent(ocean);
  if (previousOcean===undefined) advanceOcean(ocean,flow,flow.hours);
  const oceanDrift=(oceanContent(ocean)-start)/seconds;
  const sensibleHeat=new Float64Array(ground.z.length);
  const {capacity,sensibleShare,supply,phase}=thermal;
  let absorbed=0, emitted=0, sensible=0, evaporated=0, stored=oceanDrift;
  for (let k=0;k<ground.z.length;k++) {
    const base=sky.geothermal[k];
    const {incoming,outgoing}=cloudFlux(base,sky.incidentHeat[k]-base,sky.emissivity,sky.cloud[k],light);
    const prior=ocean.layer[k]?ocean.upper[k]:sky.temperature[k];
    const sublimating=sky.sublimating?.[k] && supply[k]>0;
    const ice=sky.ice[k]>0, wet=!ice && supply[k]>0;
    const heat=incoming*sensibleShare[k];
    const terrestrial=land && ground.z[k]>=0;
    const result=terrestrial
      ? landSlab(land,k,incoming-heat,outgoing,capacity[k]/seconds,prior,seconds,sky.hydrostatic?.[k]<=triplePressure)
      : slab(incoming-heat,outgoing,capacity[k]/seconds,prior,phase[k]/seconds,
      ice,wet,sublimating?melting:wet?boilingPoint(sky.local[k]):0,
      supply[k]*(sublimating?latent+fusion:latent)/seconds);
    if (sublimating) {
      result.meltingHeat=result.evap*fusion/(latent+fusion);
      result.evap-=result.meltingHeat;
    }
    const {t,evap}=result;
    stored+=capacity[k]*(t-prior)/seconds + result.phase-phase[k]/seconds+(result.meltingHeat??0);
    phase[k]=result.phase*seconds;
    if (ocean.layer[k]) ocean.upper[k]=t;
    sky.temperature[k]=t;
    sky.evaporation[k]=evap*seconds/latent;
    if (!terrestrial) supply[k]=Math.max(0,supply[k]-evap*seconds/latent);
    sky.boiling[k]=Number(result.boiling);
    sensibleHeat[k]=heat*seconds;
    absorbed+=incoming;
    emitted+=outgoing*t**4;
    evaporated+=evap;
    sensible+=heat;
  }
  return {sensibleHeat,absorbed,emitted,evaporated,sensible,stored,oceanDrift};
}

// Exchange temperature anomalies between neighboring columns. A fast
// outflow can only exchange as much air as the opposing inflow returns.
// Equal counterflows transport heat without changing the dry mass field.
export function mixHeat(sky, flow, source, seconds=86400) {
  const { width, steps, faces } = flow;
  const { airEnergy, airWarming, local } = sky;
  const count = local.length;
  if (!sky.pressure) return 0;
  const work=flow.work ?? {};
  const capacity=work.capacity ??=new Float64Array(count);
  const east=work.east ??=new Float64Array(count);
  const south=work.south ??=new Float64Array(count);
  const delta=work.delta ??=new Float64Array(count);
  for(let k=0;k<count;k++) capacity[k]=850*Math.max(1,local[k]/gravity);
  let initial=0;
  function link(i,k,j) {
    const low=faces[i], upper=faces[i+2];
    if (low*upper>=0) return 0;
    // Half the mass per layer. Four links can exchange at most 80%
    // of a column in one step, including where the air is thin.
    const exchange=Math.min(0.2,0.5*Math.abs(low),0.5*Math.abs(upper));
    return exchange*Math.min(capacity[k],capacity[j]);
  }
  for (let k=0;k<count;k++) {
    initial+=airEnergy[k];
    east[k]=link(4*k,k,k+1);
    south[k]=link(4*k+1,k,k+width);
  }
  for (let step=0;step<steps;step++) {
    for (let k=0;k<count;k++) {
      airWarming[k]=airEnergy[k]/capacity[k];
      delta[k]=source[k]/steps;
    }
    for (let k=0;k<count;k++) {
      if (east[k]) {
        const q=east[k]*(airWarming[k]-airWarming[k+1]);
        delta[k]-=q;
        delta[k+1]+=q;
      }
      if (south[k]) {
        const q=south[k]*(airWarming[k]-airWarming[k+width]);
        delta[k]-=q;
        delta[k+width]+=q;
      }
    }
    for (let k=0;k<count;k++) airEnergy[k]+=delta[k];
  }
  let final=0;
  for (let k=0;k<count;k++) {
    airWarming[k]=airEnergy[k]/capacity[k];
    final+=airEnergy[k];
  }
  return (final-initial)/seconds;
}

// Match heatStart and mixAir. No GPU result is committed until both
// moisture and non-local heat exchange pass independent budget checks.
export function heatInput(sky,flow,surface,buffer) {
  const loss=1-Math.exp(-flow.hours/48);
  for (let k=0;k<sky.dry.length;k++) {
    const i=4*k;
    buffer[i]=sky.airEnergy[k];
    buffer[i+1]=surface.sensibleHeat[k]-loss*sky.airEnergy[k];
    buffer[i+2]=sky.dry[k]/gravity;
    buffer[i+3]=flow.snowFraction[k];
  }
  return buffer;
}

export function validateHeat(sky,flow,surface,state,mixed) {
  if (mixed.length!==state.length) throw Error('Incomplete heat output');
  let drift=0;
  const loss=1-Math.exp(-flow.hours/48);
  for (let k=0;k<sky.dry.length;k++) {
    const i=k*4;
    const expected=sky.airEnergy[k]*(1-loss)+surface.sensibleHeat[k]
      +latent*(flow.exchange[i+1]-flow.exchange[i+2])+fusion*flow.snowFraction[k]*state[i+3];
    drift+=mixed[i]-expected;
    if (!Number.isFinite(mixed[i]) || !Number.isFinite(mixed[i+1]))
      throw Error('Invalid heat field');
  }
  const scale=flow.hours*3600*Math.max(1,surface.absorbed,Math.abs(surface.stored));
  if (!Number.isFinite(drift)||Math.abs(drift)>0.0001*scale) throw Error('GPU heat balance failed');
}

function useMixedHeat(sky,mixed,seconds) {
  let storage=0;
  for (let k=0;k<sky.airEnergy.length;k++) {
    const energy=mixed[k*4];
    storage+=energy-sky.airEnergy[k];
    sky.airEnergy[k]=energy;
    sky.airWarming[k]=energy/(850*Math.max(1,sky.local[k]/gravity));
  }
  return storage/seconds;
}

// Re-evaporating drops consume the latent heat released by condensation.
// Air heat anomalies radiate away over a nominal two-day relaxation time.
export function finishStep(sky,flow,state,surface) {
  const {sensibleHeat,...rates}=surface;
  const count=sky.temperature.length, seconds=flow.hours*3600;
  const loss=1-Math.exp(-flow.hours/48);
  let initialVapor=0, vapor=0, released=0, loading=0, airEmission=0, frozen=0;
  for (let k=0;k<count;k++) {
    const i=4*k;
    if (flow.initial) initialVapor+=flow.initial[i]+flow.initial[i+1];
    const gas=state[i]+state[i+1];
    vapor+=gas;
    const heat=(flow.exchange[i+1]-flow.exchange[i+2])*latent;
    released+=heat/seconds;
    const mass=gas+state[i+2];
    sky.local[k]=sky.dry[k]+mass*gravity;
    loading+=mass*gravity;
    const radiation=loss*sky.airEnergy[k];
    airEmission+=radiation/seconds;
    const freezingHeat=flow.snowFraction ? flow.snowFraction[k]*state[i+3]*fusion : 0;
    frozen+=freezingHeat/seconds;
    sensibleHeat[k]+=heat-radiation+freezingHeat;
    sky.cloud[k]=Math.min(1,flow.exchange[i+3]/flow.steps);
  }
  sky.totalPressure=sky.pressure+loading/count;
  sky.boilingK=boilingPoint(sky.totalPressure);
  const vaporStorage=(vapor-initialVapor)*latent/seconds;
  surface.stored-=frozen;
  rates.stored=surface.stored;
  const airStorage=flow.mixed ? useMixedHeat(sky,flow.mixed,seconds) : mixHeat(sky,flow,sensibleHeat,seconds);
  const residual=surface.absorbed-surface.emitted-airEmission-surface.stored-airStorage-vaporStorage;
  const relativeError=Math.abs(residual)/Math.max(1,surface.absorbed,Math.abs(surface.stored));
  if (!Number.isFinite(relativeError)||relativeError>0.0002) throw Error('Energy budget outside tolerance');
  Object.assign(rates,{airStorage,airEmission,frozen,released,vaporStorage,residual});
  for (const key of Object.keys(rates)) rates[key]/=count;
  return {...rates,relativeError};
}
