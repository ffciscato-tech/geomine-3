/* Aba Cava — lixeira na subaba Recortada (print IMG_0300 de 28/11/2026: "botão não está apto,
   tenho que poder apagar aqui também quando quiser"). Na Recortada a lixeira fica ligada e apaga
   só a Recortada (linhas + MDT recortado), pelo caminho comum de exclusão, que tem desfazer; o
   "Limpar desenho" do motor, que apagaria a Bruta, não roda ali. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ponte=fs.readFileSync(path.join(__dirname,'cava2-workspace.js'),'utf8');
const ultima=nome=>{const i=ponte.lastIndexOf('function '+nome+'(');assert(i>0,'função '+nome);return i;};
const corpo=(nome,ate)=>{const i=ultima(nome),f=ponte.indexOf(ate,i);assert(f>i,'fim de '+nome);return ponte.slice(i,f);};

function cenario(op){
  const reg={apagadas:[],rasters:[],perguntas:[],avisos:[]};
  const linha={id:7,name:'A — Recortada'},raster={id:9,name:'A — MDT recortado'};
  const d=Object.assign({id:'a',nome:'DCE A',variante:'recortada',resultadoCorte:{id:'c1',surfaceId:9}},op.desenho||{});
  const ctx={S:{rasters:op.semRaster?[]:[raster]},
    desenhoAtual:()=>op.semDesenho?null:d,
    camadasResultadoCava:()=>({line:op.semLinha?undefined:linha,fill:undefined}),
    canEditLayer:(L,avisa)=>{if(avisa)reg.avisos.push('bloqueada:'+L.name);return !op.bloqueada;},
    confirm:m=>{reg.perguntas.push(m);return op.confirma!==false;},
    deleteVectorLayer:L=>reg.apagadas.push(L.name),deleteRaster:R=>reg.rasters.push(R.name),
    status:m=>reg.avisos.push(m),toast:m=>reg.avisos.push(m)};
  vm.createContext(ctx);
  vm.runInContext(corpo('apagaRecortadaAtual','function arquivoCava(')+';this.roda=()=>apagaRecortadaAtual();',ctx);
  return {ok:ctx.roda(),reg};
}

test('apaga as linhas recortadas e o MDT recortado, depois de confirmar, e nada mais',()=>{
  const {ok,reg}=cenario({});
  assert.equal(ok,true);
  assert.deepEqual(reg.apagadas,['A — Recortada']); assert.deepEqual(reg.rasters,['A — MDT recortado']);
  assert.equal(reg.perguntas.length,1);
  assert.match(reg.perguntas[0],/Apagar a Recortada de “DCE A”\?/); assert.match(reg.perguntas[0],/desenho Bruta continua/); assert.match(reg.perguntas[0],/Desfazer/);
  assert.ok(reg.avisos.some(a=>/Recortada apagada/.test(a)));
});

test('cancelar a pergunta não apaga nada',()=>{
  const {ok,reg}=cenario({confirma:false});
  assert.equal(ok,false); assert.equal(reg.apagadas.length+reg.rasters.length,0); assert.equal(reg.perguntas.length,1);
});

test('só vale na subaba Recortada de um desenho que tem Bruta; camada bloqueada segura tudo',()=>{
  for(const op of [{desenho:{variante:'bruta'}},{desenho:{somenteRecortada:true}},{semDesenho:true}]){
    const {ok,reg}=cenario(op); assert.equal(ok,false); assert.equal(reg.apagadas.length+reg.rasters.length+reg.perguntas.length,0,JSON.stringify(op));
  }
  const b=cenario({bloqueada:true});
  assert.equal(b.ok,false); assert.equal(b.reg.apagadas.length+b.reg.rasters.length+b.reg.perguntas.length,0,'nem pergunta, nem apaga pela metade');
  assert.ok(b.reg.avisos.includes('bloqueada:A — Recortada'),'o app explica o bloqueio');
  /* só o MDT recortado sobrou (as linhas já foram apagadas pela árvore): apaga o que há */
  const s=cenario({semLinha:true}); assert.equal(s.ok,true); assert.deepEqual(s.reg.rasters,['A — MDT recortado']); assert.match(s.reg.perguntas[0],/Saem o MDT recortado\./);
  const n=cenario({semLinha:true,semRaster:true}); assert.equal(n.ok,false); assert.equal(n.reg.perguntas.length,0);
});

test('na Recortada a lixeira não é desligada e o clique nela nunca chega ao "Limpar desenho" do motor',()=>{
  const v=corpo('aplicaVarianteCava','function apagaRecortadaAtual(');
  const lista=/const liberados=new Set\(\[([^\]]*)\.\.\.\(!d\.somenteRecortada\?\[([^\]]*)\]/.exec(v);
  assert.ok(lista,'lista de botões que continuam ligados na Recortada');
  assert.match(lista[2],/'b_limpar'/,'lixeira ligada na Recortada de um desenho com Bruta');
  assert.doesNotMatch(lista[1],/'b_limpar'/,'e desligada no projeto que só tem a Recortada');
  assert.match(v,/e\.target\.closest\('#b_limpar'\)\)\{e\.preventDefault\(\);e\.stopImmediatePropagation\(\);apagaRecortadaAtual\(\);\}/);
  assert.match(v,/desenhoAtual\(\)\?\.variante!=='recortada'\)return;\s*if\(e\.target\.closest\('#b_dxf'\)/,'a interceptação só vale na Recortada');
  assert.match(v,/'Apagar a Recortada \(linhas e MDT recortado\)':'Limpar desenho'/,'o nome do botão diz o que ele faz em cada subaba');
});

test('a subaba Recortada só existe enquanto o resultado existe',()=>{
  const r=corpo('renderAbas','function trocaDesenho(');
  assert.match(r,/\['bruta',\.\.\.\(resultadoCavaDisponivel\(d\)\?\['recortada'\]:\[\]\)\]/);
});
