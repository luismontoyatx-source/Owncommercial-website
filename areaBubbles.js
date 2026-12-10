(function(){
  var el=document.getElementById("availMap"),note=document.getElementById("availNote");
  if(!el)return;
  if(typeof L==="undefined"){note.textContent="Map could not load. Please refresh the page.";return;}
  var map=L.map("availMap",{scrollWheelZoom:false}).setView([29.80,-95.65],10);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(map);
  setTimeout(function(){map.invalidateSize()},300);
  fetch("areas.json?"+Date.now()).then(function(r){return r.json()}).then(function(d){
    var pts=[];
    (d.areas||[]).filter(function(a){return a.count>=3}).forEach(function(a){
      var c=L.circle([a.lat,a.lng],{radius:3500,color:"#3b82f6",weight:2,fillColor:"#3b82f6",fillOpacity:.25}).addTo(map);
      var parts=Object.keys(a.types||{}).map(function(k){return k.toLowerCase()+" ("+a.types[k]+")"}).join(", ");
      c.bindPopup("<strong>"+a.name.replace(/\s*\(\d{5}\)/,"")+"</strong><br>"+a.count+" spaces available<br>"+parts+
        '<br><a href="index.html#intake" style="font-weight:700">Request details</a>');
      pts.push([a.lat,a.lng]);
    });
    if(pts.length>1)map.fitBounds(pts,{padding:[60,60]});
    note.textContent=pts.length?("Availability by area, updated "+(d.updated||"")+". Exact locations are shared on request."):"Check back soon for area availability.";
  }).catch(function(){note.textContent="";});
})();
