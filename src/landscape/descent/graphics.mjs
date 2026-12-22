const sea='#076b62',clay='#ad4d27';
export const fmt=(n,d=2)=>n&&Math.abs(n)<.001?n.toExponential(1):
  n.toLocaleString('en-US',{maximumFractionDigits:n&&Math.abs(n)<1?Math.max(d,4):d});
export const hours=t=>fmt(t/3600,2)+' h';
export const lux=n=>fmt(n,3)+' lx';

export function well(canvas,b,f,s) {
  const c=canvas.getContext('2d');
  c.save();c.scale(2,2);
  const floor=s.bedKm*1000,wide=b.w;
  const k=Math.min(192/wide,235/(floor+2*b.r));
  const rim=103+Math.max(0,(235-floor*k)/2),bottom=rim+k*floor;
  const water=rim+f.gap*k,starY=rim-f.z*k,r=b.r*k;
  const left=245-wide*k,right=245+wide*k;
  function text(msg,x,y,color='#fff5e0',size=14,align='left') {
    c.fillStyle=color;c.font='550 '+size+'px system-ui';c.textAlign=align;c.fillText(msg,x,y);
  }
  const sky=c.createLinearGradient(0,0,0,rim);
  sky.addColorStop(0,'#0c222f');
  sky.addColorStop(1,f.hidden?'#204553':'#6d7873');
  c.fillStyle=sky;c.fillRect(0,0,490,360);
  const rock=c.createLinearGradient(0,rim,0,360);
  rock.addColorStop(0,'#68584b');rock.addColorStop(1,'#342b31');
  c.fillStyle=rock;c.fillRect(0,rim,490,360-rim);
  c.fillStyle='#ffffff0c';
  for(let j=1;j<9;j++) c.fillRect(0,rim+(bottom-rim)*j/9,490,3);
  c.fillStyle='#122737';c.fillRect(left,rim,right-left,bottom-rim);
  const melt=c.createLinearGradient(0,water,0,bottom);
  melt.addColorStop(0,b.flood.lakeK<1253?'#7d6d62':'#ed9e45');
  melt.addColorStop(.2,'#a14f35');melt.addColorStop(1,'#673c35');
  c.fillStyle=melt;c.fillRect(left,water,right-left,bottom-water);
  c.fillStyle=b.flood.lakeK<1253?'#ab9582':'#ffcf78';
  c.fillRect(left,water,right-left,2);
  c.save();c.setLineDash([4,5]);c.strokeStyle='#fff6c875';
  c.beginPath();c.moveTo(245,54);c.lineTo(245,bottom);c.stroke();c.restore();
  if(f.hidden&&!f.flood.sealed) {
    const cone=c.createLinearGradient(0,54,0,starY);
    cone.addColorStop(0,'#ffd07400');cone.addColorStop(1,'#ffdf94a0');
    c.beginPath();c.moveTo(245,starY);c.lineTo(left,54);c.lineTo(right,54);c.closePath();
    c.fillStyle=cone;c.fill();
  }
  if(starY+r>50) {
    c.save();
    c.beginPath();c.rect(0,48,490,307);c.clip();
    const halo=c.createRadialGradient(245,starY,0,245,starY,r+22);
    halo.addColorStop(0,'#ffbd63');halo.addColorStop(1,'#ffbd6300');
    c.fillStyle=halo;c.fillRect(0,48,490,312);
    c.fillStyle=b.star.kelvin<4200?'#ffc476':'#fff3c4';c.beginPath();
    c.arc(245,starY,Math.max(.9,r),0,Math.PI*2);c.fill();
    c.restore();
  } else text('↑  Star above section',245,78,'#ffdd98',15,'center');
  const state=f.flood.sealed?'Magma overhead':f.hidden?'Open channel':f.wet?'Crossing the surface':'Above the basin';
  text(state,16,25,'#f6d599',16);
  text(fmt(b.star.diameterMi,2)+' mi star',474,25,'#fff4df',14,'right');
  text(fmt(2*b.w/1000,1)+' km across',245,rim-12,'white',14,'center');
  c.fillStyle='#142a34dd';c.fillRect(0,320,490,40);
  text(fmt(Math.abs(f.z)/1000,1)+' km '+(f.z>0?'above':'below')+' rim',14,345);
  text(fmt(f.pressure/1e6,1)+' MPa at center',476,345,'#94ddcb',14,'right');
  c.restore();
}

export function chart(canvas,b,s,active,mode,seek) {
  const w=Math.max(290,canvas.clientWidth),h=208;
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);
  const half=mode==='night'?b.hidden:mode==='wet'?Math.min(b.period/2,b.period*s.belowPct/200*1.6):b.period/2;
  const list=b.frames.filter(f=>Math.abs(f.t)<=half);
  const lines=mode==='night'?[f=>f.flood.lux,f=>f.open.lux]:
    mode==='wet'?[f=>f.wet*100,f=>100*f.volume/b.displaced]:[f=>f.disk];
  const log=mode!=='wet';
  const a=55,r=w-22,top=13,bot=h-30;
  const x=t=>a+(r-a)*(1+t/half)/2;
  const transform=v=>log?Math.log10(Math.max(0.0001,v)):v;
  const vs=lines.flatMap(k=>list.map(f=>transform(k(f))));
  const lo=log?Math.floor(Math.min(...vs,transform(s.threshold))):0;
  const hi=log?Math.max(lo+1,Math.ceil(Math.max(...vs,transform(s.threshold)))):100;
  const y=v=>bot-(v-lo)*(bot-top)/(hi-lo);
  c.font='12px system-ui';c.fillStyle='#485f5a';
  const count=log?Math.ceil((hi-lo)/Math.ceil((hi-lo)/5)):4;
  for(let i=0;i<=count;i++) {
    const u=log?Math.min(hi,lo+Math.ceil((hi-lo)/5)*i):25*i;
    c.strokeStyle='#d9dfd5';c.beginPath();c.moveTo(a,y(u));c.lineTo(r,y(u));c.stroke();
    c.textAlign='right';
    c.fillText(!log?u+'%':u>3||u<-3?'1e'+u:fmt(10**u,3),a-5,y(u)+4);
  }
  c.textAlign='center';
  for(let j=-2;j<=2;j++) {
    const t=half*j/2;
    c.fillText(fmt(t/(half<7000?60:3600),1)+(half<7000?'m':'h'),x(t),bot+20);
  }
  c.save();c.beginPath();c.rect(a-2,top-2,r-a+4,bot-top+5);c.clip();
  if(mode==='night') {
    c.fillStyle='#0d735e1c';
    let start=null;
    for(const f of list) {
      const left=x(f.t-f.dt/2);
      if(f.flood.dark&&start===null)start=left;
      if(!f.flood.dark&&start!==null) {
        c.fillRect(start,top,left-start,bot-top);
        start=null;
      }
    }
    if(start!==null)c.fillRect(start,top,r-start,bot-top);
    const line=y(transform(s.threshold));
    c.setLineDash([4,4]);c.lineWidth=1;c.strokeStyle='#77582c';
    c.beginPath();c.moveTo(a,line);c.lineTo(r,line);c.stroke();
    c.setLineDash([]);
  }
  for(let i=lines.length-1;i>=0;i--) {
    c.strokeStyle=i?clay:sea;c.lineWidth=i?2:2.7;
    c.beginPath();for(const f of list)c.lineTo(x(f.t),y(transform(lines[i](f))));c.stroke();
  }
  const cursor=x(active.t);
  c.strokeStyle='#233e45';c.lineWidth=1;c.setLineDash([3,3]);
  c.beginPath();c.moveTo(cursor,top);c.lineTo(cursor,bot);c.stroke();
  c.restore();
  canvas.onclick=e=>seek((2*((e.clientX-canvas.getBoundingClientRect().left)*w/canvas.clientWidth-a)/(r-a)-1)*half);
}
