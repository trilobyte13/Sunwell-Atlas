// Daily corners and seasonal extrema divide the signed height margin
// into monotone intervals. Locate contacts within each, even when a
// brief solstice sunrise falls entirely between regular samples.
function events(src,start,end,all) {
  const {year,period,phase,amplitude,offset,star,height}=src;
  const turns=[start,end];
  function periodic(origin,step) {
    for(let i=Math.ceil((start-origin)/step);origin+i*step<end;i++) {
      const t=origin+i*step;
      if(t>start)turns.push(t);
    }
  }
  periodic(period*phase,period/2);
  const speed=amplitude*2*Math.PI/year;
  if(speed>=4/period) {
    const root=Math.asin(4/(period*speed));
    for(const angle of [root,-root])periodic((offset+angle)*year/(2*Math.PI),year/2);
  }
  turns.sort((a,b)=>a-b);
  const contacts=[-star.radius,0,star.radius];
  if(src.ridge>0) {
    const shadow=src.distance*Math.tan(src.ridge);
    contacts.push(shadow-star.radius,shadow+star.radius);
  }
  for(let i=1;i<turns.length;i++) {
    const a=turns[i-1],b=turns[i],x=height(a),y=height(b);
    all.push(a);
    for(const z of contacts) {
      if(z<=Math.min(x,y)||z>=Math.max(x,y))continue;
      let lo=a,hi=b;
      for(let j=0;j<40;j++) {
        const mid=(lo+hi)/2;
        if((height(mid)<z)===(x<y))lo=mid;else hi=mid;
      }
      all.push((lo+hi)/2);
    }
  }
}
export function timeline(sources,start,end,steps) {
  const all=[start,end,0],span=end-start;
  for(const src of sources)events(src,start,end,all);
  for(let i=1;i<steps;i++)all.push(start+span*i/steps);
  all.sort((a,b)=>a-b);
  const times=[start];
  for(const t of all)if(t>times.at(-1)+1e-4&&t<end-1e-4)times.push(t);
  times.push(end);
  return times;
}
