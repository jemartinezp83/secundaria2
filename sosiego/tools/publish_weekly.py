"""Publica el contenido semanal de Sosiego.
Uso: python3 tools/publish_weekly.py item.json
item.json = {"id","cat","t","d","dp","drift"(opcional),"tags":[...],"s":[[texto,pausa_seg],...]}
cat 'Historias' => historia (factor 1.8, vel 0.78, drift true); otra categoría => guía (2.2, 0.8).
Hace: agrega a weekly.js, renderiza el MP3, regenera audio/manifest.json, sube APP_VER, agrega NOVEDADES, sube caché del SW y valida sintaxis."""
import json,sys,os,re,subprocess,glob,datetime
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');os.chdir(R)
it=json.load(open(sys.argv[1]));assert re.fullmatch(r'[a-z0-9]+',it['id']) and it['s'] and it['t']
hist=it['cat']=='Historias';it['w']=datetime.date.today().isoformat()
if hist:it['drift']=True
it.setdefault('dp',9 if hist else 4);it.setdefault('tags',['sueno'] if hist else ['habito'])
w=open('weekly.js').read();m=re.search(r'window\.WEEKLY=(\[.*\]);',w,re.S);L=json.loads(m.group(1))
assert not any(x['id']==it['id'] for x in L),'id repetido'
assert all(isinstance(p,list) and len(p)==2 and isinstance(p[0],str) and isinstance(p[1],(int,float)) for p in it['s']),'s debe ser [[texto,pausa],...]'
pairs=it['s'];ap=dict(it);ap['s']=[x for p in pairs for x in p];L.append(ap)
open('weekly.js','w').write('window.WEEKLY='+json.dumps(L,ensure_ascii=False,indent=0)+';\n')
json.dump([dict(it,s=pairs)],open('/tmp/_w.json','w'),ensure_ascii=False)
subprocess.run(['python3','tools/render.py','/tmp/_w.json',it['id']]+(['1.8','0.78'] if hist else ['2.2','0.8']),check=True)
man={}
for f in sorted(glob.glob('audio/*.mp3')):
    i=os.path.basename(f)[:-4]
    if i=='alarma':continue
    d=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
    man[i]={'min':round(d/60,1),'kb':os.path.getsize(f)//1024}
json.dump(man,open('audio/manifest.json','w'),ensure_ascii=False)
h=open('index.html').read();v=re.search(r"const APP_VER='(\d+)\.(\d+)'",h);nv=f"{v.group(1)}.{int(v.group(2))+1}"
h=h.replace(v.group(0),f"const APP_VER='{nv}'",1)
tipo='historia para dormir' if hist else 'guía'
h=h.replace("const NOVEDADES=[","const NOVEDADES=[\n{v:'%s',items:['Nueva %s de la semana: %s.']},"%(nv,tipo,it['t'].replace("'","")),1)
open('index.html','w').write(h)
sw=open('sw.js').read();n=int(re.search(r'sosiego-v(\d+)',sw).group(1));open('sw.js','w').write(sw.replace(f'sosiego-v{n}',f'sosiego-v{n+1}'))
js=h.split('<script>')[-1].split('</script>')[0];open('/tmp/_chk.js','w').write(js)
subprocess.run(['node','--check','/tmp/_chk.js'],check=True)
print('OK',it['id'],'versión',nv,man[it['id']])
