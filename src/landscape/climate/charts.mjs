import { day } from '../season/clocks.mjs';
import { fahrenheit as F } from '../season/graphics.mjs';

const teal='#08695f',clay='#bd5729',blue='#395f99',navy='#173d49';
const line=(x,y,a,b,color,width=1,dash='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+a+'" y2="'+b+'" stroke="'+color+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
const box=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
const text=(x,y,label,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+label+'</text>';
const pair=(x,y)=>x.toFixed(2)+','+y.toFixed(2);
const curve=(points,stroke,width=2)=>'<polyline points="'+points.join(' ')+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
const band=(hi,lo,fill)=>'<polygon points="'+hi.concat(lo.reverse()).join(' ')+'" fill="'+fill+'"/>';
function axes(svg,min,max) {
  const w=Math.max(270,svg.clientWidth),l=42,r=w-21,t=19,b=186;
  const step=[5,10,20,25,50,100,200,400].find(n=>(max-min)/n<=4.5)??500;
  const base=Math.floor(min/step)*step,top=Math.ceil(max/step)*step;
  const y=f=>b-(b-t)*(f-base)/Math.max(1,top-base);
  let grid='';
  for(let f=base;f<=top;f+=step)grid+=line(l,y(f),r,y(f),'#ccd7ce')+text(l-5,y(f)+4,f+'°','end');
  if(base<32 && top>32)grid+=line(l,y(32),r,y(32),blue,1,'3,3');
  svg.setAttribute('viewBox','0 0 '+w+' 259');
  return {grid,l,r,t,b,y,w};
}

export function timeline(svg,s,q) {
  const a=q.series,water=s.c.sea>0;
  const lo=F(Math.min(q.min,...(water?a.map(v=>v.water):[])));
  const hi=F(Math.max(q.max,...(water?a.map(v=>v.water):[])));
  const {grid,l,r,t,b,y,w}=axes(svg,lo,hi);
  const x=d=>l+(r-l)*(.5+d*day/s.year);
  const plot=(key)=>a.map(p=>pair(x(p.day),y(F(p[key]))));
  let out='';
  for(const [span,color] of [[s.winter,'#e4ebe2'],[q.dark,'#b8ced5']]) {
    if(span.longest)out+=box(x(span.begin/day),t,x(span.end/day)-x(span.begin/day),b-t,color);
  }
  out+=grid+band(plot('top'),plot('bottom'),'#88beae85');
  if(water)out+=curve(plot('water'),blue);
  out+=curve(plot('temp'),teal,1.8);
  out+='<circle cx="'+x(q.coldTime/day)+'" cy="'+y(F(q.min))+'" r="4.3" fill="'+navy+'" stroke="white"/>';
  const count=w<400?2:4;
  for(let i=0;i<=count;i++) {
    const d=(i/count-.5)*s.year/day;
    out+=text(x(d),204,+d.toFixed(s.c.yearDays<8?2:0)+'d');
  }
  const mid=(l+r)/2;
  out+=text(mid,225,'Days from midwinter');
  out+=box(mid-102,239,13,10,'#e4ebe2')+text(mid-84,248,'Sun hidden','start');
  out+=box(mid+3,239,13,10,'#b8ced5')+text(mid+21,248,'Longest night','start');
  svg.innerHTML=out;
}

export function profile(svg,rows,selected,choose) {
  const {grid,l,r,t,b,y,w}=axes(svg,Math.min(...rows.map(q=>F(q.min))),Math.max(...rows.map(q=>F(q.max))));
  const start=rows[0].distance,end=rows.at(-1).distance;
  const x=mi=>l+(r-l)*Math.log(mi/start)/Math.log(end/start);
  const plot=key=>rows.map(q=>pair(x(q.distance),y(F(q[key]))));
  let out=grid+band(plot('max'),plot('min'),'#f0dfce')+curve(plot('max'),clay)+curve(plot('min'),teal);
  const high=Math.max(1,...rows.map(q=>q.dark.longest));
  out+=box(l,196,r-l,22,'#e6e9e0');
  rows.forEach((q,i)=>{
    const a=i?(x(rows[i-1].distance)+x(q.distance))/2:l;
    const z=i+1<rows.length?(x(rows[i+1].distance)+x(q.distance))/2:r;
    const h=22*q.dark.longest/high;
    out+=box(a,218-h,z-a,h,navy);
  });
  out+=text(l-5,212,'Dark','end');
  const focus=rows[selected];
  out+=line(x(focus.distance),t,x(focus.distance),218,navy,1.5);
  for(const key of ['min','max'])out+='<circle cx="'+x(focus.distance)+'" cy="'+y(F(focus[key]))+'" r="4" fill="'+navy+'" stroke="white"/>';
  const count=w<400?2:4;
  for(let i=0;i<=count;i++)out+=text(l+(r-l)*i/count,234,Math.round(start*(end/start)**(i/count)));
  out+=text((l+r)/2,254,'Miles from center · log scale');
  svg.innerHTML=out;
  svg.onclick=e=>{
    const pos=(e.clientX-svg.getBoundingClientRect().left)*w/svg.clientWidth;
    let best=0;
    rows.forEach((q,i)=>{if(Math.abs(x(q.distance)-pos)<Math.abs(x(rows[best].distance)-pos))best=i;});
    choose(best);
  };
}
