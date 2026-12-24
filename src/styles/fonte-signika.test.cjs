/* Signika em todo o GeoMine (24/12/2026, "temos que usar a fonte signika em todo o software, as caixas de comando estão em
   Arial"). O Safari não passa a fonte do campo para o botão "Escolher Arquivo", e módulos soltos escreviam Arial, system-ui
   ou monospace no próprio código. Ficam de fora só os sinais que são ícone (×, +, ▾, ✓…), os símbolos de mapa em SVG, o
   estilo da apresentação exportada (DECK_STYLES) e as listas de fonte que a pessoa escolhe (cotas e pranchas). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const raiz=path.join(__dirname,'..'),le=f=>fs.readFileSync(path.join(raiz,f),'utf8');

test('o botão de escolher arquivo recebe a fonte do GeoMine (Safari)',()=>{
  assert.match(le('styles/app.css'),/::file-selector-button\{font-family:var\(--font\)\}/);
  assert.match(le('styles/app.css'),/--font:\s*"?Signika/);
});
test('a fonte "mono" também é a Signika, e nenhum módulo a troca',()=>{
  const css=[];const anda=d=>{for(const e of fs.readdirSync(path.join(raiz,d),{withFileTypes:true}))e.isDirectory()?anda(d+'/'+e.name):/\.css$/.test(e.name)&&css.push(d+'/'+e.name);};anda('styles');
  for(const f of css)for(const m of le(f).matchAll(/--mono\s*:\s*([^;}]+)/g))assert.match(m[1],/^\s*["']?Signika|var\(--font/,f+': '+m[0]);
});
test('nenhuma regra cai na fonte do sistema por uma variável que não existe (barra de toque, copiar linha da Cava)',()=>{
  for(const f of ['styles/modules/cava2-workspace.css','styles/modules/touch-workspace.css','styles/app.css'])
    assert.ok(!/var\(--sans\s*,/.test(le(f)),f);
});
test('telas e desenhos que escreviam a própria fonte usam Signika',()=>{
  for(const f of ['modules/geology/borehole-preview.js','modules/geology/borehole-properties.js','modules/modeling/modeling-geostat.js','modules/modeling/modeling-views.js','modules/modeling/modeling-workspace.js',
    'modules/geotech/geomec-canvas.js','modules/environmental/tpi-refinement/evidence.js','modules/cad/polygon-split.js','modules/cad/mouse-rotation.js','modules/publish/viewer-app.js']){
    const ruins=[...le(f).matchAll(/(?:\.font\s*=\s*|font(?:-family)?\s*:\s*|font-family=["'])[^;\n]{0,80}?\b(Arial|system-ui|ui-monospace|Helvetica|monospace)\b/g)].map(m=>m[0]).filter(t=>!/Signika/.test(t));
    assert.deepEqual(ruins,[],f);
  }
});
test('o mapa publicado leva a Signika embutida: abre sem internet',()=>{
  const v=le('modules/publish/viewer.html'),m=v.match(/@font-face\{font-family:Signika;[^}]*url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/);
  assert.ok(m,'sem a fonte embutida');const b=Buffer.from(m[1],'base64');
  assert.equal(b.toString('latin1',0,4),'wOF2');assert.equal(b.readUInt32BE(8),b.length,'fonte inteira');
  assert.match(v,/body\{font:13px\/1\.35 Signika/);assert.ok(!/fonts\.googleapis/.test(v));
});
