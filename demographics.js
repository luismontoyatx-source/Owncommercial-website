(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var P=[];
var f={
  int:function(v){return v==null?"n/a":Math.round(v).toLocaleString("en-US");},
  usd:function(v,top){return v==null?"n/a":"$"+Math.round(v).toLocaleString("en-US")+(top?"+":"");},
  pct:function(v){return v==null?"n/a":v.toFixed(1)+"%";},
  chg:function(v){return v==null?"n/a":(v>0?"+":"")+v.toFixed(1)+"%";},
  num:function(v){return v==null?"n/a":v.toFixed(2);},
  min:function(v){return v==null?"n/a":v.toFixed(1)+" min";}
};
/* metric, label, formatter, which direction is "higher is more" (for highlighting only) */
var ROWS=[
  ["pop","Population",function(p){return f.int(p.pop)+(p.est?" (2020 Census)":"");}],
  ["chg","Change since April 2020",function(p){return f.chg(p.chg);}],
  ["hh","Households",function(p){return f.int(p.hh);}],
  ["mhi","Median household income",function(p){return f.usd(p.mhi,p.mhiTop);}],
  ["hval","Median home value",function(p){return f.usd(p.hval);}],
  ["rent","Median monthly rent",function(p){return f.usd(p.rent);}],
  ["own","Own their home",function(p){return f.pct(p.own);}],
  ["ba","Bachelor's degree or higher",function(p){return f.pct(p.ba);}],
  ["hisp","Hispanic or Latino",function(p){return f.pct(p.hisp);}],
  ["fb","Foreign-born",function(p){return f.pct(p.fb);}],
  ["u18","Under 18",function(p){return f.pct(p.u18);}],
  ["o65","Age 65 and over",function(p){return f.pct(p.o65);}],
  ["pph","People per household",function(p){return f.num(p.pph);}],
  ["pov","In poverty",function(p){return f.pct(p.pov);}],
  ["lf","In the labor force (age 16+)",function(p){return f.pct(p.lf);}],
  ["trav","Average commute",function(p){return f.min(p.trav);}],
  ["emp","Jobs at employer businesses (2023)",function(p){return f.int(p.emp);}],
  ["est2","Employer businesses (2023)",function(p){return f.int(p.est2);}],
  ["retpc","Retail sales per person (2022)",function(p){return f.usd(p.retpc);}]
];
var HI=["pop","chg","hh","mhi","hval","rent","ba","emp","est2","retpc"];

function render(){
  var sel=["cmpA","cmpB","cmpC"].map(function(id){var v=$(id).value;return v===""?null:P[+v];}).filter(Boolean);
  var out=$("cmpOut");
  if(!sel.length){out.innerHTML="";return;}
  var cols=sel.concat([P.filter(function(p){return p.n==="Texas";})[0],P.filter(function(p){return p.n==="United States";})[0]]);
  var h='<table class="dtable" style="min-width:'+(260+cols.length*150)+'px"><thead><tr><th>Measure</th>'+cols.map(function(p){return "<th>"+p.n+"</th>";}).join("")+"</tr></thead><tbody>";
  ROWS.forEach(function(r){
    var vals=sel.map(function(p){return p[r[0]];});
    var best=null;
    if(sel.length>1&&HI.indexOf(r[0])>-1){var ok=vals.filter(function(v){return v!=null;});if(ok.length>1)best=Math.max.apply(null,ok);}
    h+="<tr><td>"+r[1]+"</td>"+cols.map(function(p,i){
      var isBase=i>=sel.length;
      var win=(!isBase&&best!=null&&p[r[0]]===best)?' class="win"':"";
      return "<td"+win+(isBase?' style="color:var(--muted);font-style:italic"':"")+">"+r[2](p)+"</td>";
    }).join("")+"</tr>";
  });
  h+="</tbody></table><p class=\"fine\">The brightest value in a row is the highest of the places you picked. Higher is not always better: it depends on whether you are a tenant, an owner or an investor.</p>";
  out.innerHTML=h;
  if(window.gtag)gtag("event","demographics_compare",{places:sel.map(function(p){return p.n;}).join(" | ")});
}

fetch("demographics-data.json").then(function(r){return r.json();}).then(function(j){
  P=j.places;
  var groups={};
  P.forEach(function(p,i){if(p.t==="Baseline")return;var g=p.m+" - "+p.t+(p.t==="County"?" counties":" cities and suburbs");(groups[g]=groups[g]||[]).push([i,p.n]);});
  var opt='<option value="">None</option>';
  Object.keys(groups).forEach(function(g){opt+='<optgroup label="'+g+'">'+groups[g].map(function(x){return '<option value="'+x[0]+'">'+x[1]+"</option>";}).join("")+"</optgroup>";});
  ["cmpA","cmpB","cmpC"].forEach(function(id){$(id).innerHTML=opt;$(id).addEventListener("change",render);});
  var find=function(n){for(var i=0;i<P.length;i++)if(P[i].n===n)return i;return "";};
  $("cmpA").value=find("Harris County");$("cmpB").value=find("Dallas County");$("cmpC").value=find("Travis County");
  render();
}).catch(function(){$("cmpOut").innerHTML='<p class="fine">The comparison tool could not load. Please refresh the page.</p>';});
})();
