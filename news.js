function setLanguage(lang){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-en]").forEach(el=>{el.textContent=el.dataset[lang]});
  document.getElementById("btn-en").classList.toggle("active",lang==="en");
  document.getElementById("btn-es").classList.toggle("active",lang==="es");
}
document.getElementById("year").textContent=new Date().getFullYear();
setLanguage("en");
(function(){
  const list=document.getElementById("nwList"),note=document.getElementById("nwNote"),bar=document.getElementById("nwBar");
  const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safe=u=>/^https?:\/\//i.test(u)?u:"#";
  let items=[],filter="commercial";
  function ago(iso){
    const m=Math.max(0,Math.round((Date.now()-new Date(iso))/60000));
    if(m<60)return m<=1?"Just now":m+" min ago";
    const h=Math.round(m/60);if(h<24)return h+" hr ago";
    const d=Math.round(h/24);return d<=1?"Yesterday":d<7?d+" days ago":new Date(iso).toLocaleDateString("en-US",{month:"short",day:"numeric"});
  }
  function render(){
    const rows=items.filter(i=>filter==="all"||i.cat===filter).slice(0,30);
    if(!rows.length){list.innerHTML='<p class="fine">No headlines available right now. Please check back soon.</p>';return;}
    list.innerHTML=rows.map(i=>`<a class="nw-item" href="${esc(safe(i.link))}" target="_blank" rel="noopener noreferrer">
      <div class="nw-meta"><span class="nw-tag">${i.cat==="commercial"?"Commercial":"General"}</span><span>${esc(i.source)}</span><span>${esc(ago(i.date))}</span></div>
      <h3>${esc(i.title)}</h3>${i.snippet?`<p>${esc(i.snippet)}</p>`:""}</a>`).join("");
  }
  bar.addEventListener("click",e=>{const f=e.target.dataset&&e.target.dataset.f;if(!f)return;filter=f;
    bar.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.f===f));render();});
  function load(){
    fetch("/api/news").then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(d=>{
      items=d.items||[];render();
      note.textContent=items.length?"Updated "+new Date(d.updated).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+". Refreshes automatically. Sources: Commercial Observer, CRE Daily, GlobeSt, Connect CRE, The Real Deal, HousingWire, Inman.":"";
    }).catch(()=>{if(!items.length)list.innerHTML='<p class="fine">The news feed is unavailable right now. Please check back soon.</p>';});
  }
  load();setInterval(load,300000);
})();
