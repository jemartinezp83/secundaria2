/* Sosiego · sección Fe: Hoy (evangelio con reflexión), Biblia (temas, búsqueda libre, libros), Rosario y Oraciones.
   Texto bíblico: Reina-Valera 1909 (dominio público), archivo fe/rv1909.json cargado bajo demanda. */
(function(){
const NOR=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const E=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let BIB=null,BIBP=null,IDX=null;
function feLoad(){if(BIB)return Promise.resolve(BIB);if(!BIBP)BIBP=fetch('fe/rv1909.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{BIB=j;return j}).catch(e=>{BIBP=null;throw e});return BIBP}
function st(){if(!S.fe||typeof S.fe!=='object')S.fe={};const f=S.fe;if(!Array.isArray(f.fav))f.fav=[];if(!f.sub)f.sub='hoy';if(!f.ros)f.ros={};return f}
function bookIdx(s){const n=NOR(s);let best=-1,bl=0;FE_BOOKS.forEach((b,i)=>{const nb=NOR(b);if((n===nb||n.startsWith(nb+' '))&&nb.length>bl){best=i;bl=nb.length}});return best}
/* "Lucas 2,22.39-40" · "1 Juan 1,5–2,2" · "Génesis 15,1-6; 21,1-3" · "Salmos 121" */
function parseRef(str){const segs=[];let bi=-1,chap=0;const parts=String(str).replace(/,\s+/g,',').replace(/\s*–\s*/g,'–').split(';').map(x=>x.trim()).filter(Boolean);
 for(const p of parts){let t=p;const b=bookIdx(t);if(b>=0){bi=b;t=t.slice(FE_BOOKS[b].length).trim()}if(bi<0)return null;
  let m=t.match(/^(\d+)(?:,(.+))?$/);if(!m)return null;chap=+m[1];const spec=m[2];
  if(!spec){segs.push({b:bi,c:chap,v1:1,v2:Infinity});continue}
  if(spec.includes('–')){const[l,r]=spec.split('–');const v1=parseInt(l,10),mm=r.match(/^(\d+),(\d+)/);if(!mm)return null;const c2=+mm[1],v2=parseInt(mm[2],10);
   segs.push({b:bi,c:chap,v1,v2:Infinity});for(let c=chap+1;c<c2;c++)segs.push({b:bi,c,v1:1,v2:Infinity});segs.push({b:bi,c:c2,v1:1,v2});continue}
  for(const pc of spec.split('.')){const mm=pc.match(/^(\d+)[a-z]*(?:-(\d+)[a-z]*)?$/i);if(!mm)return null;const v1=+mm[1],v2=mm[2]?+mm[2]:v1;segs.push({b:bi,c:chap,v1,v2})}}
 return segs.length?segs:null}
function getVerses(segs){const out=[];let last=null;for(const s of segs){const ch=BIB[s.b]&&BIB[s.b][s.c-1];if(!ch)return null;const end=Math.min(s.v2,ch.length);if(s.v1>ch.length)return null;
  for(let v=s.v1;v<=end;v++)out.push({b:s.b,c:s.c,v,t:ch[v-1],gap:last&&!(last.c===s.c&&last.v+1===v)&&!(last.c+1===s.c&&v===1)});last=out[out.length-1]}return out}
function label(ref){return ref.replace(/,(\d)/,', $1')}
function html(vs){return vs.map(x=>(x.gap?'<span class="note"> … </span>':'')+'<sup style="color:var(--acc);font-weight:700;font-size:.7em;margin-right:2px">'+x.v+'</sup>'+E(x.t)).join(' ')}
const plain=vs=>vs.map(x=>x.t);
/* ---- lectura en voz alta ---- */
let READ=0,FEBG=null;
function feBgOn(){try{if(!st().bgOn||FEBG||!ac())return;const ids=[],pick=(S.cfg.bg&&SND[S.cfg.bg])?[S.cfg.bg]:['viento','aves'];pick.forEach(id=>{if(!LAY[id]){layerOn(id,id==='aves'?.16:.28);ids.push(id)}});FEBG=ids;updMini()}catch(e){}}
function feBgOff(){try{(FEBG||[]).forEach(id=>layerOff(id));updMini()}catch(e){}FEBG=null}
let FEPAUSED=false;
function fePause(){try{if(!FEPAUSED&&typeof ctx!=='undefined'&&ctx&&ctx.state==='running'&&Object.keys(LAY).length&&!FEBG){FEPAUSED=true;ctx.suspend()}}catch(e){}try{if(typeof NA!=='undefined'&&NA&&!NA.paused)NA.pause()}catch(e){}}
function feResume(){try{if(FEPAUSED){FEPAUSED=false;ctx.resume()}}catch(e){}}
function stopRead(){READ++;try{window.speechSynthesis&&speechSynthesis.cancel()}catch(e){}feBgOff();feResume();feMsg('')}
function feMsg(t){const m=document.getElementById('feVoz');if(m)m.textContent=t}
/* iOS: la voz del sistema calla si hay una sesión de audio 'playback' o un AudioContext activo; se usa sesión 'auto' y el fondo entra después de que la voz inicia */
function feChunks(t){const out=[];(t.match(/[^.;:!?]+[.;:!?]*\s*/g)||[t]).forEach(x=>{x=x.trim();if(!x)return;while(x.length>180){let k=x.lastIndexOf(',',180);if(k<60)k=x.lastIndexOf(' ',180);if(k<1)k=180;out.push(x.slice(0,k+1).trim());x=x.slice(k+1).trim()}if(x)out.push(x)});return out}
let FETRY=0;
function feSay(text,cb,first,mode){if(!window.speechSynthesis){cb();return}mode=mode||0;
 try{if(typeof SA!=='undefined'&&SA)SA.pause();if(navigator.audioSession)navigator.audioSession.type='auto'}catch(e){}
 const V=(typeof VOICE!=='undefined')?VOICE:null;
 const go=()=>{const u=new SpeechSynthesisUtterance(text);u.lang=mode===0&&V?V.lang:(mode===1?'es-MX':'es-ES');if(mode===0&&V)u.voice=V;u.rate=S.cfg.rate||.85;u.volume=1;let ok=false,done=false;
  const nx=()=>{if(done)return;done=true;cb()};
  u.onstart=()=>{ok=true;feMsg('');if(first)setTimeout(feBgOn,400)};u.onend=nx;u.onerror=e=>{const er=e&&e.error;if(er==='interrupted'||er==='canceled')return;if(!ok&&mode<2){done=true;feMsg('Reintentando con otra voz… ('+er+')');feSay(text,cb,first,mode+1);return}feMsg('La voz falló: '+(er||'desconocido')+'.');nx()};
  window.__feU=u;speechSynthesis.speak(u);
  if(first||mode>0)setTimeout(()=>{if(!ok&&!done){if(mode<2){done=true;try{speechSynthesis.cancel()}catch(e){}feMsg('La voz no inició; probando otra…');setTimeout(()=>feSay(text,cb,first,mode+1),300)}else feMsg('No se pudo iniciar la voz. Voces en español: '+speechSynthesis.getVoices().filter(v=>/^es/i.test(v.lang)).length+'. Revisa el volumen, el modo silencio y que haya una voz en español en Ajustes del iPhone (Accesibilidad > Contenido hablado > Voces).')}},2500)};
 if(speechSynthesis.speaking||speechSynthesis.pending){speechSynthesis.cancel();setTimeout(go,250)}else go()}
function feJoin(t){const ss=(t.match(/[^.;:!?]+[.;:!?]*\s*/g)||[t]).map(x=>x.trim()).filter(Boolean),out=[];let cur='';ss.forEach(x=>{if(cur&&(cur+' '+x).length>320){out.push(cur);cur=x}else cur=cur?cur+' '+x:x});if(cur)out.push(cur);return out.flatMap(x=>{const r=[];while(x.length>360){let k=x.lastIndexOf(',',340);if(k<80)k=x.lastIndexOf(' ',340);if(k<1)k=340;r.push(x.slice(0,k+1).trim());x=x.slice(k+1).trim()}if(x)r.push(x);return r})}
/* todas las frases se encolan de una vez: sin esperar entre una y otra no hay pausas largas en los puntos */
function speakList(arr){stopRead();if(!window.speechSynthesis)return;const tk=READ;fePause();
 try{if(typeof SA!=='undefined'&&SA)SA.pause();if(navigator.audioSession)navigator.audioSession.type='auto'}catch(e){}
 const q=[];arr.forEach(a=>feJoin(String(a)).forEach(c=>q.push(c)));if(!q.length)return;const V=(typeof VOICE!=='undefined')?VOICE:null;let started=false;
 const end=()=>{if(tk!==READ)return;feBgOff();feResume()};
 q.forEach((t,k)=>{const u=new SpeechSynthesisUtterance(t);u.lang=V?V.lang:'es-MX';if(V)u.voice=V;u.rate=S.cfg.rate||.85;u.volume=1;
  if(k===0)u.onstart=()=>{started=true;feMsg('');setTimeout(()=>{if(tk===READ)feBgOn()},400)};
  if(k===q.length-1){u.onend=end;u.onerror=end}
  else u.onerror=e=>{const er=e&&e.error;if(er!=='interrupted'&&er!=='canceled')feMsg('La voz falló: '+(er||'desconocido'))};
  speechSynthesis.speak(u)});
 setTimeout(()=>{if(tk===READ&&!started&&!speechSynthesis.speaking)feMsg('La voz no inició. Revisa el volumen y el interruptor lateral del iPhone.')},3000)}
function copyTxt(t){try{if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t)}catch(e){}const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}a.remove();return Promise.resolve()}
/* ---- hoja de lectura ---- */
function sheet(){let m=$('#mdFe');if(!m){m=document.createElement('div');m.className='modal';m.id='mdFe';m.innerHTML='<div class="sheet" id="feSheet"></div>';document.body.appendChild(m);m.addEventListener('click',e=>{if(e.target===m)closeSheet()})}return m}
function closeSheet(){stopRead();$('#mdFe').classList.remove('on')}
let CUR=null;
function openPass(ref,hl){sheet();const box=$('#feSheet');$('#mdFe').classList.add('on');box.innerHTML='<p class="sub">Cargando…</p>';
 feLoad().then(()=>{const segs=parseRef(ref);const vs=segs&&getVerses(segs);if(!vs||!vs.length){box.innerHTML='<h2 style="margin-top:0">'+E(label(ref))+'</h2><p class="warn">Este pasaje no está disponible en la traducción incluida en la app (Reina-Valera 1909, que no contiene los libros deuterocanónicos). Puedes leerlo en Vatican News o en tu misal.</p><div class="row"><button class="btn alt" data-a="close">Cerrar</button></div>';return}
  CUR={ref,vs};const f=st(),fav=f.fav.includes(ref);const whole=segs.length===1&&segs[0].v1===1&&segs[0].v2===Infinity;const s0=segs[0];
  box.innerHTML='<h2 style="margin-top:0">'+E(label(ref))+'</h2><div class="reader" style="font-size:18px;min-height:0">'+html(vs).replace(/<sup/g,(m,o)=>m)+'</div>'+
  '<p class="note" id="feVoz" role="status"></p><p class="note">Texto: Reina-Valera 1909 (dominio público). Puede diferir de la traducción litúrgica.</p>'+
  '<div class="row" style="margin-top:10px"><button class="btn" data-a="speak">Escuchar</button><button class="btn alt" data-a="stop">Detener</button><button class="btn alt" data-a="fbg" aria-pressed="'+!!st().bgOn+'">Fondo de bosque: '+(st().bgOn?'sí':'no')+'</button><button class="btn alt" data-a="fav" aria-pressed="'+fav+'">'+(fav?'Quitar de guardados':'Guardar')+'</button><button class="btn alt" data-a="copy">Copiar</button></div>'+
  '<div class="row" style="margin-top:8px">'+(whole?'<button class="btn alt" data-a="chap" data-r="'+E(FE_BOOKS[s0.b]+' '+(s0.c-1))+'"'+(s0.c<=1?' disabled':'')+'>Capítulo anterior</button><button class="btn alt" data-a="chap" data-r="'+E(FE_BOOKS[s0.b]+' '+(s0.c+1))+'"'+(s0.c>=BIB[s0.b].length?' disabled':'')+'>Capítulo siguiente</button>':(segs.length===1?'<button class="btn alt" data-a="chap" data-r="'+E(FE_BOOKS[s0.b]+' '+s0.c)+'">Ver capítulo completo</button>':''))+'<button class="btn alt" data-a="close">Cerrar</button></div>'})
 .catch(()=>{box.innerHTML='<p class="warn">No se pudo cargar el texto bíblico. Conéctate una vez a internet y vuelve a intentarlo; después queda guardado para usarlo sin conexión.</p><div class="row"><button class="btn alt" data-a="close">Cerrar</button></div>'})}
/* ---- eventos globales ---- */
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a;
 if(a==='close'){closeSheet();return}
 if(a==='speak'&&CUR){speakList(plain(CUR.vs));return}
 if(a==='stop'){stopRead();return}
 if(a==='fbg'){const f=st();f.bgOn=!f.bgOn;save();if(!f.bgOn)feBgOff();el.textContent='Fondo de bosque: '+(f.bgOn?'sí':'no');el.setAttribute('aria-pressed',f.bgOn);return}
 if(a==='copy'&&CUR){copyTxt(label(CUR.ref)+'\n'+CUR.vs.map(x=>x.v+' '+x.t).join('\n')+'\n(Reina-Valera 1909)').then(()=>{el.textContent='Copiado'});return}
 if(a==='fav'&&CUR){const f=st(),i=f.fav.indexOf(CUR.ref);if(i>=0)f.fav.splice(i,1);else f.fav.unshift(CUR.ref);save();openPass(CUR.ref);if(S.fe.sub==='biblia')renderFe();return}
 if(a==='chap'){stopRead();openPass(el.dataset.r);return}
 if(a==='pass'){openPass(el.dataset.r);return}
 if(!el.closest('#v-fe'))return;
 if(a==='sub'){st().sub=el.dataset.s;st().view=null;save();renderFe();$('#main').scrollTop=0;return}
 if(a==='day'){FE.off=el.dataset.d==='0'?0:FE.off+(+el.dataset.d);renderFe();return}
 if(a==='tema'){st().tema=+el.dataset.i;st().view='tema';renderFe();$('#main').scrollTop=0;return}
 if(a==='back'){st().view=null;st().q='';renderFe();return}
 if(a==='libros'){st().view='libros';renderFe();return}
 if(a==='libro'){st().view='libro';st().lb=+el.dataset.i;renderFe();$('#main').scrollTop=0;return}
 if(a==='fav2'){const r=el.dataset.r,f=st(),i=f.fav.indexOf(r);if(i>=0)f.fav.splice(i,1);else f.fav.unshift(r);save();renderFe();return}
 if(a==='buscar'){const q=($('#feQ')||{}).value||'';st().q=q;st().view='buscar';st().pg=1;renderFe();return}
 if(a==='mas'){st().pg=(st().pg||1)+1;renderFe();return}
 if(a==='hear'){speakList([el.dataset.t]);return}
 if(a==='rsel'){st().ros={m:el.dataset.m,i:0};save();renderFe();return}
 if(a==='rnext'){const r=st().ros;r.i=Math.min(rosSteps(r.m).length-1,(r.i||0)+1);save();renderFe();return}
 if(a==='rprev'){const r=st().ros;r.i=Math.max(0,(r.i||0)-1);save();renderFe();return}
 if(a==='rreset'){st().ros.i=0;save();renderFe();return}
 if(a==='rheart'){const r=st().ros,s=rosSteps(r.m)[r.i||0];speakList([s.t]);return}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='feQ'){e.preventDefault();const b=document.querySelector('#v-fe [data-a="buscar"]');if(b)b.click()}});
/* ---- día ---- */
const FE={off:0};
function ymd(d){const p=x=>String(x).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())}
function dayDate(){const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+FE.off);return d}
function fallback(d){const pool=[['Marcos',16],['Lucas',24],['Juan',21],['Mateo',28]],tot=89,n=Math.floor((d-new Date(2026,0,1,12))/864e5);const k=((n%tot)+tot)%tot;let a=k;for(const[b,c]of pool){if(a<c)return b+' '+(a+1);a-=c}return 'Juan 1'}
function selChips(sub){return '<div class="row" style="margin:10px 0">'+[['hoy','Hoy'],['misa','Misa'],['biblia','Biblia'],['rosario','Rosario'],['oraciones','Oraciones']].map(([k,n])=>'<button class="chip'+(sub===k?' on':'')+'" data-a="sub" data-s="'+k+'" aria-pressed="'+(sub===k)+'">'+n+'</button>').join('')+'</div>'}
function passInline(ref,max){const segs=parseRef(ref),vs=segs&&getVerses(segs);if(!vs)return '<p class="note">Este texto no está en la traducción incluida (RV 1909). Léelo en Vatican News.</p>';if(vs.length>max)return '<p class="note">Pasaje largo ('+vs.length+' versículos).</p>';return '<div class="reader" style="font-size:18px;min-height:0">'+html(vs)+'</div>'}
function vnUrl(d){return 'https://www.vaticannews.va/es/evangelio-de-hoy/'+d.getFullYear()+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getDate()).padStart(2,'0')+'.html'}
const DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function vHoy(){const d=dayDate(),k=ymd(d),D=(window.FE_DIAS||{})[k],head=DIAS[d.getDay()]+' '+d.getDate()+' de '+MESES[d.getMonth()]+' de '+d.getFullYear();
 let h='<div class="row" style="justify-content:space-between"><button class="chip" data-a="day" data-d="-1" aria-label="Día anterior">‹ Anterior</button><button class="chip" data-a="day" data-d="0">Hoy</button><button class="chip" data-a="day" data-d="1" aria-label="Día siguiente">Siguiente ›</button></div><h2>'+E(head)+'</h2>';
 if(D){h+='<p class="sub" style="margin:0 0 8px">'+E(D.t)+'</p><div class="card"><b>Evangelio · '+E(label(D.ev))+'</b>'+passInline(D.ev,30)+'<div class="row" style="margin-top:10px"><button class="btn" data-a="pass" data-r="'+E(D.ev)+'">Abrir y escuchar</button></div><p class="note">Texto RV 1909; puede diferir de la traducción litúrgica.</p></div>'+
  '<div class="card" style="margin-top:10px"><b>Primera lectura · '+E(label(D.l1))+'</b><div class="row" style="margin-top:8px"><button class="btn alt" data-a="pass" data-r="'+E(D.l1)+'">Leer</button></div></div>'+
  '<h2>Reflexión</h2><div class="card"><p>'+E(D.ref)+'</p><p style="margin-top:10px"><b>Para pensar:</b> '+E(D.q)+'</p></div>'+
  '<h2>Comentario</h2><div class="card"><p>'+E(D.hom)+'</p></div>'+
  '<h2>Oración</h2><div class="card"><p>'+E(D.o)+'</p><div class="row" style="margin-top:10px"><button class="btn alt" data-a="hear" data-t="'+E(D.ref+' '+D.q+' '+D.o)+'">Escuchar reflexión y oración</button></div></div>'+
  '<p class="note">La reflexión, el comentario y la oración los escribió Sosiego con ayuda de IA para acompañar tu lectura. No son texto litúrgico ni sustituyen la homilía de tu párroco ni la guía de un sacerdote.</p>'}
 else{const fb=fallback(d);h+='<div class="card"><b>Lectura continua del Evangelio · '+E(fb)+'</b><p class="note" style="margin-top:6px">Aún no hay lecturas del día cargadas para esta fecha (se agregan cada semana al abrir la app con internet). Esto es una lectura continua propuesta por Sosiego, no la lectura de la liturgia.</p><div class="row" style="margin-top:10px"><button class="btn" data-a="pass" data-r="'+E(fb)+'">Abrir y escuchar</button></div></div>'}
 h+='<p class="note" style="margin-top:10px">Para la homilía, lo mejor sigue siendo la Misa en tu parroquia. Las lecturas oficiales con la traducción litúrgica están en tu misal.</p>';return h}

/* ---- Misa (guía; sin reproducir textos del Misal Romano protegidos) ---- */
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return new Date(y,mo-1,da,12)}
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
function litur(d){const y=d.getFullYear(),t=new Date(y,d.getMonth(),d.getDate(),12).getTime(),E=easter(y),ash=addD(E,-46),pent=addD(E,49),palm=addD(E,-7),thu=addD(E,-3);
 const x25=new Date(y,11,25,12),ds=x25.getDay()||7,adv=addD(x25,-ds-21),adv1=adv.getTime();
 let jan6=new Date(y,0,6,12);let bap=addD(jan6,7-jan6.getDay());if(jan6.getDay()===0)bap=addD(jan6,7);
 const sun=d.getDay()===0;let n,c,ciclo;const ay=t>=adv1?y:y-1;ciclo='ABC'[(ay-2025+3000)%3];
 if(t>=adv1&&t<x25.getTime()){n='Adviento';c=(sun&&t===addD(adv,14).getTime())?['Rosa','#c2457a']:['Morado','#6b3fa0']}
 else if(t>=x25.getTime()||t<=bap.getTime()){n='Navidad';c=['Blanco','#8a8a8a']}
 else if(t>=ash.getTime()&&t<palm.getTime()){n='Cuaresma';c=(sun&&t===addD(E,-21).getTime())?['Rosa','#c2457a']:['Morado','#6b3fa0']}
 else if(t>=palm.getTime()&&t<thu.getTime()){n='Semana Santa';c=['Rojo','#b3261e']}
 else if(t>=thu.getTime()&&t<E.getTime()){n='Triduo Pascual';c=['Blanco o rojo según el día','#8a8a8a']}
 else if(t>=E.getTime()&&t<pent.getTime()){n='Pascua';c=['Blanco','#8a8a8a']}
 else if(t===pent.getTime()){n='Pentecostés';c=['Rojo','#b3261e']}
 else{n='Tiempo Ordinario';c=['Verde','#2e7d32']}
 return{n,c,ciclo:sun?ciclo:null,cicloA:ciclo}}
function vMisa(){const d=dayDate(),L=litur(d);
 const P=[
 ['Ritos iniciales','De pie','Entrada, saludo, acto penitencial, Gloria (fuera de Adviento y Cuaresma) y oración colecta. Es la etapa de reunirse y de pedir perdón. Respuestas breves: «Amén», «Y con tu espíritu».'],
 ['Liturgia de la Palabra','Sentado; de pie para el Evangelio','Primera lectura, salmo, segunda lectura (domingos y solemnidades), aleluya y Evangelio, homilía, Credo (domingos y solemnidades) y oración de los fieles. Al final de cada lectura se responde «Te alabamos, Señor»; antes del Evangelio, «Gloria a ti, Señor».'],
 ['Liturgia eucarística','Sentado en las ofrendas; de pie y luego de rodillas','Presentación de las ofrendas, oración sobre las ofrendas, prefacio con el Santo y plegaria eucarística con la consagración. Termina con el Amén grande.'],
 ['Rito de comunión','De pie; de rodillas o sentado después de comulgar','Padre Nuestro, rito de la paz, Cordero de Dios, preparación y comunión. Después se guarda silencio y se da gracias.'],
 ['Rito de conclusión','De pie','Avisos, bendición y despedida. Se responde «Demos gracias a Dios».']];
 let h='<div class="row" style="justify-content:space-between"><button class="chip" data-a="day" data-d="-1">‹ Anterior</button><button class="chip" data-a="day" data-d="0">Hoy</button><button class="chip" data-a="day" data-d="1">Siguiente ›</button></div>'+
 '<h2>'+E(DIAS[d.getDay()]+' '+d.getDate()+' de '+MESES[d.getMonth()])+'</h2>'+
 '<div class="card"><div class="row" style="flex-wrap:nowrap"><span style="width:22px;height:22px;border-radius:50%;flex:none;background:'+L.c[1]+';border:1px solid var(--line)"></span><div><b>'+E(L.n)+'</b><div class="note" style="margin:2px 0 0">Color del tiempo: '+E(L.c[0])+(L.ciclo?' · Ciclo dominical '+L.ciclo:'')+'</div></div></div><p class="note">Las fiestas, memorias y solemnidades pueden usar otro color (por ejemplo rojo para mártires y Pentecostés).</p>'+
 '<div class="row" style="margin-top:8px"><button class="btn" data-a="sub" data-s="hoy">Lecturas de hoy</button></div></div>'+
 '<h2>Antes de la Misa</h2><div class="card"><p>Señor, voy a tu casa con lo que traigo hoy: cansancio, preocupaciones y gratitud. Ayúdame a escuchar tu Palabra y a recibirte con el corazón dispuesto. Amén.</p><div class="row" style="margin-top:8px"><button class="btn alt" data-a="hear" data-t="Señor, voy a tu casa con lo que traigo hoy: cansancio, preocupaciones y gratitud. Ayúdame a escuchar tu Palabra y a recibirte con el corazón dispuesto. Amén.">Escuchar</button></div></div>'+
 '<h2>Partes de la Misa</h2>'+P.map((p,i)=>'<details><summary>'+(i+1)+'. '+E(p[0])+'</summary><p class="note">Postura: '+E(p[1])+'</p><p>'+E(p[2])+'</p></details>').join('')+
 '<h2>Comunión espiritual</h2><div class="card"><p>Para cuando no puedes comulgar: Jesús mío, creo que estás presente en el Santísimo Sacramento. Te amo sobre todas las cosas y deseo recibirte en mi alma. Ya que ahora no puedo recibirte sacramentalmente, ven al menos espiritualmente a mi corazón. Como si ya te hubiese recibido, te abrazo y me uno del todo a ti. No permitas que me separe de ti. Amén.</p><div class="row" style="margin-top:8px"><button class="btn alt" data-a="hear" data-t="Jesús mío, creo que estás presente en el Santísimo Sacramento. Te amo sobre todas las cosas y deseo recibirte en mi alma. Ya que ahora no puedo recibirte sacramentalmente, ven al menos espiritualmente a mi corazón. Como si ya te hubiese recibido, te abrazo y me uno del todo a ti. No permitas que me separe de ti. Amén.">Escuchar</button></div></div>'+
 '<h2>Acción de gracias después de comulgar</h2><div class="card"><p>Gracias, Jesús, por quedarte conmigo. Guarda en mi corazón lo que escuché hoy. Dame fuerza para vivirlo en mi casa, en mi trabajo y con quienes me cruzo. Cuida a mi familia y a los enfermos. Amén.</p></div>'+
 '<p class="note" style="margin-top:12px">Sosiego no reproduce los textos fijos del Misal Romano (Gloria, Credo de la Misa, Santo, Cordero de Dios, plegarias), porque su traducción tiene derechos de autor. Para seguirlos usa el misal de tu parroquia. Aquí tienes la estructura, las lecturas de cada día y oraciones para antes y después. La guía de partes y las oraciones breves son de Sosiego; la comunión espiritual es una oración tradicional.</p>';return h}
/* ---- Biblia ---- */
function refCard(r){const segs=parseRef(r),f=st(),fav=f.fav.includes(r);let body='<span class="note">Toca para leer</span>';if(BIB&&segs){const vs=getVerses(segs);if(vs){const tx=vs.map(x=>x.t).join(' ');body=E(tx.length>260?tx.slice(0,257).trim()+'…':tx)}}
 return '<div class="itemw" style="margin-bottom:8px"><button class="item" data-a="pass" data-r="'+E(r)+'"><div><b>'+E(label(r))+'</b><span style="display:block;margin-top:4px;font-size:14px;color:var(--ink)">'+body+'</span></div></button><button class="fav" data-a="fav2" data-r="'+E(r)+'" aria-pressed="'+fav+'" aria-label="Guardar '+E(r)+'">'+(fav?'★':'☆')+'</button></div>'}
const STOP=['los','las','del','con','por','para','una','que','mis','sus','como','mas','pero','sin','sobre','este','esta','estoy','tengo','cuando'];
function doSearch(q){const words=NOR(q).split(/[^a-zñ0-9]+/).filter(w=>w.length>2&&!STOP.includes(w));if(!words.length)return[];if(!IDX){IDX=[];BIB.forEach((bk,b)=>bk.forEach((ch,c)=>ch.forEach((t,v)=>IDX.push([b,c+1,v+1,NOR(t)]))))}
 const groups=words.map(w=>{const syn=FE_SIN[w]||FE_SIN[w.replace(/s$/,'')];const t=syn?syn.concat(w):[w];return t.map(x=>NOR(x)).map(x=>x.length>6?x.slice(0,x.length-2):x)});
 const sc=[];let full=0;for(const r of IDX){let n=0;for(const g of groups){for(const t of g){if(r[3].includes(t)){n++;break}}}if(n){sc.push([n,r]);if(n===groups.length)full++}}
 const need=full>=5?groups.length:1;return sc.filter(x=>x[0]>=need).sort((a,b)=>b[0]-a[0]).map(x=>x[1])}
function vBiblia(){const f=st();let h='';
 if(f.view==='tema'){const T=FE_TEMAS[f.tema];h='<div class="row"><button class="chip" data-a="back">‹ Temas</button></div><h2>'+E(T.n)+'</h2><p class="sub">'+E(T.d)+'</p>'+T.r.map(refCard).join('');return h}
 if(f.view==='libros'){h='<div class="row"><button class="chip" data-a="back">‹ Biblia</button></div><h2>Libros</h2><p class="note">Antiguo Testamento</p><div class="row">'+FE_BOOKS.slice(0,39).map((b,i)=>'<button class="chip" data-a="libro" data-i="'+i+'">'+E(b)+'</button>').join('')+'</div><p class="note" style="margin-top:14px">Nuevo Testamento</p><div class="row">'+FE_BOOKS.slice(39).map((b,i)=>'<button class="chip" data-a="libro" data-i="'+(i+39)+'">'+E(b)+'</button>').join('')+'</div>';return h}
 if(f.view==='libro'){const b=f.lb,n=BIB?BIB[b].length:0;h='<div class="row"><button class="chip" data-a="libros">‹ Libros</button></div><h2>'+E(FE_BOOKS[b])+'</h2>'+(BIB?'<div class="row">'+Array.from({length:n},(_,i)=>'<button class="chip" data-a="pass" data-r="'+E(FE_BOOKS[b]+' '+(i+1))+'" style="min-width:48px">'+(i+1)+'</button>').join('')+'</div>':'<p class="sub">Cargando…</p>');return h}
 if(f.view==='buscar'){const q=f.q||'';h='<div class="row"><button class="chip" data-a="back">‹ Biblia</button></div><h2>Resultados: '+E(q)+'</h2>';const res=doSearch(q),pg=f.pg||1,lim=pg*20;
  if(!res.length)h+='<p class="sub">No encontré versículos con esas palabras. Prueba con otra palabra más sencilla (por ejemplo «temor», «paz», «descanso»).</p>';
  else{h+='<p class="note">'+res.length+' versículo'+(res.length===1?'':'s')+'. Mostrando '+Math.min(lim,res.length)+'.</p>'+res.slice(0,lim).map(r=>{const ref=FE_BOOKS[r[0]]+' '+r[1]+','+r[2],tx=BIB[r[0]][r[1]-1][r[2]-1];return '<div class="itemw" style="margin-bottom:8px"><button class="item" data-a="pass" data-r="'+E(ref)+'"><div><b>'+E(label(ref))+'</b><span style="display:block;margin-top:4px;font-size:14px;color:var(--ink)">'+E(tx)+'</span></div></button></div>'}).join('');if(res.length>lim)h+='<div class="row"><button class="btn alt" data-a="mas">Mostrar más</button></div>'}
  return h}
 h='<h2 style="margin-top:6px">Busca un tema o una palabra</h2><div class="row" style="flex-wrap:nowrap"><input type="text" id="feQ" placeholder="Por ejemplo: miedo, perdón, descanso" value="'+E(f.q||'')+'" aria-label="Tema libre" autocomplete="off"><button class="btn" data-a="buscar">Buscar</button></div><p class="note">Busca en toda la Biblia (RV 1909). Entiende sinónimos comunes: miedo, tristeza, enojo, dinero, enfermedad, sueño…</p>'+
  '<h2>Temas</h2><div class="row">'+FE_TEMAS.map((t,i)=>'<button class="chip" data-a="tema" data-i="'+i+'">'+E(t.n)+'</button>').join('')+'</div>'+
  '<h2>Explorar</h2><div class="row"><button class="btn alt" data-a="libros">Libros y capítulos</button></div>';
 if(f.fav.length)h+='<h2>Guardados</h2>'+f.fav.map(refCard).join('');
 h+='<p class="note" style="margin-top:14px">Traducción incluida: Reina-Valera 1909, dominio público. No incluye los libros deuterocanónicos (Sabiduría, Eclesiástico, Tobías, etc.) y algunas expresiones son antiguas.</p>';return h}
/* ---- Rosario ---- */
function rosSteps(m){const M=FE_MIST[m].m,O=FE_ORAC,s=[];const P=(k,x)=>s.push(Object.assign({k,n:O[k][0],t:O[k][1]},x||{}));
 P('senal');P('credo');P('padre',{x:'Por las intenciones del día'});for(let i=1;i<=3;i++)P('ave',{c:i,of:3,x:['Por la fe','Por la esperanza','Por la caridad'][i-1]});P('gloria');
 M.forEach((y,j)=>{P('padre',{my:j});for(let i=1;i<=10;i++)P('ave',{c:i,of:10,my:j});P('gloria',{my:j});P('fatima',{my:j})});
 P('salve');P('final');P('senal');return s}
function vRosario(){const f=st(),r=f.ros;const hoy=FE_ROS_DIA[new Date().getDay()];if(!r.m||!FE_MIST[r.m]){r.m=hoy;r.i=0}const m=r.m,steps=rosSteps(m),i=Math.min(r.i||0,steps.length-1),s=steps[i],M=FE_MIST[m];
 let h='<p class="sub" style="margin:0 0 8px">Hoy toca meditar los '+FE_MIST[hoy].n.toLowerCase()+' ('+FE_MIST[hoy].dias+').</p><div class="row">'+Object.keys(FE_MIST).map(k=>'<button class="chip'+(k===m?' on':'')+'" data-a="rsel" data-m="'+k+'" aria-pressed="'+(k===m)+'">'+FE_MIST[k].n.replace('Misterios ','')+'</button>').join('')+'</div>';
 h+='<div class="bar" aria-label="Avance del rosario"><i style="width:'+Math.round((i+1)/steps.length*100)+'%"></i></div>';
 if(s.my!==undefined){const y=M.m[s.my];h+='<div class="okb"><b>'+(s.my+1)+'.º misterio · '+E(y[0])+'</b><p style="margin-top:6px">Fruto: '+E(y[1])+'.</p><p style="margin-top:6px">'+E(y[3])+'</p><div class="row" style="margin-top:8px"><button class="btn alt" data-a="pass" data-r="'+E(y[2])+'">Leer: '+E(label(y[2]))+'</button></div></div>'}
 h+='<div class="card" style="margin-top:10px;text-align:center"><div class="note">Paso '+(i+1)+' de '+steps.length+'</div><h2 style="margin:6px 0">'+E(s.n)+(s.c?' · '+s.c+' de '+s.of:'')+'</h2>'+(s.of?'<div style="display:flex;gap:6px;justify-content:center;margin:6px 0">'+Array.from({length:s.of},(_,k)=>'<span style="width:14px;height:14px;border-radius:50%;background:'+(k<s.c?'var(--acc)':'var(--line)')+'"></span>').join('')+'</div>':'')+(s.x?'<p class="note">'+E(s.x)+'</p>':'')+'<p style="text-align:left;margin-top:10px;font-size:16px">'+E(s.t)+'</p></div>';
 h+='<div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn alt" data-a="rprev"'+(i?'':' disabled')+'>Anterior</button><button class="btn" data-a="rnext"'+(i<steps.length-1?'':' disabled')+' style="flex:1;min-height:56px">Siguiente</button></div><div class="row" style="margin-top:8px"><button class="btn alt" data-a="rheart">Escuchar este paso</button><button class="btn alt" data-a="stop">Detener</button><button class="btn warm" data-a="rreset">Reiniciar</button></div>';
 h+='<p class="note">Dónde vas se guarda en este dispositivo. Meditaciones breves escritas por Sosiego; oraciones tradicionales.</p>';return h}
/* ---- Oraciones ---- */
function vOraciones(){let h='<h2 style="margin-top:6px">Oraciones</h2>';
 const base=['senal','padre','ave','gloria','credo','salve','fatima'].map(k=>[FE_ORAC[k][0],'',[FE_ORAC[k][1]]]);
 const all=FE_REZOS.map(x=>[x.n,x.d,x.t]).concat(base);
 h+=all.map(([n,d,t])=>'<details><summary>'+E(n)+'</summary>'+(d?'<p class="note">'+E(d)+'</p>':'')+t.map(p=>'<p style="white-space:pre-line">'+E(p)+'</p>').join('')+'<div class="row" style="margin-top:8px"><button class="btn alt" data-a="hear" data-t="'+E(t.join(' ').replace(/\n/g,' '))+'">Escuchar</button><button class="btn alt" data-a="stop">Detener</button></div></details>').join('');
 h+='<p class="note">Oraciones tradicionales de la Iglesia y textos breves escritos por Sosiego (marcados). Si tu parroquia usa otra versión, prevalece la de tu parroquia.</p>';return h}
/* ---- principal ---- */
window.renderFe=function(){const v=$('#v-fe');if(!v)return;const f=st();let h='<h1>Fe</h1><p class="sub">Evangelio, Biblia, rosario y oraciones para acompañar el día.</p>'+selChips(f.sub);const body=()=>{return f.sub==='misa'?vMisa():f.sub==='biblia'?vBiblia():f.sub==='rosario'?vRosario():f.sub==='oraciones'?vOraciones():vHoy()};
 const needBib=f.sub==='hoy'||f.sub==='biblia';
 v.innerHTML=h+'<div id="feBody">'+(BIB||!needBib?body():'<p class="sub">Cargando la Biblia…</p>')+'</div>';
 if(needBib&&!BIB)feLoad().then(()=>{if($('#v-fe').classList.contains('on'))$('#feBody').innerHTML=body()}).catch(()=>{$('#feBody').innerHTML='<p class="warn">No se pudo cargar el texto bíblico. Conéctate a internet una vez para guardarlo en el dispositivo.</p>'+(f.sub==='hoy'?vHoyBasic():'')})}
function vHoyBasic(){const d=dayDate(),D=(window.FE_DIAS||{})[ymd(d)];return D?'<div class="card"><b>'+E(D.t)+'</b><p>Evangelio: '+E(label(D.ev))+'</p><p style="margin-top:8px">'+E(D.ref)+'</p></div>':''}
})();
