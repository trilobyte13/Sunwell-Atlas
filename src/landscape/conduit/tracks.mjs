import { solarTrack } from '../../origins/evolution/stellar.mjs';
import { examples, power } from '../thermal/forcing.mjs';
import { mile } from '../thermal/physics.mjs';

export const types=Object.freeze(['M','K','G','F']);
export const defaults=Object.freeze({
  expansion:20, solarK:5800, spacingMi:900, belowPct:10, workPct:0.1,
  supportPct:90, transitYr:1, emergencePct:100, turnKm:32, ventPct:50,
  refine:1, timeRefine:1, fixed:false
});
export const limits={
  expansion:[10,256], solarK:[5400,6000], spacingMi:[300,2000], belowPct:[0,100],
  workPct:[0,100], supportPct:[0,100], transitYr:[0,1000], emergencePct:[0,100],
  turnKm:[4,80], ventPct:[0,100]
};
export function settings(input={}) {
  for(const k of Object.keys(input)) if(!Object.hasOwn(defaults,k)) throw RangeError('Unknown option '+k);
  const s={...defaults,...input};
  for(const [k,[lo,hi]] of Object.entries(limits)) {
    if(!Number.isFinite(s[k]) || s[k]<lo || s[k]>hi) throw RangeError('Invalid '+k);
  }
  if(![1,2].includes(s.refine)||![1,2,4].includes(s.timeRefine)||typeof s.fixed!=='boolean')
    throw RangeError('Invalid integration mode');
  return s;
}

// Phase ages are compressed scenario timings. Keep every extremum as a
// knot so late giant pulses cannot disappear into an annual average.
export function track(type,s) {
  if(!types.includes(type)) throw RangeError('Unknown class');
  const star={...examples[type]};
  if(type==='G') star.kelvin=s.solarK;
  const d=star.diameterMi,t=star.kelvin;
  let knots;
  if(type==='M') {
    // Low-mass branch of the Atlas. A representative blueward evolution,
    // not a claim about all M stars. Contraction before emergence is omitted.
    knots=[
      [0,0.92*d,0.98*t,'Young'],[0.5,d,t,'Mature'],[0.88,1.09*d,1.09*t,'Late main sequence'],
      [0.955,1.12*d,1.34*t,'Blue dwarf'],[0.978,0.89*d,1.78*t,'Contraction'],
      [0.99,0.12*d,2.5*t,'Hot remnant'],[1,0.065*d,1.7*t,'Return']
    ];
  } else {
    // Use the solar study's configurable radius compression. K and F
    // share its dimensionless schedule, with their own reference scales.
    const times=[0,0.41,0.81,0.978,0.979,0.993];
    knots=solarTrack(s.expansion).map(({phase,diameterMi,kelvin},i)=>[
      times[i],diameterMi*d/10,i>=3 ? Math.max(2602,kelvin*t/5772) : kelvin*t/5772,phase
    ]);
    knots.push([0.995,0.19,t*4.1,'Hot remnant'],[1,0.13,t*1.5,'Return']);
  }
  if(s.fixed) knots=[[0,d,t,'Mature'],[1,d,t,'End of control']];
  function at(age) {
    if(!Number.isFinite(age)||age<0||age>1) throw RangeError('Invalid relative age');
    let j=0;
    while(j+1<knots.length-1 && age>=knots[j+1][0]) j++;
    const a=knots[j], b=knots[j+1];
    const x=(age-a[0])/(b[0]-a[0]), u=x*x*(3-2*x);
    const mix=k=>a[k]*(b[k]/a[k])**u;
    const diameterMi=mix(1), kelvin=mix(2), radius=diameterMi*mile/2;
    return {age,years:age*star.lifetime,diameterMi,kelvin,radius,
      power:power({diameterMi,kelvin}),phase:age===1?b[3]:a[3]};
  }
  return {type,star,knots,at};
}
