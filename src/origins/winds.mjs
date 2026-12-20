import { clamp, coordinates, span } from './geology.mjs';
import { saturation } from './atmosphere.mjs';

// Smooth to the regional pressure scale in linear time. The closed edge
// repeats its boundary value rather than pulling heat across the map.
function smooth(values, width, height, radius) {
  const temp = new Float64Array(values.length);
  function pass(src, dst, length, lines, stride, jump) {
    for (let row=0; row<lines; row++) {
      const start=row*jump;
      let sum=0;
      for (let i=-radius;i<=radius;i++)
        sum+=src[start+clamp(i,0,length-1)*stride];
      for (let i=0;i<length;i++) {
        dst[start+i*stride]=sum/(2*radius+1);
        sum+=src[start+Math.min(length-1,i+radius+1)*stride]
            -src[start+Math.max(0,i-radius)*stride];
      }
    }
  }
  for (let i=0;i<3;i++) {
    pass(values,temp,width,height,1,width);
    pass(temp,values,height,width,width,1);
  }
}

// Thermal lows in warm columns, with a return pressure gradient aloft.
// Pressure is diagnostic. Normalize the dry column weights to conserve CO2.
// The horizontal gradient uses a common reference height so mountain
// barometric pressure alone cannot drive wind straight up a slope.
export function pressureField(config, sky) {
  const { width, height } = config;
  const { temperature, airWarming, hydrostatic, dry, local, pressure, anomaly }=sky;
  const n=temperature.length;
  const potential=new Float64Array(n);
  if (!pressure) return potential;
  for (let k=0;k<n;k++) {
    const t=clamp(temperature[k]+airWarming[k],110,410);
    potential[k]=1-0.00010*(t-240);
  }
  smooth(potential,width,height,Math.max(1,Math.round(14*width/(config.miles??span))));
  let mass=0;
  for (let k=0;k<n;k++) mass+=potential[k]*hydrostatic[k];
  const scale=pressure*n/mass;
  for (let k=0;k<n;k++) {
    const loading=local[k]-dry[k];
    dry[k]=hydrostatic[k]*potential[k]*scale;
    local[k]=dry[k]+loading;
    potential[k]=potential[k]*scale-1;
    anomaly[k]=pressure*potential[k];
  }
  return potential;
}

// This dashed reference compares the two light sources. Neither momentum
// nor water transport uses it as a barrier or an imposed direction.
function influence(config, wells) {
  const out=new Float32Array(config.width*config.height);
  if (wells.length!==2) return out;
  for (let k=0;k<out.length;k++) {
    const [x,y]=coordinates(config,k);
    let sum=0, difference=0;
    for (const well of wells) {
      const weight=well.power/(1+((x-well.x)**2+y*y)/1600);
      sum+=weight;
      difference+=Math.sign(well.x)*weight;
    }
    if (sum) out[k]=difference/sum;
  }
  return out;
}

export function circulation(config, ground, sky, previous, hours=12) {
  const {width,height}=config, count=width*height, miles=(config.miles??span)/width;
  const pressure=pressureField(config,sky);
  // Worker iterations can recycle storage once a half-day is recorded.
  const work=previous?.work ?? {};
  const velocity=work.velocity ??=new Float32Array(4*count);
  const wind=work.wind ??=new Float32Array(4*count);
  const dominance=previous?.dominance ?? influence(config,sky.wells);
  // Terminal velocity from -grad(p)/rho, with drag saturation and a
  // finite response time. Store face speeds in mph between updates.
  const scale=188.9*250*900*2.23694*Math.sqrt(sky.gasFraction)/(1609.344*miles);
  const gain=previous ? 1-Math.exp(-hours/10) : 1;
  const z=ground.z;
  for (let k=0;k<count;k++) {
    for (let axis=0;axis<2;axis++) {
      if (axis===0 ? k%width===width-1 : k>=count-width) continue;
      const j=k+(axis===0?1:width), i=4*k+axis;
      const jump=Math.abs(Math.max(0,z[j])-Math.max(0,z[k]));
      const target=16*Math.tanh(scale*(pressure[k]-pressure[j])/16);
      const low=previous?.wind[i] ?? 0, high=previous?.wind[i+2] ?? 0;
      wind[i]=low+gain*(target*Math.exp(-jump/950)-low);
      wind[i+2]=high+gain*(-1.7*target*Math.exp(-jump/8000)-high);
    }
  }
  let maxFlow=0;
  for (let k=0;k<count;k++) for (const c of [0,2]) {
    const i=k*4+c;
    const w=k%width?wind[i-4]:0, n=k>=width?wind[i-4*width+1]:0;
    const out=Math.max(0,wind[i])+Math.max(0,wind[i+1])+Math.max(0,-w)+Math.max(0,-n);
    maxFlow=Math.max(maxFlow,out);
    velocity[i]=0.5*(wind[i]+w);
    velocity[i+1]=0.5*(wind[i+1]+n);
  }
  const steps=Math.max(2*hours,Math.ceil(hours*maxFlow/(0.8*miles)));
  const faces=work.faces ??=new Float32Array(4*count);
  for (let i=0;i<wind.length;i++) faces[i]=wind[i]*hours/(steps*miles);
  return {width,height,wind,velocity,dominance,faces,hours,steps,miles};
}

// Background mixing plus convergence, plume buoyancy and windward lift.
// Descending dry air warms on the lee side, increasing vapor capacity.
export function moistureRates(flow, ground, sky) {
  const {width,height,wind,steps,hours}=flow;
  const count=width*height, miles=flow.miles??span/width, dt=hours/steps;
  const work=flow.work ?? {};
  const params=work.params ??=new Float32Array(4*count);
  const sink=work.sink ??=new Float32Array(count);
  const vertical=work.vertical ??=new Float32Array(count);
  const heightAt=k=>Math.max(0,ground.z[k]);
  for (let k=0;k<count;k++) {
    const i=4*k, east=wind[i], south=wind[i+1];
    const west=k%width?wind[i-4]:0, north=k>=width?wind[i-4*width+1]:0;
    const convergence=(west-east+north-south)/miles;
    const here=heightAt(k);
    // Evaluate the slope on the upwind face as the parcel enters the cell.
    const slope=(j,v)=>v>0?v*(here-heightAt(j)):0;
    const ascent=(slope(k-1,west)+slope(k+1,-east)+slope(k-width,north)
      +slope(k+width,-south))/miles;
    const lift=Math.max(0,ascent)/1800, lee=Math.max(0,-ascent)/1800;
    const buoyancy=Math.min(2,sky.evaporation[k]*24/hours/35);
    const up=0.012+Math.max(0,convergence)+lift+buoyancy;
    const down=0.012+Math.max(0,-convergence)+lee;
    vertical[k]=up-down;
    const t=Math.max(60,sky.temperature[k]+sky.airWarming[k]);
    const p=sky.local[k];
    const upperT=Math.max(50,t*0.28**0.22-0.0055*here+Math.min(12,lee*10));
    params[i]=sky.evaporation[k]/steps;
    params[i+1]=saturation(t,1300,p);
    params[i+2]=saturation(upperT,1200,0.28*p);
    params[i+3]=1-Math.exp(-dt*up);
    sink[k]=1-Math.exp(-dt*down);
  }
  return {params,sink,vertical,fallout:1-Math.exp(-dt/2)};
}
