// Campanha sintética: elipsoide mineralizado mergulhando para leste, 36 furos.
let seed=4242;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,g=()=>Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(6.2831853*rnd());
const X0=583000,Y0=7074000,f=(v,d=2)=>v.toFixed(d).replace('.',',');
const topo=(x,y)=>900+12*Math.sin((x-X0)/140)+8*Math.cos((y-Y0)/110)-(x-X0)*.03;
function inside(x,y,z){const a=x-(X0+250),b=y-(Y0+200),c=z-820,t=25*Math.PI/180,u=a*Math.cos(t)-c*Math.sin(t),w=a*Math.sin(t)+c*Math.cos(t);return (u/170)**2+(b/130)**2+(w/38)**2;}
const collar=['HOLEID;X;Y;Z;DEPTH'],survey=['HOLEID;MD;AZIMUTH;DIP'],assay=['HOLEID;FROM;TO;FE;AU;OBS'],lith=['HOLEID;FROM;TO;LITHOLOGY'];let n=0;
for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  const id='FD'+String(++n).padStart(2,'0'),x=X0+i*100+g()*6,y=Y0+j*80+g()*6,z=topo(x,y),depth=160+Math.round(rnd()*40),az=270,dip=75;
  collar.push([id,f(x),f(y),f(z),f(depth)].join(';'));survey.push([id,0,az,dip].join(';'),[id,f(depth/2),az+3,dip-2].join(';'),[id,f(depth),az+6,dip-5].join(';'));
  let last=null,start=0;const dx=-Math.cos(dip*Math.PI/180),dz=-Math.sin(dip*Math.PI/180);
  for(let a=0;a<depth-.01;){const b=Math.min(depth,a+(rnd()<.3?1:2)),m=(a+b)/2,r=inside(x+dx*m,y,z+dz*m),name=m<12?'Solo':r<1?'Minério':'Encaixante';
    if(name!==last){if(last)lith.push([id,f(start),f(a),last].join(';'));last=name;start=a;}
    if(!(rnd()<.04)){const fe=Math.max(2,(r<1?52-14*r:12)+g()*3),au=Math.max(.005,(r<1?2.4*(1-r)+.3:.05)*Math.exp(g()*.35));assay.push([id,f(a),f(b),f(fe),rnd()<.02?'<0,005':f(au,3),''].join(';'));}a=b;}
  lith.push([id,f(start),f(depth),last].join(';'));
}
module.exports={X0,Y0,topo,files:{collar,survey,assay,lith},text:k=>module.exports.files[k].join('\n')+'\n'};
