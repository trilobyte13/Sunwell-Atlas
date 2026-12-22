import { coordinates } from '../origins/region.mjs';
import { exposure } from '../origins/evolution/exposure.mjs';
import { layer, move, excavate } from './rock.mjs';

// A dry, mobile melt end member. Use the depth integral of liquid
// fraction once per star, never the full thickness above the solidus.
// The allowance tapers to zero for mostly crystalline material.
export function mobileMelt({maxMelt,deepest}) {
  if(!deepest) return 0;
  const fraction=maxMelt/deepest;
  return maxMelt*Math.min(1,Math.max(0,(fraction-0.35)/0.65));
}

function downhill(z,k,w) {
  let to=k,slope=0;
  const x=k%w;
  for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
    const j=k+dy*w+dx;
    if(j<0 || j>=z.length || x+dx<0 || x+dx>=w || j===k) continue;
    const grade=(z[k]-z[j])/(dx && dy?Math.SQRT2:1);
    if(grade>slope) { slope=grade;to=j; }
  }
  return to;
}

export function redistribute(s,g,site,profile) {
  if(!profile.radius) return;
  const z=g.bed,w=s.width,load=layer(z.length),wet=[];
  const lo=Math.max(0,Math.floor(w/2+(site.x-profile.radius)*w/s.miles));
  const hi=Math.min(w,Math.ceil(w/2+(site.x+profile.radius)*w/s.miles));
  for(let y=0;y<s.height;y++) for(let x=lo;x<hi;x++) {
    const k=y*w+x;
    if(z[k]<=0) continue;
    const [px,py]=coordinates(s,k);
    const r=Math.hypot(px-site.x,py-site.y);
    if(r>profile.radius) continue;
    const amount=mobileMelt(r<=1000 ? profile.read(r) : exposure(r,s));
    if(!amount) continue;
    const j=downhill(z,k,w);
    const drop=z[k]-z[j];
    // Limit the step on nearly flat ground. Hot melt that does not move
    // cools in place and enters no transport budget.
    const depth=Math.min(amount,0.25*drop);
    if(depth>0) {
      const moved=excavate(g,k,load,k,depth);
      g.meltMoved[k]+=moved;
      g.lavaVolume+=moved;
      wet.push(k);
    }
  }
  // The receiving store is separate from donors. The same rock cannot
  // be counted twice when the flow crosses another melted source cell.
  for(const k of wet) {
    let a=k;
    for(;;) {
      const j=downhill(z,a,w);
      const ds=s.dx*(Math.abs(j-a)===1 || Math.abs(j-a)===w ? 1 : Math.SQRT2);
      const stop=z[j]<=0 || j===a;
      const amount=stop ? 1 : -Math.expm1(-ds/24000);
      move(load,k,g.solid,j,amount);
      if(stop) break;
      a=j;
    }
  }
}
