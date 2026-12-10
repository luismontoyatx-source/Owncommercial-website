function setLanguage(lang){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-en]").forEach(el=>{el.textContent=el.dataset[lang]});
  document.getElementById("btn-en").classList.toggle("active",lang==="en");
  document.getElementById("btn-es").classList.toggle("active",lang==="es");
}
document.getElementById("year").textContent=new Date().getFullYear();
setLanguage("en");

(function(){
  const grid=document.getElementById("listings"),bar=document.getElementById("filters"),empty=document.getElementById("empty");
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeUrl=u=>/^(https?:\/\/|[\w\-\/.%]+$)/.test(u||"")?u:"";
  let all=[],filter="All";

  function card(l){
    const img=safeUrl(l.image);
    const maps="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(l.address||"");
    const subj=encodeURIComponent("Inquiry: "+(l.title||l.address||"listing"));
    const bits=[l.type,l.size,l.address].filter(Boolean).map(esc).join(" · ");
    return `<article class="lst-card">
      <div class="lst-img" ${img?`style="background-image:url('${esc(img)}')"`:""}>${l.status?`<span class="lst-tag">${esc(l.status)}</span>`:""}</div>
      <div class="lst-body">
        <h3>${esc(l.title||l.address)}</h3>
        ${l.price?`<div class="lst-price">${esc(l.price)}</div>`:""}
        <div class="lst-meta">${bits}</div>
        ${l.description?`<div class="lst-desc">${esc(l.description)}</div>`:""}
        <div class="lst-actions">
          <a href="mailto:Luis.montoya@expcommercial.com?subject=${subj}">Inquire</a>
          <a class="alt" href="tel:7134312622">Call</a>
          ${safeUrl(l.flyer)?`<a class="alt" href="${esc(safeUrl(l.flyer))}" target="_blank" rel="noopener">Flyer (PDF)</a>`:""}
          ${l.address?`<a class="alt" href="${maps}" target="_blank" rel="noopener">Map</a>`:""}
        </div>
      </div></article>`;
  }
  function render(){
    const items=all.filter(l=>filter==="All"||l.type===filter);
    grid.innerHTML=items.map(card).join("");
    empty.style.display=all.length?"none":"block";
    bar.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.f===filter));
  }
  fetch("listings.json?"+Date.now()).then(r=>r.json()).then(d=>{
    all=(d.listings||d||[]).filter(l=>!l.hidden);
    const types=[...new Set(all.map(l=>l.type).filter(Boolean))];
    if(types.length>1){bar.innerHTML=["All",...types].map(t=>`<button data-f="${esc(t)}">${esc(t)}</button>`).join("");
      bar.onclick=e=>{if(e.target.dataset.f){filter=e.target.dataset.f;render();}};}
    render();
  }).catch(()=>{all=[];render();});
})();
