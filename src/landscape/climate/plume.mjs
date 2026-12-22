// A diagnostic upper bound on advective delivery, independent of visible lux.
// The absorption depth is an effective grey value for thermal radiation.
const cp=1004.6,g=9.80665;

function positive(x) {
  if(!Number.isFinite(x)||x<0)throw RangeError('Expected a finite nonnegative value');
  return x;
}

export function absorbed(tau,n=256) {
  positive(tau);
  if(!Number.isInteger(n)||n<1)throw RangeError('Invalid angular resolution');
  let sum=0;
  for(let i=0;i<n;i++) {
    const mu=(i+.5)/n;
    sum+=2*mu*(-Math.expm1(-tau/mu))/n;
  }
  return sum;
}

// A pressure layer flowing outward around the entire circumference.
// Temperature excess is relative to the compensating return flow.
export function capacity(radiusKm,speed,excessK=50,layerPa=30000) {
  return 2*Math.PI*positive(radiusKm)*1000*positive(layerPa)/g*positive(speed)*cp*positive(excessK);
}

// Account separately for unabsorbed radiation, energy staying inside the
// well or lost aloft, and heat transported to the outside climate.
export function route(input,limit,fraction) {
  positive(input);positive(limit);positive(fraction);
  if(fraction>1)throw RangeError('Fraction above unity');
  const air=input*fraction,exported=Math.min(air,limit);
  return {exported,local:air-exported,unabsorbed:input-air};
}

export function plumeYear(f,radiusKm,{tau=.1,speed=20,excessK=50,layerPa=30000}={}) {
  const fraction=absorbed(tau),limit=capacity(radiusKm,speed,excessK,layerPa);
  const basinHeat=new Float64Array(f.bins);
  let total=0,output=0,local=0,unabsorbed=0,winter=0,delivered=0,maximum=0;
  for(let k=0;k<f.bins;k++) {
    const watts=f.basinHeat[k],r=route(watts,limit,fraction);
    const start=k*f.dt-f.year/2;
    const seconds=Math.max(0,Math.min(start+f.dt,f.winter.end)-Math.max(start,f.winter.begin));
    basinHeat[k]=r.exported;
    total+=watts*f.dt;output+=r.exported*f.dt;
    local+=r.local*f.dt;unabsorbed+=r.unabsorbed*f.dt;
    winter+=watts*seconds;delivered+=r.exported*seconds;
    maximum=Math.max(maximum,watts);
  }
  const perSpeed=capacity(radiusKm,1,excessK,layerPa);
  const residual=Math.abs(total-output-local-unabsorbed)/Math.max(1,total);
  if(residual>1e-9)throw Error('Plume routing lost energy');
  const stats={tau,speed,layerPa,excessK,fraction,limit,peakW:maximum,meanW:total/f.year,
    winterW:f.winter.longest?winter/f.winter.longest:0,annualShare:total?output/total:0,
    winterShare:winter?delivered/winter:0,requiredPeakSpeed:perSpeed ? 0.1*maximum/perSpeed:null,
    outputJ:output,localJ:local,unabsorbedJ:unabsorbed,residual};
  return {basinHeat,stats};
}
