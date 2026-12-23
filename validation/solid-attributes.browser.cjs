#!/usr/bin/env node
/* Propriedades do sólido › Atributos do modelo de blocos (23/12/2026). Gera um sólido na Cubagem, abre as
   propriedades pela árvore e confere volume, massa, teor médio e classes contra uma contagem independente em
   pontos; teor de corte; gravação e reabertura; CSV importado em Mineração › Blocos; o sólido como restrição na
   MODELAGEM.
     NODE_PATH=$(npm root -g) node validation/solid-attributes.browser.cjs [desktop|ipad] [claro] [--fotos PASTA] */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium,devices}=require('playwright'),D=require('./modeling/campaign.cjs'),B=require('./cava-slice.browser.cjs');
const args=process.argv.slice(2),light=args.includes('claro'),ipad=args.includes('ipad'),photos=args.includes('--fotos')?args[args.indexOf('--fotos')+1]:null,page=path.resolve(__dirname,'../dist/GeoMine.html');
const near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,m+': '+a+' ≠ '+b);
/* na página: polígono, regras da Cubagem, classe e densidade por bloco, sólido liso */
async function build({X0,Y0}){
  const M=GeoMineBlockModel,m=GeoMineModeling.state().blocks[0],n=M.total(m),cl=new Float32Array(n).fill(NaN),de=new Float32Array(n).fill(NaN);
  for(let i=0;i<n;i++){const v=m.vals.ok_au[i];de[i]=v>=0?3:2.6;if(v>=0)cl[i]=v>1.8?1:v>1?2:3;}
  m.attrs.push({name:'ok_au_classe',type:'int'},{name:'densidade',type:'float'});m.vals.ok_au_classe=cl;m.vals.densidade=de;
  const P=[[60,60],[430,90],[400,330],[90,300],[60,60]].map(q=>[X0+q[0],Y0+q[1]]),L=addLayer({name:'Frente 1',gtype:'polygon',crs:S.workCRS,features:[{geom:P,props:{}}],fields:[]});
  S._cubRest=[{tipo:'abaixo',a:String(S.rasters.find(r=>r.name==='MDT').id)},{tipo:'dentro',lim:String(L.id)},{tipo:'cota',zmin:783,zmax:null}];
  const e=document.getElementById('cubSolRes');if(e)e.value='1';const q=document.getElementById('cubSolModo');if(q)q.value='liso';
  await cubRenderSolido();const s=S.solidos?.at(-1);if(!s)return {erro:document.getElementById('cubSolOut')?.textContent};return {id:s.id,nome:s.nome,volume:s.volume,tem:!!s._grp,P};
}
/* contagem independente: pontos a cada 2 m dentro do mesmo recorte */
function count({P,cut}){
  const m=GeoMineModeling.state().blocks[0],R=S.rasters.find(r=>r.name==='MDT'),st=2,by={};let vol=0,mass=0,all=0,s=0,w=0;
  for(let y=m.oy+st/2;y<m.oy+m.ny*m.dy;y+=st)for(let x=m.ox+st/2;x<m.ox+m.nx*m.dx;x+=st){
    let on=false;for(let a=0,b=P.length-1;a<P.length;b=a++)if((P[a][1]>y)!==(P[b][1]>y)&&x<(P[b][0]-P[a][0])*(y-P[a][1])/(P[b][1]-P[a][1])+P[a][0])on=!on;if(!on)continue;const top=sampleZbil(R.d,x,y);
    for(let z=m.oz+.5;z<m.oz+m.nz*m.dz;z+=1){if(z<783||z>top)continue;const i=Math.floor((x-m.ox)/m.dx)+Math.floor((y-m.oy)/m.dy)*m.nx+Math.floor((z-m.oz)/m.dz)*m.nx*m.ny,v=m.vals.ok_au[i],d=m.vals.densidade[i],q=st*st;all+=q;if(cut!=null&&!(v>=cut))continue;vol+=q;mass+=q*d;if(v>=0){s+=v*q*d;w+=q*d;}const k=m.vals.ok_au_classe[i];by[k]=(by[k]||0)+q;}}
  return {all,vol,mass,mean:s/w,by};
}
(async()=>{
const server=http.createServer((q,a)=>{if(q.url.split('?')[0]!=='/GeoMine.html'){a.writeHead(404);return a.end();}a.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(page).pipe(a);});await new Promise(r=>server.listen(0,r));
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),dev=()=>{const {defaultBrowserType,...d}=devices['iPad Pro 11 landscape'];return d;};
const p=await (await browser.newContext(ipad?dev():{viewport:{width:1366,height:900}})).newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/atributos do sólido|Atributos do sólido|solRegistra|Modelagem:/.test(m.text()))errs.push(m.text());});p.on('dialog',d=>d.accept().catch(()=>{}));p.setDefaultTimeout(20000);
const shot=async n=>{if(photos){fs.mkdirSync(photos,{recursive:true});await p.screenshot({path:path.join(photos,'sol_'+(ipad?'ipad':'desktop')+(light?'_claro_':'_')+n+'.png')});}},rest=t=>p.waitForTimeout(t),log=[];
try{
 await p.goto('http://localhost:'+server.address().port+'/GeoMine.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.GeoMineCommandCatalog?.editorGroups&&window.GeoMineModeling&&window.GeoMineSolidAttributes);await rest(700);
 await p.evaluate(B.scene,{...B.data(),light});const g=await p.evaluate(build,{X0:D.X0,Y0:D.Y0});assert.ok(!g.erro,g.erro);assert.ok(g.tem&&g.volume>1e6,'sólido da Cubagem '+JSON.stringify({...g,P:0}));await rest(600);
 // pela tela: propriedades do sólido
 const open=()=>p.evaluate(id=>{solProps(S.solidos.find(s=>s.id===id));},g.id),wait=()=>p.waitForFunction(()=>document.querySelector('#solAtributos .sa-sum')||/Nenhum|Não foi|não está/.test(document.querySelector('#solAtributos .sa-out')?.textContent||''));
 await open();await wait();let r=await p.evaluate(id=>{const s=S.solidos.find(s=>s.id===id),r=GeoMineSolidAttributes.summary(s,s.atributosBlocos||{densityAttr:'densidade'});return {vol:r.all.volume,mass:r.all.mass,blocks:r.all.blocks,open:r.part.open,attrs:r.attrs,text:document.getElementById('solAtributos').innerText};},g.id);
 let c=await p.evaluate(count,{P:g.P});near(r.vol,c.all,c.all*.01,'volume');near(r.mass,c.mass,c.mass*.01,'massa');const au=r.attrs.find(a=>a.name==='ok_au');near(au.mean,c.mean,.012,'teor médio');assert.equal(r.open,0,'sólido aberto');near(r.vol,g.volume,g.volume*.02,'volume do sólido');
 const cls=r.attrs.find(a=>a.name==='ok_au_classe');assert.deepEqual(cls.rows.map(q=>q.label).sort(),['Indicado','Inferido','Medido','Sem valor']);for(const q of cls.rows)if(Number.isFinite(q.key))near(q.volume,c.by[q.key],c.by[q.key]*.02+500,'classe '+q.label);
 assert.match(r.text,/Medido/);assert.match(r.text,/ok_au/);log.push('volume '+Math.round(r.vol)+' (pontos '+c.all+'), teor '+au.mean.toFixed(3)+' ('+c.mean.toFixed(3)+')');await shot('1_propriedades');
 // teor de corte digitado
 await p.fill('#solAtributos [data-k=cut]','1,2');await p.press('#solAtributos [data-k=cut]','Enter');await rest(400);await wait();c=await p.evaluate(count,{P:g.P,cut:1.2});
 r=await p.evaluate(id=>{const s=S.solidos.find(s=>s.id===id),r=GeoMineSolidAttributes.summary(s,s.atributosBlocos);return {cfg:s.atributosBlocos,cut:r.cut,mean:r.attrs.find(a=>a.name==='ok_au').mean,text:document.querySelector('#solAtributos .sa-out').innerText};},g.id);
 assert.equal(r.cfg.cut,1.2);near(r.cut.volume,c.vol,c.vol*.02,'volume acima do corte');near(r.mean,c.mean,.012,'teor acima do corte');assert.match(r.text,/≥ 1,2/);await p.evaluate(()=>document.querySelector('#solAtributos .sa-out').scrollIntoView({block:'end'}));await rest(150);await shot('2_corte');
 const over=await p.evaluate(()=>{const b=document.querySelector('#solModal .modal-b'),m=document.querySelector('#solModal .modal').getBoundingClientRect();return [b.scrollWidth-b.clientWidth,m.right<=innerWidth+1&&m.bottom<=innerHeight+1];});assert.ok(over[0]<=1&&over[1],'janela maior que a tela '+over);
 await p.evaluate(()=>{window.showSaveFilePicker=undefined;});   // no desktop abre o “Salvar como” do sistema
 const dl=p.waitForEvent('download');await p.click('#solAtributos .sa-csv');const f=fs.readFileSync(await (await dl).path(),'utf8');assert.match(f,/"ok_au >= 1,2"/);assert.match(f,/"Medido"/);
 // gravar e reabrir: mesmo resultado com o sólido lido do arquivo
 const again=await p.evaluate(id=>{const j=JSON.parse(JSON.stringify(solParaSalvar()));solDoArquivo(j);const s=S.solidos.find(s=>s.id===id),r=GeoMineSolidAttributes.summary(s,s.atributosBlocos);return {cfg:s.atributosBlocos,cut:r.cut.volume,mean:r.attrs.find(a=>a.name==='ok_au').mean};},g.id);near(again.cut,r.cut.volume,r.cut.volume*.002,'reaberto');near(again.mean,r.mean,.002,'reaberto teor');assert.equal(again.cfg.cut,1.2);
 // sólido da Cubagem como restrição na MODELAGEM
 await p.evaluate(()=>document.getElementById('solModalClose').click());await p.evaluate(()=>GeoMineModeling.open('blocks'));await rest(400);
 const opt=await p.evaluate(n=>{const s=document.getElementById('gmbSrc'),o=[...s.options].find(o=>o.textContent==='Sólido · '+n);s.value=o.value;s.onchange();document.getElementById('gmbMode').value='in';return o.value;},g.nome);assert.ok(opt);await p.click('#gmbAdd');await rest(500);
 const res=await p.evaluate(({id,P})=>{const m=GeoMineModeling.state().blocks[0],R=S.rasters.find(r=>r.name==='MDT');let n=0,w=0,on=0;for(let l=0;l<m.mask.length;l++){const i=l%m.nx,j=Math.floor(l/m.nx)%m.ny,k=Math.floor(l/m.nx/m.ny),x=m.ox+(i+.5)*m.dx,y=m.oy+(j+.5)*m.dy,z=m.oz+(k+.5)*m.dz;let q=false;for(let a=0,b=P.length-1;a<P.length;b=a++)if((P[a][1]>y)!==(P[b][1]>y)&&x<(P[b][0]-P[a][0])*(y-P[a][1])/(P[b][1]-P[a][1])+P[a][0])q=!q;const inn=q&&z>783&&z<sampleZbil(R.d,x,y);n++;on+=m.mask[l];if(inn!==!!m.mask[l])w++;}
   const r=GeoMineSolidAttributes.summary(S.solidos.find(s=>s.id===id),{densityAttr:'densidade'});return {n,w,on,key:m.restrictions[0],note:document.getElementById('gmModelNote').textContent,ex:r.part.excluded};},{id:g.id,P:g.P});
 assert.equal(res.key.key,'V:'+g.id);assert.ok(res.on>1000&&res.w<res.on*.01,'restrição pelo sólido '+JSON.stringify(res));assert.ok(!/ímpar/.test(res.note),res.note);assert.ok(res.ex>0,'volume excluído na borda');await shot('3_restricao');log.push('restrição: '+res.on+' blocos, '+res.w+' diferentes no contorno');
 await p.evaluate(()=>document.getElementById('gmModelClose').click());
 // CSV importado em Mineração › Blocos: atributos dentro do sólido, também depois de gravar
 await p.evaluate(async()=>{const m=GeoMineModeling.state().blocks[0],L=['X;Y;Z;DX;DY;DZ;LITO;FE;SG'];for(let k=0;k<m.nz;k+=1)for(let j=0;j<m.ny;j++)for(let i=0;i<m.nx;i++){const v=m.vals.ok_au[i+j*m.nx+k*m.nx*m.ny];L.push([m.ox+(i+.5)*m.dx,m.oy+(j+.5)*m.dy,m.oz+(k+.5)*m.dz,m.dx,m.dy,m.dz,v>=0?'HEMATITA':'XISTO',v>=0?(40+v*10).toFixed(2).replace('.',','):'12,5',v>=0?'3,2':'2,7'].join(';'));}
   GeoMineModeling.state().blocks.length=0;const c=document.getElementById('bmClasse');c.value='all';document.getElementById('bmAuto3D').checked=false;await bmImportCsv(new File([L.join('\n')],'modelo_surpac.csv',{type:'text/csv'}),{sep:';',x:0,y:1,z:2,dx:3,dy:4,dz:5,attr:-1,lith:6,bench:-1,keep:[6,7,8],filters:{}});await cubRenderBlocos();});await rest(500);
 const imp=await p.evaluate(id=>{const run=()=>{const s=S.solidos.find(s=>s.id===id),own=S.solidos.find(s=>s._blocos?.[0]?.attrs),r=GeoMineSolidAttributes.summary(s,{densityAttr:'SG'}),o=GeoMineSolidAttributes.summary(own,{densityAttr:'SG'});return {src:r.src.name,vol:r.all.volume,mass:r.all.mass,fe:r.attrs.find(a=>a.name==='FE').mean,lito:r.attrs.find(a=>a.name==='LITO').rows.map(q=>[q.key,Math.round(q.volume)]),own:o.all.volume,ownName:own.nome,n:own._blocos.length};};
   const a=run(),j=JSON.parse(JSON.stringify(solParaSalvar()));solDoArquivo(j);return {a,b:run()};},g.id);
 near(imp.a.vol,r.cut?(await p.evaluate(count,{P:g.P}).catch(()=>({all:imp.a.vol}))).all:imp.a.vol,imp.a.vol*.01,'volume no CSV');assert.equal(imp.a.lito.length,2);assert.ok(imp.a.fe>12.5&&imp.a.fe<70);near(imp.a.own,400*320*210,1,'modelo inteiro');
 assert.equal(imp.b.n,imp.a.n);near(imp.b.fe,imp.a.fe,1e-3,'CSV reaberto');assert.deepEqual(imp.b.lito.map(q=>q[0]),imp.a.lito.map(q=>q[0]));log.push('CSV: '+imp.a.src+' FE '+imp.a.fe.toFixed(2)+' '+JSON.stringify(imp.a.lito));
 await open();await wait();await shot('4_csv');
 assert.deepEqual(errs.filter(e=>!/tile|Failed to load/i.test(e)),[]);console.log('ok',ipad?'ipad':'desktop',light?'claro':'escuro','\n  '+log.join('\n  '));
}catch(e){await shot('falha').catch(()=>{});console.error('FALHA',e.message,errs);process.exitCode=1;}
await browser.close();server.close();
})();
