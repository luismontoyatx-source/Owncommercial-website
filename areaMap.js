// Buyer/lease area map (Leaflet + OpenStreetMap, no API key)
(function(){
  var msg=document.getElementById("areaMapMsg"),input=document.querySelector('[name="preferred_area"]');
  if(typeof L==="undefined"||!input){if(msg)msg.textContent="Map could not load. Please refresh the page.";return;}
  var map=L.map("areaMap",{scrollWheelZoom:false}).setView([29.76,-95.37],9);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"\u00a9 OpenStreetMap"}).addTo(map);
  setTimeout(function(){map.invalidateSize()},300);
  var marker,timer,last="";
  function update(){
    var q=input.value.trim();if(!q||q===last)return;last=q;
    msg.removeAttribute("data-en");msg.removeAttribute("data-es");msg.textContent="Searching...";
    fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q="+encodeURIComponent(q+(/tx|texas/i.test(q)?"":", TX")))
      .then(function(r){return r.json()}).then(function(d){
        if(!d.length){msg.textContent="Area not found. Try a city or ZIP code.";return;}
        var pt=[+d[0].lat,+d[0].lon];map.setView(pt,12);
        if(marker)marker.setLatLng(pt);else marker=L.marker(pt).addTo(map);
        msg.textContent=d[0].display_name;
      }).catch(function(){msg.textContent="Map lookup unavailable right now. You can still submit the form."});
  }
  input.addEventListener("input",function(){clearTimeout(timer);timer=setTimeout(update,1000)});
  input.addEventListener("blur",update);
})();
