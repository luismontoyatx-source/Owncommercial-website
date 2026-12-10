(function(){
  var box=document.getElementById("homeNews");if(!box)return;
  var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};
  function ago(iso){var m=Math.max(0,Math.round((Date.now()-new Date(iso))/60000));if(m<60)return m<=1?"Just now":m+" min ago";var h=Math.round(m/60);if(h<24)return h+" hr ago";var d=Math.round(h/24);return d<=1?"Yesterday":d+" days ago";}
  function load(){
    fetch("/api/news").then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(d){
      var rows=(d.items||[]).filter(function(i){return i.cat==="commercial"}).slice(0,4);
      if(!rows.length){box.innerHTML='<span class="fine">Headlines unavailable right now.</span>';return;}
      box.innerHTML=rows.map(function(i){return '<a href="'+esc(/^https?:\/\//i.test(i.link)?i.link:"#")+'" target="_blank" rel="noopener noreferrer" style="color:#e5e7eb;text-decoration:none;padding:12px 0;border-top:1px solid #263244;display:flex;gap:14px;align-items:center"><div style="width:96px;height:64px;flex:none;border-radius:12px;overflow:hidden;background:linear-gradient(135deg,#0f1f3d,#1d4ed8)">'+(i.image?'<img src="'+esc(i.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" style="width:100%;height:100%;object-fit:cover;display:block">':'')+'</div><div><div style="font-size:12px;color:#a7b0c0;font-weight:800;text-transform:uppercase;letter-spacing:.06em">'+esc(i.source)+' &middot; '+esc(ago(i.date))+'</div><div style="font-weight:800;margin-top:2px">'+esc(i.title)+'</div></div></a>';}).join("");
    }).catch(function(){box.innerHTML='<span class="fine">Headlines unavailable right now.</span>';});
  }
  load();setInterval(load,300000);
})();
