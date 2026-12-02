/* MastersMon V4.2 - Localized types and regional UI parity (no gameplay mutations). */
(()=>{'use strict';
const entries=[
 ['normal','Normal','Normal'],['fire','Fuego','Fire'],['water','Agua','Water'],['grass','Planta','Grass'],
 ['electric','Eléctrico','Electric'],['psychic','Psíquico','Psychic'],['fighting','Lucha','Fighting'],
 ['rock','Roca','Rock'],['ground','Tierra','Ground'],['flying','Volador','Flying'],
 ['bug','Bicho','Bug'],['ghost','Fantasma','Ghost'],['dragon','Dragón','Dragon'],
 ['ice','Hielo','Ice'],['dark','Siniestro','Dark'],['steel','Acero','Steel'],
 ['fairy','Hada','Fairy'],['poison','Veneno','Poison']
];
const fold=s=>String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const lookup=new Map();for(const [key,es,en] of entries){for(const v of [key,es,en])lookup.set(fold(v),{key,es,en});}
const lang=()=>localStorage.getItem('mastersmon_lang')==='en'?'en':'es';
const label=raw=>{const match=lookup.get(fold(raw));return match?match[lang()]:null};
function translateParts(value){
 const str=String(value||'');
 const bits=str.split(/(\s*[\/|,·]\s*)/);
 let count=0;
 const result=bits.map((bit,i)=>i%2===0?(label(bit)?(count++,label(bit)):bit):bit).join('');
 return count>0&&bits.filter((_,i)=>i%2===0).every(x=>!x.trim()||label(x))?result:null;
}
function translateText(node){
 const source=node.nodeValue;
 if(!source||!source.trim())return;
 const exact=translateParts(source);
 if(exact!==null){if(exact!==source)node.nodeValue=exact;return;}
 const m=source.match(/^(\s*)([\p{L}áéíóúüñÁÉÍÓÚÜÑ-]+)(\s*[·:-]\s*(?:Potencia|Power|Poder|Tipo|Type)\b[\s\S]*)$/u);
 if(m){const t=label(m[2]);if(t){const updated=m[1]+t+m[3];if(updated!==source)node.nodeValue=updated;}}
}
let scheduled=false;
const roots=['typeButtons','pokemonGrid','pokemonDetail','recentList'];
function update(){
 const filter=document.getElementById('typeButtons');
 if(filter){
  const order=['normal','fire','water','grass','electric','psychic','fighting','rock','ground','flying','bug','ghost','dragon','ice','dark','steel','fairy','poison'];
  filter.querySelectorAll('button.type-control').forEach((btn,i)=>{
   const entry=entries.find(e=>e[0]===order[i]);
   if(entry){const name=entry[lang()];if(btn.title!==name)btn.title=name;}
  });
 }
 for(const id of roots){const root=document.getElementById(id);if(!root)continue;
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let node;while((node=walk.nextNode()))translateText(node);
 }
}

// Strictly the two approved Alola forms. No inference from a non-null forma_id.
const regional={
 'vulpix':{species:'0037',form:10205},
 'ninetales':{species:'0038',form:10206}
};
function alolaSpecies(el){
 const text=String(el?.textContent||'');
 const match=text.match(/\b(vulpix|ninetales)\s*(?:\(alola\)|de alola)/i);
 return match?regional[match[1].toLowerCase()]?.species||'':'';
}
function regionalSprite(species,shiny){
 return `img/pokemon-png/sprites_${shiny?'shiny':'normal'}/${species}_a${shiny?'_s':''}.png`;
}
function setRegionalImage(img,species,shiny){
 if(!img||!species)return;
 const path=regionalSprite(species,shiny);
 // Never use Kanto official-artwork fallback for a regional sprite.
 img.removeAttribute('data-fallback');img.onerror=null;
 if(img.getAttribute('src')!==path)img.setAttribute('src',path);
}
function fixAlolaRegionalVisuals(){
 const localLang=lang();
 function fix(el,isShiny){
  if(!el)return;
  const species=alolaSpecies(el);
  if(!species)return;
  el.querySelectorAll('img').forEach(img=>{
    if(img.matches('.card-sprite, .detail-sprite, .recent-item img'))setRegionalImage(img,species,isShiny);
  });
  el.querySelectorAll('.chip').forEach(chip=>{
    if(/^(?:fire|fuego)$/i.test(chip.textContent.trim()))chip.remove();
  });
  el.querySelectorAll('.collection-info strong').forEach(node=>{
    const clean=node.textContent.trim();
    if(species==='0037'&&/^(?:ice|hielo)\s*[\/|]\s*(?:fire|fuego)$/i.test(clean))node.textContent=localLang==='es'?'Hielo':'Ice';
    if(species==='0038'&&/^(?:ice|hielo)\s*[\/|]\s*(?:fairy|hada)(?:\s*[\/|]\s*(?:fire|fuego))?$/i.test(clean))node.textContent=localLang==='es'?'Hielo / Hada':'Ice / Fairy';
  });
  if(el.matches('.poke-card'))el.style.setProperty('--type-secondary','#60c6f9');
 }
 document.querySelectorAll('#pokemonGrid .poke-card').forEach(el=>fix(el,!!el.classList.contains('shiny')));
 const detail=document.getElementById('pokemonDetail');
 const detailHero=detail?.querySelector('.detail-hero');
 const detailSpecies=alolaSpecies(detailHero);
 if(detailSpecies)fix(detail,!!detailHero.querySelector('.shiny-label'));

 document.querySelectorAll('#recentList .recent-item').forEach(el=>fix(el,!!el.classList.contains('recent-shiny')));

 // Final Alola form: the generic evolution service intentionally rejects forms.
 // Keep its backend protection; just display the correct final-stage explanation.
 if(detailSpecies==='0038'){
  const status=detail.querySelector('#evoStatus');
  if(status&&/formas alternativas aún no está habilitada|evolution of alternative forms|alternative forms.*not.*enabled/i.test(status.textContent||'')){
   const message=localLang==='en'?'Ninetales (Alola) has reached its final evolution.':'Ninetales (Alola) ha alcanzado su evolución final.';
   if(status.textContent!==message)status.textContent=message;
  }
 }

 // The regular national evolution chain is not valid for a regional Vulpix.
 // Show only the documented regional path; item eligibility remains server-owned.
 if(detailSpecies==='0037'){
  const chain=detail.querySelector('#evoChain');
  if(chain&&chain.querySelector('.chain-steps')&&!chain.querySelector('[data-alola-v42-chain]')){
   const shiny=!!detailHero.querySelector('.shiny-label');
   const path1=regionalSprite('0037',shiny),path2=regionalSprite('0038',shiny);
   const node=document.createElement('div');node.className='chain-steps';node.setAttribute('data-alola-v42-chain','');
   node.innerHTML=`<div class="chain-step current"><img src="${path1}" alt="Vulpix (Alola)"><strong>Vulpix (Alola)</strong><small>${localLang==='en'?'Current':'Actual'}</small></div><span class="chain-arrow" aria-hidden="true">➜</span><div class="chain-step"><img src="${path2}" alt="Ninetales (Alola)"><strong>Ninetales (Alola)</strong><small>Ice Stone</small></div>`;
   chain.replaceChildren(node);
  }
 }

 // V4.2: both images in BOTH modal states, using form identity from the labels.
 // Do not depend on selected detail: the successful evolution has already reselected Ninetales.
 const dialog=document.getElementById('collectionEvoDialog');
 if(dialog&&!dialog.hidden){
  const pair=dialog.querySelector('.evo-modal-pair, .evo-success-pair');
  if(pair){
   const cards=[...pair.children].filter(x=>x.querySelector?.('img'));
   for(const card of cards){
    const species=alolaSpecies(card.querySelector('strong'));
    if(!species)continue;
    const shiny=!!dialog.querySelector('.evo-shiny-tag') ||
      /shiny/i.test(dialog.querySelector('#collectionEvoContent > p')?.textContent||'') ||
      !!detailHero?.querySelector('.shiny-label');
    setRegionalImage(card.querySelector('img'),species,shiny);
   }
  }
  // Fresh server inspection is authoritative. Refresh an outdated inventory label
  // when confirmation shows a different count for the same Vulpix Alola.
  if(detailSpecies==='0037'&&pair?.classList.contains('evo-modal-pair')){
   const req=dialog.querySelector('.evo-modal-requirement');
   const status=detail?.querySelector('#evoStatus');
   const fresh=(req?.textContent||'').match(/(?:Disponible|Owned)\s*:\s*(\d+)/i);
   if(status&&fresh&&/Ice Stone/i.test(status.textContent||'')){
    const old=status.textContent;
    const updated=old.replace(/(Disponibles|Available)\s*:\s*\d+/i,(_,word)=>`${word}: ${fresh[1]}`);
    if(updated!==old)status.textContent=updated;
   }
  }
 }
}
function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;update();fixAlolaRegionalVisuals()});}
function init(){
 if(!document.getElementById('mm-type-label-fix')){
  const style=document.createElement('style');style.id='mm-type-label-fix';
  style.textContent='#typeButtons .type-control .mm-visible-type-label{display:block!important;visibility:visible!important;opacity:1!important;color:#d4e9f8!important;font-size:9px!important;line-height:1.15!important;min-height:10px!important;text-align:center!important;white-space:normal!important;overflow-wrap:normal!important}';
  document.head.appendChild(style);
 }
 for(const id of roots){const root=document.getElementById(id);if(!root)continue;
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true,characterData:true});
 }
 new MutationObserver(mutations=>{
   if(mutations.some(m=>{
      const el=m.target;
      return el?.closest?.('#collectionEvoDialog') ||
        [...m.addedNodes].some(node=>node.nodeType===1&&(
          node.id==='collectionEvoDialog'||node.querySelector?.('#collectionEvoDialog')));
   }))schedule();
 }).observe(document.body,{childList:true,subtree:true});
 document.querySelectorAll('#langEs,#langEn,.masters-header [data-lang]').forEach(btn=>btn.addEventListener('click',schedule));
 window.addEventListener('pageshow',schedule);
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
