import { mile } from './physics.mjs';

const fields={
  t:{unit:'°F',stops:[[32,'#09253b'],[700,'#275366'],[1600,'#4b827e'],[2300,'#c69359'],
    [2800,'#cb5230'],[3500,'#ed923a'],[4220,'#fff0a3']]},
  dT:{unit:'°F rise',stops:[[-50,'#426fa0'],[0,'#0b2836'],[10,'#12515d'],[50,'#228478'],
    [100,'#adb960'],[400,'#ea9c41'],[1200,'#e45828'],[2500,'#fff1b5']]},
  melt:{unit:'% liquid',stops:[[0,'#102c3f'],[0.1,'#386464'],[1,'#83ab83'],[10,'#e4b351'],
    [50,'#e56a32'],[100,'#fff1b5']]},
  eta:{unit:'log₁₀ Pa·s',stops:[[17,'#ffcb77'],[19,'#cc6944'],[21,'#97726b'],[23,'#307d80'],[26,'#102a45']]}
};
export function reading(frame,field,i) {
  const v=frame.map[field][i];
  if(field==='t') return 1.8*v-459.67;
  if(field==='dT') return 1.8*v;
  if(field==='melt') return 100*v;
  return v;
}
const left=61,top=24,width=438,height=217;
export function locate(event,grid,extent) {
  const rect=event.currentTarget.getBoundingClientRect();
  const x=((event.clientX-rect.left)*530/rect.width-left)/width;
  const y=((event.clientY-rect.top)*310/rect.height-top)/height;
  if(x<0||x>=1||y<0||y>=1) return;
  const col=grid.edges.findIndex(r=>r>x*extent)-1;
  return Math.floor(y*grid.h)*grid.w+col;
}
export function draw(canvas,frame,grid,field,extent) {
  const c=canvas.getContext('2d');
  const {unit,stops}=fields[field];
  const {w,h,edges,dz}=grid;
  const rgb=stops.map(([,hex])=>hex.slice(1).match(/../g).map(x=>parseInt(x,16)));
  function color(value) {
    let j=0;
    while(j<stops.length-2 && value>stops[j+1][0]) j++;
    const t=Math.max(0,Math.min(1,(value-stops[j][0])/(stops[j+1][0]-stops[j][0])));
    return 'rgb('+rgb[j].map((x,b)=>Math.round(x+t*(rgb[j+1][b]-x))).join(',')+')';
  }
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,530,310);
  c.save();
  c.beginPath();c.rect(left,top,width,height);c.clip();
  for(let j=0;j<h;j++) {
    for(let i=0;i<w && edges[i]<extent;i++) {
      c.fillStyle=color(reading(frame,field,j*w+i));
      const x=left+width*edges[i]/extent;
      c.fillRect(x,top+height*j/h,width*(edges[i+1]-edges[i])/extent+0.5,height/h+0.5);
    }
  }
  c.strokeStyle='rgba(255,248,212,0.65)';
  c.setLineDash([4,5]);c.beginPath();
  const guide=top+height*80000/(h*dz);
  c.moveTo(left,guide);c.lineTo(left+width,guide);c.stroke();
  c.restore();
  c.fillStyle='#375b5b';c.font='13px system-ui';c.textAlign='left';
  c.fillText('Shaft',left,16);
  c.textAlign='right';c.fillText('Radius in miles',left+width,16);
  for(let i=0;i<=4;i++) {
    c.textAlign='right';
    c.fillText(Math.round(i*h*dz/(4*mile))+'',left-7,top+i*height/4+5);
    c.textAlign='center';
    c.fillText(Math.round(i*extent/(4*mile))+'',left+i*width/4,top+height+17);
  }
  c.save();c.translate(14,top+height/2);c.rotate(-Math.PI/2);c.fillText('Depth in miles',0,0);c.restore();
  // Legend slots are equal width, each labeled with its own breakpoint.
  const gradient=c.createLinearGradient(left,0,left+width,0);
  stops.forEach(([,hex],i)=>gradient.addColorStop(i/(stops.length-1),hex));
  c.fillStyle=gradient;c.fillRect(left,272,width,9);
  c.fillStyle='#375b5b';c.font='12px system-ui';
  stops.forEach(([v],i)=>c.fillText(String(v),left+width*i/(stops.length-1),298));
  c.textAlign='left';c.fillText(unit,4,279,51);
}
