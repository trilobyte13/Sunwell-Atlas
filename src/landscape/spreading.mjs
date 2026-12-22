import { rock, thermalLift } from '../origins/evolution/columns.mjs';
import { thickness } from './rock.mjs';

const gravity=9.81, seconds=31557600e6;
const maxResponse=(rock.mantle-rock.light)/(rock.mantle-rock.water);
const densityRatio=rock.basalt/rock.light;

// Poiseuille scaling for the depth-integrated discharge of a weak lower
// layer. Returns m²/Myr. The weak fraction is deliberately uncertain.
export function mobility(depth,heat,viscosity) {
  const channel=Math.min(14000,Math.max(0,depth-16000));
  const warm=thermalLift(heat);
  return rock.basalt*gravity*channel**3/(12*viscosity)*seconds*warm/(warm+600);
}

// Four face-neighbors, no wrap and no exterior flux. The driving head
// changes after every substep. Use fully compensated support changes
// for transported material. Active substeps satisfy a diffusion bound.
export function spread(s,g,c,dt,nonlinear=false,protectLid=false) {
  const {width:w,dx,viscosity}=s,z=g.bed,n=z.length;
  const {mafic:m,felsic:f}=g.solid;
  const rate=new Float64Array(n),active=[],dm=new Float64Array(n),df=new Float64Array(n);
  let max=0;
  for(let i=0;i<n;i++) {
    const d=mobility(thickness(g.solid,i),c.heat[i],viscosity)/(dx*dx);
    if(d>1e-8) {
      rate[i]=d;
      active.push(i);
      max=Math.max(max,d);
    }
  }
  if(!active.length) return;
  const steps=Math.max(1,Math.ceil(dt*max*maxResponse*densityRatio/0.20));
  const step=dt/steps, touched=[],seen=new Uint8Array(n);
  function mark(i) { if(!seen[i]) { touched.push(i); seen[i]=1; } }
  function transfer(i,j,fraction,cap) {
    const drop=z[i]-z[j];
    if(drop<=0) return;
    const share=Math.min(cap,fraction*drop);
    const a=share*m[i], b=share*f[i];
    dm[i]-=a; dm[j]+=a;
    df[i]-=b; df[j]+=b;
    mark(i); mark(j);
    g.flowVolume+=a/rock.basalt+b/rock.light;
  }
  // Hold the thermal and rheological field fixed over the outer interval.
  for(let t=0;t<steps;t++) {
    for(const i of active) {
      const depth=thickness(g.solid,i);
      if(depth<=16000) continue;
      let k=rate[i]*step/depth;
      if(nonlinear) {
        // A stress-sensitive alternative to uniform viscosity. Estimate
        // the local gradient from both faces, including peaks and basins.
        const west=i%w ? z[i-1]-z[i] : 0;
        const east=i%w!==w-1 ? z[i+1]-z[i] : 0;
        const north=i>=w ? z[i-w]-z[i] : 0;
        const south=i+w<n ? z[i+w]-z[i] : 0;
        const slope2=(west*west+east*east+north*north+south*south)/(2*dx*dx);
        const h=Math.min(14000,depth-16000);
        const stressScale=rock.basalt*gravity*h/(2*5e6);
        k*=Math.min(1,stressScale*stressScale*slope2);
      }
      // Bound total export on all four faces, even when the last step
      // has drained almost all of the mobile layer.
      const cap=protectLid ? Math.min(0.23,(depth-16000)/(4*depth)) : 0.23;
      if(i%w) transfer(i,i-1,k,cap);
      if(i%w!==w-1) transfer(i,i+1,k,cap);
      if(i>=w) transfer(i,i-w,k,cap);
      if(i+w<n) transfer(i,i+w,k,cap);
    }
    for(const i of touched) {
      m[i]+=dm[i]; f[i]+=df[i];
      const density=z[i]>0 ? rock.mantle : rock.mantle-rock.water;
      z[i]+=((rock.mantle/rock.basalt-1)*dm[i]+(rock.mantle/rock.light-1)*df[i])/density;
      dm[i]=df[i]=seen[i]=0;
    }
    touched.length=0;
  }
}
