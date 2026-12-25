/* ABERTURA DO PROJETO POR PARTES (24/12/2026: "quando tento abrir, dá um aviso e a página é atualizada").
   Um projeto de 506 MB era juntado inteiro num único texto (2 bytes por letra, por causa dos acentos), depois
   convertido em objetos com cada grade ainda em texto e só então nas grades: a página passava de 4 GB e o Safari do
   iPad a encerrava. Aqui os bytes entram em blocos e cada peça é montada e solta antes da seguinte:
     · as grades das superfícies vão dos bytes direto para Float32Array, sem virar texto;
     · as feições de cada camada são interpretadas em lotes de cerca de 1 MB;
     · as demais cadeias longas (imagens, malhas) ficam fora do texto que o JSON.parse recebe.
   O resultado é o mesmo do JSON.parse do arquivo inteiro, salvo as grades já decodificadas (b64ToF32 as aceita).
   Sem o texto único, deixa de existir também o teto de 512 MB por cadeia do Chrome. */
(function(root){
'use strict';if(root.GeoMineProjectStream)return;
const BLOCO=4*1048576,LONGA=256*1024,LOTE=1048576;
// Listas da raiz lidas item a item. Nas camadas, a lista de feições também é lida em lotes.
const LISTAS=new Set(['layers','rasters','solidos','plates','figures','features']);
const tamanhos=new WeakMap();
const ilegivel=causa=>Object.assign(new SyntaxError('O arquivo do projeto está incompleto ou ilegível'+(causa?' ('+causa+')':'')+'.'),{projeto:true});
const abortado=()=>Object.assign(new Error('Abertura cancelada.'),{name:'AbortError'});

const B64=new Uint8Array(256).fill(255);
for(let i=0;i<64;i++)B64['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.charCodeAt(i)]=i;
/* base64 (em pedaços) → Float32Array, sem passar por texto */
function grade(pedacos){
  let letras=0;for(const p of pedacos)letras+=p.length;
  if(!letras||letras%4)throw ilegivel('grade em base64 incompleta');
  const fim=pedacos.filter(p=>p.length),u=fim.at(-1),pen=u.length>1?u[u.length-2]:fim.at(-2)?.at(-1);
  const sobra=u[u.length-1]!==61?0:pen===61?2:1,n=letras/4*3-sobra;
  if(n%4)throw new RangeError('Grade Float32 incompleta.');
  const out=new Uint8Array(n);let o=0,resto=0,tem=0,ruim=0,faltam=letras-sobra;
  for(const p of fim){
    let i=0;const m=Math.min(p.length,faltam);faltam-=m;
    while(i<m&&tem){const v=B64[p[i++]];ruim|=v;resto=resto<<6|v&63;if(++tem===4){out[o++]=resto>>16;out[o++]=resto>>8&255;out[o++]=resto&255;resto=tem=0;}}
    for(const lim=m-3;i<lim;i+=4){
      const a=B64[p[i]],b=B64[p[i+1]],c=B64[p[i+2]],d=B64[p[i+3]];ruim|=a|b|c|d;
      out[o++]=a<<2|b>>4;out[o++]=b<<4|c>>2;out[o++]=c<<6|d;
    }
    for(;i<m;i++){const v=B64[p[i]];ruim|=v;resto=resto<<6|v&63;tem++;}
  }
  if(tem===2)out[o++]=resto>>4;else if(tem===3){out[o++]=resto>>10;out[o++]=resto>>2&255;}
  if(ruim&192||o!==n)throw ilegivel('grade em base64 inválida');
  return new Float32Array(out.buffer);
}
function cadeia(pedacos){
  const d=new TextDecoder('utf-8',{fatal:true}),t=pedacos.map(p=>d.decode(p,{stream:true}));t.push(d.decode());return t.join('');
}

/* Varre bytes de JSON sem interpretar. s: nivel, aspas, escape, sujo (há barra invertida), ini (começo da cadeia).
   Para no fim do valor (ou, em modo lista, na vírgula que fecha o lote ou no colchete final); -1 pede mais bytes. */
function varre(b,p,s){
  const n=b.length;let nivel=s.nivel;
  while(p<n){
    if(s.aspas){
      let esc=s.escape,x=0;
      while(p<n){x=b[p++];if(esc)esc=false;else if(x===92){esc=true;s.sujo=true;}else if(x===34){s.aspas=false;break;}}
      s.escape=esc;
      if(s.aspas)break;
      s.nivel=nivel;s.fecha(p);
      if(!nivel&&!s.lista)return p;
      continue;
    }
    const x=b[p];
    if(x===34){s.aspas=true;s.escape=s.sujo=false;s.ini=p++;continue;}
    if(x===123||x===91){nivel++;p++;continue;}
    if(x===125||x===93){
      if(!nivel){s.nivel=0;return p;}
      nivel--;p++;if(!nivel&&!s.lista){s.nivel=0;return p;}
      continue;
    }
    if(!nivel&&(x===44&&(!s.lista||s.cheio(p))||x<=32&&!s.lista)){s.nivel=0;return p;}
    p++;
  }
  s.nivel=nivel;return -1;
}

async function parse(origem,opcoes={}){
  const {signal,onProgress}=opcoes,total=Number(opcoes.total)||Number(origem?.size)||0;
  const it=fonte(origem)[Symbol.asyncIterator]();
  const marca='@gm'+Math.random().toString(36).slice(2)+Date.now().toString(36)+':';
  let b=new Uint8Array(0),p=0,lidos=0,acabou=false;
  async function mais(){
    if(signal?.aborted)throw abortado();
    if(acabou)return false;
    const q=await it.next();
    if(signal?.aborted)throw abortado();
    if(q.done){acabou=true;return false;}
    b=q.value instanceof Uint8Array?q.value:new Uint8Array(q.value);p=0;lidos+=b.length;
    onProgress?.({loaded:lidos,total});return true;
  }
  async function olha(){
    for(;;){while(p<b.length&&b[p]<=32)p++;if(p<b.length)return b[p];if(!await mais())throw ilegivel('terminou antes do fim');}
  }
  async function come(x){if(await olha()!==x)throw ilegivel('esperava “'+String.fromCharCode(x)+'”');p++;}
  /* Texto de um valor (ou de um lote de itens da lista), com as cadeias longas guardadas à parte. */
  async function texto(lista){
    const dec=new TextDecoder('utf-8',{fatal:true}),partes=[],longas=[];
    let de=p,presos=[],preso=0,volume=0;
    const poe=q=>{if(q.length){volume+=q.length;partes.push(dec.decode(q,{stream:true}));}};
    const s={nivel:0,aspas:false,escape:false,sujo:false,ini:0,lista,cheio:q=>volume+q-de>=LOTE,fecha(q){
      // cadeia terminada em q (exclusive); pode ter começado em blocos anteriores
      const n=preso+q-s.ini;
      if(n>LONGA&&!s.sujo){
        if(!presos.length)poe(b.subarray(de,s.ini));
        const pedacos=[...presos,b.subarray(s.ini,q)];
        pedacos[0]=pedacos[0].subarray(1);pedacos[pedacos.length-1]=pedacos.at(-1).subarray(0,-1);
        partes.push(dec.decode(),'"'+marca+longas.length+'"');longas.push(pedacos);volume+=n;de=q;
      }else if(presos.length)for(const w of presos)poe(w);
      presos=[];preso=0;
    }};
    for(;;){
      const q=varre(b,p,s);
      if(q>=0){poe(b.subarray(de,q));p=q;break;}
      if(s.aspas){
        if(!presos.length)poe(b.subarray(de,s.ini));
        const w=b.subarray(s.ini);presos.push(w);preso+=w.length;s.ini=0;
      }else poe(b.subarray(de));
      de=0;
      if(!await mais()){if(!lista&&!s.aspas&&!s.nivel){p=b.length;break;}throw ilegivel('terminou antes do fim');}
    }
    partes.push(dec.decode());
    const t=partes.join('');partes.length=0;return {t,longas};
  }
  function interpreta({t,longas},lista,nome){
    let v;try{v=JSON.parse(lista?'['+t+']':t);}catch(e){throw ilegivel(e.message);}
    if(!longas.length)return v;
    const qual=x=>typeof x==='string'&&x.startsWith(marca)?+x.slice(marca.length):-1;let faltam=longas.length;
    if(nome==='rasters')for(const r of v){const k=qual(r?.d?.z);if(k>=0){r.d.z=grade(longas[k]);longas[k]=null;faltam--;}}
    if(!lista){const k=qual(v);if(k>=0)return cadeia(longas[k]);}
    const pilha=[v];
    while(faltam&&pilha.length){
      const o=pilha.pop();
      for(const c of Array.isArray(o)?o.keys():Object.keys(o)){
        const x=o[c];
        if(typeof x==='string'){const k=qual(x);if(k>=0&&longas[k]){o[c]=cadeia(longas[k]);longas[k]=null;faltam--;}}
        else if(x&&typeof x==='object'&&!ArrayBuffer.isView(x))pilha.push(x);
      }
    }
    return v;
  }
  async function lotes(nome){
    const out=[];await come(91);
    if(await olha()===93){p++;return out;}
    for(;;){
      if(nome==='layers'&&await olha()===123)out.push(await objeto(true));
      else for(const v of interpreta(await texto(true),true,nome))out.push(v);
      const x=await olha();p++;if(x===93)return out;
      if(x!==44)throw ilegivel('lista sem separador');
      if(await olha()===93)throw ilegivel('lista com vírgula sobrando');
    }
  }
  async function objeto(camada){
    const o={};await come(123);
    if(await olha()===125){p++;return o;}
    for(;;){
      if(await olha()!==34)throw ilegivel('esperava o nome de um campo');
      const nome=interpreta(await texto(false),false);await come(58);
      const x=await olha(),emLotes=x===91&&(camada?nome==='features':LISTAS.has(nome));
      const v=emLotes?await lotes(nome):interpreta(await texto(false),false);
      if(nome==='__proto__')Object.defineProperty(o,nome,{value:v,enumerable:true,writable:true,configurable:true});else o[nome]=v;
      const f=await olha();p++;if(f===125)return o;if(f!==44)throw ilegivel('objeto sem separador');
    }
  }
  try{
    let raiz=await olha();
    if(raiz===0xEF){for(let i=0;i<3;i++){await olha();p++;}raiz=await olha();}   // marca BOM
    const data=raiz===123?await objeto(false):interpreta(await texto(false),false);
    for(;;){while(p<b.length&&b[p]<=32)p++;if(p<b.length)throw ilegivel('há conteúdo depois do fim');if(!await mais())break;}
    if(data&&typeof data==='object')tamanhos.set(data,lidos);
    return data;
  }catch(e){
    try{await it.return?.();}catch(_){}
    throw e instanceof TypeError&&/decod|utf|encod/i.test(e.message)?ilegivel('texto fora de UTF-8'):e;
  }
}
async function* fonte(o){
  if(typeof o==='string'){const e=new TextEncoder();for(let i=0;i<o.length;){
    let f=Math.min(o.length,i+BLOCO);if(f<o.length&&(o.charCodeAt(f-1)&0xFC00)===0xD800)f--;yield e.encode(o.slice(i,f));i=f;}return;}
  if(typeof Blob!=='undefined'&&o instanceof Blob){for(let i=0;i<o.size;i+=BLOCO)yield new Uint8Array(await o.slice(i,Math.min(o.size,i+BLOCO)).arrayBuffer());return;}
  yield* o;
}
/* Entrada por empurrão, para quem lê o arquivo do seu jeito (provedores do Android, download do Drive): cada push
   espera o bloco anterior ser consumido, e um conteúdo ilegível aparece já no push. */
function sink(opcoes={}){
  let entrega=null,pede=null,falha=null,fechou=false;
  const canal={async*[Symbol.asyncIterator](){
    for(;;){
      const q=await new Promise(r=>{entrega=r;pede?.();pede=null;});
      if(q===null)return;yield q;
    }}};
  const fim=parse(canal,opcoes).catch(e=>{falha=e;pede?.();pede=null;throw e;});fim.catch(()=>{});
  const vez=()=>entrega||falha?Promise.resolve():new Promise(r=>{pede=r;});
  async function manda(q){await vez();if(falha)throw falha;const e=entrega;entrega=null;e(q);}
  return {
    async push(bytes){if(!bytes.byteLength)return;await manda(bytes instanceof Uint8Array?bytes:new Uint8Array(bytes));await vez();if(falha)throw falha;},
    async end(){if(!fechou){fechou=true;if(!falha)await manda(null).catch(()=>{});}return fim;},
    abort(){if(!fechou){fechou=true;if(!falha)void manda(null).catch(()=>{});}}
  };
}
root.GeoMineProjectStream={parse,sink,bytes:data=>data&&typeof data==='object'?tamanhos.get(data)||0:0,GRANDE:32*1048576};
})(typeof window==='undefined'?globalThis:window);
