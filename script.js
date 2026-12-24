(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
var mode=document.body.dataset.mode||"standard";
var results=[],soundOn=localStorage.getItem("np-sound")!=="off";
var themeBtn=$("themeBtn");
function applyTheme(t){document.body.classList.toggle("light",t==="light");localStorage.setItem("np-theme",t)}
applyTheme(localStorage.getItem("np-theme")||"dark");
if(themeBtn)themeBtn.onclick=function(){applyTheme(document.body.classList.contains("light")?"dark":"light")};
var soundBtn=$("soundBtn");
function syncSound(){if(soundBtn)soundBtn.textContent=soundOn?"🔊 Sound on":"🔇 Sound off"}
syncSound();
if(soundBtn)soundBtn.onclick=function(){soundOn=!soundOn;localStorage.setItem("np-sound",soundOn?"on":"off");syncSound()};
function beep(){if(!soundOn)return;try{var C=new(window.AudioContext||window.webkitAudioContext)(),o=C.createOscillator(),g=C.createGain();o.frequency.value=880;g.gain.setValueAtTime(.12,C.currentTime);g.gain.exponentialRampToValueAtTime(.001,C.currentTime+.25);o.connect(g);g.connect(C.destination);o.start();o.stop(C.currentTime+.25)}catch(e){}}
/* Unbiased integer in [0,n) via rejection sampling */
function randBelow(n){
  if(!window.crypto||!crypto.getRandomValues)throw new Error("Secure randomness is not available in this browser.");
  var max=Math.floor(4294967296/n)*n,buf=new Uint32Array(1),x;
  do{crypto.getRandomValues(buf);x=buf[0]}while(x>=max);
  return x%n;
}
function randInt(min,max){return min+randBelow(max-min+1)}
function err(m){var e=$("error");if(e)e.textContent=m||""}
function pool(min,max){
  var arr=[];
  for(var v=min;v<=max;v++){
    if(mode==="even"&&Math.abs(v%2)!==0)continue;
    if(mode==="odd"&&Math.abs(v%2)!==1)continue;
    arr.push(v);
  }
  return arr;
}
function generate(){
  err("");
  var min=Number($("min").value),max=Number($("max").value),qty=parseInt($("qty").value,10);
  var dup=$("dup")?$("dup").checked:false;
  if(mode==="norepeat"||mode==="lottery"||mode==="sequence")dup=false;
  if(!isFinite(min)||!isFinite(max)||!isFinite(qty)){err("Please enter valid numbers in every field.");return}
  if(min>max){err("Minimum must be less than or equal to maximum.");return}
  if(qty<1||qty>1000){err("Quantity must be between 1 and 1000.");return}
  var out=[];
  try{
    if(mode==="decimal"){
      var prec=parseInt($("precision").value,10),scale=Math.pow(10,prec);
      var lo=Math.ceil(min*scale),hi=Math.floor(max*scale);
      if(hi<lo){err("Range is too small for that many decimal places.");return}
      if(!dup&&qty>hi-lo+1){err("Not enough unique values in that range for "+qty+" numbers.");return}
      var seen={};
      while(out.length<qty){var v=randInt(lo,hi)/scale;var k=v.toFixed(prec);if(!dup&&seen[k])continue;seen[k]=1;out.push(Number(k))}
    }else{
      min=Math.ceil(min);max=Math.floor(max);
      var p=pool(min,max);
      if(!p.length){err("No "+mode+" numbers exist in that range.");return}
      if(!dup&&qty>p.length){err("Only "+p.length+" unique numbers exist in that range — reduce the quantity or allow duplicates.");return}
      if(dup){for(var i=0;i<qty;i++)out.push(p[randBelow(p.length)])}
      else{var copy=p.slice();for(var j=0;j<qty;j++){var idx=randBelow(copy.length);out.push(copy[idx]);copy.splice(idx,1)}}
    }
  }catch(e){err(e.message);return}
  var sort=$("sort")?$("sort").value:"none";
  if(mode==="lottery"&&sort==="none")sort="asc";
  if(sort==="asc")out.sort(function(a,b){return a-b});
  if(sort==="desc")out.sort(function(a,b){return b-a});
  results=out; /* actual results fixed before animation */
  animate(out);render(out);saveHistory(out);beep();
}
function fmt(v){return mode==="decimal"?v.toFixed(parseInt($("precision").value,10)):String(v)}
function animate(out){
  var big=$("big");if(!big)return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){big.textContent=out.map(fmt).join(", ");return}
  var min=Number($("min").value)||1,max=Number($("max").value)||100,steps=0;
  var iv=setInterval(function(){
    big.textContent=String(randInt(Math.ceil(Math.min(min,max)),Math.floor(Math.max(min,max))));
    if(++steps>=10){clearInterval(iv);big.textContent=out.length===1?fmt(out[0]):out.length+" numbers";}
  },55);
}
function render(out){
  var box=$("balls");box.innerHTML="";
  out.forEach(function(v,i){
    var b=document.createElement("button");b.className="ball";b.textContent=fmt(v);
    b.title="Copy "+fmt(v);b.style.animationDelay=(i*40)+"ms";
    b.onclick=function(){copyText(fmt(v))};box.appendChild(b);
  });
  $("counter").textContent=out.length?out.length+" result"+(out.length>1?"s":"")+" generated":"";
}
function copyText(t){
  function done(){err("Copied: "+t)}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,function(){fallback()});
  else fallback();
  function fallback(){var ta=document.createElement("textarea");ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");done()}catch(e){err("Copy failed — select the number manually.")}ta.remove()}
}
function download(name,text,type){
  var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:type}));a.download=name;a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
}
function saveHistory(out){
  var h=[];try{h=JSON.parse(localStorage.getItem("np-history")||"[]")}catch(e){}
  h.unshift({t:new Date().toLocaleString(),mode:mode,values:out.map(fmt)});
  localStorage.setItem("np-history",JSON.stringify(h.slice(0,50)));renderHistory();
}
function renderHistory(){
  var box=$("history");if(!box)return;var h=[];
  try{h=JSON.parse(localStorage.getItem("np-history")||"[]")}catch(e){}
  box.innerHTML=h.length?h.map(function(x){return "<p><strong>"+x.values.join(", ")+"</strong><br><small>"+x.t+" · "+x.mode+"</small></p>"}).join(""):"<p>No history yet. Generate your first numbers above.</p>";
}
renderHistory();
if($("generate"))$("generate").onclick=generate;
if($("again"))$("again").onclick=generate;
if($("clear"))$("clear").onclick=function(){results=[];$("balls").innerHTML="";$("big").textContent="?";$("counter").textContent="";err("")};
if($("copyAll"))$("copyAll").onclick=function(){if(!results.length){err("Generate numbers first.");return}copyText(results.map(fmt).join(", "))};
if($("dlTxt"))$("dlTxt").onclick=function(){if(!results.length){err("Generate numbers first.");return}download("numberpick-results.txt",results.map(fmt).join("\n"),"text/plain")};
if($("dlCsv"))$("dlCsv").onclick=function(){if(!results.length){err("Generate numbers first.");return}download("numberpick-results.csv","number\n"+results.map(fmt).join("\n"),"text/csv")};
if($("clearHistory"))$("clearHistory").onclick=function(){localStorage.removeItem("np-history");renderHistory()};
document.querySelectorAll("[data-preset]").forEach(function(b){
  b.onclick=function(){var p=b.dataset.preset.split("-");$("min").value=p[0];$("max").value=p[1];generate()};
});
document.addEventListener("keydown",function(e){
  if(e.code==="Space"&&!/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)){e.preventDefault();generate()}
});
})();
