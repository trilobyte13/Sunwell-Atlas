import { presets } from '../rift/forcing.mjs';
import { sigma } from '../../origins/atmosphere.mjs';
import { rock } from '../../origins/evolution/columns.mjs';
import { radiusMi } from '../../origins/evolution/experiment.mjs';
import { reserveShare } from '../rift/plate.mjs';
import { mile,year } from './physics.mjs';

export const defaults = Object.freeze({
  diameterMi:10, kelvin:5800, lifetime:100000, heightMi:200, spacingMi:900, uniform:false,
  formationYr:4, dwellYr:0, buriedPct:100, transitYr:1, belowPct:10, wallPct:0.1, footprintKm:24,
  background:40, hot:true, convection:true, cycles:1, refine:1, timeRefine:1
});
export const examples = Object.freeze(Object.fromEntries(
  Object.entries(presets).map(([type,{diameterMi,kelvin}])=>[type,{
    diameterMi,kelvin,lifetime:({M:1000000,K:300000,G:100000,F:45000})[type],
    heightMi:({M:90,K:440,G:1190,F:2400})[type]
  }])
));
export const bounds = Object.freeze({
  diameterMi:[0.1,20],kelvin:[2000,8000],lifetime:[1000,1000000],heightMi:[20,2400],
  spacingMi:[300,2000],formationYr:[0,10000],dwellYr:[0,10000],buriedPct:[0,100],
  transitYr:[0,1000],belowPct:[0,100],
  wallPct:[0,100],footprintKm:[4,120],background:[0,120]
});
export function settings(input={}) {
  for(const key of Object.keys(input)) if(!Object.hasOwn(defaults,key)) throw RangeError('Unknown setting '+key);
  const s={...defaults,...input};
  for(const [name,[lo,hi]] of Object.entries(bounds)) {
    if(!Number.isFinite(s[name]) || s[name]<lo || s[name]>hi) throw RangeError('Invalid '+name);
  }
  if(![1,3,7].includes(s.cycles) || ![1,2].includes(s.refine) || ![1,2,4].includes(s.timeRefine) ||
      typeof s.hot!=='boolean' || typeof s.uniform!=='boolean' || typeof s.convection!=='boolean')
    throw RangeError('Invalid scenario');
  return s;
}

export const intervalYr=5e6;
export function power(s) {
  return Math.PI*(s.diameterMi*mile)**2*sigma*s.kelvin**4;
}

// Each event integrates one full stellar generation. The daily cycle is
// integrated analytically rather than stepping millions of oscillations.
// Specify years of energy at mature luminosity separately from elapsed years.
export function events(s) {
  const buried=s.belowPct/100, wall=s.wallPct/100, ignition=s.buriedPct/100;
  const times=[
    ['Formation',s.formationYr+s.dwellYr,ignition*(s.formationYr/2+s.dwellYr),1],
    ['Emergence',s.transitYr,ignition*s.transitYr,1],
    ['Oscillation',s.lifetime,s.lifetime,buried*wall],
    ['Return',s.transitYr,s.transitYr*0.01,1],
    ['Cooling',intervalYr-s.lifetime-s.formationYr-s.dwellYr-2*s.transitYr,0,0]
  ];
  const radius=s.spacingMi/Math.sqrt(Math.PI);
  const absorbed=0.65*(1-s.heightMi/Math.hypot(s.heightMi,radius))/2;
  return times.map(([name,years,equivalent,retained])=>{
    const emitted=equivalent*year*power(s);
    const rockJ=emitted*retained;
    const surfaceJ=name==='Oscillation'?emitted*(1-buried)*absorbed:0;
    // Unabsorbed light escapes the well or the finite survey footprint.
    const escapedJ=emitted-rockJ-surfaceJ;
    return {name,years,emitted,rockJ,surfaceJ,escapedJ};
  });
}

export function energyScale(s) {
  const watts=power(s), area=(s.spacingMi*mile)**2;
  const joules=events(s).reduce((sum,e)=>sum+e.rockJ,0);
  // Gross energy in one processed feeder of the earlier rift study,
  // before extraction or cooling. This is a comparison, never an input.
  const riftJ=Math.PI*(radiusMi*mile)**2*rock.referenceDepth*rock.basalt*
    (1-reserveShare)*rock.energyPerMelt;
  return {watts,area,offeredJ:joules,meanMWm2:1000*joules/(area*intervalYr*year),
    benchmarkYears:area*0.092*intervalYr/watts,riftJ,riftYears:riftJ/(watts*year)};
}
