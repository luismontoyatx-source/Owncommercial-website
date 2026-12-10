// Buyer/lease area map (Leaflet + OpenStreetMap, no API key)
(function(){
  var msg=document.getElementById("areaMapMsg"),input=document.querySelector('[name="preferred_area"]');
  if(typeof L==="undefined"||!input){if(msg)msg.textContent="Map could not load. Please refresh the page.";return;}
  var map=L.map("areaMap",{scrollWheelZoom:false}).setView([29.76,-95.37],9);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"\u00a9 OpenStreetMap"}).addTo(map);
  setTimeout(function(){map.invalidateSize()},300);
  var marker,timer,last="",areas=[];
  fetch("areas.json?"+Date.now()).then(function(r){return r.json()}).then(function(d){areas=d.areas||[]}).catch(function(){});
  var fb=document.getElementById("areaFeedback");
  function miles(a,b,c,d){var R=3959,r=Math.PI/180,x=(c-a)*r,y=(d-b)*r,
    h=Math.sin(x/2)*Math.sin(x/2)+Math.cos(a*r)*Math.cos(c*r)*Math.sin(y/2)*Math.sin(y/2);
    return 2*R*Math.asin(Math.sqrt(h));}
  function kindOf(t){t=(t||"").toLowerCase();
    if(t.indexOf("retail")>-1)return["Retail"];
    if(t.indexOf("office")>-1)return["Office"];
    if(t.indexOf("industrial")>-1||t.indexOf("warehouse")>-1)return["Flex","Industrial"];
    return null;}
  function feedback(pt,place){
    var t=document.getElementById("hf_property_type"),kinds=kindOf(t&&t.value),n=0;
    areas.forEach(function(a){
      if(a.count<3||miles(pt[0],pt[1],a.lat,a.lng)>15)return;
      Object.keys(a.types||{}).forEach(function(k){
        if(!kinds||kinds.indexOf(k)>-1)n+=a.types[k];});});
    var ai=document.getElementById("hf_area_info");
    if(ai)ai.value="AREA SEARCHED: "+place+" ("+pt[0].toFixed(4)+", "+pt[1].toFixed(4)+")"+(kinds?" | Type filter: "+kinds.join("/"):"")+" | Spaces within 15 mi per our data: ~"+n;
    fb.style.display="block";
    if(n>=3&&(kinds||!t||!t.value)){
      var txt;
      if(n>=100){txt="more than "+Math.floor(n/50)*50;}
      else{var st=n<30?5:10,lo=Math.max(3,Math.floor(n/st)*st);txt="roughly "+lo+"-"+(lo+st);}
      fb.textContent="Good news: we found "+txt+" available spaces near "+place+". Submit your request and we will send you the best matches.";
    }else{
      fb.textContent="We will search current and upcoming opportunities near "+place+" and send you matches. Submit your request below.";
    }
  }
  function update(){
    var q=input.value.trim();if(!q||q===last)return;last=q;
    msg.removeAttribute("data-en");msg.removeAttribute("data-es");msg.textContent="Searching...";
    fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q="+encodeURIComponent(q+(/tx|texas/i.test(q)?"":", TX")))
      .then(function(r){return r.json()}).then(function(d){
        if(!d.length){msg.textContent="Area not found. Try a city or ZIP code.";return;}
        var pt=[+d[0].lat,+d[0].lon];map.setView(pt,12);
        if(marker)marker.setLatLng(pt);else marker=L.marker(pt).addTo(map);
        msg.textContent=d[0].display_name;feedback(pt,q);
      }).catch(function(){msg.textContent="Map lookup unavailable right now. You can still submit the form."});
  }
  input.addEventListener("input",function(){clearTimeout(timer);timer=setTimeout(update,1000)});
  input.addEventListener("blur",update);
})();
