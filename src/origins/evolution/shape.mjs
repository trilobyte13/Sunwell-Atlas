// Geometry is measured on native cells, before any display interpolation.
// Perimeter is a four-direction Crofton estimate on the largest island.
export function coastShape(bed,width,dx) {
  const n=bed.length, labels=new Uint32Array(n), queue=new Uint32Array(n);
  let count=0,big=0,size=0,land=0,substantial=0;
  for(let i=0;i<n;i++) {
    if(bed[i]<0 || labels[i]) continue;
    let tail=0;
    count++;
    function visit(j) {
      if(!labels[j] && bed[j]>=0) {
        queue[tail++]=j;
        labels[j]=count;
      }
    }
    visit(i);
    for(let head=0;head<tail;head++) {
      const k=queue[head];
      if(k%width) visit(k-1);
      if(k%width!==width-1) visit(k+1);
      if(k>=width) visit(k-width);
      if(k+width<n) visit(k+width);
    }
    land+=tail;
    if(tail*dx*dx>=250) substantial++;
    if(tail>size) {size=tail;big=count;}
  }
  const out={islands:count,over250Mi2:substantial,largestMi2:size*dx*dx,
    largestFraction:land?size/land:0,cells:size,axisRatio:null,compactness:null,perimeterMi:null};
  if(!size) return out;
  let sx=0,sy=0,sxx=0,syy=0,sxy=0,edges=0;
  for(let k=0;k<n;k++) if(labels[k]===big) {
    const x=k%width, y=Math.floor(k/width);
    sx+=x;sy+=y;sxx+=x*x;syy+=y*y;sxy+=x*y;
    for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++) {
      if(i+x<0 || i+x>=width || labels[k+j*width+i]!==big)
        edges+=i*j ? Math.SQRT1_2 : 1;
    }
  }
  const a=sxx/size-(sx/size)**2+1/12;
  const b=syy/size-(sy/size)**2+1/12;
  const d=Math.hypot(a-b,2*(sxy/size-sx*sy/(size*size)));
  const p=edges*Math.PI/8;
  out.perimeterMi=p*dx;
  if(size>=25) {
    out.axisRatio=Math.sqrt((a+b+d)/(a+b-d));
    out.compactness=4*Math.PI*size/(p*p);
  }
  return out;
}
