import { day } from './clocks.mjs';

export function fmt(n,d=1) {
  if(n===0)return '0';
  if(Math.abs(n)<.001)return n.toExponential(1);
  return n.toLocaleString('en-US',{maximumFractionDigits:Math.abs(n)<1?Math.max(3,d):d});
}
export const duration=t=>t===0?'0 h':t>=day?fmt(t/day,2)+' d':t>=3600?fmt(t/3600,2)+' h':fmt(t/60)+' min';
export const fahrenheit=t=>t*1.8-459.67;
export const temperature=t=>fmt(fahrenheit(t),0)+'°F';
const palette=['#354753','#6e5a56','#a54531','#db5f27','#f59832','#ffcf72','#ffedbb','#fffef1'];
function color(t) {
  const thermal=Math.min(6.999,Math.max(0,(t-1150)/315));
  const i=Math.floor(thermal),u=thermal-i;
  const rgb=[1,3,5].map(k=>{
    const chan=j=>parseInt(palette[j].slice(k,k+2),16);
    return Math.round(chan(i)*(1-u)+chan(i+1)*u);
  });
  return 'rgb('+rgb.join(',')+')';
}
export function basinMap(canvas,f,s) {
  const c=canvas.getContext('2d');
  c.save();c.scale(2,2);
  c.fillStyle='#112f36';c.fillRect(0,0,370,340);
  function text(str,x,y,tone='#fff1d5',size=14,align='left'){
    c.fillStyle=tone;c.textAlign=align;c.font='550 '+size+'px system-ui';c.fillText(str,x,y);
  }
  text('Basin temperature',8,22);
  text(fmt(s.radiusKm*2,0)+' km across',362,22,'#96d9cd',14,'right');
  const side=105;
  for(let i=f.rings.length-1;i>=0;i--) {
    c.fillStyle=color(f.rings[i]);
    c.beginPath();c.arc(185,149,side*(i+1)/f.rings.length,0,Math.PI*2);c.fill();
  }
  c.strokeStyle='#f7dcae';c.lineWidth=1;c.beginPath();c.arc(185,149,side,0,Math.PI*2);c.stroke();
  c.strokeStyle='#ffffffe0'; c.beginPath();c.moveTo(185,149);c.lineTo(121,215);
  c.lineTo(12,215);c.moveTo(285,121);c.lineTo(304,96);c.lineTo(358,96);c.stroke();
  text('Center',10,235,'#98d5cc',13);
  text(temperature(f.peak),10,255,'#fff2d7',16);
  text('Rim',360,67,'#98d5cc',13,'right');
  text(temperature(f.edge),360,88,'#fff2d7',16,'right');
  for(let x=0;x<326;x++){
    c.fillStyle=color(1150+x*2200/325);c.fillRect(22+x,279,1.1,10);
  }
  text('1,610°F',22,308,'#c9dcd6',12);
  text('5,570°F',348,308,'#c9dcd6',12,'right');
  text(f.sealed?'Magma overhead':f.hidden?'Disk hidden · open vent':'Disk above the rim',185,333,'#fff2d7',15,'center');
  c.restore();
}

export function chart(canvas,list,field,active,threshold,seek) {
  const w=Math.max(275,canvas.clientWidth),height=242;
  canvas.width=w*2;canvas.height=height*2;
  const c=canvas.getContext('2d');c.scale(2,2);
  const l=60,r=w-26,top=14,bottom=169;
  const first=list[0].t,last=list.at(-1).t,span=Math.max(1,last-first);
  const x=t=>l+(r-l)*(t-first)/span;
  const log=field==='lux'||field==='plume';
  const transform=v=>log?Math.log10(Math.max(.001,v)):v;
  const lines=field==='lux'?[f=>f.lux]:field==='height'?[f=>f.z/1000]:
    field==='plume'?[f=>f.lake,f=>f.cloud]:[f=>fahrenheit(f.peak),f=>fahrenheit(f.edge)];
  const data=field==='lux'?list.flatMap(f=>[transform(f.blockMin),transform(f.blockMax)]):
    lines.flatMap(line=>list.map(f=>transform(line(f))));
  const low=log?Math.floor(Math.min(...data,transform(threshold))):Math.min(0,Math.floor(Math.min(...data)));
  const high=Math.max(low+1,Math.ceil(Math.max(...data,log?transform(threshold):0)));
  const y=v=>bottom-(bottom-top)*(v-low)/(high-low);
  c.font='12px system-ui';c.textAlign='right';c.fillStyle='#4b635e';
  const ticks=log?Math.ceil((high-low)/Math.ceil((high-low)/5)):4;
  for(let i=0;i<=ticks;i++) {
    const v=log?Math.min(high,low+Math.ceil((high-low)/5)*i):low+(high-low)*i/ticks;
    c.strokeStyle='#d8dfd5';c.beginPath();c.moveTo(l,y(v));c.lineTo(r,y(v));c.stroke();
    c.fillText(log?(v>3?'1e'+v:fmt(10**v,3)):fmt(v,0),l-5,y(v)+4);
  }
  c.fillText('Hidden',l-5,189);c.fillText('Dark',l-5,207);
  c.textAlign='center';
  const hours=span<day*3;
  for(let i=0;i<=4;i++){
    const t=first+span*i/4;
    const unit=hours?3600:day,places=span<10*day?1:0;
    c.fillText((t/unit).toFixed(places).replace(/^-0(\.0)?$/,'0')+(hours?'h':'d'),x(t),229);
  }
  c.save();c.beginPath();c.rect(l,top-2,r-l,201);c.clip();
  c.fillStyle='#e6e6da';c.fillRect(l,180,r-l,11);c.fillRect(l,198,r-l,11);
  for(let i=0;i<list.length;i++) {
    const f=list[i],a=x(((list[i-1]??f).t+f.t)/2),b=x(((list[i+1]??f).t+f.t)/2);
    if(f.hidden){c.fillStyle='#a64c2c';c.fillRect(a,180,b-a+.35,11);}
    if(f.darkShare>0){c.fillStyle='rgba(16,57,74,'+f.darkShare+')';c.fillRect(a,198,b-a+.35,11);}
    if(field==='lux') {
      const h=y(transform(f.blockMax));
      c.fillStyle='#74ac986e';c.fillRect(a,h,b-a+.5,y(transform(f.blockMin))-h);
    }
  }
  for(let j=0;j<lines.length;j++) {
    c.lineWidth=1.7;c.strokeStyle=j?'#c4602a':'#09685f';c.beginPath();
    for(const f of list)c.lineTo(x(f.t),y(transform(lines[j](f))));
    c.stroke();
  }
  if(log) {
    const level=y(transform(threshold));
    c.setLineDash([4,3]);c.lineWidth=1.2;c.strokeStyle='#ac532c';
    c.beginPath();c.moveTo(l,level);c.lineTo(r,level);c.stroke();c.setLineDash([]);
  }
  c.lineWidth=1.4;c.strokeStyle='#122938';
  c.beginPath();c.moveTo(x(active.t),top);c.lineTo(x(active.t),212);c.stroke();
  c.restore();
  canvas.onclick=e=>seek(first+span*((e.clientX-canvas.getBoundingClientRect().left)*w/canvas.clientWidth-l)/(r-l));
}
