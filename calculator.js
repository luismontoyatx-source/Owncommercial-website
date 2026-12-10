function setLanguage(lang){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-en]").forEach(el=>{el.textContent=el.dataset[lang]});
  document.getElementById("btn-en").classList.toggle("active",lang==="en");
  document.getElementById("btn-es").classList.toggle("active",lang==="es");
}
document.getElementById("year").textContent=new Date().getFullYear();
setLanguage("en");
(function(){
  const $=id=>document.getElementById(id),n=id=>parseFloat($(id).value)||0;
  const usd=v=>(v<0?"-":"")+"$"+Math.round(Math.abs(v)).toLocaleString("en-US");
  function calc(){
    const price=n("price"),down=price*Math.min(100,Math.max(0,n("down")))/100,loan=price-down;
    const r=n("rate")/100/12,N=Math.max(1,Math.round(n("term")*12));
    const pi=loan<=0?0:(r===0?loan/N:loan*r/(1-Math.pow(1+r,-N)));
    const opex=n("opex")/12,own=pi+opex,rent=n("rent");
    let bal=loan,paid=0;
    for(let i=0;i<Math.min(60,N)&&bal>0;i++){const int=bal*r,pr=pi-int;paid+=pr;bal-=pr;}
    $("oMonthly").textContent=usd(own);$("oDown").textContent=usd(down);$("oLoan").textContent=usd(loan);
    $("oPI").textContent=usd(pi);$("oOpex").textContent=usd(opex);$("oRent").textContent=usd(rent);
    $("oDiff").textContent=usd(own-rent);$("oEq").textContent=usd(paid);
  }
  document.querySelectorAll(".calc input").forEach(i=>i.addEventListener("input",calc));
  calc();
})();
