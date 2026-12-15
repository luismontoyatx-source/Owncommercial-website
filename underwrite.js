/* OwnCommercial.ai underwriting tools. All math runs in the browser; nothing is sent anywhere unless the visitor submits the contact form. */
(function(root){
"use strict";
var num=function(v){var x=parseFloat(String(v==null?"":v).replace(/[$,%\s]/g,""));return isFinite(x)?x:0;};

/* ---------- Core math (pure, testable) ---------- */
function pmt(loan,ratePct,years,io){
  if(loan<=0)return 0;
  var r=ratePct/100/12,n=Math.round(years*12);
  if(io)return loan*r;
  if(r===0)return n>0?loan/n:0;
  return loan*r/(1-Math.pow(1+r,-n));
}
function yearsUntil(dateStr,today){
  if(!dateStr)return null;
  var d=new Date(dateStr+"T00:00:00");if(isNaN(d))return null;
  var t=today||new Date();
  return Math.max(0,(d-t)/(365.25*864e5));
}
/* Quick NOI / cap rate */
function quick(i){
  var gross=num(i.gross),vacPct=num(i.vacPct),opex=num(i.opex),price=num(i.price),cap=num(i.cap),sf=num(i.sf);
  var vac=gross*vacPct/100,egi=gross-vac,noi=egi-opex;
  return {vac:vac,egi:egi,noi:noi,
    expRatio:egi>0?opex/egi:null,
    capRate:price>0?noi/price*100:null,
    value:cap>0?noi/(cap/100):null,
    noiPsf:sf>0?noi/sf:null,
    pricePsf:(sf>0&&price>0)?price/sf:null,
    valuePsf:(sf>0&&cap>0)?noi/(cap/100)/sf:null};
}
/* Full underwriting */
function underwrite(i,today){
  var rows=(i.rows||[]).map(function(r){return{
    name:r.name||"",sf:num(r.sf),psf:num(r.psf),type:r.type||"NNN",exp:r.exp||"",vacant:!!r.vacant,mkt:num(r.mkt)};}).filter(function(r){return r.sf>0;});
  var totalSf=rows.reduce(function(a,r){return a+r.sf;},0);
  var occ=rows.filter(function(r){return !r.vacant;}),vac=rows.filter(function(r){return r.vacant;});
  var occSf=occ.reduce(function(a,r){return a+r.sf;},0),vacSf=totalSf-occSf;
  var inPlace=occ.reduce(function(a,r){return a+r.sf*r.psf;},0);
  var avgPsf=occSf>0?inPlace/occSf:0;
  var vacPotential=vac.reduce(function(a,r){return a+r.sf*(r.mkt>0?r.mkt:avgPsf);},0);
  var taxes=num(i.taxes),ins=num(i.ins),cam=num(i.cam),util=num(i.util),pay=num(i.pay),mgmtPct=num(i.mgmtPct),resPsf=num(i.resPsf),other=num(i.other),creditPct=num(i.creditPct);
  var pools={NNN:taxes+ins+cam,MG:cam,GROSS:0};
  var share=function(r){return totalSf>0?r.sf/totalSf:0;};
  var reimb=occ.reduce(function(a,r){return a+share(r)*(pools[r.type]||0);},0);
  var potReimb=rows.reduce(function(a,r){return a+share(r)*(pools[r.type]||0);},0);
  var gpr=inPlace+vacPotential;
  var netRent=inPlace;
  var credit=(netRent+reimb)*creditPct/100;
  var egi=netRent+reimb+other-credit;
  var mgmt=egi*mgmtPct/100;
  var opex=taxes+ins+cam+util+pay+mgmt;
  var noi=egi-opex;
  var reserves=resPsf*totalSf;
  var noiAfter=noi-reserves;
  var price=num(i.price),ltv=num(i.ltv),rate=num(i.rate),amort=num(i.amort)||25,io=!!i.io,closing=num(i.closing);
  var loan=price*ltv/100,ds=pmt(loan,rate,amort,io)*12;
  var equity=price*(1-ltv/100)+price*closing/100;
  var cf=noiAfter-ds;
  var pgi=gpr+potReimb+other;
  var walt=null,waltRent=null;
  var w=0,wsf=0,wr=0,wrent=0;
  occ.forEach(function(r){var y=yearsUntil(r.exp,today);if(y===null)return;w+=y*r.sf;wsf+=r.sf;wr+=y*r.sf*r.psf;wrent+=r.sf*r.psf;});
  if(wsf>0)walt=w/wsf;if(wrent>0)waltRent=wr/wrent;
  var now=(today||new Date()).getFullYear(),roll={};
  occ.forEach(function(r){
    var y=r.exp?new Date(r.exp+"T00:00:00").getFullYear():null;
    var k=(y===null||isNaN(y))?"No date":(y<=now?"Expired / MTM":String(y));
    roll[k]=roll[k]||{sf:0,rent:0};roll[k].sf+=r.sf;roll[k].rent+=r.sf*r.psf;});
  var cap=price>0?noi/price*100:null;
  var target=num(i.targetCap);
  var sens=[];
  var base=target>0?target:(cap||0);
  if(base>0&&noi>0){[-1,-.5,0,.5,1].forEach(function(d){var c=base+d;if(c>0.5)sens.push({cap:c,value:noi/(c/100),psf:totalSf>0?noi/(c/100)/totalSf:null});});}
  return {pgi:pgi,potReimb:potReimb,totalSf:totalSf,occSf:occSf,vacSf:vacSf,occPct:totalSf>0?occSf/totalSf*100:null,
    inPlace:inPlace,vacPotential:vacPotential,gpr:gpr,reimb:reimb,other:other,credit:credit,egi:egi,
    taxes:taxes,ins:ins,cam:cam,util:util,pay:pay,mgmt:mgmt,opex:opex,noi:noi,reserves:reserves,noiAfter:noiAfter,
    expRatio:egi>0?opex/egi*100:null,
    price:price,loan:loan,ds:ds,equity:equity,cf:cf,
    capRate:cap,capAfter:price>0?noiAfter/price*100:null,
    dscr:ds>0?noiAfter/ds:null,debtYield:loan>0?noi/loan*100:null,
    coc:equity>0&&price>0?cf/equity*100:null,
    breakEven:pgi>0?(opex+reserves+ds)/pgi*100:null,
    pricePsf:totalSf>0&&price>0?price/totalSf:null,noiPsf:totalSf>0?noi/totalSf:null,
    walt:walt,waltRent:waltRent,roll:roll,sens:sens,avgPsf:avgPsf};
}
/* Opex planning estimates ($/SF/yr), Texas commercial rules of thumb. Editable by the visitor. */
var BENCH={
  Office:{ins:.60,cam:1.75,util:.70,res:.25,mgmt:4,pay:.20},
  Retail:{ins:.70,cam:1.00,util:.15,res:.15,mgmt:4,pay:.10},
  Industrial:{ins:.45,cam:.45,util:.10,res:.10,mgmt:3,pay:.05},
  Flex:{ins:.55,cam:.65,util:.15,res:.15,mgmt:3.5,pay:.08}
};
function opexEstimate(i){
  var b=BENCH[i.type]||BENCH.Retail,sf=num(i.sf),val=num(i.value),taxRate=num(i.taxRate),assess=num(i.assess)||100;
  var typ={taxes:val*assess/100*taxRate/100,ins:sf*b.ins,cam:sf*b.cam,util:sf*b.util,pay:sf*b.pay};
  var rev=num(i.income),mgmt=rev*b.mgmt/100;
  return {typ:typ,mgmt:mgmt,mgmtPct:b.mgmt,res:sf*b.res,resPsf:b.res,
    total:typ.taxes+typ.ins+typ.cam+typ.util+typ.pay+mgmt,
    psf:function(x){return sf>0?x/sf:null;}};
}
/* CSV */
function parseCSV(text){
  var rows=[],row=[],f="",q=false;
  for(var k=0;k<text.length;k++){var c=text[k];
    if(q){if(c==='"'){if(text[k+1]==='"'){f+='"';k++;}else q=false;}else f+=c;}
    else if(c==='"')q=true;
    else if(c===","){row.push(f);f="";}
    else if(c==="\n"||c==="\r"){if(c==="\r"&&text[k+1]==="\n")k++;row.push(f);f="";if(row.some(function(x){return x.trim()!=="";}))rows.push(row);row=[];}
    else f+=c;}
  row.push(f);if(row.some(function(x){return x.trim()!=="";}))rows.push(row);
  return rows;
}
function normDate(s){
  s=(s||"").trim();if(!s)return "";
  var m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(m)return m[1]+"-"+("0"+m[2]).slice(-2)+"-"+("0"+m[3]).slice(-2);
  m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if(m){var y=+m[3];if(y<100)y+=2000;return y+"-"+("0"+m[1]).slice(-2)+"-"+("0"+m[2]).slice(-2);}
  var d=new Date(s);if(!isNaN(d))return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);
  return "";
}
function rentRollFromCSV(text){
  var t=parseCSV(text);if(t.length<2)return [];
  var h=t[0].map(function(x){return x.toLowerCase().replace(/[^a-z0-9$\/]/g,"");});
  var find=function(){var a=arguments;for(var j=0;j<h.length;j++)for(var k=0;k<a.length;k++)if(h[j].indexOf(a[k])>-1)return j;return -1;};
  var cN=find("tenant","suite","unit","name"),cSf=find("sf","sqft","squarefeet","area"),
      cPsf=find("rent/sf","$/sf","psf","rentpersf","annualrent/sf"),cMo=find("monthly","permonth","/mo"),
      cTy=find("type","structure","lease"),cEx=find("expir","leaseend","end","term"),cVac=find("vacant","status","occupied"),cMk=find("market");
  var out=[];
  for(var r=1;r<t.length;r++){
    var x=t[r],sf=num(x[cSf]);if(!(sf>0))continue;
    var psf=cPsf>-1?num(x[cPsf]):0;
    if(!psf&&cMo>-1)psf=num(x[cMo])*12/sf;
    var ty=(cTy>-1?x[cTy]:"").toUpperCase().replace(/[^A-Z]/g,"");
    var type=ty.indexOf("NNN")>-1||ty==="TRIPLENET"||ty==="NET"?"NNN":(ty.indexOf("MOD")>-1||ty==="MG"||ty==="NN")?"MG":ty.indexOf("GROSS")>-1||ty==="FS"||ty==="FSG"?"GROSS":"NNN";
    var vs=(cVac>-1?String(x[cVac]):"").toLowerCase();
    var vacant=/^(y|yes|true|1|vacant)/.test(vs)&&vs.indexOf("occupied")===-1||(cN>-1&&/vacant/i.test(x[cN]||""));
    out.push({name:cN>-1?x[cN].trim():"",sf:sf,psf:psf,type:type,exp:cEx>-1?normDate(x[cEx]):"",vacant:vacant,mkt:cMk>-1?num(x[cMk]):0});
  }
  return out;
}

function irr(flows){
  var f=function(r){return flows.reduce(function(a,c,t){return a+c/Math.pow(1+r,t);},0);};
  var lo=-0.99,hi=10,flo=f(lo),fhi=f(hi);
  if(!(flo*fhi<0))return null;
  for(var k=0;k<200;k++){var m=(lo+hi)/2,fm=f(m);if(Math.abs(fm)<1e-7)return m*100;if(flo*fm<0){hi=m;fhi=fm;}else{lo=m;flo=fm;}}
  return (lo+hi)/2*100;
}
/* Multi-year pro forma. Year 1 values are in today's dollars at the start of the hold. */
function proforma(i){
  var sf=num(i.sf),hold=Math.max(1,Math.min(10,Math.round(num(i.hold))||5));
  var gpi=num(i.gpi),reimb0=num(i.reimb),vacPct=num(i.vacPct),other=num(i.other),opex1=num(i.opex),mgmtPct=num(i.mgmtPct),resPsf=num(i.resPsf),capex=num(i.capex);
  var g=num(i.rentGrowth)/100,e=num(i.expGrowth)/100;
  var price=num(i.price),ltv=num(i.ltv),rate=num(i.rate),amort=num(i.amort)||25,io=!!i.io,closing=num(i.closing),exitCap=num(i.exitCap),sell=num(i.sellCost);
  var loan=price*ltv/100,monthly=pmt(loan,rate,amort,io),ds=monthly*12;
  var r=rate/100/12,bal=loan,years=[];
  var yr=function(t){ // t = 1-based
    var gp=gpi*Math.pow(1+g,t-1),rb=reimb0*Math.pow(1+e,t-1),v=(gp+rb)*vacPct/100,oth=other*Math.pow(1+g,t-1);
    var egi=gp+rb-v+oth,mgmt=egi*mgmtPct/100,ox=opex1*Math.pow(1+e,t-1)+mgmt,noi=egi-ox;
    var res=(resPsf*sf+capex)*Math.pow(1+e,t-1);
    return {gpi:gp,reimb:rb,vac:v,other:oth,egi:egi,opex:ox,noi:noi,res:res,cfbd:noi-res};
  };
  for(var t=1;t<=hold;t++){
    var y=yr(t);
    for(var m=0;m<12;m++){var intr=bal*r;var prin=io?0:Math.max(0,monthly-intr);bal=Math.max(0,bal-prin);}
    y.t=t;y.ds=ds;y.cf=y.cfbd-ds;y.dscr=ds>0?y.cfbd/ds:null;y.bal=bal;years.push(y);
  }
  var next=yr(hold+1),salePrice=exitCap>0?next.noi/(exitCap/100):0,saleCosts=salePrice*sell/100,payoff=years[hold-1].bal;
  var netSale=salePrice-saleCosts-payoff,netSaleUnlev=salePrice-saleCosts;
  var equity=price*(1-ltv/100)+price*closing/100,cost=price*(1+closing/100);
  var lev=[-equity],unl=[-cost];
  years.forEach(function(y,k){var last=k===hold-1;lev.push(y.cf+(last?netSale:0));unl.push(y.cfbd+(last?netSaleUnlev:0));});
  var sumCF=years.reduce(function(a,y){return a+y.cf;},0);
  return {years:years,hold:hold,loan:loan,ds:ds,equity:equity,salePrice:salePrice,saleCosts:saleCosts,payoff:payoff,netSale:netSale,
    irr:price>0?irr(lev):null,irrUnlev:price>0?irr(unl):null,
    multiple:equity>0?(sumCF+netSale)/equity:null,
    avgCoc:equity>0?sumCF/hold/equity*100:null,
    goingInCap:price>0?years[0].noi/price*100:null,
    yoc:cost>0?years[0].noi/cost*100:null,
    profit:sumCF+netSale-equity};
}

var API={irr:irr,proforma:proforma,num:num,pmt:pmt,quick:quick,underwrite:underwrite,opexEstimate:opexEstimate,BENCH:BENCH,parseCSV:parseCSV,rentRollFromCSV:rentRollFromCSV,normDate:normDate};
if(typeof module!=="undefined"&&module.exports)module.exports=API;
root.UW=API;
})(typeof window!=="undefined"?window:globalThis);

/* ---------- UI ---------- */
if(typeof document!=="undefined"&&document.getElementById("uwApp")){(function(){
var $=function(id){return document.getElementById(id);},N=UW.num;
var usd=function(v,d){if(v==null||!isFinite(v))return "-";var s=Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:d||0,maximumFractionDigits:d||0});return (v<0?"-$":"$")+s;};
var pct=function(v,d){return v==null||!isFinite(v)?"-":v.toFixed(d==null?2:d)+"%";};
var x2=function(v){return v==null||!isFinite(v)?"-":v.toFixed(2)+"x";};
var set=function(id,v){var e=$(id);if(e)e.textContent=v;};

/* tabs */
document.querySelectorAll(".tabbtn").forEach(function(b){b.addEventListener("click",function(){
  document.querySelectorAll(".tabbtn").forEach(function(x){x.classList.toggle("on",x===b);});
  document.querySelectorAll(".tab").forEach(function(t){t.hidden=t.id!==b.dataset.tab;});
  if(window.gtag)gtag("event","tool_tab",{tab:b.dataset.tab});
});});

/* ---- Quick ---- */
function qRun(){
  var r=UW.quick({gross:$("q_gross").value,vacPct:$("q_vac").value,opex:$("q_opex").value,price:$("q_price").value,cap:$("q_cap").value,sf:$("q_sf").value});
  set("q_egi",usd(r.egi));set("q_noi",usd(r.noi));set("q_ratio",pct(r.expRatio&&r.expRatio*100,1));
  set("q_caprate",pct(r.capRate));set("q_value",usd(r.value));set("q_noipsf",usd(r.noiPsf,2));set("q_pricepsf",usd(r.pricePsf,0));set("q_valpsf",usd(r.valuePsf,0));
}
["q_gross","q_vac","q_opex","q_price","q_cap","q_sf"].forEach(function(id){$(id).addEventListener("input",qRun);});qRun();

/* ---- Opex estimator ---- */
function oRun(){
  var r=UW.opexEstimate({type:$("o_type").value,sf:$("o_sf").value,value:$("o_value").value,taxRate:$("o_taxrate").value,assess:$("o_assess").value,income:$("o_income").value});
  var rows=[["Property taxes",r.typ.taxes],["Insurance",r.typ.ins],["Repairs, maintenance and common area (CAM)",r.typ.cam],["Common utilities",r.typ.util],["Payroll, admin and other",r.typ.pay],["Management fee ("+r.mgmtPct+"% of income)",r.mgmt]];
  $("o_rows").innerHTML="";
  rows.forEach(function(x){var tr=document.createElement("div");tr.className="row";var a=document.createElement("span");a.textContent=x[0];var b=document.createElement("b");b.textContent=usd(x[1])+"  ("+usd(r.psf(x[1]),2)+"/SF)";tr.appendChild(a);tr.appendChild(b);$("o_rows").appendChild(tr);});
  set("o_total",usd(r.total));set("o_totalpsf",usd(r.psf(r.total),2)+" per SF per year");
  set("o_res",usd(r.res)+"  ("+usd(r.resPsf,2)+"/SF)");
  window._opex=r;
}
["o_type","o_sf","o_value","o_taxrate","o_assess","o_income"].forEach(function(id){$(id).addEventListener("input",oRun);});oRun();
$("o_send").addEventListener("click",function(){
  var r=window._opex;if(!r)return;
  $("u_taxes").value=Math.round(r.typ.taxes);$("u_ins").value=Math.round(r.typ.ins);$("u_cam").value=Math.round(r.typ.cam);
  $("u_util").value=Math.round(r.typ.util);$("u_pay").value=Math.round(r.typ.pay);$("u_mgmt").value=r.mgmtPct;$("u_res").value=r.resPsf;
  $("u_price").value=$("o_value").value||$("u_price").value;
  document.querySelector('[data-tab="tab-full"]').click();uRun();
});

/* ---- Rent roll ---- */
var rowsEl=$("rr_body");
function addRow(d){
  d=d||{};var tr=document.createElement("tr");
  tr.innerHTML='<td><input class="rn" placeholder="Tenant / suite"></td><td><input class="rs" inputmode="decimal" placeholder="SF"></td><td><input class="rp" inputmode="decimal" placeholder="$/SF/yr"></td><td><select class="rt"><option value="NNN">NNN</option><option value="MG">Modified gross</option><option value="GROSS">Full service / gross</option></select></td><td><input class="re" type="date"></td><td class="ck"><input class="rv" type="checkbox" title="Vacant"></td><td><input class="rm" inputmode="decimal" placeholder="Market $/SF"></td><td><button type="button" class="x" title="Remove row">&times;</button></td>';
  tr.querySelector(".rn").value=d.name||"";tr.querySelector(".rs").value=d.sf||"";tr.querySelector(".rp").value=d.psf?(+d.psf).toFixed(2):"";
  tr.querySelector(".rt").value=d.type||"NNN";tr.querySelector(".re").value=d.exp||"";tr.querySelector(".rv").checked=!!d.vacant;tr.querySelector(".rm").value=d.mkt||"";
  tr.querySelector(".x").addEventListener("click",function(){tr.remove();uRun();});
  rowsEl.appendChild(tr);
}
function readRows(){return Array.prototype.map.call(rowsEl.querySelectorAll("tr"),function(tr){return{
  name:tr.querySelector(".rn").value,sf:tr.querySelector(".rs").value,psf:tr.querySelector(".rp").value,type:tr.querySelector(".rt").value,
  exp:tr.querySelector(".re").value,vacant:tr.querySelector(".rv").checked,mkt:tr.querySelector(".rm").value};});}
rowsEl.addEventListener("input",uRun);rowsEl.addEventListener("change",uRun);
$("rr_add").addEventListener("click",function(){addRow();});
$("rr_clear").addEventListener("click",function(){rowsEl.innerHTML="";addRow();uRun();});
$("rr_example").addEventListener("click",function(){
  rowsEl.innerHTML="";var y=new Date().getFullYear();
  [["Suite 100 - Dental office",2400,28,"NNN",y+3+"-06-30",0,0],["Suite 110 - Insurance agency",1800,26,"NNN",y+1+"-12-31",0,0],["Suite 120 - Salon",1500,27.5,"NNN",y+4+"-03-31",0,0],["Suite 130 - Vacant",2000,0,"NNN","",1,29],["Suite 140 - Restaurant",3300,24,"NNN",y+6+"-09-30",0,0]]
   .forEach(function(a){addRow({name:a[0],sf:a[1],psf:a[2],type:a[3],exp:a[4],vacant:a[5],mkt:a[6]});});
  var ex={u_taxes:41000,u_ins:13500,u_cam:36000,u_util:9000,u_pay:6000,u_mgmt:4,u_res:.15,u_other:3000,u_credit:1,u_price:2725000,u_ltv:65,u_amort:25,u_closing:2,u_target:7};
  Object.keys(ex).forEach(function(k){$(k).value=ex[k];});uRun();
});
$("rr_template").addEventListener("click",function(){
  var csv="Tenant,SF,Rent per SF per Year,Lease Type,Lease Expiration,Vacant,Market Rent per SF\nSuite 100 - Example Tenant,2400,28,NNN,2029-06-30,No,\nSuite 130 - Vacant,2000,,NNN,,Yes,29\n";
  var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="rent-roll-template.csv";document.body.appendChild(a);a.click();a.remove();
});
$("rr_file").addEventListener("change",function(e){
  var f=e.target.files[0];if(!f)return;var rd=new FileReader();
  rd.onload=function(){var list=UW.rentRollFromCSV(String(rd.result));
    if(!list.length){set("rr_msg","Could not read any rows. Use the template: it needs a Tenant and SF column.");return;}
    rowsEl.innerHTML="";list.forEach(addRow);set("rr_msg","Loaded "+list.length+" rows. Check the lease types and dates, then review the results.");uRun();};
  rd.readAsText(f);e.target.value="";
});

/* ---- Full underwriting ---- */
var last=null;
function uRun(){
  var g=function(id){return $(id).value;};
  var r=UW.underwrite({rows:readRows(),taxes:g("u_taxes"),ins:g("u_ins"),cam:g("u_cam"),util:g("u_util"),pay:g("u_pay"),mgmtPct:g("u_mgmt"),resPsf:g("u_res"),other:g("u_other"),creditPct:g("u_credit"),
    price:g("u_price"),ltv:g("u_ltv"),rate:g("u_rate"),amort:g("u_amort"),io:$("u_io").checked,closing:g("u_closing"),targetCap:g("u_target")});
  last=r;
  set("r_noi",usd(r.noi));set("r_cap",r.capRate==null?"Enter a price":pct(r.capRate));
  var L=[["Building size",r.totalSf.toLocaleString()+" SF"],["Occupancy (by SF)",pct(r.occPct,1)],["Scheduled rent (occupied)",usd(r.inPlace)],["Rent on vacant space at market",usd(r.vacPotential)],["Gross potential rent",usd(r.gpr)],
   ["Less: vacancy",usd(-r.vacPotential)],["Plus: expense reimbursements",usd(r.reimb)],["Plus: other income",usd(r.other)],["Less: credit loss",usd(-r.credit)],["Effective gross income (EGI)",usd(r.egi),1],
   ["Property taxes",usd(-r.taxes)],["Insurance",usd(-r.ins)],["Repairs, maintenance, CAM",usd(-r.cam)],["Utilities",usd(-r.util)],["Payroll, admin, other",usd(-r.pay)],["Management fee",usd(-r.mgmt)],["Total operating expenses",usd(-r.opex),1],
   ["Net operating income (NOI)",usd(r.noi),1],["Replacement reserves",usd(-r.reserves)],["NOI after reserves",usd(r.noiAfter),1]];
  var host=$("r_lines");host.innerHTML="";
  L.forEach(function(x){var d=document.createElement("div");d.className="row"+(x[2]?" tot":"");var a=document.createElement("span");a.textContent=x[0];var b=document.createElement("b");b.textContent=x[1];d.appendChild(a);d.appendChild(b);host.appendChild(d);});
  var M=[["Cap rate (NOI / price)",pct(r.capRate)],["Cap rate after reserves",pct(r.capAfter)],["Price per SF",usd(r.pricePsf,0)],["NOI per SF",usd(r.noiPsf,2)],["Expense ratio",pct(r.expRatio,1)],
   ["Loan amount",usd(r.loan)],["Annual debt service",usd(r.ds)],["DSCR (NOI after reserves)",x2(r.dscr)],["Debt yield",pct(r.debtYield)],["Cash invested (equity + closing)",usd(r.equity)],["Cash flow after debt",usd(r.cf)],["Cash-on-cash return",pct(r.coc)],["Break-even occupancy",pct(r.breakEven,1)],
   ["Weighted avg. lease term (by SF)",r.walt==null?"-":r.walt.toFixed(1)+" yrs"]];
  var mh=$("r_metrics");mh.innerHTML="";
  M.forEach(function(x){var d=document.createElement("div");d.className="row";var a=document.createElement("span");a.textContent=x[0];var b=document.createElement("b");b.textContent=x[1];d.appendChild(a);d.appendChild(b);mh.appendChild(d);});
  var flags=[];
  if(r.dscr!=null&&r.dscr<1.25)flags.push("DSCR is under 1.25x. Most commercial lenders look for 1.20x to 1.35x or better.");
  if(r.vacSf>0&&r.occPct<85)flags.push("Occupancy is under 85%. Lenders and buyers will price in lease-up risk.");
  if(r.walt!=null&&r.walt<2.5)flags.push("Short weighted lease term. A lot of income rolls over soon.");
  if(r.expRatio!=null&&r.expRatio>50)flags.push("Expense ratio is above 50%. Check expenses and reimbursements.");
  if(r.noi<=0&&r.totalSf>0)flags.push("NOI is zero or negative with these inputs.");
  $("r_flags").innerHTML="";flags.forEach(function(f){var li=document.createElement("li");li.textContent=f;$("r_flags").appendChild(li);});
  $("r_flagbox").hidden=!flags.length;
  var sb=$("r_sens");sb.innerHTML="";
  r.sens.forEach(function(s){var tr=document.createElement("tr");[pct(s.cap),usd(s.value),usd(s.psf,0)].forEach(function(t){var td=document.createElement("td");td.textContent=t;tr.appendChild(td);});sb.appendChild(tr);});
  $("r_senswrap").hidden=!r.sens.length;
  var rb=$("r_roll");rb.innerHTML="";var ks=Object.keys(r.roll).sort();
  ks.forEach(function(k){var v=r.roll[k];var tr=document.createElement("tr");[k,v.sf.toLocaleString(),pct(r.occSf>0?v.sf/r.occSf*100:null,1),usd(v.rent)].forEach(function(t){var td=document.createElement("td");td.textContent=t;tr.appendChild(td);});rb.appendChild(tr);});
  $("r_rollwrap").hidden=!ks.length;
}
document.querySelectorAll("#tab-full .uin").forEach(function(e){e.addEventListener("input",uRun);e.addEventListener("change",uRun);});
$("u_print").addEventListener("click",function(){window.print();});
addRow();uRun();


/* ---- Pro forma ---- */
var proLast=null;
function pRun(){
  var g=function(id){return $(id).value;};
  var r=UW.proforma({sf:g("p_sf"),hold:g("p_hold"),gpi:g("p_gpi"),reimb:g("p_reimb"),vacPct:g("p_vac"),other:g("p_other"),opex:g("p_opex"),mgmtPct:g("p_mgmt"),resPsf:g("p_res"),capex:g("p_capex"),
    rentGrowth:g("p_rg"),expGrowth:g("p_eg"),price:g("p_price"),ltv:g("p_ltv"),rate:g("p_rate"),amort:g("p_amort"),io:$("p_io").checked,closing:g("p_closing"),exitCap:g("p_exit"),sellCost:g("p_sell")});
  proLast=r;
  set("p_irr",r.irr==null?"-":pct(r.irr,1));set("p_mult",r.multiple==null?"-":x2(r.multiple));
  var M=[["Unlevered IRR (no loan)",r.irrUnlev==null?"-":pct(r.irrUnlev,1)],["Going-in cap rate (Year 1 NOI / price)",pct(r.goingInCap)],["Yield on cost (incl. closing)",pct(r.yoc)],["Average cash-on-cash",pct(r.avgCoc)],["Equity invested",usd(r.equity)],["Loan amount",usd(r.loan)],
    ["Sale price (Year "+r.hold+", next-year NOI / exit cap)",usd(r.salePrice)],["Selling costs",usd(-r.saleCosts)],["Loan payoff",usd(-r.payoff)],["Net sale proceeds",usd(r.netSale)],["Total profit over hold",usd(r.profit)]];
  var mh=$("p_metrics");mh.innerHTML="";
  M.forEach(function(x,k){var d=document.createElement("div");d.className="row"+(k===9?" tot":"");var a=document.createElement("span");a.textContent=x[0];var b=document.createElement("b");b.textContent=x[1];d.appendChild(a);d.appendChild(b);mh.appendChild(d);});
  var fl=[];
  if(r.years.some(function(y){return y.dscr!=null&&y.dscr<1.2;}))fl.push("DSCR falls below 1.20x in at least one year. Most lenders want 1.20x to 1.35x or more.");
  if(r.years.some(function(y){return y.cf<0;}))fl.push("Cash flow after debt is negative in at least one year. You would need to cover the shortfall.");
  if(r.goingInCap!=null&&N($("p_exit").value)>0&&N($("p_exit").value)<r.goingInCap)fl.push("The exit cap rate is lower than the going-in cap rate. That assumes values rise, which is an aggressive assumption.");
  if(N($("p_rg").value)>N($("p_eg").value)+2)fl.push("Income growth is more than 2 points above expense growth. Check that this is realistic for your leases.");
  $("p_flags").innerHTML="";fl.forEach(function(f){var li=document.createElement("li");li.textContent=f;$("p_flags").appendChild(li);});$("p_warn").hidden=!fl.length;
  var T=$("p_table");T.innerHTML="";
  var lines=[["Gross potential rent","gpi",1],["Expense reimbursements","reimb",1],["Vacancy and credit loss","vac",-1],["Other income","other",1],["Effective gross income","egi",1,1],["Operating expenses","opex",-1],["Net operating income","noi",1,1],["Reserves, leasing and capex","res",-1],["Cash flow before debt","cfbd",1,1],["Debt service","ds",-1],["Cash flow after debt","cf",1,1],["DSCR","dscr",0],["Loan balance (end of year)","bal",1]];
  var hr=document.createElement("tr");var th=document.createElement("th");th.textContent="Year";hr.appendChild(th);
  r.years.forEach(function(y){var t=document.createElement("th");t.textContent=y.t;hr.appendChild(t);});T.appendChild(hr);
  lines.forEach(function(L){var tr=document.createElement("tr");if(L[3])tr.className="tot";var td=document.createElement("td");td.textContent=L[0];tr.appendChild(td);
    r.years.forEach(function(y){var c=document.createElement("td");var v=y[L[1]];c.textContent=L[1]==="dscr"?x2(v):usd(L[2]<0?-v:v);tr.appendChild(c);});T.appendChild(tr);});
}
document.querySelectorAll(".pin").forEach(function(e){e.addEventListener("input",pRun);e.addEventListener("change",pRun);});
$("p_print").addEventListener("click",function(){window.print();});
$("p_pull").addEventListener("click",function(){
  var r=last;if(!r||!(r.totalSf>0)){alert("Add your rent roll in the Full underwriting tab first.");return;}
  var potTotal=r.gpr+r.potReimb,lost=r.vacPotential+(r.potReimb-r.reimb)+r.credit;
  var set2=function(id,v){$(id).value=v;};
  set2("p_gpi",Math.round(r.gpr));set2("p_reimb",Math.round(r.potReimb));set2("p_other",Math.round(r.other));
  set2("p_vac",potTotal>0?(lost/potTotal*100).toFixed(3):0);
  set2("p_opex",Math.round(r.taxes+r.ins+r.cam+r.util+r.pay));set2("p_mgmt",$("u_mgmt").value);
  set2("p_sf",r.totalSf);set2("p_res",$("u_res").value);
  ["price","ltv","rate","amort","closing"].forEach(function(k){if($("u_"+k).value!=="")set2("p_"+k,$("u_"+k).value);});
  if($("u_target").value)set2("p_exit",$("u_target").value);
  $("p_io").checked=$("u_io").checked;pRun();
});
pRun();


/* ---- Live market rates ---- */
var rateTouched={u:false,p:false};
["u_rate","p_rate"].forEach(function(id){$(id).addEventListener("input",function(ev){if(ev.isTrusted)rateTouched[id[0]]=true;});});
var mkt={ten:null,sofr:null,prime:null};
function suggested(){var sp=N($("m_spread").value);return mkt.ten==null?null:Math.round((mkt.ten+sp)*20)/20;}
function applyRate(force){
  var s=suggested();if(s==null)return;
  set("m_suggest",s.toFixed(2)+"%");
  if(force||!rateTouched.u){$("u_rate").value=s.toFixed(2);rateTouched.u=false;}
  if(force||!rateTouched.p){$("p_rate").value=s.toFixed(2);rateTouched.p=false;}
  uRun();pRun();
}
$("m_spread").addEventListener("input",function(){applyRate(false);});
$("m_apply").addEventListener("click",function(){applyRate(true);});
fetch("/api/rates").then(function(r){return r.json();}).then(function(d){
  if(!d||!d.rates)throw 0;
  mkt.ten=d.rates.ten;mkt.sofr=d.rates.sofr;mkt.prime=d.rates.prime;
  set("m_ten",mkt.ten==null?"-":mkt.ten.toFixed(2)+"%");set("m_sofr",mkt.sofr==null?"-":mkt.sofr.toFixed(2)+"%");set("m_prime",mkt.prime==null?"-":mkt.prime.toFixed(2)+"%");
  set("m_asof",d.fallback?"Showing recent values; live feed unavailable right now.":"Updated daily from the Federal Reserve (via FRED). Latest data: "+(d.asOf&&d.asOf.ten||"")+".");
  applyRate(false);
}).catch(function(){set("m_asof","Live rates unavailable right now. Enter a current lender quote.");});

/* ---- Lead capture ---- */
var HS="https://api.hsforms.com/submissions/v3/integration/submit/243150086/b96255f0-f5d9-4d6b-89da-855d32642640";
$("leadForm").addEventListener("submit",async function(e){
  e.preventDefault();var f=e.target,st=$("leadStatus"),btn=f.querySelector("button[type=submit]");
  var g=function(n){return (f.elements[n].value||"").trim();};
  var r=last,lines=["UNDERWRITING TOOL SUBMISSION"];
  if(r&&r.totalSf>0){lines.push("Building: "+r.totalSf.toLocaleString()+" SF, occupancy "+pct(r.occPct,1),"NOI: "+usd(r.noi)+" | Price: "+usd(r.price)+" | Cap rate: "+pct(r.capRate),"DSCR: "+x2(r.dscr)+" | Cash-on-cash: "+pct(r.coc)+" | Expense ratio: "+pct(r.expRatio,1));}
  if(proLast&&!$("tab-pro").hidden&&proLast.irr!=null)lines.push("PRO FORMA ("+proLast.hold+"-yr hold): Levered IRR "+pct(proLast.irr,1)+", equity multiple "+x2(proLast.multiple)+", exit cap "+$("p_exit").value+"%");
  if(g("message"))lines.push("Message: "+g("message"));
  var v={firstname:g("firstname"),lastname:g("lastname"),email:g("email"),mobilephone:g("phone"),additional_notes:lines.join("\n")};
  var payload={fields:Object.keys(v).filter(function(k){return v[k]!=="";}).map(function(k){return{name:k,value:v[k]};}),context:{pageUri:location.href,pageName:document.title}};
  btn.disabled=true;st.className="status-message";st.style.display="block";st.textContent="Submitting...";
  try{var res=await fetch(HS,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(!res.ok)throw new Error("rejected");
    if(window.gtag)gtag("event","generate_lead",{form:"underwriting"});
    f.reset();st.className="status-message success";st.textContent="Thank you. Luis will review your numbers and contact you soon.";
  }catch(err){st.className="status-message error";st.textContent="Something went wrong. Please call 713-431-2622 or email Luis.montoya@expcommercial.com.";}
  btn.disabled=false;
});
document.getElementById("year").textContent=new Date().getFullYear();
})();}
