/*!
 * sudoku-engine — Sudoku generator and human-style logical solver in plain JavaScript.
 * Unique-solution puzzles in four difficulty levels, graded by the techniques a person needs
 * (singles, pointing/claiming, pairs, triples, X-Wing, Swordfish, XY-Wing, XYZ-Wing, quads),
 * step-by-step hints with explanations, seeded (reproducible) generation.
 *
 * Play it: https://kartario.com/sudoku/
 * MIT License (c) 2026 Kartario
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else global.Sudoku = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
/* A grid is an array of 81 numbers, 0 = empty, cell i = row*9 + column.
   Candidates are bitmasks: bit d-1 set means "d is still possible here". */
var SD_UNITS=[], SD_PEERS=[], SD_CU=[];   /* 27 units (9 rows, 9 columns, 9 boxes); peers of each cell; units of each cell */
(function(){
  var r,c,b,i;
  for(r=0;r<9;r++){ var a=[]; for(c=0;c<9;c++) a.push(r*9+c); SD_UNITS.push(a); }
  for(c=0;c<9;c++){ a=[]; for(r=0;r<9;r++) a.push(r*9+c); SD_UNITS.push(a); }
  for(b=0;b<9;b++){ a=[]; var r0=(b/3|0)*3, c0=b%3*3; for(r=0;r<3;r++) for(c=0;c<3;c++) a.push((r0+r)*9+c0+c); SD_UNITS.push(a); }
  for(i=0;i<81;i++){ SD_CU.push([i/9|0, 9+i%9, 18+((i/27|0)*3+(i%9/3|0))]); }
  for(i=0;i<81;i++){ var s={}; SD_CU[i].forEach(function(u){ SD_UNITS[u].forEach(function(j){ if(j!==i) s[j]=1; }); }); SD_PEERS.push(Object.keys(s).map(Number)); }
})();
var SD_BITS=[]; (function(){ for(var m=0;m<512;m++){ var n=0,x=m; while(x){ n+=x&1; x>>=1; } SD_BITS.push(n); } })();
function sdDigit(m){ for(var d=1;d<=9;d++) if(m===1<<(d-1)) return d; return 0; }
function sdDigits(m){ var a=[]; for(var d=1;d<=9;d++) if(m&(1<<(d-1))) a.push(d); return a; }
function sdRow(i){ return i/9|0; } function sdCol(i){ return i%9; } function sdBox(i){ return (i/27|0)*3+(i%9/3|0); }
/* deterministic PRNG (mulberry32), so a puzzle can be reproduced from its seed */
function sdRng(seed){ var a=seed>>>0; return function(){ a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function sdShuffle(a,rnd){ for(var i=a.length-1;i>0;i--){ var j=Math.floor(rnd()*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }

/* candidates of every empty cell by the basic rules (no logical eliminations yet) */
function sdCands(g){
  var c=new Array(81);
  for(var i=0;i<81;i++){
    if(g[i]){ c[i]=0; continue; }
    var m=511, p=SD_PEERS[i]; for(var k=0;k<p.length;k++){ var v=g[p[k]]; if(v) m&=~(1<<(v-1)); }
    c[i]=m;
  }
  return c;
}
/* true if no unit contains the same digit twice */
function sdValid(g){
  for(var u=0;u<27;u++){ var seen=0, a=SD_UNITS[u]; for(var k=0;k<9;k++){ var v=g[a[k]]; if(!v) continue; var b=1<<(v-1); if(seen&b) return false; seen|=b; } }
  return true;
}
/* number of solutions (stops at limit), bitmask backtracking; sol receives the first solution */
function sdCount(g0,limit,sol,rnd){
  limit=limit||2; var g=Array.prototype.slice.call(g0), row=new Int32Array(9), col=new Int32Array(9), box=new Int32Array(9), n=0, empt=[];
  for(var i=0;i<81;i++){ var v=g[i]; if(v){ var b=1<<(v-1), r=sdRow(i), c=sdCol(i), x=sdBox(i); if((row[r]|col[c]|box[x])&b) return 0; row[r]|=b; col[c]|=b; box[x]|=b; } else empt.push(i); }
  function rec(left){
    if(!left){ n++; if(sol&&n===1) for(var k=0;k<81;k++) sol[k]=g[k]; return n>=limit; }
    /* cell with the fewest options first */
    var bi=-1, bm=0, bc=10;
    for(var t=0;t<left;t++){ var j=empt[t]; var m=~(row[sdRow(j)]|col[sdCol(j)]|box[sdBox(j)])&511, cnt=SD_BITS[m]; if(cnt<bc){ bc=cnt; bi=t; bm=m; if(cnt<=1) break; } }
    if(!bc) return false;
    var cell=empt[bi]; empt[bi]=empt[left-1]; empt[left-1]=cell;
    var r=sdRow(cell), c=sdCol(cell), x=sdBox(cell), ds=sdDigits(bm); if(rnd) sdShuffle(ds,rnd);
    for(var q=0;q<ds.length;q++){ var b=1<<(ds[q]-1);
      g[cell]=ds[q]; row[r]|=b; col[c]|=b; box[x]|=b;
      if(rec(left-1)) return true;
      row[r]&=~b; col[c]&=~b; box[x]&=~b; g[cell]=0; }
    empt[left-1]=empt[bi]; empt[bi]=cell;
    return false;
  }
  rec(empt.length);
  return n;
}
/* a random complete grid */
function sdFull(rnd){ var g=new Array(81).fill(0), s=new Array(81); sdCount(g,1,s,rnd); return s; }

/* ---------- logical solver ----------
   Each step: {t: technique id, lv: level, set: [cell, digit] or elim: [[cell, mask], ...], cells: the cells that justify it, unit, d: digit}.
   Technique levels: 1 singles, 2 pointing/claiming, 3 pairs and triples, 4 X-Wing, Swordfish, XY-Wing, XYZ-Wing, quads. */
function sdStep(g,c){
  var i,u,k,d,b,a,cells;
  /* 1. naked single: one candidate left in a cell */
  for(i=0;i<81;i++) if(!g[i] && SD_BITS[c[i]]===1) return {t:'naked1',lv:1,set:[i,sdDigit(c[i])]};
  /* empty cell without candidates: contradiction */
  for(i=0;i<81;i++) if(!g[i] && !c[i]) return {t:'bad',lv:9};
  /* 1. hidden single: a digit fits only one cell of a unit (boxes first, people spot those most easily) */
  var order=[18,19,20,21,22,23,24,25,26,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];
  for(var o=0;o<27;o++){ u=order[o]; a=SD_UNITS[u];
    for(d=1;d<=9;d++){ b=1<<(d-1); var at=-1, cnt=0, placed=false;
      for(k=0;k<9;k++){ var j=a[k]; if(g[j]===d){ placed=true; break; } if(c[j]&b){ cnt++; at=j; } }
      if(!placed && cnt===1) return {t:'hidden1',lv:1,set:[at,d],unit:u,d:d};
      if(!placed && cnt===0) return {t:'bad',lv:9};
    } }
  var el;
  /* 2. pointing / claiming: inside a box a digit is confined to one row or column, so remove it from the rest of that line (and vice versa) */
  for(u=18;u<27;u++){ a=SD_UNITS[u];
    for(d=1;d<=9;d++){ b=1<<(d-1); cells=a.filter(function(j){ return c[j]&b; }); if(cells.length<2) continue;
      var rs=cells.map(sdRow), cs=cells.map(sdCol);
      if(rs.every(function(r){ return r===rs[0]; })){ el=elimUnit(c,SD_UNITS[rs[0]],b,cells); if(el.length) return {t:'pointing',lv:2,elim:el,cells:cells,unit:u,line:rs[0],d:d}; }
      if(cs.every(function(x){ return x===cs[0]; })){ el=elimUnit(c,SD_UNITS[9+cs[0]],b,cells); if(el.length) return {t:'pointing',lv:2,elim:el,cells:cells,unit:u,line:9+cs[0],d:d}; }
    } }
  for(u=0;u<18;u++){ a=SD_UNITS[u];
    for(d=1;d<=9;d++){ b=1<<(d-1); cells=a.filter(function(j){ return c[j]&b; }); if(cells.length<2) continue;
      var bx=cells.map(sdBox);
      if(bx.every(function(x){ return x===bx[0]; })){ el=elimUnit(c,SD_UNITS[18+bx[0]],b,cells); if(el.length) return {t:'claiming',lv:2,elim:el,cells:cells,unit:u,box:18+bx[0],d:d}; }
    } }
  /* 3. naked and hidden pairs and triples; 4. quads */
  for(var size=2;size<=4;size++){
    var lv=size<4?3:4;
    for(u=0;u<27;u++){ a=SD_UNITS[u];
      var free=a.filter(function(j){ return !g[j]; }); if(free.length<=size) continue;
      /* naked: `size` cells holding exactly `size` digits between them */
      var cand=free.filter(function(j){ return SD_BITS[c[j]]<=size; }), res=null;
      combos(cand,size,function(set){ var m=0; set.forEach(function(j){ m|=c[j]; }); if(SD_BITS[m]!==size) return false;
        var e=elimUnit(c,a,m,set); if(e.length){ res={t:size===2?'nakedPair':size===3?'nakedTriple':'nakedQuad',lv:lv,elim:e,cells:set.slice(),unit:u,mask:m}; return true; } return false; });
      if(res) return res;
      /* hidden: `size` digits that fit only `size` cells of the unit */
      var ds=[]; for(d=1;d<=9;d++){ b=1<<(d-1); if(a.some(function(j){ return g[j]===d; })) continue; var n=a.filter(function(j){ return c[j]&b; }).length; if(n>=2&&n<=size) ds.push(d); }
      combos(ds,size,function(set){ var m=0; set.forEach(function(x){ m|=1<<(x-1); });
        var where=a.filter(function(j){ return c[j]&m; }); if(where.length!==size) return false;
        var e=[]; where.forEach(function(j){ if(c[j]&~m) e.push([j,c[j]&~m]); });
        if(e.length){ res={t:size===2?'hiddenPair':size===3?'hiddenTriple':'hiddenQuad',lv:lv,elim:e,cells:where,unit:u,mask:m}; return true; } return false; });
      if(res) return res;
    }
    if(size===2){ var f=fish(c,2); if(f) return f; var w=xywing(g,c); if(w) return w; }
    if(size===3){ f=fish(c,3); if(f) return f; w=xyzwing(g,c); if(w) return w; }
  }
  return null;
}
function elimUnit(c,unit,mask,keep){ var e=[]; for(var k=0;k<9;k++){ var j=unit[k]; if(keep.indexOf(j)>=0) continue; if(c[j]&mask) e.push([j,c[j]&mask]); } return e; }
function combos(arr,k,fn){ var pick=[]; function rec(s){ if(pick.length===k) return fn(pick); for(var t=s;t<arr.length;t++){ pick.push(arr[t]); if(rec(t+1)) return true; pick.pop(); } return false; } return rec(0); }
/* X-Wing (n=2) and Swordfish (n=3): a digit in n rows sits only in the same n columns, so remove it from the rest of those columns (and vice versa) */
function fish(c,n){
  for(var d=1;d<=9;d++){ var b=1<<(d-1);
    for(var dir=0;dir<2;dir++){
      var lines=[], pos=[];
      for(var L=0;L<9;L++){ var m=0; for(var k=0;k<9;k++){ var j=dir?k*9+L:L*9+k; if(c[j]&b) m|=1<<k; } var cnt=SD_BITS[m]; if(cnt>=2&&cnt<=n){ lines.push(L); pos.push(m); } }
      var res=null;
      combos(lines.map(function(_,i){ return i; }),n,function(set){ var m=0; set.forEach(function(t){ m|=pos[t]; }); if(SD_BITS[m]!==n) return false;
        var ls=set.map(function(t){ return lines[t]; }), e=[], cells=[];
        for(var x=0;x<9;x++){ if(!(m&(1<<x))) continue;
          for(var L=0;L<9;L++){ var j=dir?x*9+L:L*9+x; if(!(c[j]&b)) continue; if(ls.indexOf(L)>=0) cells.push(j); else e.push([j,b]); } }
        if(e.length){ res={t:n===2?'xwing':'swordfish',lv:4,elim:e,cells:cells,d:d}; return true; } return false; });
      if(res) return res;
    } }
  return null;
}
function sees(a,b){ return a!==b && (sdRow(a)===sdRow(b)||sdCol(a)===sdCol(b)||sdBox(a)===sdBox(b)); }
/* XY-Wing: pivot {x,y} sees wings {x,z} and {y,z}, so z is impossible wherever both wings are seen */
function xywing(g,c){
  var bi=[]; for(var i=0;i<81;i++) if(!g[i]&&SD_BITS[c[i]]===2) bi.push(i);
  for(var p=0;p<bi.length;p++){ var P=bi[p];
    for(var q=0;q<bi.length;q++){ var A=bi[q]; if(!sees(P,A)) continue; var s1=c[P]&c[A]; if(SD_BITS[s1]!==1) continue;
      for(var r=q+1;r<bi.length;r++){ var B=bi[r]; if(!sees(P,B)||c[B]===c[A]) continue; var s2=c[P]&c[B]; if(SD_BITS[s2]!==1||s2===s1) continue;
        var z=c[A]&c[B]&~c[P]; if(SD_BITS[z]!==1) continue;
        var e=[]; for(var j=0;j<81;j++) if(j!==P&&j!==A&&j!==B&&(c[j]&z)&&sees(j,A)&&sees(j,B)) e.push([j,z]);
        if(e.length) return {t:'xywing',lv:4,elim:e,cells:[P,A,B],d:sdDigit(z)};
      } } }
  return null;
}
/* XYZ-Wing: pivot {x,y,z} sees {x,z} and {y,z}, so z is impossible wherever all three are seen */
function xyzwing(g,c){
  for(var P=0;P<81;P++){ if(g[P]||SD_BITS[c[P]]!==3) continue;
    var ws=SD_PEERS[P].filter(function(j){ return !g[j]&&SD_BITS[c[j]]===2&&(c[j]&~c[P])===0; });
    for(var q=0;q<ws.length;q++) for(var r=q+1;r<ws.length;r++){ var A=ws[q], B=ws[r]; if(c[A]===c[B]) continue; var z=c[A]&c[B]; if(SD_BITS[z]!==1) continue;
      var e=[]; for(var j=0;j<81;j++) if(j!==P&&j!==A&&j!==B&&(c[j]&z)&&sees(j,P)&&sees(j,A)&&sees(j,B)) e.push([j,z]);
      if(e.length) return {t:'xyzwing',lv:4,elim:e,cells:[P,A,B],d:sdDigit(z)};
    } }
  return null;
}
function sdApply(g,c,s){
  if(s.set){ var i=s.set[0], d=s.set[1], b=1<<(d-1); g[i]=d; c[i]=0; SD_PEERS[i].forEach(function(j){ c[j]&=~b; }); }
  else s.elim.forEach(function(e){ c[e[0]]&=~e[1]; });
}
/* solve by logic only; returns {ok, lv: hardest technique level needed, steps, hard: steps of level 2+, lvc: steps per level, start: singles visible at the start} */
function sdGrade(g0){
  var g=Array.prototype.slice.call(g0), c=sdCands(g), lv=1, steps=0, hard=0, n=0, lvc=[0,0,0,0,0];
  var start=0; for(var i=0;i<81;i++) if(!g[i]) n++;
  for(var s=sdStep(g,c); s; s=sdStep(g,c)){
    if(s.t==='bad') return {ok:false,lv:9};
    if(s.lv>lv) lv=s.lv; if(s.lv>1) hard++; lvc[s.lv]++; steps++;
    sdApply(g,c,s); if(s.set) n--;
    if(!n) break;
  }
  return {ok:n===0,lv:n===0?lv:9,steps:steps,hard:hard,lvc:lvc,start:sdSinglesNow(g0)};
}
/* how many cells can be filled right away (singles at the start); easy puzzles have many such entry points */
function sdSinglesNow(g){
  var c=sdCands(g), s={}, i, u, d;
  for(i=0;i<81;i++) if(!g[i]&&SD_BITS[c[i]]===1) s[i]=1;
  for(u=0;u<27;u++){ var a=SD_UNITS[u]; for(d=1;d<=9;d++){ var b=1<<(d-1), at=-1, n=0; for(var k=0;k<9;k++){ if(c[a[k]]&b){ n++; at=a[k]; } } if(n===1) s[at]=1; } }
  return Object.keys(s).length;
}

/* ---------- generation ----------
   Levels: clue range and the technique levels allowed. */
var SD_LEVELS=[null,
  {clues:[38,42],maxLv:1,minStart:8},   /* easy: many clues, singles only, several moves visible at once */
  {clues:[30,34],maxLv:1},              /* medium: singles only, fewer clues */
  {clues:[24,31],minLv:2,maxLv:3},      /* hard: pointing/claiming, pairs, triples */
  {clues:[22,28],minLv:4,maxLv:4}];     /* expert: X-Wing, Swordfish, XY-Wing, XYZ-Wing, quads */
/* puzzle for level lv (1-4); the same seed always gives the same puzzle */
function sdGenerate(lv,seed,opts){
  opts=opts||{}; var L=SD_LEVELS[lv], rnd=sdRng(seed==null?(Math.random()*4294967296)>>>0:seed), tries=0;
  for(;;){
    tries++;
    var r=lv<=2?sdCarve(rnd,L):sdMinimal(rnd), g=r.puzzle, R=sdGrade(g), clues=sdClues(g);
    if(R.ok && R.lv<=L.maxLv && R.lv>=(L.minLv||1) && clues>=L.clues[0] && clues<=L.clues[1] && (!L.minStart||R.start>=L.minStart))
      return {puzzle:g,solution:r.solution,clues:clues,grade:R,tries:tries};
    if(opts.tries && tries>=opts.tries) return null;
  }
}
function sdClues(g){ var n=0; for(var i=0;i<81;i++) if(g[i]) n++; return n; }
/* easy and medium: remove symmetric pairs while the solution stays unique, singles still solve it and the clue count stays above target */
function sdCarve(rnd,L){
  var sol=sdFull(rnd), g=sol.slice(), target=L.clues[0]+Math.floor(rnd()*(L.clues[1]-L.clues[0]+1)), clues=81;
  var order=sdShuffle(Array.from({length:41},function(_,i){ return i; }),rnd);
  for(var k=0;k<order.length && clues>target;k++){
    var i=order[k], j=80-i, sv=g[i], sw=g[j], removed=i===j?1:2;
    if(clues-removed<L.clues[0]) continue;
    g[i]=0; g[j]=0;
    if(sdCount(g,2)!==1){ g[i]=sv; g[j]=sw; continue; }
    var gr=sdGrade(g); if(!gr.ok||gr.lv>L.maxLv){ g[i]=sv; g[j]=sw; continue; }
    clues-=removed;
  }
  return {puzzle:g,solution:sol};
}
/* minimal symmetric puzzle: remove pairs while the solution stays unique (hard levels) */
function sdMinimal(rnd){
  var sol=sdFull(rnd), g=sol.slice(), order=sdShuffle(Array.from({length:41},function(_,i){ return i; }),rnd);
  for(var k=0;k<order.length;k++){ var i=order[k], j=80-i, sv=g[i], sw=g[j]; g[i]=0; g[j]=0; if(sdCount(g,2)!==1){ g[i]=sv; g[j]=sw; } }
  return {puzzle:g,solution:sol};
}
/* difficulty-preserving transform: relabel digits, shuffle rows in bands, bands, columns in stacks, stacks, transpose */
function sdTransform(g,rnd){
  function perm3(){ return sdShuffle([0,1,2],rnd); }
  var dig=sdShuffle([1,2,3,4,5,6,7,8,9],rnd), rows=[], cols=[], bands=perm3(), stacks=perm3(), tr=rnd()<.5;
  bands.forEach(function(b){ perm3().forEach(function(r){ rows.push(b*3+r); }); });
  stacks.forEach(function(s){ perm3().forEach(function(c){ cols.push(s*3+c); }); });
  var out=new Array(81);
  for(var r=0;r<9;r++) for(var c=0;c<9;c++){ var v=g[rows[r]*9+cols[c]], i=tr?c*9+r:r*9+c; out[i]=v?dig[v-1]:0; }
  return out;
}

/* ---------- player hint ----------
   g: the grid with the player's (correct) digits. Returns the step that places the next digit,
   with the eliminations needed before it in .pre. */
function sdHint(g0){
  var g=Array.prototype.slice.call(g0), c=sdCands(g), pre=[];
  for(var guard=0;guard<200;guard++){
    var s=sdStep(g,c); if(!s||s.t==='bad') return null;
    if(s.set){ s.pre=pre; return s; }
    pre.push(s); sdApply(g,c,s);
  }
  return null;
}

/* text form: 81 characters, 0 or . for an empty cell */
function sdStr(g){ return Array.prototype.map.call(g,function(v){ return v||0; }).join(''); }
function sdParse(s){ s=String(s).replace(/\s+/g,''); var g=[]; for(var i=0;i<81;i++){ var ch=s.charCodeAt(i)-48; g.push(ch>=1&&ch<=9?ch:0); } return g; }

/* ---------- public API ---------- */
var LEVEL_NAMES=[null,'easy','medium','hard','expert'];
var TECHNIQUES={
  naked1:'Naked single', hidden1:'Hidden single', pointing:'Pointing', claiming:'Claiming',
  nakedPair:'Naked pair', nakedTriple:'Naked triple', nakedQuad:'Naked quad',
  hiddenPair:'Hidden pair', hiddenTriple:'Hidden triple', hiddenQuad:'Hidden quad',
  xwing:'X-Wing', swordfish:'Swordfish', xywing:'XY-Wing', xyzwing:'XYZ-Wing'
};
function cellName(i){ return 'r'+(sdRow(i)+1)+'c'+(sdCol(i)+1); }
function unitName(u){ return u<9?'row '+(u+1):u<18?'column '+(u-8):'box '+(u-17); }
function list(m){ return sdDigits(m).join(', '); }
function toGrid(g){ if(typeof g==='string') return sdParse(g); if(!g||g.length!==81) throw new Error('sudoku-engine: expected 81 cells'); return Array.prototype.map.call(g,function(v){ return +v||0; }); }
function level(lv){ if(typeof lv==='string'){ lv=LEVEL_NAMES.indexOf(lv); } if(!(lv>=1&&lv<=4)) throw new Error('sudoku-engine: level must be 1-4 or easy|medium|hard|expert'); return lv; }

/* plain-English explanation of a solver step */
function explain(s){
  var name=TECHNIQUES[s.t]||s.t;
  switch(s.t){
    case 'naked1': return name+': '+cellName(s.set[0])+' has only one candidate left, '+s.set[1]+'.';
    case 'hidden1': return name+': in '+unitName(s.unit)+', '+s.d+' fits only '+cellName(s.set[0])+'.';
    case 'pointing': return name+': in '+unitName(s.unit)+', '+s.d+' is confined to '+unitName(s.line)+', so it is removed from the rest of that line.';
    case 'claiming': return name+': in '+unitName(s.unit)+', '+s.d+' is confined to '+unitName(s.box)+', so it is removed from the rest of that box.';
    case 'nakedPair': case 'nakedTriple': case 'nakedQuad':
      return name+': '+s.cells.map(cellName).join(', ')+' in '+unitName(s.unit)+' hold only '+list(s.mask)+', so those digits leave the other cells.';
    case 'hiddenPair': case 'hiddenTriple': case 'hiddenQuad':
      return name+': in '+unitName(s.unit)+', '+list(s.mask)+' fit only '+s.cells.map(cellName).join(', ')+', so other candidates leave those cells.';
    case 'xwing': case 'swordfish':
      return name+' on '+s.d+': '+s.cells.map(cellName).join(', ')+' lock the digit into matching rows and columns.';
    case 'xywing': return name+': pivot '+cellName(s.cells[0])+' with wings '+cellName(s.cells[1])+' and '+cellName(s.cells[2])+' rules out '+s.d+' where both wings are seen.';
    case 'xyzwing': return name+': pivot '+cellName(s.cells[0])+' with wings '+cellName(s.cells[1])+' and '+cellName(s.cells[2])+' rules out '+s.d+' where all three are seen.';
  }
  return name;
}
function publicStep(s){
  var out={technique:s.t, name:TECHNIQUES[s.t]||s.t, level:s.lv, explanation:explain(s)};
  if(s.set){ out.cell=s.set[0]; out.row=sdRow(s.set[0]); out.col=sdCol(s.set[0]); out.digit=s.set[1]; }
  if(s.elim) out.eliminations=s.elim.map(function(e){ return {cell:e[0], digits:sdDigits(e[1])}; });
  return out;
}

return {
  levels: LEVEL_NAMES.slice(1),
  techniques: TECHNIQUES,
  /** generate(level, seed?) -> {puzzle, solution, clues, level, seed} ; level 1-4 or 'easy'|'medium'|'hard'|'expert' */
  generate: function(lv,seed){
    lv=level(lv); if(seed==null) seed=(Math.random()*4294967296)>>>0;
    var r=sdGenerate(lv,seed>>>0);
    return {puzzle:r.puzzle, solution:r.solution, clues:r.clues, level:lv, seed:seed>>>0};
  },
  /** solve(puzzle) -> solution array, or null when the puzzle has no solution or more than one */
  solve: function(p){ var g=toGrid(p), s=new Array(81); if(!sdValid(g)) return null; return sdCount(g,2,s)===1?s:null; },
  /** countSolutions(puzzle, limit=2) */
  countSolutions: function(p,limit){ var g=toGrid(p); return sdValid(g)?sdCount(g,limit||2):0; },
  /** isValid(grid): no digit repeated in a row, column or box */
  isValid: function(p){ return sdValid(toGrid(p)); },
  /** grade(puzzle) -> {solvable, level (1-4, null if logic alone cannot finish), levelName, steps, techniques: {id: count}} */
  grade: function(p){
    var g=toGrid(p), c=sdCands(g), used={}, lv=1, n=0, steps=0;
    for(var i=0;i<81;i++) if(!g[i]) n++;
    for(var s=sdStep(g,c); s; s=sdStep(g,c)){
      if(s.t==='bad') return {solvable:false, level:null, levelName:null, steps:steps, techniques:used};
      used[s.t]=(used[s.t]||0)+1; if(s.lv>lv) lv=s.lv; steps++;
      sdApply(g,c,s); if(s.set) n--; if(!n) break;
    }
    var ok=n===0, L=ok?(lv===1?(sdSinglesNow(toGrid(p))>=8&&sdClues(toGrid(p))>=38?1:2):lv>=4?4:3):null;
    return {solvable:ok, level:L, levelName:L?LEVEL_NAMES[L]:null, steps:steps, techniques:used};
  },
  /** hint(grid) -> next digit a person can place by logic, with the eliminations needed first; null if none */
  hint: function(p){
    var h=sdHint(toGrid(p)); if(!h) return null;
    var out=publicStep(h); out.before=(h.pre||[]).map(publicStep); return out;
  },
  /** steps(puzzle) -> the full logical solution path, step by step */
  steps: function(p){
    var g=toGrid(p), c=sdCands(g), out=[];
    for(var s=sdStep(g,c); s&&s.t!=='bad'; s=sdStep(g,c)){ out.push(publicStep(s)); sdApply(g,c,s); }
    return out;
  },
  /** candidates(grid) -> array of 81 arrays of possible digits (basic rules only) */
  candidates: function(p){ return sdCands(toGrid(p)).map(sdDigits); },
  /** transform(puzzle, seed) -> an equivalent puzzle of the same difficulty that looks different */
  transform: function(p,seed){ return sdTransform(toGrid(p),sdRng(seed>>>0)); },
  parse: sdParse,
  stringify: sdStr,
  /* low-level access for advanced use */
  _internal: {sdStep:sdStep, sdApply:sdApply, sdCands:sdCands, sdGrade:sdGrade, sdGenerate:sdGenerate, SD_LEVELS:SD_LEVELS, SD_UNITS:SD_UNITS, sdRng:sdRng}
};
});
