import { boilingPoint, gravity, latent, sigma, waterBalance } from './atmosphere.mjs';
import { advanceOcean, oceanContent, heatCapacity } from './ocean.mjs';

const seconds=86400;

// Solve upward losses after moving heat rather than interpreting an
// advective heat flux as an unlimited local radiative forcing.
export function surfaceDay(ground, sky, ocean, flow) {
  const start = oceanContent(ocean);
  advanceOcean(ocean,flow);
  const beforeRadiation = oceanContent(ocean);
  const sensibleHeat = new Float64Array(ground.z.length);
  let absorbed=0, emitted=0, sensible=0, evaporated=0;
  for (let k=0;k<ground.z.length;k++) {
    const input=sky.incidentHeat[k];
    if (ground.depth[k] && !sky.ice[k]) {
      const store=heatCapacity*ocean.layer[k]/seconds;
      const b=waterBalance(input,sky.emissivity,sky.local[k],ground.depth[k],store,ocean.upper[k]);
      if (ocean.layer[k]) ocean.upper[k]=b.t;
      sky.temperature[k]=b.t;
      sky.evaporation[k]=b.evaporation;
      sky.boiling[k]=Number(b.boiling);
    }
    const radiation=sky.emissivity*sigma*sky.temperature[k]**4;
    const vapor=latent*sky.evaporation[k]/seconds;
    absorbed+=input;
    emitted+=radiation;
    evaporated+=vapor;
    // On elevated land the lapse adjustment leaves sensible heat for air.
    if (ground.z[k]>=0) {
      sensibleHeat[k]=Math.max(0,input-radiation)*seconds;
      sensible+=sensibleHeat[k]/seconds;
    }
  }
  const stored=(oceanContent(ocean)-start)/seconds;
  return { sensibleHeat, absorbed, emitted, evaporated, sensible, stored,
    oceanDrift:(beforeRadiation-start)/seconds };
}

// Exchange temperature anomalies between neighboring columns. A fast
// outflow can only exchange as much air as the opposing inflow returns.
// Equal counterflows transport heat without changing the dry mass field.
export function mixHeat(sky, flow, source) {
  const { width, steps, faces } = flow;
  const { airEnergy, airWarming, local } = sky;
  const count = local.length;
  if (!sky.pressure) return 0;
  const capacity = Float64Array.from(local,p => 850*Math.max(1,p/gravity));
  const east = new Float64Array(count), south = new Float64Array(count);
  const delta = new Float64Array(count);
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

// Latent energy follows vapor. Condensation warms the air at cloud
// formation, even if precipitation falls much farther downwind.
export function finishDay(sky, flow, state, surface) {
  const { sensibleHeat, ...rates } = surface;
  let initialVapor=0, vapor=0, released=0, loading=0;
  const count=sky.temperature.length;
  for(let k=0;k<count;k++){
    const i=4*k;
    if(flow.initial) initialVapor+=flow.initial[i]+flow.initial[i+1];
    const gas=state[i]+state[i+1];
    vapor+=gas;
    const heat=flow.condensation[k]*latent;
    released+=heat/seconds;
    const mass=gas+state[i+2];
    sky.local[k]=sky.dry[k]+mass*gravity;
    loading+=mass*gravity;
    sensibleHeat[k]+=heat;
  }
  sky.totalPressure=sky.pressure+loading/count;
  sky.boilingK=boilingPoint(sky.totalPressure);
  const vaporStorage=(vapor-initialVapor)*latent/seconds;
  const airStorage=mixHeat(sky,flow,sensibleHeat);
  const residual=surface.absorbed-surface.emitted-surface.stored-airStorage-vaporStorage;
  const relativeError=Math.abs(residual)/Math.max(1,surface.absorbed);
  if(!Number.isFinite(relativeError)||relativeError>0.0002)throw Error('Energy budget outside tolerance');
  // Report means in W/m², independent of grid resolution.
  Object.assign(rates,{airStorage, released, vaporStorage, residual});
  for(const key of Object.keys(rates)) rates[key]/=count;
  return {...rates,relativeError};
}
