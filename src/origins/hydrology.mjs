import { clamp, span } from './geology.mjs';
import { drainage, fillLake } from './drainage.mjs';

export const fusion=334000; // J/kg, water freezing or thawing
const secondsDay=86400;
const freezePoint=273.15;

// Stores are mm water equivalent on equal-area cells. Only the last
// discharge conversion depends on map-cell area.
export function landStart(ground,width,miles=span) {
  const n=ground.z.length, cell=miles*1609.344/width;
  const network=drainage(ground.z,width);
  const field=()=>new Float64Array(n);
  const soil=field(), capacity=field(), groundWater=field(), lake=field();
  const channel=field(), fraction=field(), snow=field(), flow=field();
  // A parcel moves at most one reach per routing step. Flat reaches
  // drain slowly, including spillways selected by the priority flood.
  const steps=Math.max(1,Math.ceil(43200*0.9/cell));
  for (const k of network.land) {
    const grade=network.slope[k]/cell;
    capacity[k]=150/(1+5*grade);
    if (network.basin[k]<0) {
      const speed=Math.min(0.9,0.08+3*Math.sqrt(grade));
      fraction[k]=1-Math.exp(-speed*43200/(cell*network.distance[k]*steps));
    }
  }
  return {network,steps,cell,capacity,soil,groundWater,channel,lake,snow,flow,fraction,
    snowGain:field(), meltDemand:field(), runoff:field(), incoming:field(), melt:field(),
    returned:0, rainfall:0, evaporated:0, lastReturn:0};
}

// Draw from standing water and shallow soil. Groundwater reaches the
// surface through base flow. Evaporation cannot draw on future rain.
export function extractLiquid(h,k,requested) {
  const pond=Math.min(requested,h.lake[k]);
  h.lake[k]-=pond;
  const soil=Math.min(requested-pond,h.soil[k]);
  h.soil[k]-=soil;
  h.evaporated+=pond+soil;
  return pond+soil;
}

export function landStep(h,ground,supply,rain,snow,temperature) {
  const {network,soil,capacity,channel,lake,groundWater}=h;
  const {land,down,basins}=network;
  for (const k of land) {
    h.snow[k]+=snow[k];
    h.snowGain[k]+=snow[k];
    h.rainfall+=rain[k]+snow[k];
    const liquid=rain[k]+h.melt[k];
    const unfrozen=clamp((temperature[k]-freezePoint+1)/3);
    const soak=Math.max(0,Math.min(liquid*(0.12+0.78*unfrozen),capacity[k]-soil[k],14*unfrozen));
    soil[k]+=soak;
    const recharge=soil[k]*unfrozen*(0.006+0.05*(soil[k]/capacity[k])**3);
    soil[k]-=recharge;
    groundWater[k]+=recharge;
    const base=groundWater[k]*(1-Math.exp(-0.5/25));
    groundWater[k]-=base;
    const exportWater=liquid-soak+base;
    channel[k]+=exportWater;
    h.runoff[k]+=exportWater;
    h.melt[k]=0;
  }
  for (let step=0;step<h.steps;step++) {
    for (const k of land) h.incoming[k]=0;
    for (const k of land) {
      const q=channel[k]*h.fraction[k];
      if (!q) continue;
      channel[k]-=q;
      h.flow[k]+=q;
      const j=down[k];
      if (ground.z[j]<0) {
        supply[j]+=q;
        h.returned+=q;
        h.lastReturn+=q;
      } else h.incoming[j]+=q;
    }
    for (const k of land) channel[k]+=h.incoming[k];
    for (const basin of basins) {
      let volume=0;
      for (const k of basin.cells) {
        volume+=lake[k]+channel[k];
        channel[k]=0;
      }
      const overflow=fillLake(basin,volume,ground.z,lake);
      if (overflow) {
        const j=basin.outlet;
        if (ground.z[j]<0) {
          supply[j]+=overflow;
          h.returned+=overflow;
          h.lastReturn+=overflow;
        } else channel[j]+=overflow;
      }
    }
  }
}

// A separate mass-balance estimate. Repeat the observed accumulation
// and melt potential, keep three annual layers as seasonal snow/firn,
// then densify the older surplus. No invented ice in the live water budget.
export function iceEstimate(gain,demand,days,years=30) {
  const annual=(gain-demand)*365/days;
  if (annual<=0) return 0;
  let firn=0, ice=0;
  for (let y=3;y<years;y++) {
    firn+=annual;
    const compact=firn*(1-Math.exp(-1/7));
    ice+=compact;
    firn-=compact;
  }
  return ice/917; // kg/m² divided by kg/m³
}

export function landSummary(h,days,marine) {
  const n=h.snow.length;
  const ice=new Float32Array(n), discharge=new Float32Array(n);
  const unit=h.cell**2/1000/secondsDay;
  let stored=0;
  for (const k of h.network.land) {
    stored+=h.soil[k]+h.channel[k]+h.groundWater[k]+h.snow[k]+h.lake[k];
    ice[k]=iceEstimate(h.snowGain[k],h.meltDemand[k],days);
    discharge[k]=h.flow[k]*unit;
  }
  const {rainfall,evaporated,returned}=h;
  const error=Math.abs(rainfall-evaporated-returned-stored)/Math.max(1,rainfall);
  const coupledError=Math.abs(marine.drawn-marine.direct-returned-stored-marine.airborne)/
    Math.max(1,marine.drawn);
  if (!Number.isFinite(error+coupledError)||error>2e-5||coupledError>0.0002)
    throw Error('Surface water budget outside tolerance');
  return {soil:h.soil,capacity:h.capacity,groundWater:h.groundWater,snow:h.snow,lake:h.lake,
    runoff:h.runoff,channel:h.channel,down:h.network.down,discharge,ice,
    budget:{rainfall,evaporated,returned,stored,error,coupledError,
      seaReturn:h.lastReturn*unit,volumeFactor:h.cell**2/1000}};
}
