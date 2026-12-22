import { foundation } from '../geology.mjs';
import { random } from '../region.mjs';
import { columns, rock } from './columns.mjs';
import { applyPulse, coolColumns, observe } from './experiment.mjs';
import { source } from './shortening.mjs';
import { coastShape } from './shape.mjs';

// At cold equilibrium a dry column replaces air above sea level. Solving
// the water load and the local compensation together rescales freeboard
// and the absolute sea shift by (rho_m - rho_w)/rho_m. Water depths and
// hence the coastline and conserved water volume remain unchanged.
export function correctFreeboard(frame) {
  const ratio=(rock.mantle-rock.water)/rock.mantle;
  frame.submergedReferenceHigh=frame.high;
  for(const heights of [frame.map.bed,frame.map.equilibrated]) {
    for(let i=0;i<heights.length;i++) if(heights[i]>0) heights[i]*=ratio;
  }
  if(frame.high>0) frame.high*=ratio;
  frame.level*=ratio;
  frame.coldLevel*=ratio;
}

// A controlled shape survey, not a population synthesis. Independent
// positions in a broad, centrally concentrated patch. Successive sources
// are separated in time so close pairs do not imply close living suns.
export function provinceSites(seed) {
  return Array.from({length:36},(_,id)=>{
    const draw=j=>random(seed,id,820+j);
    const cohort=Math.floor(id/12);
    const start=[0,64,188][cohort]+2*(id%12);
    return {id,cohort,start,x:420*(draw(0)-draw(1)),y:290*(draw(2)-draw(3))};
  });
}

export function province({seed=48,width=192,fabric=true,fields=false,refine=1}={}) {
  if(!Number.isInteger(seed) || seed<0 || seed>99999 || ![96,192,384,768].includes(width) ||
     typeof fabric!=='boolean' || ![1,2].includes(refine)) throw RangeError('Invalid survey inputs');
  const s={seed,width,height:width*5/8,miles:1920,meltDepthM:20000,refine,fabric,swellEnd:211};
  const base=foundation(s), c=columns(width*s.height);
  const sites=provinceSites(seed);
  let age=0;
  const history=[];
  for (const site of sites) {
    if(site.start>age) coolColumns(c,site.start-age);
    const mass=source(s,site.x,site.id,site.y);
    applyPulse(s,base,c,mass,{first:site.cohort===0});
    age=site.start+1;
    if(site.id%12===11) {
      const f=observe(s,base,c,age,false);
      history.push({age,landMi2:f.landMi2,blockMi2:f.blockMi2});
    }
  }
  coolColumns(c,300);
  const frame=observe(s,base,c,age+300,true);
  correctFreeboard(frame);
  const shape=coastShape(frame.map.bed,width,s.miles/width);
  const map=fields?{bed:Float32Array.from(frame.map.bed),stable:frame.map.stable,
    root:Float32Array.from(frame.map.root)}:undefined;
  delete frame.map;
  return {s,sites,history,...frame,shape,map};
}
