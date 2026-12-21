// GENERATED 2026-12-20 from the Foundation page code (the page's own script scoring), so the site and the page give the SAME accuracy.
// Do not edit by hand: re-generate with tools/make_trs_ts.py if the page scoring ever changes.
// deno-lint-ignore-file
// @ts-nocheck
var TRS=(function(){
var CY={'а':'a','б':'b','в':'v','г':'g','д':'d','е':'e','ё':'yo','ж':'j','з':'z','и':'i','й':'y','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p','р':'r','с':'s','т':'t','у':'u','ф':'f','х':'x','ц':'ts','ч':'ch','ш':'sh','щ':'shch','ъ':"'",'ы':'i','ь':'','э':'e','ю':'yu','я':'ya','ў':"o'",'қ':'q','ғ':"g'",'ҳ':'h','ҷ':'j'};
function translit(s){return s.replace(/[Ѐ-ӿ]/g,function(c){var l=c.toLowerCase();return CY.hasOwnProperty(l)?CY[l]:c})}
function normUz(s){
  s=translit(String(s||'').toLowerCase()).replace(/[‘’ʻʼ`´′ʹ]/g,"'");
  s=s.replace(/'/g,'').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  return s?s.split(' '):[]}
function normEn(s){
  s=String(s||'').toLowerCase().replace(/[‘’ʼ`´]/g,"'").replace(/<[^>]+>/g,' ').replace(/\[[^\]]*\]/g,' ');
  s=s.replace(/[^a-z0-9'\s]/g,' ').replace(/(^|\s)'+|'+(\s|$)/g,'$1$2').replace(/\s+/g,' ').trim();
  return s?s.split(' '):[]}
function lev1(a,b){ // true if edit distance <=1
  if(a===b)return true;var la=a.length,lb=b.length;if(Math.abs(la-lb)>1)return false;
  var i=0,j=0,e=0;while(i<la&&j<lb){if(a[i]===b[j]){i++;j++}else{if(++e>1)return false;if(la>lb)i++;else if(lb>la)j++;else{i++;j++}}}
  return e+(la-i)+(lb-j)<=1}
function wsc(r,s,en){
  if(r===s)return 1;
  var m=Math.min(r.length,s.length),M=Math.max(r.length,s.length);
  if(m>=5&&lev1(r,s))return .9;
  var p=0;while(p<m&&r[p]===s[p])p++;
  if(en){if(p>=4&&p/M>=.6)return .7;return 0}
  if(p>=Math.min(4,m)&&p>=3&&p/M>=.5)return p/M;
  return 0}
function softF1(R,S,en){
  if(!R.length||!S.length)return 0;
  var used=new Array(S.length),tot=0;
  for(var i=0;i<R.length;i++){var b=0,bj=-1;for(var j=0;j<S.length;j++){if(used[j])continue;var v=wsc(R[i],S[j],en);if(v>b){b=v;bj=j;if(v===1)break}}if(bj>=0){used[bj]=1;tot+=b}}
  var P=tot/S.length,Rc=tot/R.length;return P+Rc?2*P*Rc/(P+Rc):0}
function lcsR(R,S,en){var n=R.length,m=S.length;if(!n||!m)return 0;var prev=new Array(m+1).fill(0),cur;
  for(var i=1;i<=n;i++){cur=new Array(m+1).fill(0);for(var j=1;j<=m;j++){cur[j]=Math.max(prev[j],cur[j-1],wsc(R[i-1],S[j-1],en)>=.5?prev[j-1]+1:0)}prev=cur}
  var l=prev[m];var P=l/m,Rc=l/n;return P+Rc?2*P*Rc/(P+Rc):0}
function grams(a,n){var m={},c=0;for(var i=0;i+n<=a.length;i++){var k=a.slice(i,i+n);m[k]=(m[k]||0)+1;c++}return[m,c]}
function dice(a,b){var A=grams(' '+a+' ',3),B=grams(' '+b+' ',3);if(!A[1]||!B[1])return 0;var x=0;for(var k in A[0])if(B[0][k])x+=Math.min(A[0][k],B[0][k]);return 2*x/(A[1]+B[1])}
function bigF1(R,S){
  if(R.length<2||S.length<2)return 0;var A={},B={},ca=0,cb=0,x=0,i;
  for(i=0;i+1<R.length;i++){var k=R[i]+' '+R[i+1];A[k]=(A[k]||0)+1;ca++}
  for(i=0;i+1<S.length;i++){var k2=S[i]+' '+S[i+1];B[k2]=(B[k2]||0)+1;cb++}
  for(var q in A)if(B[q])x+=Math.min(A[q],B[q]);
  var P=x/cb,Rc=x/ca;return P+Rc?2*P*Rc/(P+Rc):0}
/* which reference tokens are matched (in order) by the student text: returns array of 0/1 per reference token */
function alignMask(R,S,en){var n=R.length,m=S.length,w=m+1,T=new Uint16Array((n+1)*w),i,j,out=new Array(n).fill(0);
  if(!n||!m)return out;
  for(i=1;i<=n;i++)for(j=1;j<=m;j++){var a=T[(i-1)*w+j],b=T[i*w+j-1],c=wsc(R[i-1],S[j-1],en)>=.5?T[(i-1)*w+j-1]+1:0;T[i*w+j]=a>b?(a>c?a:c):(b>c?b:c)}
  i=n;j=m;
  while(i>0&&j>0){var v=T[i*w+j];
    if(wsc(R[i-1],S[j-1],en)>=.5&&v===T[(i-1)*w+j-1]+1){out[i-1]=1;i--;j--}
    else if(T[(i-1)*w+j]===v)i--;else j--}
  return out}
var STOPUZ={};'va bu u ham bilan uchun yoki lekin ammo bir edi ekan emas ya ni da ga dan ki deb esa shu endi hamda chto eto kak dlya ili pri ego eyo ona oni byl bylo byla tak dlja kotoryi kotoraya kotoroe'.split(' ').forEach(function(w){STOPUZ[w]=1});
function contUz(t){var c=t.filter(function(w){return w.length>2&&!STOPUZ[w]});return c.length?c:t}
/* meaning check for one Uzbek sentence: order does not matter; word endings may differ */
function meaning(ref,st){var R=contUz(normUz(ref)),S=contUz(normUz(st));if(!R.length||!S.length)return{rec:0,s:0};
  var used=[],tot=0;for(var i=0;i<R.length;i++){var b=0,bj=-1;for(var j=0;j<S.length;j++){if(used[j])continue;var v=wsc(R[i],S[j],false);if(v>b){b=v;bj=j;if(v===1)break}}if(bj>=0){used[bj]=1;tot+=b}}
  var rec=tot/R.length,f=softF1(R,S,false);return{rec:rec,s:.6*rec+.4*f}}
/* one sentence, Uzbek */
function simUz(ref,st){var R=normUz(ref),S=normUz(st);if(!R.length||!S.length)return 0;
  return .35*softF1(R,S,false)+.15*dice(R.join(' '),S.join(' '))+.5*lcsR(R,S,false)}
/* one script box, English */
function simEn(ref,st){var R=normEn(ref),S=normEn(st);if(!R.length||!S.length)return 0;
  return .5*softF1(R,S,true)+.25*bigF1(R,S)+.25*lcsR(R,S,true)}
function points(s,lo,hi,e){var x=(s-lo)/(hi-lo);x=Math.max(0,Math.min(1,x));x=Math.pow(x,e||1.3);return Math.max(1,Math.min(20,Math.round(1+19*x)))}
return{alignMask:alignMask,meaning:meaning,normUz:normUz,normEn:normEn,simUz:simUz,simEn:simEn,points:points,softF1:softF1,dice:dice,words:function(s,en){return(en?normEn(s):normUz(s)).length}}})();

export function scriptAcc(items, typed) {
  var sp = {}; items.forEach(function (it) { if (it.sp) sp[String(it.sp).toLowerCase()] = 1 });
  function clean(v){ /* remove speaker labels the student typed, e.g. "Amber:" */
    return v.split(/\n/).map(function(l){var m=l.match(/^\s*([A-Za-z][A-Za-z .'-]{0,24}?)\s*[:：]\s*/);if(m&&(sp[m[1].trim().toLowerCase()]))return l.slice(m[0].length);return l}).join('\n')}
  var R = [];
  items.forEach(function (it) { R = R.concat(TRS.normEn(it.t)) });
  var tk = TRS.normEn(clean(String(typed || '')).trim());
  function l1(a,b){if(a===b)return true;var la=a.length,lb=b.length;if(Math.abs(la-lb)>1)return false;var i=0,j=0,e=0;while(i<la&&j<lb){if(a[i]===b[j]){i++;j++}else{if(++e>1)return false;if(la>lb)i++;else if(lb>la)j++;else{i++;j++}}}return e+(la-i)+(lb-j)<=1}
  function tp(a,b){if(a.length!==b.length)return false;for(var i=0;i+1<a.length;i++){if(a[i]!==b[i]){return a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)}}return false}
  function w3(r,s){if(r===s)return 2;var m=Math.min(r.length,s.length),M=Math.max(r.length,s.length);if(m>=5&&(l1(r,s)||tp(r,s)))return 1;var p=0;while(p<m&&r[p]===s[p])p++;if(p>=4&&p/M>=.6)return 1;return 0}
  function pairsOf(R,S){var n=R.length,m=S.length,w=m+1,T=new Uint16Array((n+1)*w),i,j,ex=0,ap=0,list=[];
    for(i=1;i<=n;i++)for(j=1;j<=m;j++){var a=T[(i-1)*w+j],b=T[i*w+j-1],c=w3(R[i-1],S[j-1])>0?T[(i-1)*w+j-1]+1:0;T[i*w+j]=Math.max(a,b,c)}
    i=n;j=m;while(i>0&&j>0){var v=T[i*w+j],x=w3(R[i-1],S[j-1]);if(x>0&&v===T[(i-1)*w+j-1]+1){if(x===2)ex++;else list.push([S[j-1],R[i-1]]);ap++;i--;j--}else if(T[(i-1)*w+j]===v)i--;else j--}
    return{ap:ap,ex:ex,list:list.reverse()}}
  function pct(R,S){var p=pairsOf(R,S),n=R.length,m=S.length;return{acc:Math.max(n,m)?p.ap/Math.max(n,m):0,sp:p.ap?p.ex/p.ap:1,ap:p.ap,ex:p.ex,list:p.list}}
  var p = pct(R, tk);
  return { acc: p.acc, words: R.length, typed: tk.length };
}
