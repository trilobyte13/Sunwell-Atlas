import { foundation } from '../origins/geology.mjs';
import { thermalProfile } from '../origins/evolution/exposure.mjs';
import { simulation, validate } from './survey.mjs';

// Keep the physical window, basal relief, source count and deep budget
// fixed. Source spacing and a shared preferred fracture trend are the
// experimental variables. Spacing is centre-to-centre in miles.
export function chainSites(spacing) {
  if(!Number.isFinite(spacing)||spacing<75||spacing>450) throw RangeError('Chain spacing must be 75–450 mi');
  return Array.from({length:5},(_,id)=>({id,x:(id-2)*spacing,y:0,start:2*id,cohort:0}));
}

export function transect(s,bed,spacing) {
  const {width:w,height:h,miles}=s;
  const {basement}=foundation(s);
  const step=miles/w;
  function center(a,x) {
    const u=x/step+(w-1)/2;
    const k=Math.floor(u)+w*(h/2-1);
    const f=u-Math.floor(u);
    return ((a[k]+a[k+w])*(1-f)+(a[k+1]+a[k+1+w])*f)/2;
  }
  const profile=[];
  let least=Infinity, emersed=0, connected=0;
  const intervals=Math.ceil(4*spacing/step);
  for(let i=0;i<=intervals;i++) {
    const x=4*spacing*(i/intervals-0.5);
    const initial=center(basement,x), elevation=center(bed,x);
    const rise=elevation-initial;
    least=Math.min(least,rise);
    emersed+=Number(elevation>=0);
    connected+=Number(rise>=1000);
    profile.push({x,elevation,initial,rise});
  }
  return {least,exposedShare:emersed/profile.length,raisedShare:connected/profile.length,profile};
}

export function chain(input={},progress) {
  const spacing=input.spacing??150;
  const sites=chainSites(spacing);
  const s=validate(input);
  const profile=thermalProfile(s);
  const trials=[false,true].map(aligned=>{
    const options={sites,miles:2880,aligned,radial:!aligned,profile};
    const result=simulation({...input,fields:true},[aligned?4:3],
      (i,n)=>progress?.(aligned?n+i:i,2*n),options);
    const frame=result.stages[0];
    const axis=transect(result.s,frame.map.bed,spacing);
    if(!input.fields) delete frame.map;
    return {aligned,axis,frame,inputKg:result.budget.input};
  });
  if(Math.abs(trials[1].inputKg/trials[0].inputKg-1)>1e-9) throw Error('Unequal chain source mass');
  return {spacing,sites,trials,s:{...s,miles:2880,dx:2880*1609.344/s.width}};
}
