import { random, coordinates } from '../origins/region.mjs';
import { radiusMi, normalizeParcel } from '../origins/evolution/experiment.mjs';

// A prescribed regional stress direction bends with position. An oblique
// secondary branch starts on the primary zone. Previously used pathways
// attract more melt while their local weakness survives. The catalog,
// total volume and heat delivered by each feeder stay unchanged.
export function fractureNetwork(s,{aligned=false}={}) {
  const fabric=new Float64Array(s.width*s.height);
  let age=0;
  const phase=random(s.seed,0,911)*2*Math.PI;
  const strike=aligned ? 0 : (random(s.seed,0,701)-0.5)*Math.PI;
  return function supply(site) {
    if(site.start<age) throw RangeError('Out of order source');
    const decay=Math.exp(-(site.start-age)/65);
    age=site.start;
    const local=Math.sin(phase+site.x/135+site.y/190);
    const theta=strike+(aligned?0.12:0.52)*local;
    const cs=Math.cos(theta),sn=Math.sin(theta);
    const turn=(0.45+random(s.seed,site.id,912)*0.65)*(local>=0?1:-1);
    const ca=Math.cos(turn),sa=Math.sin(turn);
    const branch=random(s.seed,site.id,913)*1.8-0.9;
    const weights=new Float64Array(fabric.length);
    let sum=0;
    for(let i=0;i<weights.length;i++) {
      fabric[i]*=decay;
      const [x,y]=coordinates(s,i);
      const dx=(x-site.x)/radiusMi,dy=(y-site.y)/radiusMi;
      const u=dx*cs+dy*sn,v=dy*cs-dx*sn;
      if(Math.abs(u)>7 || Math.abs(v)>5) continue;
      // Two bends preserve a continuous path through the point of origin.
      const axis=t=>0.32*(Math.sin(1.6*t+phase)-Math.sin(phase))+
        0.25*local*Math.max(0,t-0.65);
      const along=(u-branch)*ca+(v-axis(branch))*sa;
      const across=(v-axis(branch))*ca-(u-branch)*sa;
      const primary=Math.exp(-((u/1.85)**2+((v-axis(u))/0.53)**2));
      const secondary=Math.exp(-((along/1.17)**2+(across/0.43)**2));
      const sheet=0.57*primary+0.45*secondary;
      weights[i]=0.20*Math.exp(-u*u-v*v)+sheet*(1+0.65*fabric[i]);
      fabric[i]=Math.min(1,fabric[i]+sheet);
      sum+=weights[i];
    }
    return normalizeParcel(s,weights,sum);
  };
}
