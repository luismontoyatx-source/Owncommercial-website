(function(){
"use strict";
/* Secure upload uses a HubSpot form with a file upload field (files are stored privately in HubSpot).
   Set formId (and region if HubSpot gave you one other than na1) once the form exists. */
var HS_UPLOAD={portalId:"243150086",formId:"",region:"na1"};
var HS="https://api.hsforms.com/submissions/v3/integration/submit/243150086/b96255f0-f5d9-4d6b-89da-855d32642640";
var $=function(id){return document.getElementById(id);};

document.querySelectorAll(".tabbtn").forEach(function(b){
  b.addEventListener("click",function(){
    document.querySelectorAll(".tabbtn").forEach(function(x){x.classList.toggle("on",x===b);});
    document.querySelectorAll(".tab").forEach(function(t){t.hidden=t.id!=="tab-"+b.dataset.tab;});
    var sel=$("lf6");sel.selectedIndex={buyer:0,tenant:1,owner:2}[b.dataset.tab];
  });
});

function showUpload(){
  if(HS_UPLOAD.formId){
    var s=document.createElement("script");s.src="https://js.hsforms.net/forms/embed/v2.js";s.charset="utf-8";
    s.onload=function(){window.hbspt&&hbspt.forms.create({region:HS_UPLOAD.region,portalId:HS_UPLOAD.portalId,formId:HS_UPLOAD.formId,target:"#hsUpload"});};
    document.body.appendChild(s);
  }else $("uploadFallback").hidden=false;
}
showUpload();

$("leadForm").addEventListener("submit",async function(e){
  e.preventDefault();var f=e.target,st=$("leadStatus"),btn=f.querySelector("button[type=submit]");
  var g=function(n){return (f.elements[n].value||"").trim();};
  var lines=["DOCUMENT PAGE: "+g("role")];
  if(g("message"))lines.push("Looking for: "+g("message"));
  var v={firstname:g("firstname"),lastname:g("lastname"),email:g("email"),mobilephone:g("phone"),additional_notes:lines.join("\n")};
  var payload={fields:Object.keys(v).filter(function(k){return v[k]!=="";}).map(function(k){return{name:k,value:v[k]};}),context:{pageUri:location.href,pageName:document.title}};
  btn.disabled=true;st.className="status-message";st.style.display="block";st.textContent="Submitting...";
  try{var res=await fetch(HS,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(!res.ok)throw new Error("rejected");
    if(window.gtag)gtag("event","generate_lead",{form:"documents"});
    st.className="status-message success";st.textContent="Thank you. Now upload your documents below.";
    $("step2").scrollIntoView({behavior:"smooth"});
  }catch(err){st.className="status-message error";st.textContent="Something went wrong. Please call 713-431-2622 or email Luis.montoya@expcommercial.com.";}
  btn.disabled=false;
});
$("year").textContent=new Date().getFullYear();
})();
