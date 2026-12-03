const fs=require('fs'),vm=require('vm'),assert=require('assert');
const W=process.argv[2];const ctx={window:{}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(W+'/data.js','utf8'),ctx);
const D=ctx.window.BASKET_DATA, L=require(W+'/logic.js');
// cronometro
const lv={q:1,ev:[{t:'p',n:7,v:2,q:1}],on:[7,10],min:{},qt:{},run:1000};
L.liveTick(lv,61000); assert.equal(lv.min[7],60000); assert.equal(lv.min[10],60000); assert.equal(lv.qt[1],60000);
lv.on=[7]; L.liveTick(lv,121000); assert.equal(lv.min[7],120000); assert.equal(lv.min[10],60000);
assert.equal(L.liveMs(lv,7,151000),150000); assert.equal(L.liveMs(lv,10,151000),60000);
lv.start5=[7,10]; lv.run=null;
const r=L.liveResult(lv,{squadraCasa:'Bulldogs',squadraOspite:'X'},{club:'Bulldogs'});
assert.deepEqual(r.tab,[{n:7,p:2,f:0,m:2,s:1},{n:10,p:0,f:0,m:1,s:1}]);
// senza cronometro: nessun campo minuti
const r2=L.liveResult({q:1,ev:[{t:'p',n:4,v:3,q:1}]},{squadraCasa:'Bulldogs'},{club:'Bulldogs'});
assert.deepEqual(r2.tab,[{n:4,p:3,f:0}]);
// stats minuti
const E={tab:{'bd-u15-4':[{n:6,p:10,f:1,m:20,s:1}]}};
const data=L.applyEdits(D,E,{},{});
const st=L.stats(data,'bd-u15'); const p6=st.giocatori.find(x=>x.n==6);
assert.equal(p6.minuti,20); assert.equal(p6.quintetti,1);
// precedenti: U12 ritorno contro Passo Corese vede l'andata
const g=data.partite.find(x=>x.id==='li-u12-1r'); assert(g,'u12 1r');
const pr=L.precedenti(data,g); assert.equal(pr.length,1); assert.equal(pr[0].id,'li-u12-1a');
// incarichi nel testo
const d2=L.applyEdits(D,{inc:{'bd-u15-1R':{seg:'Marco',porta:'acqua n.7'}}},{},{});
const g2=d2.partite.find(x=>x.id==='bd-u15-1R'); const tm=L.teamMap(D);
const tx=L.shareText(g2,tm[g2.team]); assert(!/Segnapunti/.test(tx),tx);
// impostazioni borsa
assert.equal(L.mergeSettings(D,null).borsa.length,7); assert.deepEqual(L.mergeSettings(D,{borsa:['A']}).borsa,['A']);
console.log('t6 ok');
