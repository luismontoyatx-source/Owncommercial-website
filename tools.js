/* OwnCommercial.ai - extra calculators. Pure math is exported for testing; the UI part runs only on tools.html. */
(function(){
"use strict";

function num(v,d){var n=parseFloat(String(v==null?"":v).replace(/[$,%\s,]/g,""));return isFinite(n)?n:(d==null?0:d);}

/* monthly payment, standard amortization (io = interest only) */
function pmt(loan,ratePct,years,io){
  if(loan<=0)return 0;
  var r=ratePct/100/12,n=Math.round(years*12);
  if(io)return loan*r;
  if(r===0)return n>0?loan/n:0;
  return loan*r/(1-Math.pow(1+r,-n));
}
/* loan that a monthly payment supports */
function loanFromPmt(p,ratePct,years){
  var r=ratePct/100/12,n=Math.round(years*12);
  if(p<=0||n<=0)return 0;
  if(r===0)return p*n;
  return p*(1-Math.pow(1+r,-n))/r;
}

/* 1. Gross rent multiplier and price metrics */
function grm(o){
  var price=num(o.price),rent=num(o.rent),sf=num(o.sf),noi=num(o.noi),mg=num(o.marketGrm);
  var out={grm:rent>0?price/rent:null,ppsf:sf>0?price/sf:null,rentPsf:sf>0?rent/sf:null,
    cap:(price>0&&noi>0)?noi/price*100:null,expenseRatio:(rent>0&&noi>0)?(1-noi/rent)*100:null,
    valueAtMarketGrm:(mg>0&&rent>0)?mg*rent:null};
  out.diffVsMarket=(out.valueAtMarketGrm!=null&&price>0)?price-out.valueAtMarketGrm:null;
  return out;
}

/* 2. Lease cost over the term. Rents are $/SF/year. Free rent abates base rent only unless abatesNnn. */
function leaseCost(o){
  var sf=num(o.sf),base=num(o.base),nnn=num(o.nnn),esc=num(o.esc),nnnEsc=num(o.nnnEsc,3),
      term=Math.max(0,Math.round(num(o.term))),free=Math.max(0,num(o.free)),ti=num(o.ti),
      other=num(o.other),abates=!!o.abatesNnn;
  var months=term*12,tb=0,tn=0,years=[],y1=0,firstFull=0;
  for(var y=0;y<term;y++)years.push({year:y+1,base:0,nnn:0});
  for(var m=1;m<=months;m++){
    var yi=Math.floor((m-1)/12);
    var b=base*sf/12*Math.pow(1+esc/100,yi);
    var n=nnn*sf/12*Math.pow(1+nnnEsc/100,yi);
    if(m<=free){b=0;if(abates)n=0;}
    else if(!firstFull)firstFull=b+n;
    tb+=b;tn+=n;years[yi].base+=b;years[yi].nnn+=n;
  }
  var yrs=term;
  var out={months:months,totalBase:tb,totalNnn:tn,totalAll:tb+tn,
    firstFullMonth:firstFull,
    tiTotal:ti*sf,
    netTotal:tb+tn-ti*sf+other,
    years:years,
    avgAllInPsf:(yrs>0&&sf>0)?(tb+tn)/yrs/sf:null,
    nerPsf:(yrs>0&&sf>0)?(tb-ti*sf)/yrs/sf:null,
    effectiveAllInPsf:(yrs>0&&sf>0)?(tb+tn-ti*sf+other)/yrs/sf:null};
  out.avgMonthly=months>0?(tb+tn)/months:null;
  return out;
}

/* 3. What rent can I afford (occupancy cost as % of sales) */
function afford(o){
  var sales=num(o.sales),pct=num(o.pct),sf=num(o.sf),nnn=num(o.nnn),cam=0;
  var maxOcc=sales*pct/100;
  var out={maxOccupancyYear:maxOcc,maxOccupancyMonth:maxOcc/12,
    maxAllInPsf:sf>0?maxOcc/sf:null,
    maxBasePsf:sf>0?maxOcc/sf-nnn:null,
    maxBaseMonthly:sf>0?(maxOcc-nnn*sf)/12:null,
    salesPsf:sf>0?sales/sf:null,
    salesNeededForAsk:null};
  var ask=num(o.askBase);
  if(ask>0&&sf>0&&pct>0){
    out.askOccupancyYear=(ask+nnn)*sf;
    out.askPctOfSales=sales>0?(ask+nnn)*sf/sales*100:null;
    out.salesNeededForAsk=(ask+nnn)*sf/(pct/100);
  }
  return out;
}

/* 4. Space needed: planning rules of thumb, SF per unit (low / typical / high) and parking per 1,000 SF */
var SPACE={
  office:{label:"Office",unit:"employees",per:[150,200,250],park:4,note:"SF per employee, including reception, conference and break areas."},
  medical:{label:"Medical or dental",unit:"providers",per:[1000,1400,1800],park:5,note:"SF per provider, including exam rooms, waiting and support space."},
  restaurant:{label:"Restaurant",unit:"seats",per:[18,25,32],park:10,note:"SF per seat for dining plus kitchen, restrooms and storage."},
  warehouse:{label:"Warehouse or distribution",unit:"pallet positions",per:[15,20,28],park:1,note:"SF per pallet position including aisles, dock and a small office."},
  retail:{label:"Retail, salon or showroom",unit:"stations or work areas",per:[200,300,400],park:4.5,note:"SF per station including customer area and back of house."}
};
function spaceNeeded(o){
  var t=SPACE[o.type]||SPACE.office,n=num(o.count),grow=num(o.growth);
  var f=1+grow/100;
  var res=t.per.map(function(p){return Math.round(n*f*p/10)*10;});
  return {low:res[0],typical:res[1],high:res[2],parkingTypical:Math.ceil(res[1]/1000*t.park),parkRatio:t.park,type:t};
}

/* 5. Loan capacity and DSCR */
function loan(o){
  var price=num(o.price),noi=num(o.noi),rate=num(o.rate),yrs=num(o.amort,25),dscrMin=num(o.dscr,1.25),
      ltv=num(o.ltv,75),down=o.down!=null&&o.down!==""?num(o.down):null,close=num(o.close,2);
  var maxDs=dscrMin>0?noi/dscrMin:0;
  var byDscr=loanFromPmt(maxDs/12,rate,yrs);
  var byLtv=price>0?price*ltv/100:null;
  var maxLoan=byLtv!=null?Math.min(byDscr,byLtv):byDscr;
  var asked=price>0?(down!=null?price*(1-down/100):price*ltv/100):0;
  var ds=pmt(asked,rate,yrs)*12;
  return {maxAnnualDs:maxDs,byDscr:byDscr,byLtv:byLtv,maxLoan:maxLoan,
    binding:byLtv==null?"DSCR":(byDscr<=byLtv?"DSCR":"LTV"),
    maxPrice:byLtv!=null||noi>0?(ltv>0?byDscr/(ltv/100):null):null,
    loan:asked,monthly:pmt(asked,rate,yrs),annualDs:ds,
    dscr:ds>0&&noi>0?noi/ds:null,
    cashNeeded:price>0?price-asked+price*close/100:null,
    debtYield:asked>0&&noi>0?noi/asked*100:null,
    fits:asked<=maxLoan+0.5};
}

/* 6. Seller net proceeds */
function sellerNet(o){
  var price=num(o.price),comm=num(o.comm,5),payoff=num(o.payoff),closePct=num(o.closePct,1),other=num(o.other),
      basis=num(o.basis),dep=num(o.dep),ltcg=num(o.ltcg,23.8),recap=num(o.recap,25);
  var commission=price*comm/100,closing=price*closePct/100,costs=commission+closing+other;
  var net=price-costs-payoff;
  var out={commission:commission,closing:closing,costs:costs,netBeforeTax:net,gain:null,tax:null,afterTax:null,deferrable:null};
  if(basis>0){
    var gain=Math.max(0,price-costs-(basis-dep));          // gain over adjusted basis
    var recapAmt=Math.min(dep,gain);
    var capGain=Math.max(0,gain-recapAmt);
    var tax=recapAmt*recap/100+capGain*ltcg/100;
    out.gain=gain;out.recapture=recapAmt;out.capGain=capGain;out.tax=tax;out.afterTax=net-tax;out.deferrable=tax;
  }
  return out;
}

var api={num:num,pmt:pmt,loanFromPmt:loanFromPmt,grm:grm,leaseCost:leaseCost,afford:afford,SPACE:SPACE,spaceNeeded:spaceNeeded,loan:loan,sellerNet:sellerNet};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(typeof window!=="undefined")window.TL=api;
if(typeof document==="undefined"||!document.getElementById("toolsApp"))return;

/* ================= UI ================= */
var $=function(id){return document.getElementById(id);};
var usd=function(v,d){if(v==null||!isFinite(v))return "-";return (v<0?"-":"")+"$"+Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:d||0,maximumFractionDigits:d||0});};
var pct=function(v,d){return v==null||!isFinite(v)?"-":v.toFixed(d==null?2:d)+"%";};
var x2=function(v){return v==null||!isFinite(v)?"-":v.toFixed(2)+"x";};
var nf=function(v){return v==null||!isFinite(v)?"-":Math.round(v).toLocaleString("en-US");};
var row=function(a,b,tot){return '<div class="row'+(tot?" tot":"")+'"><span>'+a+'</span><b>'+b+'</b></div>';};
var val=function(id){return $(id).value;};
var summaries={};   // tool -> text for the lead form
var active="grm";

function setSummary(k,lines){summaries[k]=lines.join("\n");}

function runGrm(){
  var r=grm({price:val("g_price"),rent:val("g_rent"),sf:val("g_sf"),noi:val("g_noi"),marketGrm:val("g_mkt")});
  var h="";
  h+='<div class="big">'+(r.grm!=null?r.grm.toFixed(2)+"x":"-")+'</div><div class="fine" style="margin-bottom:12px">Gross rent multiplier (price / gross annual rent)</div>';
  h+=row("Price per SF",usd(r.ppsf))+row("Gross rent per SF per year",usd(r.rentPsf,2));
  h+=row("Cap rate (needs NOI)",pct(r.cap))+row("Implied expense ratio",pct(r.expenseRatio,1));
  if(r.valueAtMarketGrm!=null)h+=row("Value at your market GRM",usd(r.valueAtMarketGrm))+row("Price vs. that value",usd(r.diffVsMarket),true);
  $("g_out").innerHTML=h;
  setSummary("grm",["GRM CALCULATOR","Price: "+usd(num(val("g_price")))+" | Gross rent: "+usd(num(val("g_rent")))+" | SF: "+nf(num(val("g_sf"))),"GRM: "+(r.grm!=null?r.grm.toFixed(2):"-")+" | Price/SF: "+usd(r.ppsf)+" | Cap rate: "+pct(r.cap)]);
}

function leaseArgs(p){return {sf:val(p+"sf"),base:val(p+"base"),nnn:val(p+"nnn"),esc:val(p+"esc"),nnnEsc:val("l_nnnesc"),term:val(p+"term"),free:val(p+"free"),ti:val(p+"ti"),other:val(p+"other"),abatesNnn:$("l_abate").checked};}
function runLease(){
  var A=leaseCost(leaseArgs("la_")),B=null,useB=$("l_useb").checked;
  if(useB)B=leaseCost(leaseArgs("lb_"));
  function col(r,t){
    return '<div class="card" style="padding:18px"><h3 style="font-size:17px">'+t+'</h3>'+
      row("First full month (rent + NNN)",usd(r.firstFullMonth))+
      row("Average monthly over term",usd(r.avgMonthly))+
      row("Total base rent",usd(r.totalBase))+row("Total NNN charges",usd(r.totalNnn))+
      row("Landlord TI allowance",usd(-r.tiTotal))+
      row("Net total cost of lease",usd(r.netTotal),true)+
      row("Net effective rent (base, after TI and free rent)",usd(r.nerPsf,2)+" /SF/yr")+
      row("Average all-in cost (rent + NNN)",usd(r.avgAllInPsf,2)+" /SF/yr")+
      row("All-in after TI and extra costs",usd(r.effectiveAllInPsf,2)+" /SF/yr")+'</div>';
  }
  var h='<div class="'+(B?"stack g2":"")+'">'+col(A,B?"Space A":"Your lease")+(B?col(B,"Space B"):"")+'</div>';
  if(B&&A.effectiveAllInPsf!=null&&B.effectiveAllInPsf!=null){
    var d=A.netTotal-B.netTotal;
    h+='<div class="card" style="margin-top:14px;padding:16px"><b>'+(Math.abs(d)<1?"The two leases cost about the same over their terms.":(d<0?"Space A":"Space B")+" costs "+usd(Math.abs(d))+" less over its term.")+'</b><div class="fine" style="margin-top:6px">Compare totals only when the terms and square footage are similar. A cheaper rate on a smaller or shorter lease is not always the better deal.</div></div>';
  }
  $("l_out").innerHTML=h;
  var lines=["LEASE COST TOOL","Space A: "+nf(num(val("la_sf")))+" SF, base "+usd(num(val("la_base")),2)+" + NNN "+usd(num(val("la_nnn")),2)+", "+val("la_term")+" yrs","Net total: "+usd(A.netTotal)+" | Net effective rent: "+usd(A.nerPsf,2)+"/SF/yr"];
  if(B)lines.push("Space B net total: "+usd(B.netTotal));
  setSummary("lease",lines);
}

function runAfford(){
  var r=afford({sales:val("a_sales"),pct:val("a_pct"),sf:val("a_sf"),nnn:val("a_nnn"),askBase:val("a_ask")});
  var h='<div class="big">'+usd(r.maxBasePsf,2)+'</div><div class="fine" style="margin-bottom:12px">Highest base rent per SF per year that fits your target</div>';
  h+=row("Total occupancy budget per year",usd(r.maxOccupancyYear))+row("Total occupancy budget per month",usd(r.maxOccupancyMonth))+
     row("Max all-in cost per SF per year",usd(r.maxAllInPsf,2))+row("Max base rent per month",usd(r.maxBaseMonthly))+row("Your sales per SF",usd(r.salesPsf));
  if(r.askPctOfSales!=null){
    h+=row("Occupancy cost at the asking rate",usd(r.askOccupancyYear)+" / yr")+row("That is this share of your sales",pct(r.askPctOfSales,1),true)+row("Sales needed to keep your target at that rate",usd(r.salesNeededForAsk));
  }
  $("a_out").innerHTML=h;
  setSummary("afford",["RENT AFFORDABILITY TOOL","Annual sales: "+usd(num(val("a_sales")))+" | Target occupancy: "+val("a_pct")+"% | SF: "+nf(num(val("a_sf"))),"Max base rent: "+usd(r.maxBasePsf,2)+"/SF/yr"]);
}

function runSpace(){
  var t=SPACE[val("s_type")]||SPACE.office;
  $("s_unit").textContent=t.unit;
  var r=spaceNeeded({type:val("s_type"),count:val("s_count"),growth:val("s_growth")});
  var h='<div class="big">'+nf(r.typical)+' SF</div><div class="fine" style="margin-bottom:12px">Typical need, including your growth allowance</div>';
  h+=row("Tight / efficient layout",nf(r.low)+" SF")+row("Typical layout",nf(r.typical)+" SF")+row("Spacious layout",nf(r.high)+" SF")+
     row("Parking to look for (typical)","about "+nf(r.parkingTypical)+" spaces ("+r.parkRatio+" per 1,000 SF)");
  h+='<p class="fine" style="margin-top:10px">'+t.note+' These are planning rules of thumb. Your layout, equipment and city parking rules can change them, so confirm with a test fit.</p>';
  $("s_out").innerHTML=h;
  setSummary("space",["SPACE NEEDED TOOL",t.label+": "+val("s_count")+" "+t.unit+", growth "+val("s_growth")+"%","Estimate: "+nf(r.low)+" to "+nf(r.high)+" SF (typical "+nf(r.typical)+")"]);
}

function runLoan(){
  var r=loan({price:val("d_price"),noi:val("d_noi"),rate:val("d_rate"),amort:val("d_amort"),dscr:val("d_dscr"),ltv:val("d_ltv"),down:val("d_down"),close:val("d_close")});
  var h='<div class="big">'+usd(r.maxLoan)+'</div><div class="fine" style="margin-bottom:12px">Largest loan this income and price support ('+(r.byLtv!=null?"limited by "+r.binding:"limited by income")+')</div>';
  h+=row("Max annual debt service at your DSCR",usd(r.maxAnnualDs))+row("Loan supported by income (DSCR)",usd(r.byDscr))+
     (r.byLtv!=null?row("Loan allowed by loan-to-value",usd(r.byLtv)):"")+
     (r.maxPrice!=null&&num(val("d_noi"))>0?row("Highest price this income can finance",usd(r.maxPrice)):"");
  if(num(val("d_price"))>0){
    h+='<h3 style="margin:18px 0 8px;font-size:16px">At your down payment</h3>'+
      row("Loan amount",usd(r.loan))+row("Monthly payment",usd(r.monthly))+row("Annual debt service",usd(r.annualDs))+
      row("DSCR",x2(r.dscr))+row("Debt yield",pct(r.debtYield,1))+row("Cash needed (down + closing)",usd(r.cashNeeded),true);
    if(!r.fits)h+='<div class="warn"><ul style="margin:0;padding-left:18px"><li>This loan is larger than the income and loan-to-value limits above. A lender would likely ask for a bigger down payment.</li></ul></div>';
  }
  $("d_out").innerHTML=h;
  setSummary("loan",["LOAN CAPACITY TOOL","Price: "+usd(num(val("d_price")))+" | NOI: "+usd(num(val("d_noi")))+" | Rate: "+val("d_rate")+"% | Amort: "+val("d_amort")+" yrs","Max loan: "+usd(r.maxLoan)+" | DSCR at requested loan: "+x2(r.dscr)]);
}

function runSell(){
  var r=sellerNet({price:val("n_price"),comm:val("n_comm"),payoff:val("n_payoff"),closePct:val("n_close"),other:val("n_other"),basis:val("n_basis"),dep:val("n_dep"),ltcg:val("n_ltcg"),recap:val("n_recap")});
  var h='<div class="big">'+usd(r.netBeforeTax)+'</div><div class="fine" style="margin-bottom:12px">Estimated cash at closing before income tax</div>';
  h+=row("Sale price",usd(num(val("n_price"))))+row("Commission",usd(-r.commission))+row("Title, closing and other costs",usd(-(r.closing+num(val("n_other")))))+row("Loan payoff",usd(-num(val("n_payoff"))))+row("Net before tax",usd(r.netBeforeTax),true);
  if(r.tax!=null){
    h+='<h3 style="margin:18px 0 8px;font-size:16px">Rough tax estimate</h3>'+
      row("Taxable gain over adjusted basis",usd(r.gain))+row("Depreciation recapture",usd(r.recapture))+row("Long-term capital gain",usd(r.capGain))+
      row("Estimated federal tax",usd(-r.tax))+row("Estimated cash after tax",usd(r.afterTax),true);
    h+='<p class="fine" style="margin-top:10px">A 1031 exchange into another investment property may let you defer up to about <b>'+usd(r.deferrable)+'</b> of this tax, if you meet the rules and deadlines (45 days to identify, 180 days to close). Talk to a tax advisor first.</p>';
  }else h+='<p class="fine" style="margin-top:10px">Add your original purchase price to see a rough tax estimate.</p>';
  $("n_out").innerHTML=h;
  setSummary("sell",["SELLER NET PROCEEDS TOOL","Price: "+usd(num(val("n_price")))+" | Payoff: "+usd(num(val("n_payoff"))),"Net before tax: "+usd(r.netBeforeTax)+(r.tax!=null?" | Est. tax: "+usd(r.tax):"")]);
}

var RUN={grm:runGrm,lease:runLease,afford:runAfford,space:runSpace,loan:runLoan,sell:runSell};
function runAll(){Object.keys(RUN).forEach(function(k){RUN[k]();});}

document.querySelectorAll(".tabbtn").forEach(function(b){
  b.addEventListener("click",function(){
    active=b.dataset.tab;
    document.querySelectorAll(".tabbtn").forEach(function(x){x.classList.toggle("on",x===b);});
    document.querySelectorAll(".tab").forEach(function(t){t.hidden=t.id!=="tab-"+active;});
    if(window.gtag)gtag("event","tool_tab",{tool:active});
    history.replaceState(null,"","#"+active);
  });
});
document.querySelectorAll("#toolsApp input,#toolsApp select").forEach(function(el){
  el.addEventListener("input",function(){var t=el.closest(".tab");if(t){var k=t.id.replace("tab-","");if(RUN[k])RUN[k]();}});
  el.addEventListener("change",function(){var t=el.closest(".tab");if(t){var k=t.id.replace("tab-","");if(RUN[k])RUN[k]();}});
});
$("l_useb").addEventListener("change",function(){$("lb_wrap").hidden=!this.checked;runLease();});

/* live loan rate suggestion (10-year Treasury + spread) */
var rateTouched=false;$("d_rate").addEventListener("input",function(){rateTouched=true;});
fetch("/api/rates").then(function(r){return r.json();}).then(function(j){
  if(j&&j.rates&&j.rates.ten){
    var s=Math.round((j.rates.ten+2.25)*100)/100;
    $("d_ratehint").textContent="Suggested: "+s+"% (10-year Treasury "+j.rates.ten+"% plus 2.25%). Your lender's quote will differ."+(j.fallback?" Live rate unavailable, using a recent value.":"");
    if(!rateTouched){$("d_rate").value=s;runLoan();}
  }
}).catch(function(){});

/* deep link to a tab */
var h=(location.hash||"").replace("#","");
if(h&&document.querySelector('.tabbtn[data-tab="'+h+'"]'))document.querySelector('.tabbtn[data-tab="'+h+'"]').click();

/* lead capture */
var HS="https://api.hsforms.com/submissions/v3/integration/submit/243150086/b96255f0-f5d9-4d6b-89da-855d32642640";
$("leadForm").addEventListener("submit",async function(e){
  e.preventDefault();var f=e.target,st=$("leadStatus"),btn=f.querySelector("button[type=submit]");
  var g=function(n){return (f.elements[n].value||"").trim();};
  var lines=[summaries[active]||"TOOLS PAGE SUBMISSION"];
  if(g("message"))lines.push("Message: "+g("message"));
  var v={firstname:g("firstname"),lastname:g("lastname"),email:g("email"),mobilephone:g("phone"),additional_notes:lines.join("\n")};
  var payload={fields:Object.keys(v).filter(function(k){return v[k]!=="";}).map(function(k){return{name:k,value:v[k]};}),context:{pageUri:location.href,pageName:document.title}};
  btn.disabled=true;st.className="status-message";st.style.display="block";st.textContent="Submitting...";
  try{var res=await fetch(HS,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if(!res.ok)throw new Error("rejected");
    if(window.gtag)gtag("event","generate_lead",{form:"tools_"+active});
    f.reset();st.className="status-message success";st.textContent="Thank you. Luis will review your numbers and contact you soon.";
  }catch(err){st.className="status-message error";st.textContent="Something went wrong. Please call 713-431-2622 or email Luis.montoya@expcommercial.com.";}
  btn.disabled=false;
});
document.getElementById("year").textContent=new Date().getFullYear();
runAll();
})();
