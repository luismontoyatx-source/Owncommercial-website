const HUBSPOT_PORTAL_ID="243150086";
const HUBSPOT_FORM_ID="b96255f0-f5d9-4d6b-89da-855d32642640";
const HUBSPOT_ENDPOINT=`https://api.hsforms.com/submissions/v3/integration/submit/${HUBSPOT_PORTAL_ID}/${HUBSPOT_FORM_ID}`;

function setLanguage(lang){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-en]").forEach(el=>{el.textContent=el.dataset[lang]});
  document.getElementById("btn-en").classList.toggle("active",lang==="en");
  document.getElementById("btn-es").classList.toggle("active",lang==="es");
}
document.getElementById("year").textContent=new Date().getFullYear();
setLanguage("en");

document.getElementById("sellForm").addEventListener("submit",async function(e){
  e.preventDefault();
  const form=e.target, status=document.getElementById("sellStatus");
  const btn=form.querySelector('button[type="submit"]');
  const d=new FormData(form);
  const g=n=>(d.get(n)||"").toString().trim();
  const es=document.documentElement.lang==="es";

  btn.disabled=true;
  status.className="status-message";
  status.style.display="block";
  status.textContent=es?"Enviando...":"Submitting...";

  // Extra seller details have no HubSpot property, so they ride in additional_notes.
  const notes=[
    "SELLER INQUIRY",
    g("street_address")&&"Address: "+g("street_address"),
    g("size")&&"Size: "+g("size"),
    g("occupancy")&&"Occupancy: "+g("occupancy"),
    g("budget")&&"Asking price range: "+g("budget"),
    g("owner_notes")&&"Notes: "+g("owner_notes")
  ].filter(Boolean).join("\n");

  const values={
    firstname:g("firstname"),lastname:g("lastname"),email:g("email"),
    mobilephone:g("mobilephone"),company:g("company"),
    property_goal:"Sell Commercial Property",
    property_type:g("property_type"),
    preferred_area:g("preferred_area"),
    timeline:g("timeline"),
    budget:g("budget"),
    additional_notes:notes
  };
  const payload={
    fields:Object.entries(values).filter(([,v])=>v!=="").map(([name,value])=>({name,value})),
    context:{pageUri:window.location.href,pageName:document.title}
  };

  try{
    const r=await fetch(HUBSPOT_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    console.log("HubSpot response:",r.status,await r.text());
    if(!r.ok) throw new Error("HubSpot rejected submission");
    if(window.gtag) gtag('event','generate_lead',{form:'seller'});
    form.reset();
    status.className="status-message success";
    status.textContent=es?"Gracias. Luis lo contactará pronto.":"Thank you. Luis will contact you soon.";
  }catch(err){
    console.error(err);
    status.className="status-message error";
    status.textContent=es?"Hubo un problema. Por favor llame al 713-431-2622.":"There was a problem submitting. Please call 713-431-2622.";
  }finally{btn.disabled=false;}
});

// Map preview (Leaflet + OpenStreetMap / Esri satellite, no API key)
(function(){
  if(typeof L==="undefined"){document.getElementById("mapMsg").textContent="Map could not load. Please refresh the page.";return;}
  const f=document.getElementById("sellForm");
  const wrap=document.getElementById("mapWrap"), msg=document.getElementById("mapMsg");
  let sat=false,timer,last="",marker;
  const map=L.map("map").setView([29.76,-95.37],10);
  const street=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"});
  const aerial=L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",{maxZoom:19,attribution:"Imagery © Esri"});
  street.addTo(map);
  setTimeout(()=>map.invalidateSize(),300);
  async function update(){
    const q=[f.street_address.value,f.preferred_area.value].map(v=>v.trim()).filter(Boolean).join(", ");
    map.invalidateSize();
    if(!q)return;
    if(q!==last){
      last=q;msg.textContent="Searching...";
      try{
        const r=await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q="+encodeURIComponent(q));
        const d=await r.json();
        if(!d.length){msg.textContent="Address not found yet. Add the city or check the spelling.";return;}
        const pt=[+d[0].lat,+d[0].lon];
        map.setView(pt,d[0].type==="city"||d[0].addresstype==="city"?12:17);
        if(marker)marker.setLatLng(pt);else marker=L.marker(pt).addTo(map);
        msg.textContent=d[0].display_name;
      }catch(e){msg.textContent="Map lookup unavailable right now. You can still submit the form.";}
    }
  }
  function later(){clearTimeout(timer);timer=setTimeout(update,1000);}
  f.street_address.addEventListener("input",later);
  f.preferred_area.addEventListener("input",later);
  document.getElementById("mapShow").addEventListener("click",()=>{last="";update();});
  document.getElementById("mapToggle").addEventListener("click",()=>{
    sat=!sat;
    if(sat){map.removeLayer(street);aerial.addTo(map);}else{map.removeLayer(aerial);street.addTo(map);}
  });
})();
