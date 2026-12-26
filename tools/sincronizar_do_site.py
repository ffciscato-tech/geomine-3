"""Traz para os arquivos-fonte as diferenças entre a página montada da base e a página publicada.
Uso: python3 -I -X utf8 reverso.py <raiz da base> <pagina publicada> [--aplica]"""
import sys, json, re, difflib, hashlib
from pathlib import Path
root=Path(sys.argv[1]); vivo=Path(sys.argv[2]).read_bytes().decode('utf-8'); aplica='--aplica' in sys.argv
man=json.loads((root/'src/module-order.json').read_text(encoding='utf-8'))
segs=[]  # (texto, tipo, caminho, deslocamento, modo)
def poe(texto,tipo,caminho=None,desl=0,modo=None):
    if texto!='' or tipo!='file': segs.append([texto,tipo,caminho,desl,modo])
def literal(txt,modo):
    lit=json.dumps(txt,ensure_ascii=False)
    return lit.replace('</','<\\/') if modo=='all' else re.sub(r'</script',r'<\\/script',lit,flags=re.I)
def corpo(asset):
    partes=asset.get('parts') or [asset['path']]
    tokens={}
    for t,e in (asset.get('embed_files') or {}).items():
        tokens[t]=('embed',)+((e,'script') if isinstance(e,str) else (e['path'],e.get('close_tags','script')))
    for t,e in (asset.get('embed_binary_files') or {}).items():
        tokens[t]=('bin',e if isinstance(e,str) else e['path'],None)
    for rel in partes:
        txt=(root/'src'/rel).read_text(encoding='utf-8'); pos=0
        achados=sorted((txt.find(t),t) for t in tokens if t in txt)
        for i,t in achados:
            poe(txt[pos:i],'file','src/'+rel,pos)
            tipo,cam,modo=tokens[t]
            if tipo=='embed': poe(literal((root/'src'/cam).read_text(encoding='utf-8'),modo),'embed','src/'+cam,0,modo)
            else: poe(None,'bin','src/'+cam)
            pos=i+len(t)
        poe(txt[pos:],'file','src/'+rel,pos)
tpl_rel=man['template']; tpl=(root/tpl_rel).read_text(encoding='utf-8')
por_slot={a['slot']:a for a in man['assets']}
gate=(root/'web/gate.template.html').read_text(encoding='utf-8'); cfg=json.dumps(json.loads((root/'web/firebase-config.json').read_text(encoding='utf-8')),ensure_ascii=False,indent=2)
si=gate.index('<!-- GEOMINE_APP_SHELL -->'); gi=gate.index('<!-- GEOMINE_APP_MODULES -->'); ci=gate.index('__FIREBASE_CONFIG__')
def poe_gate(a,b):
    if a<=ci<b: poe(gate[a:ci],'file','web/gate.template.html',a); poe(cfg,'fixo','firebase-config'); poe(gate[ci+19:b],'file','web/gate.template.html',ci+19)
    else: poe(gate[a:b],'file','web/gate.template.html',a)
pos=0
for m in re.finditer(r'<!-- CCMGIS_MODULE:([^ ]+) -->|<!-- GEOMINE_GATE:(OPEN|HEAD|SCRIPT) -->',tpl):
    poe(tpl[pos:m.start()],'file',tpl_rel,pos); pos=m.end()
    if m.group(1):
        a=por_slot[m.group(1)]; poe(a['open_tag'],'fixo','open:'+a['slot']); corpo(a); poe(a['close_tag'],'fixo','close:'+a['slot'])
    elif m.group(2)=='OPEN': poe_gate(0,si)
    elif m.group(2)=='HEAD': poe_gate(si+len('<!-- GEOMINE_APP_SHELL -->'),gi)
    else: poe_gate(gi+len('<!-- GEOMINE_APP_MODULES -->'),len(gate))
poe(tpl[pos:],'file',tpl_rel,pos)
import base64, mimetypes
for s in segs:
    if s[1]=='bin':
        p=root/s[2]; s[0]='data:'+(mimetypes.guess_type(p.name)[0] or 'application/octet-stream')+';base64,'+base64.b64encode(p.read_bytes()).decode()
base=''.join(s[0] for s in segs)
real=(root/'public/index.html').read_bytes().decode('utf-8')
print('base remontada confere com public/index.html:',base==real, hashlib.sha256(base.encode()).hexdigest()[:16])
if base!=real: sys.exit('a remontagem com rastreio não bate com a montagem oficial')
ini=[]; p=0
for s in segs: ini.append(p); p+=len(s[0])
import bisect
def seg_de(c): return bisect.bisect_right(ini,c)-1
A=base.splitlines(keepends=True); B=vivo.splitlines(keepends=True)
offA=[0]
for l in A: offA.append(offA[-1]+len(l))
sm=difflib.SequenceMatcher(None,A,B,autojunk=False)
edits={}; problemas=[]; n=0
for tag,i1,i2,j1,j2 in sm.get_opcodes():
    if tag=='equal': continue
    n+=1
    old=''.join(A[i1:i2]); new=''.join(B[j1:j2]); cs=offA[i1]
    k=0; L=min(len(old),len(new))
    while k<L and old[k]==new[k]: k+=1
    e=0
    while e<L-k and old[len(old)-1-e]==new[len(new)-1-e]: e+=1
    cs+=k; ce=offA[i2]-e; novo=new[k:len(new)-e]
    sa=seg_de(cs); sb=seg_de(ce-1) if ce>cs else sa
    if ce==cs and cs==ini[sa] and sa>0 and segs[sa][1]!='file' and segs[sa-1][1]=='file': sa=sb=sa-1   # inserção na divisa: fica no arquivo de antes
    if ce==cs and cs==ini[sa] and sa>0 and segs[sa][1]=='fixo' and segs[sa-1][1] in('file','embed'): sa=sb=sa-1
    if sa!=sb or segs[sa][1] in ('fixo','bin'):
        problemas.append((i1+1,i2-i1,j2-j1,[ (segs[x][1],segs[x][2]) for x in range(sa,sb+1)],old[k:len(old)-e][:120],novo[:160])); continue
    edits.setdefault(sa,[]).append((cs-ini[sa],ce-ini[sa],novo))
print('trechos diferentes:',n,'| problemas:',len(problemas))
for q in problemas: print('  PROBLEMA linha',q[0],q[1],'->',q[2],q[3],'|',repr(q[4]),'=>',repr(q[5]))
por_arq={}
for si,lst in edits.items():
    t=segs[si][0]
    for a,b,nv in sorted(lst,reverse=True): t=t[:a]+nv+t[b:]
    por_arq.setdefault((segs[si][2],segs[si][1]),[]).append((segs[si][3],len(segs[si][0]),t,segs[si][4],len(lst)))
saida={}; trocas_de_modo={}
for (cam,tipo),lst in sorted(por_arq.items()):
    if tipo=='embed':
        assert len(lst)==1; _,_,t,modo,q=lst[0]
        txt=json.loads(t)
        if literal(txt,modo)!=t:
            outro='script' if modo=='all' else 'all'
            assert literal(txt,outro)==t,'literal não fecha a volta em nenhum modo: '+cam
            print('  MANIFESTO: o site embute',cam,'no modo',outro,'(a base declara',modo+')'); trocas_de_modo[cam]=outro
        saida[cam]=txt; print('  embutido',cam,q,'trecho(s)')
    else:
        txt=(root/cam).read_text(encoding='utf-8'); q=0
        for desl,tam,t,_,k in sorted(lst,reverse=True): txt=txt[:desl]+t+txt[desl+tam:]; q+=k
        saida[cam]=txt; print('  arquivo ',cam,q,'trecho(s)')
if aplica and not problemas:
    for cam,txt in saida.items():
        with (root/cam).open('w',encoding='utf-8',newline='') as f: f.write(txt)
    print('aplicado em',len(saida),'arquivo(s)')
    if trocas_de_modo:
        mp=root/'src/module-order.json'; mm=json.loads(mp.read_text(encoding='utf-8'))
        for a in mm['assets']:
            for tk,e in (a.get('embed_files') or {}).items():
                cam='src/'+(e if isinstance(e,str) else e['path'])
                if cam in trocas_de_modo:
                    a['embed_files'][tk]={'path':cam[4:],'close_tags':trocas_de_modo[cam]} if trocas_de_modo[cam]=='all' else cam[4:]
        orig=mp.read_text(encoding='utf-8'); ind=2
        mp.write_text(json.dumps(mm,ensure_ascii=False,indent=ind)+('\n' if orig.endswith('\n') else ''),encoding='utf-8')
        print('manifesto atualizado:',trocas_de_modo)
