import { streak } from '../season/study.mjs';

// Transport extinction removes the forward lobe from both scattering
// and extinction. Solve a single mixed screen with unit cloud coverage.
export function screen(water,rock) {
  const w=1.5*water/(1000*10e-6),r=1.5*rock/(2700*10e-6);
  const ws=w*.999*(1-.85),rs=r*.9*(1-.7);
  const tau=ws+rs+w*.001+r*.1;
  const fraction=tau?-Math.expm1(-tau)/tau:1;
  return {waterTau:w,rockTau:r,tau,through:Math.exp(-tau),wet:ws*fraction,dry:rs*fraction};
}

export function response(table,h) {
  const u=Math.min(table.length-1,Math.max(0,h/1000)),i=Math.floor(u);
  return i===table.length-1?table[i]:table[i]+(u-i)*(table[i+1]-table[i]);
}

export function illumination(x,cloud,albedo=1) {
  // The 10 km hot plume is left visible as an independent component.
  // The shaft and lake can light the new cloud. Redirect intercepted
  // lumens once, without counting the original ray a second time.
  return x.hot+cloud.through*(x.lake+x.beam)+
    albedo*(x.lumens+x.shaft)*cloud.redirect;
}

// Fraction of the isotropic response reaching the observer. The full
// cloud and its energy history are the same for every viewing assumption.
export const fractions=[0,.001,.0025,.003,.0035,.004,.005,.006,.0075,.01,.03,.1,.25,.5,1];
export function sensitivity(f,clouds) {
  const spans=fractions.map(()=>streak());
  for(const x of f.night) {
    const k=Math.min(f.bins-1,Math.floor(((x.l+x.r)/2+f.year/2)/f.dt));
    for(let i=0;i<fractions.length;i++) {
      const lux=illumination(x,clouds[k],fractions[i]);
      spans[i].update(lux<=f.p.s.threshold,x.l,x.r-x.l);
    }
  }
  return spans.map(q=>q.read().longest/86400);
}

export function night(f,clouds) {
  const modes={clear:streak(),screen:streak(),scatter:streak()};
  const low={clear:Infinity,screen:Infinity,scatter:Infinity};
  const mid={};
  let brighter=0,total=0;
  for(const x of f.night) {
    const t=(x.l+x.r)/2;
    const k=Math.min(f.bins-1,Math.floor((t+f.year/2)/f.dt));
    const c=clouds[k];
    const light={clear:x.hot+x.lake+x.beam,screen:illumination(x,c,0),scatter:illumination(x,c)};
    for(const name of Object.keys(modes)) {
      modes[name].update(light[name]<=f.p.s.threshold,x.l,x.r-x.l);
      low[name]=Math.min(low[name],light[name]);
      if(x.l<=0&&x.r>0)mid[name]=light[name];
    }
    if(light.scatter>light.clear+1e-10)brighter+=x.r-x.l;
    total+=x.r-x.l;
  }
  return {mid,low,brighter:brighter/total,
    days:Object.fromEntries(Object.entries(modes).map(([n,v])=>[n,v.read().longest/86400]))};
}
