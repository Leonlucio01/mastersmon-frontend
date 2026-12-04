/* MastersMon global audio V9.1. One ambient player per document. */
(()=>{'use strict';if(window.MastersMonMusic)return;
const PREF='mm_global_music_v91',POS='mm_global_music_position_v91',SESSION='mm_global_music_session_v91';
const get=(store,k,f)=>{try{return JSON.parse(store.getItem(k))??f}catch{return f}};
const put=(store,k,v)=>{try{store.setItem(k,JSON.stringify(v))}catch{}};
const del=(store,k)=>{try{store.removeItem(k)}catch{}};
const token=()=>{try{return typeof getAccessToken==='function'?getAccessToken():sessionStorage.getItem('access_token')||localStorage.getItem('access_token')||''}catch{return ''}};
const auth=()=>Boolean(token());
const sessionId=()=>{const t=token();let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return (h>>>0).toString(16)};
const page=location.pathname.split('/').pop().toLowerCase();
const publicPage=['visitor.html','index.html','login.html',''].includes(page);
const mapPage=page==='maps.html';
const tracks={default:['lobby-starlight.ogg','Starlight Lobby'],halloween:['lobby-halloween.ogg','Halloween Carnival'],christmas:['lobby-christmas.ogg','Winter Adventure']};
const season=()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Lima',month:'numeric',day:'numeric'}).formatToParts(new Date());const n=Number(p.find(x=>x.type==='month').value)*100+Number(p.find(x=>x.type==='day').value);return n>=1001&&n<=1115?'halloween':n>=1116||n<=115?'christmas':'default'};
const clamp=v=>Number.isFinite(Number(v))?Math.max(0,Math.min(100,Number(v))):80;
let audio=null,prefs={enabled:true,volume:80},track=tracks[season()],toggle,slider,title,blocked=false,pending=false,stopped=false;
function reset(){stopped=true;del(sessionStorage,SESSION);del(sessionStorage,POS);del(sessionStorage,PREF);if(audio)audio.pause();}
function initPrefs(){if(get(sessionStorage,SESSION,null)!==sessionId()){prefs={enabled:true,volume:80};put(sessionStorage,SESSION,sessionId());del(sessionStorage,POS);save()}else{const p=get(sessionStorage,PREF,get(localStorage,PREF,{}));prefs={enabled:p.enabled!==false,volume:clamp(p.volume??80)}}}
function save(){put(sessionStorage,PREF,prefs);put(localStorage,PREF,prefs)}
function checkpoint(){if(!stopped&&auth()&&audio&&Number.isFinite(audio.currentTime))put(sessionStorage,POS,{file:track[0],time:audio.currentTime})}
function render(){if(!toggle)return;const es=document.documentElement.lang==='es';toggle.textContent=audio&&!audio.paused?'Ⅱ':'▶';toggle.title=audio&&!audio.paused?(es?'Pausar música':'Pause music'):blocked?(es?'Pulsa para activar música':'Click to enable music'):(es?'Reproducir música':'Play music');toggle.setAttribute('aria-label',toggle.title);slider.value=String(prefs.volume);title.textContent=track[1];}
async function play(){if(!audio||!prefs.enabled||stopped||pending||!auth())return;pending=true;try{await audio.play();blocked=false}catch{blocked=true}finally{pending=false;render()}}
function unlock(e){if(stopped)return;if(e.target?.closest?.('#musicToggle,#musicVolume,.mm-global-audio'))return;if(e.type==='keydown'&&(e.key==='Tab'||e.key==='Escape'||e.ctrlKey||e.altKey||e.metaKey))return;if(audio?.paused&&prefs.enabled)void play()}
function bindUI(){toggle=document.getElementById('musicToggle');slider=document.getElementById('musicVolume');title=document.getElementById('musicTitle');if(!toggle||!slider||!title){const dock=document.createElement('section');dock.className='mm-global-audio';dock.setAttribute('aria-label','Music');dock.innerHTML='<button type="button" aria-label="Music">▶</button><span></span><input type="range" min="0" max="100" value="80" aria-label="Music volume">';document.body.append(dock);toggle=dock.querySelector('button');slider=dock.querySelector('input');title=dock.querySelector('span')}
 toggle.onclick=()=>{if(!audio.paused||pending){prefs.enabled=false;audio.pause();checkpoint();save();render()}else{prefs.enabled=true;save();void play()}};
 slider.oninput=()=>{prefs.volume=clamp(slider.value);audio.volume=prefs.volume/100;save();render()};render()}
function start(){if(publicPage||mapPage)return;if(!auth()){reset();return}initPrefs();
 if(document.querySelector('script[src*="lobby-music.js"]'))return;audio=new Audio('assets/audio/'+track[0]);audio.loop=true;audio.preload='auto';audio.volume=prefs.volume/100;const pos=get(sessionStorage,POS,{});if(pos.file===track[0]&&Number.isFinite(pos.time)&&pos.time>=0)audio.addEventListener('loadedmetadata',()=>{try{audio.currentTime=Number.isFinite(audio.duration)&&audio.duration>0?pos.time%audio.duration:pos.time}catch{}},{once:true});
 audio.addEventListener('play',()=>{if(!prefs.enabled||stopped)audio.pause();render()});audio.addEventListener('pause',render);audio.addEventListener('timeupdate',checkpoint);bindUI();document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);window.addEventListener('pagehide',()=>{checkpoint();audio.pause()});window.addEventListener('pageshow',e=>{if(e.persisted){if(!auth()){reset();return}initPrefs();audio.volume=prefs.volume/100;if(prefs.enabled)void play();else audio.pause();render()}});void play();}
window.MastersMonMusic={stop:reset};
window.addEventListener('pagehide',()=>{if(!auth())reset()});
// Authentication can change without a full navigation.
const monitor=()=>{if(!auth()&&!stopped)reset()};window.addEventListener('storage',monitor);document.addEventListener('visibilitychange',monitor);document.addEventListener('usuarioSesionActualizada',monitor);setInterval(monitor,1000);
if(publicPage||mapPage)return;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
