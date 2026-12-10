(function(){
  var el=document.getElementById("availMap"),note=document.getElementById("availNote");
  if(!el)return;
  if(typeof L==="undefined"){note.textContent="Map could not load. Please refresh the page.";return;}
  var map=L.map("availMap",{scrollWheelZoom:false}).setView([29.80,-95.45],9);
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
    
    var tb=document.getElementById("availTable");
    if(tb){var rows=(d.areas||[]).filter(function(a){return a.count>=3}).sort(function(a,b){return b.count-a.count});
      tb.innerHTML='<table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr style="text-align:left;color:#93c5fd"><th style="padding:8px">Area</th><th style="padding:8px">Spaces available</th><th style="padding:8px">Retail</th><th style="padding:8px">Flex / Industrial</th><th style="padding:8px">Office / Other</th></tr></thead><tbody>'+
      rows.map(function(a){var t=a.types||{},r=t.Retail||0,f=(t.Flex||0)+(t.Industrial||0),o=a.count-r-f;
        return '<tr style="border-top:1px solid #263244"><td style="padding:8px;font-weight:700">'+a.name+'</td><td style="padding:8px">'+a.count+'</td><td style="padding:8px">'+r+'</td><td style="padding:8px">'+f+'</td><td style="padding:8px">'+o+'</td></tr>';}).join("")+'</tbody></table>';}
    note.textContent=pts.length?("Availability by area, updated "+(d.updated||"")+". Zoom out to see Dallas, Austin and San Antonio. Exact locations are shared on request."):"Check back soon for area availability.";
  }).catch(function(){note.textContent="";});
})();
