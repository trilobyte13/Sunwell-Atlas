import { rock } from '../../origins/evolution/columns.mjs';
import { deltaK } from './forcing.mjs';

// The inherited oceanic sheet and axial intrusions are tracked apart from
// the differentiated load. Lengths here are metres and time is in Myr.
export const initialM = 7000;
export const reserveShare = 0.15;
const densityFactor = (rock.mantle-rock.basalt)/(rock.mantle-rock.water);
const dip = Math.tan(55*Math.PI/180);
export const relaxationMyr = 7;
const taper = x => Math.min(1,Math.max(0,x));
const total = a => a.reduce((x,y)=>x+y,0);

export function plate(s, axis) {
  const n = s.width*s.height;
  const field = () => new Float64Array(n);
  const center = new Float64Array(s.width);
  const width = new Float64Array(s.width);
  const footwall = field(), hanging = field();
  for (let x=0;x<s.width;x++) {
    const miles = (x+0.5-s.width/2)*s.miles/s.width;
    center[x] = axis(miles)*1609.344;
    // The two normal faults dip inward. Keep their position continuous
    // between resolutions. Scale the block width independently of dx.
    width[x] = 57000 + 12500*Math.sin(miles/103) + 8000*Math.cos(miles/61);
    let up=0, down=0;
    for (let y=0;y<s.height;y++) {
      const i=y*s.width+x;
      const a=Math.abs((y+0.5-s.height/2)*s.dx-center[x])-width[x];
      // Offset across the fault, with a short transition inside a cut cell.
      const outside=taper(0.5+a/s.dx);
      footwall[i]=outside*Math.exp(-Math.max(a,0)/39000);
      hanging[i]=(1-outside)*Math.exp(Math.min(a,0)/39000);
      up+=footwall[i]; down+=hanging[i];
    }
    // Balance elastic relief across each section. Permanent thinning
    // and shortening are already present in the transported mass.
    for(let i=x;i<n;i+=s.width) footwall[i]=(footwall[i]-hanging[i]*up/down)/(1+up/down);
  }
  return {center,width,shape:footwall,old:field().fill(initialM),fresh:field(),birth:field(),
    opening:new Float64Array(s.width), offset:new Float64Array(s.width),
    velocity:field(), fill:field(), added:0, offered:0};
}

// Finite-volume donor flux. Visit each donor before its upstream neighbor
// on both sides of the axis so incoming rock never moves twice. Velocity
// vanishes at both exterior faces. Signed fluxes are in cells per step.
export function advect(s, p, g) {
  const w=s.width, n=p.old.length, v=p.velocity;
  const stocks=[p.old,p.fresh,p.birth,g.solid.mafic,g.solid.felsic,g.sediment.mafic,g.sediment.felsic];
  for(const a of stocks) {
    for(let i=0;i<n-w;i++) if(v[i]<0) {
      const transfer=-v[i]*a[i+w];
      a[i+w]-=transfer; a[i]+=transfer;
    }
    for(let i=n-w-1;i>=0;i--) if(v[i]>0) {
      // One donor may straddle the axis. Its northward share left above.
      const remaining=1+(i>=w ? Math.min(0,v[i-w]) : 0);
      const transfer=v[i]/remaining*a[i];
      a[i]-=transfer; a[i+w]+=transfer;
    }
  }
}

// Prescribed maximum separation, thermally gated by the mean anomaly
// below the axis and resisted by cold roots. This is a kinematic test.
// Convergent shortening belts close the finite domain at both sides.
export function deform(s,p,g,c,heat,time,dt,available) {
  const w=s.width, n=p.old.length, dx=s.dx;
  const fraction=s.rate*1000*dt/(2*dx);
  if(fraction>0.45) throw RangeError('Reduce the rift time step');
  p.offered+=available;
  let requested=0;
  const decay=Math.exp(-dt/relaxationMyr);
  for(let x=0;x<w;x++) {
    p.offset[x]*=decay;
    const y0=p.center[x], half=p.width[x];
    const row=y0/dx+s.height/2-0.5;
    const k=x+Math.floor(row)*w, mix=row-Math.floor(row);
    const hot=deltaK(heat[k]*(1-mix)+heat[k+w]*mix);
    const shield=(c.strengthened[k]*(1-mix)+c.strengthened[k+w]*mix)/(rock.root*rock.minimumRoot);
    const coupling=hot/(hot+80)/(1+shield);
    const edge=taper((Math.min(x+0.5,w-x-0.5)*dx)/400000);
    const opening=s.rate*1000*dt*coupling*edge;
    p.opening[x]+=opening;
    const fillRate=0.85*hot/(hot+45);
    let previous=0;
    for(let i=x,y=0;i<n;i+=w,y++) {
      const d=(y+1-s.height/2)*dx-y0;
      const outer=taper((s.height*dx/2-Math.abs(d+y0))/370000);
      const face=Math.min(1,Math.max(-1,d/half))*outer*opening/(2*dx);
      p.velocity[i]=face;
      p.fill[i]=Math.max(0,face-previous)*initialM*fillRate;
      requested+=p.fill[i];
      previous=face;
    }
  }
  const factor=requested>0?Math.min(1,available/requested):0;
  advect(s,p,g);
  for(let x=0;x<w;x++) {
    let filled=0,extension=0;
    for(let i=x;i<n;i+=w) {
      const added=p.fill[i]*factor;
      p.fresh[i]+=added;
      p.birth[i]+=added*(time+dt/2);
      filled+=added;
      extension=Math.max(extension,Math.abs(p.velocity[i])*2*dx);
    }
    p.added+=filled;
    // Divide the residual heave between the faults. Keep a transient
    // fraction of the throw after flexural compensation.
    const heave=Math.max(0,extension-filled*dx/initialM)/2;
    p.offset[x]+=0.16*dip*heave*relaxationMyr*(1-decay)/dt;
  }
}

export function relief(p,i) {
  const x=i%p.center.length;
  return p.shape[i]*p.offset[x];
}
export function support(p,i) {
  return (p.old[i]+p.fresh[i]-initialM)*densityFactor + relief(p,i);
}

export function checkPlate(p, time) {
  for(let i=0;i<p.old.length;i++) {
    if(!(p.old[i]>=0 && p.fresh[i]>=0 && p.birth[i]>=0 && p.birth[i]<=time*p.fresh[i]+1e-6))
      throw Error('Invalid crust or age moment');
  }
  const error=Math.max(Math.abs(total(p.old)/(initialM*p.old.length)-1),
    Math.abs(total(p.fresh)-p.added)/Math.max(1,p.added));
  if(!(error<1e-9 && p.added<=p.offered*(1+1e-10))) throw Error('Plate budget failed');
  return error;
}
