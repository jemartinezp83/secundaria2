"""Genera la narración MP3 de una guía o historia con Kokoro (voz ef_dora, español).
Uso: python3 render.py items.json id1,id2 factor_pausas velocidad
  guías: 2.2 0.8   historias: 1.8 0.78
Requiere: pip install kokoro-onnx soundfile numpy ; ffmpeg ; modelo en $TTS_DIR (model.onnx, voices.bin)."""
import sys,json,numpy as np,soundfile as sf,subprocess,os
from kokoro_onnx import Kokoro
SR=24000;TTS=os.environ.get('TTS_DIR','/tmp/tts');OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','audio');os.makedirs(OUT,exist_ok=True)
src,ids,fac,spd=sys.argv[1],sys.argv[2].split(','),float(sys.argv[3]),float(sys.argv[4])
voice=os.environ.get('VOICE','ef_dora')
k=Kokoro(f'{TTS}/model.onnx',f'{TTS}/voices.bin')
items={x['id']:x for x in json.load(open(src))}
for i in ids:
    it=items[i];n=len(it['s']);parts=[np.zeros(int(SR*2.5),dtype=np.float32)]
    for j,(t,p) in enumerate(it['s']):
        a,sr=k.create(t,voice=voice,speed=spd,lang='es');assert sr==SR
        parts.append(a.astype(np.float32))
        drift=1+1.2*j/max(1,n-1) if it.get('drift') else 1
        parts.append(np.zeros(int(SR*max(1.5,p*fac*drift)),dtype=np.float32))
        print(i,j+1,'/',n,flush=True)
    y=np.concatenate(parts);pk=np.abs(y).max();y=y*(0.72/pk) if pk>0 else y
    f=int(SR*4);y=y.copy();y[-f:]*=np.linspace(1,0,f)
    sf.write(f'{TTS}/{i}.wav',y,SR)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'{TTS}/{i}.wav','-ac','1','-ar','24000','-codec:a','libmp3lame','-b:a','48k',f'{OUT}/{i}.mp3'],check=True)
    print('DONE',i,round(len(y)/SR/60,1),'min',flush=True)
