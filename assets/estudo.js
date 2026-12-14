// Monta uma página de revisão a partir do objeto global P (definido em cada página).
// Marcas dentro do texto: {F} = etiqueta "fora da aula"; {D} = etiqueta "conferir".
(function(){
const F='<span class="chip">fora da aula</span>';
const D='<span class="doubt">conferir</span>';
const m=s=>String(s).replace(/\{F\}/g,F).replace(/\{D\}/g,D);
const li=x=>{
  if(Array.isArray(x))return `<li><b>${m(x[0])}</b> <span class="why">${m(x[1])}</span></li>`;
  if(x&&typeof x==='object')return `<li>${m(x.t)}<ul>${x.sub.map(li).join('')}</ul></li>`;
  return `<li>${m(x)}</li>`;
};
const col=c=>`<div><h5>${m(c.h)}</h5><ul class="pts">${c.items.map(li).join('')}</ul></div>`;
const more=list=>list&&list.length?`<details class="more"><summary>Entender melhor ${F}</summary>${list.map(x=>`<p><b>${m(x[0])}</b>${m(x[1])}</p>`).join('')}</details>`:'';
const period=p=>`<article class="period"${p.id?` id="${p.id}"`:''}>${p.when?`<span class="when">${m(p.when)}</span>`:''}${p.t?`<h3>${m(p.t)}</h3>`:''}
  ${p.html?`<div class="md">${p.html}</div>`:''}
  ${p.cols?`<div class="cols${p.cols.length===1?' one':p.cols.length===3?' three':''}">${p.cols.map(col).join('')}</div>`:''}
  ${p.quotes?`<div class="quotes">${p.quotes.map(q=>`<blockquote>${m(q[0])}${q[1]?`<cite>${m(q[1])}</cite>`:''}</blockquote>`).join('')}</div>`:''}
  ${p.qa?`<div class="qa">${p.qa.map(q=>`<details><summary>${m(q[0])}</summary><p>${m(q[1])}</p></details>`).join('')}</div>`:''}
  ${p.extra?`<div class="callout">${m(p.extra)}</div>`:''}
  ${more(p.mais)}
 </article>`;
const links=l=>`<div class="links">${l.map(x=>`<a href="${x[2]}"><b>${m(x[0])}</b><span>${m(x[1])}</span></a>`).join('')}</div>`;

document.title=P.title;
const nav=[];
let h=`<header class="band hero"><div class="wrap"><div>
  <p class="meta" style="margin:0 0 10px"><a href="${P.home||'../../'}">← Meus estudos</a> · ${m(P.area)}</p>
  <h1>${m(P.h1)}</h1><p>${m(P.intro)}</p>${P.meta?`<p class="meta">${m(P.meta)}</p>`:''}
  ${P.prog?`<div class="prog">${P.prog.map(x=>`<span>${m(x)}</span>`).join('')}</div>`:''}
 </div><div class="big" aria-hidden="true">${P.big||''}</div></div></header>`;
let body='';
if(P.map){
  nav.push(['mapa',P.map.nav||'Mapa mental']);
  body+=`<section class="band map" id="mapa"><div class="wrap"><h2>${m(P.map.title)}</h2><p class="key">${m(P.map.key)}</p>
   <div class="steps">${P.map.steps.map((s,i)=>{const inner=`<div class="num">${i+1}</div>${s[0]?`<div class="era">${m(s[0])}</div>`:''}<h4>${m(s[1])}</h4><p class="q">${m(s[2])}</p>`;return `<div class="step"><div class="box"><div class="tx">${s[3]?`<a href="${s[3]}">${inner}</a>`:inner}</div></div></div>`}).join('')}</div>
   ${P.map.turns?`<div class="turns">${P.map.turns.map(t=>`<div>${m(t)}</div>`).join('')}</div>`:''}</div></section>`;
}
for(const md of P.mods){
  nav.push([md.id,md.nav||md.t]);
  body+=`<section class="band mod" id="${md.id}"><div class="wrap">
   <div class="modhead">${md.n?`<span class="n">${m(md.n)}</span>`:''}<h2>${m(md.t)}</h2></div>${md.lead?`<p class="lead">${m(md.lead)}</p>`:''}
   ${(md.periods||[]).map(period).join('')}${md.links?links(md.links):''}</div></section>`;
}
if(P.doubts&&P.doubts.length){
  nav.push(['duvidas','Conferir']);
  body+=`<section class="band mod" id="duvidas"><div class="wrap"><h2>Para conferir</h2><p class="lead">Pontos marcados com ${D} ao longo da página.</p><ul class="pts doubts">${P.doubts.map(li).join('')}</ul></div></section>`;
}
body+=`<footer class="band mod"><div class="wrap"><p>${m(P.foot||'')}</p></div></footer>`;
const navh=`<nav class="scroll" aria-label="Seções"><a class="home" href="${P.home||'../../'}">⌂ Início</a>${nav.map(n=>`<a href="#${n[0]}">${m(n[1])}</a>`).join('')}</nav>`;
document.body.insertAdjacentHTML('afterbegin',h+navh+'<main>'+body+'</main>');
})();
