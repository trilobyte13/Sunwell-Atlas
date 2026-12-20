import { precipitation, triplePressure } from './atmosphere.mjs';
import { surfaceStep, finishStep, thermalStart, heatInput, validateHeat } from './energy.mjs';
import { circulation, moistureRates } from './winds.mjs';
import { landStart, landStep, landSummary } from './hydrology.mjs';
import { oceanStart, oceanContent, oceanPlan, applyOcean, advanceOcean } from './ocean.mjs';
import { budget, transportCPU } from './transport.mjs';

export function checkState(state, evaporation, initial) {
  if (state.length !== evaporation.length * 4 ||
      state.some(n => !Number.isFinite(n) || n < -1e-5)) throw Error('Invalid moisture field');
  const water = budget(state, evaporation, initial);
  if (!Number.isFinite(water.relativeError) || water.relativeError > 0.0002)
    throw Error('Moisture budget outside tolerance');
  return water;
}

function initializeExchange(flow) {
  // Per column: downward fraction, condensation, virga, integrated cloud cover.
  const field=flow.work.exchange ??=new Float32Array(flow.params.length);
  field.fill(0);
  for (let k=0;k<flow.sink.length;k++) field[4*k]=flow.sink[k];
  flow.exchange=field;
}

async function moveWater(run,flow,accelerator,surface) {
  const {sky}=run;
  initializeExchange(flow);
  if (accelerator && sky.gasFraction && !run.fallback) {
    try {
      if (accelerator.heat) {
        run.thermalInput??=new Float32Array(flow.params.length);
        flow.heatInput=heatInput(sky,flow,surface,run.thermalInput);
      }
      const result=await accelerator(flow);
      const water=checkState(result.state,sky.evaporation,flow.initial);
      let net=0;
      for (let i=0;i<flow.exchange.length;i+=4) {
        if (!Number.isFinite(flow.exchange[i+3]) || flow.exchange[i+3]<0 || flow.exchange[i+3]>flow.steps)
          throw Error('Invalid cloud cover');
        net-=flow.exchange[i+1]-flow.exchange[i+2];
        if (flow.initial) net-=flow.initial[i+2];
        net+=result.state[i+2]+result.state[i+3];
      }
      // A lost device may return valid-looking zeros for the heat buffer.
      if (!Number.isFinite(net) || Math.abs(net)>0.0002*Math.max(1,water.source+water.carried))
        throw Error('Invalid cloud exchange');
      if (flow.heatInput) {
        validateHeat(sky,flow,surface,result.state,result.mixed);
        flow.mixed=result.mixed;
      }
      run.backend='WebGPU · '+result.name;
      return {state:result.state,water};
    } catch (error) {
      run.fallback=String(error.message || error);
      run.backend='CPU';
      initializeExchange(flow);
    }
  }
  const state=transportCPU(flow);
  return {state,water:checkState(state,sky.evaporation,flow.initial)};
}

const metrics=['rain','snow','temperature','daylight','night','evaporation','cloud','virga','heat'];
function fields(n) {
  return Object.fromEntries(metrics.map(key=>[key,new Float32Array(n)]));
}

function recordHalf(day,run,flow,state,light) {
  const {sky,ocean,land,thermal,ground,marine}=run;
  const {rain,snow}=precipitation(sky,state);
  (light ? day.daylight : day.night).set(sky.temperature);
  for (let k=0;k<rain.length;k++) {
    if (ground.z[k]<0) {
      marine.drawn+=sky.evaporation[k];
      marine.direct+=state[4*k+3];
      thermal.supply[k]+=state[4*k+3];
    }
    day.rain[k]+=rain[k];
    day.snow[k]+=snow[k];
    day.temperature[k]+=0.5*sky.temperature[k];
    day.cloud[k]+=0.5*sky.cloud[k];
    day.virga[k]+=flow.exchange[4*k+2];
    day.evaporation[k]+=sky.evaporation[k];
    day.heat[k]+=0.5*ocean.heat[k];
  }
  landStep(land,ground,thermal.supply,rain,snow,sky.temperature);
}

// Each geological snapshot starts cold and dry. Within a run only surface
// accumulation is cleared. Flow momentum, air, clouds, heat and currents persist.
export async function runWeather({s,ground,sky,flow},accelerator,progress) {
  const n=ground.z.length, ocean=oceanStart(ground,sky);
  const thermal=thermalStart(ground,sky,ocean);
  const land=landStart(ground,s.width,s.miles);
  const marine={drawn:0,direct:0};
  const snowFraction=new Float32Array(n);
  const run={s,ground,sky,ocean,land,marine,thermal,backend:'CPU',fallback:''};
  const engines={ocean:ocean.cells.length?'CPU':'Inactive',atmosphere:'CPU'};
  const timings={ocean:0,atmosphere:0};
  let oceanFailure='';
  const mean=fields(n), day=fields(n);
  const daily=new Float32Array(n*s.days);
  const totals={source:0,precipitation:0,maxWaterError:0,maxEnergyError:0};
  const work={};
  let state,water,energy;
  // A dark, airless surface is at basal equilibrium. Further days have
  // identical temperatures and zero precipitation in every cell.
  const iterations=!sky.pressure && sky.incident.every(q=>q===0) ? 1 : s.days;
  const boiling=new Uint8Array(n);
  for (let d=0;d<iterations;d++) {
    land.flow.fill(0);
    land.lastReturn=0;
    for (const key of metrics) day[key].fill(0);
    let source=0, deposited=0, carried=0;
    energy={};
    for (const light of [2,0]) {
      if (state) {
        for (let i=3;i<state.length;i+=4) state[i]=0;
        flow=circulation(s,ground,sky,flow);
        flow.initial=state;
      }
      flow.work=work;
      const before=performance.now(), previous=oceanContent(ocean);
      if (accelerator?.currents && ocean.cells.length>=(accelerator.minWetCells??1) && !oceanFailure) {
        try {
          const plan=oceanPlan(ocean,flow,flow.hours);
          applyOcean(ocean,flow,plan,await accelerator.currents(ocean,plan));
          engines.ocean='WebGPU';
        } catch (error) {
          oceanFailure=String(error.message || error);
          engines.ocean='CPU';
        }
      }
      if (engines.ocean==='CPU') advanceOcean(ocean,flow,flow.hours);
      timings.ocean+=performance.now()-before;
      const surface=surfaceStep(ground,sky,ocean,flow,thermal,light,land,previous);
      for (const k of land.network.land)
        snowFraction[k]=sky.hydrostatic[k]<=triplePressure?1:Math.max(0,Math.min(1,(275.15-sky.temperature[k])/3));
      flow.snowFraction=snowFraction;
      Object.assign(flow,moistureRates(flow,ground,sky));
      const airStart=performance.now();
      const result=await moveWater(run,flow,accelerator,surface);
      state=result.state;
      const heat=finishStep(sky,flow,state,surface);
      timings.atmosphere+=performance.now()-airStart;
      for (const key of Object.keys(heat))
        energy[key]=(energy[key]??0)+heat[key]/2;
      totals.maxEnergyError=Math.max(totals.maxEnergyError,heat.relativeError);
      totals.maxWaterError=Math.max(totals.maxWaterError,result.water.relativeError);
      if (light) carried=result.water.carried;
      source+=result.water.source;
      deposited+=result.water.precipitation;
      water=result.water;
      recordHalf(day,run,flow,state,light);
      if (light) boiling.set(sky.boiling);
      else for (let k=0;k<n;k++) boiling[k]|=sky.boiling[k];
    }
    const relativeError=Math.abs(water.airborne+deposited-carried-source)/Math.max(1,carried+source);
    water={source,precipitation:deposited,carried,airborne:water.airborne,relativeError};
    totals.source+=source;
    totals.precipitation+=deposited;
    for (let k=0;k<n;k++) {
      daily[d*n+k]=day.rain[k]+day.snow[k];
    }
    for (const key of metrics) {
      const sum=mean[key], value=day[key];
      for (let k=0;k<n;k++) sum[k]+=value[k]/iterations;
    }
    progress?.(iterations===1?s.days:d+1,s.days);
  }
  for (let k=0;k<n;k++) state[4*k+3]=daily[(s.days-1)*n+k];
  totals.relativeError=Math.abs(totals.source-totals.precipitation-water.airborne)/Math.max(1,totals.source);
  if (totals.relativeError>0.0002) throw Error('Weather run water balance failed');
  const {heat,...summary}=day;
  Object.assign(sky,summary,{boiling});
  const {velocity,dominance,steps,vertical}=flow;
  const hydrology=landSummary(land,s.days,{...marine,airborne:water.airborne});
  return {s,ground,sky,velocity,dominance,steps,vertical,state,water,energy,hydrology,
    weather:{mean,daily,totals}, ocean:{velocity:ocean.velocity,heat},
    engines:{...engines,atmosphere:run.backend},timings,
    backend:run.backend,fallback:[run.fallback,oceanFailure && 'Ocean · '+oceanFailure].filter(Boolean).join(' / ')};
}
