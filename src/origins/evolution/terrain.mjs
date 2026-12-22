// Elevation bands in metres. Bathymetry and dry relief share a sharp coastline.
const sea=[[-5600,'#0a2133'],[-3800,'#154562'],[-1700,'#19667a'],[-270,'#3a969d'],[0,'#a5d1bf'],
  [0.001,'#eed98e'],[450,'#b2bf70'],[1800,'#5e955e'],[3400,'#6c7948'],[5200,'#b79360'],
  [7300,'#996042'],[9300,'#d3b79d'],[12500,'#fff9e8']];
const mantle=[[0,'#102a42'],[15000,'#197778'],[40000,'#d7bc7b'],[70000,'#c6653b'],[100000,'#853b42']];
const scales={bed:sea,root:mantle,old:mantle,stable:[[0,'#11384f'],[1,'#fac978']],
  melt:[[0,'#13415c'],[1,'#6b3941'],[50,'#d45227'],[100,'#f39a3f'],[200,'#fff2a1']]};
const ends={bed:['−5.6 km','Sea level','12.5 km and higher'],root:['0 km','40 km','100 km and thicker'],
  old:['0 km','40 km','100 km and thicker'],stable:['Below threshold','','Strong root candidate'],
  melt:['No melting','100 m','200 m or deeper']};

export function key(node,field) {
  const scale=scales[field], max=scale.at(-1)[0],min=scale[0][0];
  const stops=scale.map(([v,c])=>c+' '+100*(v-min)/(max-min)+'%');
  const [a,b,c]=ends[field];
  node.innerHTML=a+'<i style="background:linear-gradient(90deg,'+stops.join(',')+')"></i>'+c;
  if(b) node.title='Reference · '+b;
}

export function terrain(canvas,frame,field,s,windowMi,markers=[]) {
  const ctx=canvas.getContext('2d'), W=canvas.width,H=canvas.height;
  const values=frame.map[field], w=s.width, h=s.height;
  const scale=scales[field].map(([v,c])=>[v,...c.slice(1).match(/../g).map(n=>parseInt(n,16))]);
  const img=ctx.createImageData(W,H);
  const step=windowMi/s.miles*w/W;
  const pixelMi=windowMi/W;
  for(let y=0;y<H;y++) {
    const fy=Math.min(h-1.00001,Math.max(0,(y+0.5-H/2)*step+(h-1)/2));
    const iy=Math.floor(fy),b=fy-iy;
    for(let x=0;x<W;x++) {
      const fx=Math.min(w-1.00001,Math.max(0,(x+0.5-W/2)*step+(w-1)/2));
      const ix=Math.floor(fx),a=fx-ix,k=iy*w+ix;
      const v0=values[k],v1=values[k+1],v2=values[k+w],v3=values[k+w+1];
      const tx=(1-b)*(v1-v0)+b*(v3-v2);
      const ty=(1-a)*(v2-v0)+a*(v3-v1);
      const v=field==='stable'?values[Math.round(fy)*w+Math.round(fx)]:
        (1-b)*(v0+a*(v1-v0))+b*(v2+a*(v3-v2));
      let j=1;
      while(j<scale.length-1 && v>scale[j][0]) j++;
      const p=scale[j-1],q=scale[j],u=Math.max(0,Math.min(1,(v-p[0])/(q[0]-p[0])));
      const shade=field==='bed'?1+0.32*Math.tanh((tx+ty)*w/(s.miles*150)):1;
      const idx=(y*W+x)*4;
      const shore=field==='bed' && Math.abs(v)<0.7*step*Math.hypot(tx,ty);
      for(let l=1;l<=3;l++) img.data[idx+l-1]=shore?[245,229,166][l-1]:(p[l]+u*(q[l]-p[l]))*shade;
      img.data[idx+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
  for(const site of markers) {
    ctx.beginPath();
    ctx.arc(W/2+site.x/pixelMi,H/2+site.y/pixelMi,5,0,Math.PI*2);
    ctx.fillStyle='#1c242e';ctx.strokeStyle='#fff2c9';ctx.lineWidth=2;ctx.fill();ctx.stroke();
  }
  ctx.fillStyle='#fff7dc';
  const mi=windowMi>1000?200:100;
  ctx.fillRect(30,H-30,mi/pixelMi,4);
  ctx.font='bold 19px system-ui';ctx.fillText(mi+' mi',30,H-40);
}

// Actual thicknesses, sampled through the old center along the shortening axis.
export function section(canvas,reference,run,s) {
  const ctx=canvas.getContext('2d'), W=canvas.width, H=canvas.height;
  ctx.clearRect(0,0,W,H);
  const lines=[reference.before.map.root,run.before.map.root,run.final.map.root];
  const top=120000, x=i=>56+(i+0.5)*(W-80)/s.height, y=v=>16+(H-55)*v/top;
  ctx.font='19px system-ui';ctx.textAlign='right';
  for(let v=0;v<=top;v+=40000) {
    ctx.beginPath();ctx.moveTo(56,y(v));ctx.lineTo(W-24,y(v));
    ctx.strokeStyle='#ccd4ce';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#294c4b';ctx.fillText(v/1000,48,y(v)+7);
  }
  lines.forEach((line,j)=>{
    ctx.beginPath();ctx.strokeStyle=['#65777f','#007068','#b44a25'][j];ctx.lineWidth=3;
    ctx.setLineDash(j===0?[9,5]:[]);
    for(let i=0;i<s.height;i++) ctx.lineTo(x(i),y(line[i*s.width+Math.floor(s.width/2)]));
    ctx.stroke();
  });
  ctx.textAlign='center';
  for(const v of [-300,-150,0,150,300]) ctx.fillText(v+' mi',56+(0.5+v/750)*(W-80),H-10);
}
