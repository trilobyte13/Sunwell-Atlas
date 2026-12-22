import { mile } from '../thermal/physics.mjs';
import { depth } from './wall.mjs';

const colors=['#ab4931','#b2741d','#0e7467','#4062a0'];
const radius=130000;

// A true-scale section across the axis. Radii are the physical slab
// boundaries. Keep hard edges visible at the finite-volume resolution.
export function profile(canvas,result,frame,s,zoom) {
  const c=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
  const cx=w/2, y0=(zoom<1?0.55:0.29)*h, k=w/(2*radius)*zoom;
  const r=frame.radius*k, cy=frame.enters ? y0+s.turnKm*1000*k : y0-r;
  c.fillStyle='#112d3b';c.fillRect(0,0,w,h);
  const bottom=y0+depth*k;
  if(bottom<h) {
    c.fillStyle='#3e3736';c.fillRect(0,bottom,w,h-bottom);
    if(zoom<1) {
      c.fillStyle='#d9cdc0';c.textAlign='center';c.font='23px system-ui';
      c.fillText('Below modeled depth',cx,bottom+49);
    }
  }
  const rows=frame.radii;
  for(let i=0;i<rows.length;i++) {
    const a=rows[i]*k,top=y0+i*result.dz*k;
    if(top>h) break;
    const height=result.dz*k+0.5;
    const t=i/rows.length;
    c.fillStyle='rgb('+[66+65*t,77+9*t,72-18*t].join(',')+')';
    c.fillRect(0,top,w,height);
    c.fillStyle='#10232d';
    c.fillRect(cx-a,top,2*a,height);
    const v=frame.heat[i];
    c.fillStyle='rgb('+[149+106*v,114+65*v,92-32*v].join(',')+')';
    c.fillRect(cx-a-4,top,4,height);c.fillRect(cx+a,top,4,height);
  }
  c.fillStyle='#73c3bc';c.fillRect(0,y0-2,cx-frame.mouth*k,3);
  c.fillRect(cx+frame.mouth*k,y0-2,cx-frame.mouth*k,3);
  const tone=frame.kelvin<3500?'#ff9952':frame.kelvin<5000?'#ffd48a':frame.kelvin<6300?'#ffe9b1':'#dceffc';
  const glow=c.createRadialGradient(cx,cy,Math.max(0,r*0.5),cx,cy,r+16);
  glow.addColorStop(0,tone+'cc');glow.addColorStop(1,tone+'00');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  c.fillStyle=tone;
  c.beginPath();c.arc(cx,cy,Math.max(0.6,r),0,2*Math.PI);c.fill();
  c.font='bold 22px system-ui';c.fillStyle='#fff8e6';c.textAlign='left';
  const miles=zoom===1?30:zoom===3?10:100;
  c.fillRect(20,h-23,miles*mile*k,4);c.fillText(miles+' mi',20,h-32);
  if(frame.diameterMi*mile*k>w && zoom===1) {
    c.textAlign='right'; c.fillStyle='#102d38';
    c.fillText('Disk extends past frame',w-12,32);
  }
}

const value=(f,key)=>key==='power'?f.power/1e12:key==='mouth'?2*f.mouth/mile:
  key==='hotRadius'?f.hotRadius/mile:f[key];

// Power per unit axial length. The same color always means the same
// power, including when the class or the displayed time span changes.
const stops=[[16,35,45],[36,97,108],[70,154,146],[240,182,92],[251,244,190]];
const palette=Array.from({length:257},(_,j)=>{
  const i=Math.min(3,Math.floor(j/64)),v=j/64-i;
  return 'rgb('+stops[i].map((a,k)=>Math.round(a+(stops[i+1][k]-a)*v)).join(',')+')';
});
function heatMap(c,frames,x,top,bottom,start) {
  const n=frames[0].deposition.length;
  const dy=(bottom-top)/n;
  c.save();
  c.beginPath();c.rect(x(start),top,x(1)-x(start),bottom-top);c.clip();
  for(let j=0;j<frames.length;j++) {
    const f=frames[j],prev=frames[j-1]??f,next=frames[j+1]??f;
    const a=x((f.age+prev.age)/2),b=x((f.age+next.age)/2);
    if(b<x(start)) continue;
    for(let k=0;k<n;k++) {
      // 10 W/m to 10^9 W/m. Darkest color includes shadowed walls.
      const index=32*(Math.log10(Math.max(10,f.deposition[k]))-1);
      c.fillStyle=palette[Math.min(256,Math.round(index))];
      c.fillRect(a,top+k*dy,b-a+0.5,dy+0.5);
    }
  }
  c.restore();
  c.textAlign='right';c.fillStyle='#42615e';
  for(let j=0;j<=3;j++) c.fillText((depth/1000*j/3)+' km',x(start)-8,top+(bottom-top)*j/3+4);
}

export function historyChart(canvas,results,selected,age,field,start) {
  const width=Math.max(320,canvas.clientWidth), h=235;
  canvas.width=width*2;canvas.height=h*2;
  const c=canvas.getContext('2d');
  c.scale(2,2);
  const l=62,r=width-20,top=14,bottom=h-35;
  const x=a=>l+(a-start)*(r-l)/(1-start);
  canvas.onclick=e=>{
    const t=((e.clientX-canvas.getBoundingClientRect().left)*width/canvas.clientWidth-l)/(r-l);
    canvas.dispatchEvent(new CustomEvent('seek',{detail:start+Math.max(0,Math.min(1,t))*(1-start)}));
  };
  c.font='12px system-ui';c.fillStyle='#42615e';c.textAlign='center';
  for(let j=0;j<=4;j++) {
    const t=start+j*(1-start)/4;
    c.fillText(+(100*t).toFixed(3)+'%',x(t),bottom+20);
  }
  if(field==='deposition') {
    heatMap(c,selected.frames,x,top,bottom,start);
    if(age>=start) {
      c.strokeStyle='#fff';c.setLineDash([3,4]);
      c.beginPath();c.moveTo(x(age),top);c.lineTo(x(age),bottom);c.stroke();
    }
    for(let i=0;i<=256;i++) {
      c.fillStyle=palette[i];
      c.fillRect(l+48+i*(r-l-125)/256,h-10,(r-l-125)/256+1,8);
    }
    c.fillStyle='#42615e';c.textAlign='left';c.fillText('≤10 W/m',l-8,h-1);
    c.textAlign='right';c.fillText('≥1 GW/m',r,h-1);
    return;
  }
  const series=results.map(v=>v.frames.filter(f=>f.age>=start-0.01));
  const log=field!=='kelvin';
  const transform=x=>log?Math.log10(Math.max(0.01,x)):x;
  const data=series.flat().map(f=>transform(value(f,field)));
  const lo=log?Math.floor(Math.min(...data)):0;
  const hi=log?Math.max(lo+1,Math.ceil(Math.max(...data))):Math.ceil(Math.max(...data)/1000)*1000;
  const y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);
  c.font='12px system-ui';c.lineWidth=1;c.fillStyle='#42615e';
  const count=log?Math.ceil((hi-lo)/Math.max(1,Math.ceil((hi-lo)/5))):4;
  for(let j=0;j<=count;j++) {
    const v=log?Math.min(hi,lo+j*Math.max(1,Math.ceil((hi-lo)/5))):hi*j/count;
    c.strokeStyle='#d3dacf';c.beginPath();c.moveTo(l,y(v));c.lineTo(r,y(v));c.stroke();
    c.textAlign='right';
    c.fillText(log?(v>3?'1e'+v:10**v):Math.round(v),l-8,y(v)+4);
  }
  c.save(); c.beginPath();c.rect(l,top-2,r-l,bottom-top+4);c.clip();
  series.forEach((list,i)=>{
    const active=results[i]===selected;
    c.strokeStyle=colors[i];c.lineWidth=active?3:1.65;
    c.beginPath();
    for(const f of list) c.lineTo(x(f.age),y(transform(value(f,field))));
    c.stroke();
  });
  if(age>=start) {
    c.strokeStyle='#153838';c.lineWidth=1;c.setLineDash([3,4]);
    c.beginPath();c.moveTo(x(age),top);c.lineTo(x(age),bottom);c.stroke();
  }
  c.restore();
  c.textAlign='left';c.font='bold 13px system-ui';
  results.forEach((v,i)=>{c.fillStyle=colors[i];c.fillText('● '+v.type,l+i*49,h-2);});
  c.textAlign='right';c.fillStyle='#445e5c';c.font='12px system-ui';
  if(width>440)c.fillText('Fraction of lifetime',r,h-2);
}
