const colors=['#056f64','#b24c29','#5367a3','#927020'];
const gold='#ffd18a',paper='#f7f4de',teal='#88dbca';
export const fahrenheit=t=>t*1.8-459.67;
export function fmt(n,d=1) {
  if(n && Math.abs(n)<0.001) return n.toExponential(1);
  if(Math.abs(n)<1 && n) n=Number(n.toPrecision(2));
  return n.toLocaleString('en-US',{maximumFractionDigits:n && Math.abs(n)<1?4:d});
}
const path=(c,points,fill)=>{
  c.fillStyle=fill;c.beginPath();
  for(const [x,y] of points) c.lineTo(x,y);
  c.closePath();c.fill();
};

export function diagram(canvas,r,f,s) {
  const c=canvas.getContext('2d');
  c.save();c.scale(2,2);
  const {state:a,day:d,star}=f;
  const b=r.geometry,y=165+35*a.gap/b.limit;
  const sky=c.createLinearGradient(0,0,0,165);
  sky.addColorStop(0,'#224149');sky.addColorStop(1,'#142f37');
  c.fillStyle=sky;c.fillRect(0,0,500,385);
  function text(v,x,y,color=paper,size=15,align='left') {
    c.fillStyle=color;c.font='550 '+size+'px system-ui';c.textAlign=align;c.fillText(v,x,y);
  }
  const glow=c.createRadialGradient(250,-42,55,250,-42,200);
  glow.addColorStop(0,'#eba3449c');glow.addColorStop(1,'#ef863100');
  c.fillStyle=glow;c.fillRect(0,0,500,165);
  const rad=Math.max(52,Math.min(113,84+10*Math.log(star.diameterMi/10)));
  c.beginPath();c.arc(250,38-rad,rad,0,Math.PI*2);
  c.fillStyle=star.kelvin<4000?'#ffae62':'#ffe5a4';c.fill();
  text(r.type+'  /  '+fmt(star.kelvin,0)+' K',18,26,gold);
  text(fmt(star.diameterMi,2)+' mi star',482,26,paper,15,'right');
  c.strokeStyle='#c8af78';c.lineWidth=1;
  c.setLineDash([3,4]);c.beginPath();c.moveTo(250,42);c.lineTo(250,158);c.stroke();c.setLineDash([]);
  text(fmt(s.clearanceKm)+' km turn',265,72,gold,15);
  const rock=c.createLinearGradient(0,155,0,375);
  rock.addColorStop(0,'#69564a');rock.addColorStop(1,'#423537');
  path(c,[[0,150],[64,155],[107,148],[151,161],[190,y],[310,y],[349,161],
    [393,148],[455,155],[500,150],[500,350],[0,350]],rock);
  for(const side of [-1,1]) {
    c.save();c.translate(250,0);c.scale(side,1);
    for(let i=0;i<5;i++) {
      const top=214+i*25;
      path(c,[[58,top],[95,top+3],[152,top-6],[250,top-12],[250,top-9],[120,top+5],[61,top+12]],'#ffffff0f');
    }
    c.restore();
  }
  const vapor=c.createLinearGradient(0,74,0,y);
  vapor.addColorStop(0,'#fff2d100');vapor.addColorStop(1,'#f5ca8bc0');
  c.globalAlpha=Math.min(1,0.06+0.28*Math.log1p(d.peakColumn));
  path(c,[[192,y],[98,78],[338,78],[310,y]],vapor);
  c.globalAlpha=1;
  path(c,[[190,y],[310,y],[286,246],[301,308],[335,350],[165,350],[199,308],[214,246]],'#352b2b');
  const melt=c.createLinearGradient(0,y,0,350);
  melt.addColorStop(0,d.peak>1473?'#ffbb55':'#7c6250');melt.addColorStop(1,'#dd5b33');
  c.globalAlpha=s.meltPct?0.55+0.43*f.available:0.1;
  path(c,[[193,y],[307,y],[281,250],[293,309],[324,350],[176,350],[207,309],[219,250]],melt);
  c.globalAlpha=1;
  c.fillStyle=d.peak>1253?'#ffd079':'#ac9f8e';c.fillRect(188,y-3,124,6);
  if(f.feed>0) {
    c.fillStyle=gold;c.fillRect(226,239,5,88);
    path(c,[[218,240],[228,222],[238,240]],gold);
  }
  if(d.loop>0) {
    c.fillStyle=teal;c.fillRect(268,235,4,80);
    path(c,[[260,314],[270,332],[280,314]],teal);
  }
  text('Peak plume mass',17,96,teal,14);
  text(fmt(d.peakColumn,2)+' kg/m²',17,119,paper,17);
  text('Rim to surface',483,112,teal,14,'right');
  text(fmt(a.gap,0)+' m',483,134,paper,17,'right');
  text('Fresh melt',17,256,gold);
  text(fmt(f.feed*31557600/2700,2)+' m/yr',17,282,paper,20);
  text('Return flow',483,256,teal,15,'right');
  text(fmt(d.loop*31557600/2700,2)+' m/yr',483,282,paper,20,'right');
  c.fillStyle='#112f36';c.fillRect(0,350,500,35);
  text(fmt(s.depthKm)+' km feeder   ·   '+fmt(f.available*100)+'% of melt left',250,374,paper,16,'center');
  c.restore();
}

function graph(canvas,series,lo,hi,xlabel,marks=[],cursor=null) {
  const w=Math.max(280,canvas.clientWidth),h=215;
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);
  const l=65,r=w-24,top=14,bottom=h-29;
  const values=series.flatMap(a=>a.map(p=>p[1]));
  const peak=Math.max(...values,0.001);
  const tick=10**Math.floor(Math.log10(peak/4));
  const max=Math.ceil(peak/tick)*tick;
  const x=v=>l+(r-l)*(v-lo)/(hi-lo),y=v=>bottom-(bottom-top)*v/max;
  c.font='12px system-ui';c.fillStyle='#465c5a';
  for(let j=0;j<=4;j++) {
    const v=max*j/4,p=lo+(hi-lo)*j/4;
    c.strokeStyle='#ccd8cf';c.beginPath();c.moveTo(l,y(v));c.lineTo(r,y(v));c.stroke();
    c.textAlign='right';c.fillText(v>=1e6||v>0&&v<0.01?v.toExponential(1):fmt(v,2),l-6,y(v)+4);
    c.textAlign='center';c.fillText(xlabel(p),x(p),bottom+21);
  }
  c.save();c.beginPath();c.rect(l-2,top-2,r-l+4,bottom-top+4);c.clip();
  c.setLineDash([5,3]);
  for(const [v,label] of marks) if(v<max) {
    c.strokeStyle='#aa5327';c.beginPath();c.moveTo(l,y(v));c.lineTo(r,y(v));c.stroke();
    c.fillStyle='#904421';c.textAlign='right';c.fillText(label,r-3,y(v)-5);
  }
  c.setLineDash([]);
  series.forEach((list,i)=>{
    c.strokeStyle=colors[i];c.lineWidth=2.5;c.beginPath();
    for(const [t,v] of list)c.lineTo(x(t),y(v));
    c.stroke();
  });
  if(cursor!=null) {
    c.strokeStyle='#183833';c.lineWidth=1.2;c.setLineDash([3,4]);
    c.beginPath();c.moveTo(x(cursor),top);c.lineTo(x(cursor),bottom);c.stroke();
  }
  c.restore();
  return e=>lo+(hi-lo)*Math.min(1,Math.max(0,
    ((e.clientX-canvas.getBoundingClientRect().left)*w/canvas.clientWidth-l)/(r-l)));
}

export function pulse(canvas,day,field,span,hours) {
  const points=day.series.map(p=>[p.phase>0.5?p.phase-1:p.phase,
    field==='temperature'?fahrenheit(p.temperature):field==='flux'?p.flux/1000:
    field==='vapor'?p.vapor*1000:p.column]).sort((a,b)=>a[0]-b[0]);
  points.unshift([-.5,points.at(-1)[1]]);
  const marks=field==='temperature'?[[fahrenheit(1253),'Melting begins']]:[];
  const min=span*hours<4;
  graph(canvas,[points],-span/2,span/2,p=>fmt(p*hours*(min?60:1))+(min?'m':'h'),marks,0);
}

export function evolution(canvas,r,f,quantity,seek) {
  const volume=quantity==='volume';
  const series=volume?['feed','vapor','slump','overflow'].map(k=>
    r.frames.map(v=>[v.star.age,v.state[k]*r.geometry.area/1e9])):
    [r.frames.map(v=>[v.star.age,quantity==='depth'?v.state.gap/1000:fahrenheit(v.day.peak)])];
  const nearest=graph(canvas,series,0,1,p=>Math.round(p*100)+'%',[],f.star.age);
  canvas.style.cursor='crosshair';
  canvas.onclick=e=>seek(nearest(e));
  if(!volume)return 'Select the chart to move to an age. Horizontal axis shows fraction of stellar life.';
  return ['Fresh melt','Vaporized','Wall infill','Rim excess'].map((k,i)=>
    '<b style="color:'+colors[i]+'">● '+k+'</b>').join(' &nbsp; ')+' &nbsp; Select an age on the chart.';
}
