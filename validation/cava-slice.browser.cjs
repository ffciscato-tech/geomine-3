#!/usr/bin/env node
/* Aba Cava › Fatia: abre dist/GeoMine.html com furos, MDT, corpo e blocos sintéticos, desenha uma
   cava, liga a fatia, corta por cima e por baixo, arrasta uma crista e confere que a relação
   estéril/minério muda durante o arrasto. No fim desliga e confere que o desenho volta igual.
     NODE_PATH=$(npm root -g) node validation/cava-slice.browser.cjs [desktop|ipad|retrato] [claro] [--fotos PASTA] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),D=require('./modeling/campaign.cjs');
const args=process.argv.slice(2),light=args.includes('claro'),mode=args.find(a=>['desktop','ipad','retrato'].includes(a))||'desktop',photos=args.includes('--fotos')?args[args.indexOf('--fotos')+1]:null;
const page=path.resolve(__dirname,'../dist/GeoMine.html'),device=n=>{const {defaultBrowserType,...d}=devices[n];return d;};
/* Cena: roda na página. Exportada para os testes manuais em outros navegadores. */
function scene({light,c,s,a,l,X0,Y0}){
  if(light)document.body.classList.add('light');S.workCRS='EPSG:31983';const R=GeoMineBoreholeReader,pc=t=>R.parseCSV(t),C=pc(c),V=pc(s),A=pc(a),Li=pc(l),n=v=>+String(v).replace(',','.');
  const by=t=>{const m={};t.rows.forEach(r=>(m[r[0]]=m[r[0]]||[]).push(r));return m;},v=by(V),as=by(A),li=by(Li);
  const features=C.rows.map(r=>{const col=[n(r[1]),n(r[2]),n(r[3])],d=n(r[4]);return {geom:[[col[0],col[1]]],zg:[col[2]],props:{ID_FURO:r[0],PROF_M:d},boreholeTrace:R.desurvey(v[r[0]].map(q=>({md:n(q[1]),az:n(q[2]),dip:n(q[3])})),d,col),boreholeTables:[{name:'assay',role:'assay',map:{id:A.columns[0],from:A.columns[1],to:A.columns[2]},columns:A.columns.slice(),rows:as[r[0]]||[]}],geologyLog:(li[r[0]]||[]).map(q=>({DE_M:n(q[1]),ATE_M:n(q[2]),LITOLOGIA:q[3]}))};});
  const F=addLayer({name:'Sondagens',gtype:'point',crs:'EPSG:31983',features,fields:[{name:'ID_FURO',type:'C'}],color:'#478c77'});F._geology={kind:'sondagem',importedBoreholes:true};drawLayer(F);
  const nc=90,nr=80,cs=10,xll=X0-150,yll=Y0-200,z=new Float32Array(nc*nr);for(let i=0;i<nr;i++)for(let j=0;j<nc;j++){const x=xll+(j+.5)*cs,y=yll+(nr-i-.5)*cs;z[i*nc+j]=900+12*Math.sin((x-X0)/140)+8*Math.cos((y-Y0)/110)-(x-X0)*.03;}
  addProjectRaster({id:rid++,name:'MDT',d:{nc,nr,cs,csy:cs,xll,yll,z,nodata:NaN,crs:S.workCRS,native:true,resampled:1,srcDims:[nc,nr]},visible:true,overlay:null,dispFull:true,style:{mode:'hipso',opacity:1}});
  const N=28,vv=[],ff=[],q0=25*Math.PI/180;for(let i=0;i<=N;i++)for(let j=0;j<N;j++){const q=Math.PI*i/N,h=2*Math.PI*j/N,u=175*Math.sin(q)*Math.cos(h),b=135*Math.sin(q)*Math.sin(h),w=42*Math.cos(q);vv.push([X0+250+u*Math.cos(q0)+w*Math.sin(q0),Y0+200+b,820-u*Math.sin(q0)+w*Math.cos(q0)]);}
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const a=i*N+j,b=i*N+(j+1)%N;if(i)ff.push([a,b,a+N]);if(i<N-1)ff.push([b,b+N,a+N]);}
  GeoMineGeology.meshes.__test.commitParsed({meshes:[{name:'Minério',vertices:vv,faces:ff,topology:{closedSolid:true},source:{}}]},{crs:S.workCRS,unitsConfirmed:true,name:'Minério',color:'#c9772c'});
  const M=GeoMineBlockModel,m=M.create({id:'bm-1',name:'Modelo de blocos 1',crs:S.workCRS,ox:X0+50,oy:Y0+40,oz:700,dx:10,dy:10,dz:5,nx:40,ny:32,nz:42}),val=new Float32Array(M.total(m)).fill(NaN);
  for(let k=0,q=0;k<m.nz;k++)for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++,q++){const a=m.ox+(i+.5)*10-(X0+250),b=m.oy+(j+.5)*10-(Y0+200),c=m.oz+(k+.5)*5-820,u=a*Math.cos(q0)-c*Math.sin(q0),w=a*Math.sin(q0)+c*Math.cos(q0),r=(u/170)**2+(b/130)**2+(w/38)**2;if(r<1)val[q]=.3+2.4*(1-r);}
  m.attrs.push({name:'ok_au',type:'float'});m.vals.ok_au=val;m.colorBy='ok_au';m.palette.ok_au=M.palette(m,'ok_au');GeoMineModeling.state().blocks.push(m);GeoMineModeling.state().activeBlock=m.id;GeoMineModeling.sync(m,true);refreshUI();fitLayer(F);
}
function drawPit({X0,Y0,ramp,n=16}){
  if(!CCMGISCava2.state.desenhos.length)CCMGISCava2.newDesign('cava');
  const w=CCMGISCava2.frame().contentWindow,A=w.__api,d=w.document,P=Array.from({length:n},(_,i)=>({x:X0+225+235*Math.cos(2*Math.PI*i/n),y:Y0+200+190*Math.sin(2*Math.PI*i/n)}));
  const set=(k,v)=>{const e=d.getElementById(k);e.value=v;for(const t of ['input','change'])e.dispatchEvent(new w.Event(t,{bubbles:true}));};
  A.limpaCadeia();A.objs.cava.base=P;set('cava_banco',10);set('cava_face',70);set('cava_berma',5);set('cava_nb',10);
  const on=d.getElementById('cava_rampa_on');on.checked=!!ramp;on.dispatchEvent(new w.Event('change',{bubbles:true}));if(ramp)A.objs.cava.anc={x:P[0].x,y:P[0].y};
  A.painelParaBloco();A.regen();CCMGISCava2.syncLayers();return A.objs.cava.design.aneis.length;
}
const data=()=>({light,c:D.text('collar'),s:D.text('survey'),a:D.text('assay'),l:D.text('lith'),X0:D.X0,Y0:D.Y0});
/* Arrasta pontos de várias linhas sem fatia e com a fatia cortada em 838–872: o desenho inteiro tem de ficar igual
   (a fatia só muda o que se vê), o limite não se solta da linha de fora e nenhum ponto fica preso debaixo de um ❄. */
async function hierarchy(){
  const w=CCMGISCava2.frame().contentWindow,A=w.__api,cv=w.document.getElementById('cv'),o=()=>A.objs.cava,wait=t=>new Promise(r=>setTimeout(r,t)),r3=v=>v.toFixed(4);
  cv.setPointerCapture=()=>{};const ev=(t,x,y,b)=>cv.dispatchEvent(new w.PointerEvent(t,{bubbles:true,cancelable:true,pointerId:7,isPrimary:true,pointerType:'mouse',button:t==='pointermove'?-1:0,buttons:b,clientX:x,clientY:y}));
  const geo=()=>({ring:o().design.aneis.map(a=>a.P.map(p=>r3(p.x)+','+r3(p.y)).join(' ')),ramp:o().design.corredores.map(c=>c.poly.map(p=>r3(p.x)+','+r3(p.y)).join(' ')).join('|')}),G0=geo(),h0=JSON.stringify(G0),n=G0.ring.length,out={drags:0,different:[],still:[],loose:[],hidden:0,hiddenStill:0,ramp:0};
  const drag=(x,y,dx,dy)=>{const b=cv.getBoundingClientRect(),e=A.getView().escala,X=b.left+x,Y=b.top+y;ev('pointerdown',X,Y,1);for(const t of [.4,1])ev('pointermove',X+dx*e*t,Y-dy*e*t,1);ev('pointerup',X+dx*e,Y-dy*e,0);const g=geo();
    const P=o().design.aneis.at(-1).P,far=Math.max(...o().base.map(p=>Math.min(...P.map((q,i)=>{const r=P[(i+1)%P.length],u=r.x-q.x,v=r.y-q.y,l=u*u+v*v,t=l?Math.max(0,Math.min(1,((p.x-q.x)*u+(p.y-q.y)*v)/l)):0;return Math.hypot(p.x-q.x-t*u,p.y-q.y-t*v);}))));return {g,h:JSON.stringify(g),far};};
  const c=o().base.reduce((s,q)=>[s[0]+q.x/o().base.length,s[1]+q.y/o().base.length],[0,0]),z=i=>+o().design.aneis[i].z,top=z(n-1),goals=[];
  o().design.aneis.forEach((a,i)=>{if(i===n-1||910+z(i)-top>872||910+z(i)-top<838)return;const ids=a.handles&&new Set(a.handles.map(q=>q.si));a.P.filter(q=>q.si!=null&&(!ids||ids.has(q.si))).forEach((q,j)=>{if((i+j)%3===0)goals.push([i,q.x,q.y]);});});
  const run=()=>goals.flatMap(([i,x,y])=>[6,-6].map(k=>{A.sel={alvo:'cava',idx:i};A.setView(A.getView());const l=Math.hypot(x-c[0],y-c[1]),s=A.worldToScreen(x,y),r=drag(s[0],s[1],(x-c[0])/l*k,(y-c[1])/l*k);if(r.h!==h0)A.undo();if(JSON.stringify(geo())!==h0)throw Error('desfazer não voltou');return {i,k,...r};}));
  if(GeoMineCavaSlice.on)GeoMineCavaSlice.toggle(false);A.setTool('editar');await wait(250);const free=run();
  GeoMineCavaSlice.toggle(true);GeoMineCavaSlice.set({zt:872,zb:838});A.setTool('editar');await wait(300);const cut=run();
  free.forEach((r,j)=>{out.drags++;const id=r.i+'/'+r.k;if(r.h!==cut[j].h)out.different.push(id);if(r.h===h0)out.still.push(id);if(r.far>.05)out.loose.push(id+' '+r.far.toFixed(2));if(r.g.ramp!==G0.ramp)out.ramp++;
    cut[j].g.ring.forEach((q,i)=>{const e=910+z(i)-top;if(e>872.01||e<837.99){out.hidden++;if(q===G0.ring[i])out.hiddenStill++;}});});
  // um ❄ em cima de um vértice do limite: tocar é do botão, arrastar é do vértice
  GeoMineCavaSlice.set({zt:undefined,zb:undefined});await wait(300);const v0=A.getView();
  for(const q of o().base){for(const i of [n-2,n-3,n-4]){A.sel={alvo:'cava',idx:i,toque:{x:q.x,y:q.y}};const P=o().design.aneis[i].P,d=Math.min(...P.map(p=>Math.hypot(p.x-q.x,p.y-q.y))),e=26/d;
      A.setView({escala:e,ox:cv.clientWidth/2-e*q.x,oy:cv.clientHeight/2+e*q.y,vistaManual:true});const B=w.botoesDeLado(),s=A.worldToScreen(q.x,q.y);
      if(B&&B.fora.ok&&Math.hypot(s[0]-B.fora.x,s[1]-B.fora.y)<12){const l=Math.hypot(q.x-c[0],q.y-c[1]),r=drag(s[0],s[1],(q.x-c[0])/l*8,(q.y-c[1])/l*8);out.button=r.h===h0?'preso':'andou';if(r.h!==h0)A.undo();break;}}
    if(out.button)break;}
  A.setView(v0);
  GeoMineCavaSlice.toggle(false);return out;
}
module.exports={scene,drawPit,data};
if(require.main===module)(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const touch=mode!=='desktop',ctx=await browser.newContext(mode==='ipad'?device('iPad Pro 11 landscape'):mode==='retrato'?device('iPad Mini'):{viewport:{width:1366,height:900}}),p=await ctx.newPage(),errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/Cava: fatia/.test(m.text()))errs.push(m.text());});p.setDefaultTimeout(20000);
const shot=async n=>{if(photos){fs.mkdirSync(photos,{recursive:true});await p.screenshot({path:path.join(photos,mode+(light?'_claro':'')+'_'+n+'.png')});}},
  state=()=>p.evaluate(()=>GeoMineCavaSlice.state),text=q=>p.textContent('#cavaSlice '+q),rest=t=>p.waitForTimeout(t||350),
  // figura do desenho em repouso, para comparar antes e depois
  canvas=()=>p.evaluate(()=>{const c=CCMGISCava2.frame().contentDocument.getElementById('cv'),b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<b.length;i+=4)h=(h*31+b[i]*65536+b[i+1]*256+b[i+2])%4294967291;return [c.width,h];}),
  press=q=>touch?p.tap(q):p.click(q);
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling&&window.GeoMineCavaSlice);await rest(900);
 await p.evaluate(scene,data());await p.evaluate(()=>{document.querySelector('[data-view="cava2"]').click();CCMGISCava2.openMiningMode();});
 await p.waitForFunction(()=>CCMGISCava2.state.ready&&CCMGISCava2.frame().contentWindow.__api);
 await p.evaluate(()=>CCMGISCava2.chooseWorkMdt(S.rasters.find(r=>r.name==='MDT').id));await rest();
 assert.equal(await p.evaluate(drawPit,{X0:D.X0,Y0:D.Y0}),20);await rest(700);
 const frame=await (await p.$('#cava2Frame')).contentFrame(),off=await canvas();
 // liga pelo botão da barra da Cava
 assert.equal(await p.isVisible('#cavaSlice').catch(()=>false),false);
 if(touch)await frame.tap('#ccmgis_fatia');else await frame.click('#ccmgis_fatia');await rest(600);
 const lim=await p.evaluate(()=>{const s=rasterStats(S.rasters.find(r=>r.name==='MDT').d);return +(s.mxAbs??s.mx);});
 let s=await state();assert.equal(s.zt,Math.ceil((lim+10)/5)*5);assert.equal(s.zb%5,0);assert.ok(s.result.all.ore>1e6);
 assert.equal((await text('.cs-value')),(s.result.all.waste/s.result.all.ore).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}));await shot('1_inicio');
 // um toque em − desce 1 m; segurar continua
 const minus='#cavaSlice [data-k=zt] [data-step="-1"]';await press(minus);await rest(120);assert.equal((await state()).zt,s.zt-1);
 if(!touch){const b=await (await p.$(minus)).boundingBox();await p.mouse.move(b.x+5,b.y+5);await p.mouse.down();await rest(900);await p.mouse.up();const z=(await state()).zt;assert.ok(z<s.zt-4&&z>s.zt-12,'segurar '+z);await rest(300);assert.equal((await state()).zt,z);}
 // cota digitada: por cima em 850
 await p.fill('#cavaSlice [data-k=zt] .cs-num','850');await p.press('#cavaSlice [data-k=zt] .cs-num','Enter');await rest(500);
 s=await state();assert.equal(s.zt,850);assert.ok(s.result.cut.total<s.result.all.total);assert.match(await text('.cs-part'),/^na fatia \d/);await shot('2_topo_850');
 // o que ficou acima do corte não se desenha nem se pega
 const hidden=await p.evaluate(()=>{const A=CCMGISCava2.frame().contentWindow.__api;A.setTool('editar');const P=A.objs.cava.design.aneis.at(-1).P[0],q=A.worldToScreen(P.x,P.y);A.setTool('mover');return [A.slice,q.length];});assert.deepEqual(hidden,[{zb:s.zb,zt:850},2]);
 // por baixo, com a base em 820 e as duas cotas andando juntas
 await p.evaluate(()=>GeoMineCavaSlice.setLevel('zb',820));await press('#cavaSlice [data-side=baixo]');await rest(500);await shot('3_de_baixo');assert.equal((await state()).side,'baixo');
 await press('#cavaSlice .cs-lock');await press('#cavaSlice [data-k=zb] [data-step="1"]');await rest(200);s=await state();assert.deepEqual([s.zt,s.zb],[851,821]);await press('#cavaSlice .cs-lock');
 // minério: corte, corpo e densidades
 await press('.cs-ore');await p.fill('#cavaSlice [name=corte]','0,5');await p.press('#cavaSlice [name=corte]','Tab');await rest();const cutOre=(await state()).result.all.ore;assert.ok(cutOre<s.result.all.ore);await shot('4_minerio');
 await p.selectOption('#cavaSlice [name=por]','corpo');await rest();const body=(await state()).result.all;assert.ok(body.ore>cutOre);
 await p.selectOption('#cavaSlice [name=por]','blocos');await p.fill('#cavaSlice [name=dMin]','3');await p.press('#cavaSlice [name=dMin]','Tab');await p.fill('#cavaSlice [name=dEst]','2,5');await p.press('#cavaSlice [name=dEst]','Tab');await rest();assert.equal(await text('.cs-unit'),'t/t');
 await p.fill('#cavaSlice [name=dMin]','');await p.press('#cavaSlice [name=dMin]','Tab');await p.fill('#cavaSlice [name=dEst]','');await p.press('#cavaSlice [name=dEst]','Tab');await press('.cs-ore');await rest();assert.equal(await text('.cs-unit'),'m³/m³');
 // arrasto do limite: o número muda antes de soltar e fica igual depois de soltar
 await press('#cavaSlice [data-side=cima]');await p.evaluate(()=>{GeoMineCavaSlice.set({zt:undefined,zb:undefined});CCMGISCava2.frame().contentWindow.__api.setTool('editar');});await rest(600);
 const at=await p.evaluate(()=>{const f=CCMGISCava2.frame(),A=f.contentWindow.__api,P=A.objs.cava.design.aneis.at(-1).P,q=P.reduce((a,b)=>b.x<a.x?b:a),s=A.worldToScreen(q.x,q.y),a=f.getBoundingClientRect(),b=f.contentDocument.getElementById('cv').getBoundingClientRect();return [a.left+b.left+s[0],a.top+b.top+s[1]];}),before=await text('.cs-value'),seen=new Set();
 const cdp=await ctx.newCDPSession(p),move=async(type,x,y)=>touch?cdp.send('Input.dispatchTouchEvent',{type:{down:'touchStart',move:'touchMove',up:'touchEnd'}[type],touchPoints:type==='up'?[]:[{x,y}]}):type==='down'?(await p.mouse.move(x,y),p.mouse.down()):type==='move'?p.mouse.move(x,y):p.mouse.up();
 await move('down',...at);for(let i=1;i<=20;i++){await move('move',at[0]+i*2,at[1]+i*.4);await rest(25);if(i%5===0)seen.add(await text('.cs-value'));}
 const live=await text('.cs-value'),part=await text('.cs-part');await shot('5_arrasto');await move('up');await rest(700);
 assert.ok(seen.size>=2&&live!==before,'relação parada no arrasto: '+[...seen]);assert.match(part,/^antes /);assert.equal(await text('.cs-value'),live);
 await p.evaluate(()=>CCMGISCava2.frame().contentWindow.__api.undo());await rest(500);assert.equal(await text('.cs-value'),before);
 // Recortada e DCE não têm fatia; a escolha acompanha o desenho gravado
 const saved=await p.evaluate(()=>CCMGISCava2.snapshot().designs.map(d=>d.fatia));assert.equal(saved[0].corte,.5);
 await p.evaluate(()=>CCMGISCava2.newDesign('pilha'));await rest(500);assert.equal(await p.isVisible('#cavaSlice'),false);assert.equal(await p.evaluate(()=>CCMGISCava2.frame().contentWindow.__api.slice),null);
 await p.evaluate(()=>CCMGISCava2.selectDesign(CCMGISCava2.state.desenhos[0].id));await rest(600);assert.equal(await p.isVisible('#cavaSlice'),true);assert.equal((await state()).by,'blocos');
 // a caixa de comandos aberta no rodapé não cobre a barra, e a barra desce quando ela fecha
 const boxes=()=>p.evaluate(()=>{const r=q=>{const e=document.querySelector(q),b=e.getBoundingClientRect();return {top:Math.round(b.top),bottom:Math.round(b.bottom),h:b.height};};return {bar:r('#cavaSlice'),cmd:r('#cmdBox')};}),low=(await boxes()).bar.bottom,cmdWas=await p.evaluate(()=>{const e=document.getElementById('cmdBox').style.display;cmdToggle(true);return e;});
 await rest(500);const up=await boxes();await shot('6_comandos');assert.ok(up.cmd.h>0&&up.bar.bottom<=up.cmd.top+1,'comandos cobrem a barra: '+JSON.stringify(up));
 await p.evaluate(()=>cmdToggle(false));await rest(400);assert.equal((await boxes()).bar.bottom,low,'a barra não voltou ao lugar');if(cmdWas!=='none')await p.evaluate(()=>cmdToggle(true));
 // desligar devolve o desenho de antes, ponto por ponto
 await p.evaluate(()=>GeoMineCavaSlice.set({corte:undefined}));await press('.cs-close');await p.evaluate(()=>{const A=CCMGISCava2.frame().contentWindow.__api;A.setTool('mover');A.setView({...A.getView(),vistaManual:false});});await rest(700);
 assert.equal(await p.isVisible('#cavaSlice'),false);const back=await canvas();assert.equal(back[0],off[0]);if(back[1]!==off[1])await shot('6_diferente');assert.equal(back[1],off[1],'o desenho não voltou igual');
 // cava com rampa: a hierarquia das linhas no arrasto é a mesma com e sem a fatia
 await p.evaluate(drawPit,{X0:D.X0,Y0:D.Y0,ramp:true,n:12});await rest(500);const hier=await p.evaluate(hierarchy);await rest(300);
 assert.ok(hier.drags>=20,JSON.stringify(hier));assert.deepEqual([hier.different,hier.still,hier.loose],[[],[],[]]);assert.ok(hier.hidden>0&&hier.hiddenStill===0,'linha escondida parada: '+hier.hiddenStill+'/'+hier.hidden);assert.ok(hier.ramp>0,'a rampa não acompanhou');assert.equal(hier.button,'andou');
 assert.deepEqual(errs.filter(e=>!/tile|Failed to load/i.test(e)),[]);console.log('ok',mode,light?'claro':'escuro','relação',before,'→',live,part,'| arrastos',hier.drags,'linhas escondidas',hier.hidden,'rampa',hier.ramp);
}catch(e){await shot('falha').catch(()=>{});console.error('FALHA',mode,light?'claro':'escuro',e.message,errs);process.exitCode=1;}
await browser.close();server.close();
})();
