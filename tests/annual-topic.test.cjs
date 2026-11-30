// 流年功能的產品行為驗收：實際執行本機模組與HTML，保留既有卦與語料。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),raw=fs.readFileSync(path.join(ROOT,'3-2.html'),'utf8');
const lunar=require(path.join(ROOT,'lib/lunar.js')),sourceHash=crypto.createHash('sha256').update(raw).digest('hex');
const fields=new Map();
function load(){
 const els=new Map(),store=new Map(),radios={castMode:'auto',ziMode:'00',gender:'男'};
 function el(id){if(!els.has(id))els.set(id,{value:'',disabled:false,innerHTML:'',textContent:'',children:[],options:['','世','應','父母','兄弟','子孫','妻財','官鬼'].map(text=>({text})),get selectedIndex(){return this.options.findIndex(x=>x.text===this.value)},classList:{s:new Set(),contains(n){return this.s.has(n)},add(n){this.s.add(n)},remove(n){this.s.delete(n)},toggle(n,on){if(on===undefined)on=!this.s.has(n);on?this.s.add(n):this.s.delete(n)}},getContext:()=>({}),addEventListener(){},setAttribute(){},removeAttribute(){},appendChild(x){this.children.push(x)},showModal(){this.open=true},close(){this.open=false},focus(){},select(){}});return els.get(id);}
 const e={Solar:lunar.Solar,Date,console,document:{getElementById:el,createElement:t=>el('new-'+t+'-'+els.size),querySelectorAll:()=>[],querySelector:s=>{const n=/name="([^"]+)"/.exec(s)?.[1],v=/value="([^"]+)"/.exec(s)?.[1];return n?(v?{value:v,set checked(b){if(b)radios[n]=v}}:{value:radios[n]}):null},documentElement:{style:{setProperty(){}}}},window:{matchMedia:()=>({matches:false}),addEventListener(){}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v))},location:{search:'',hash:'',protocol:'https:'},navigator:{},confirm:()=>true,alert(){},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){}};
 vm.createContext(e);
 for(const f of ['zhouyi','jiegua','annual']){const p=path.join(ROOT,'lib',f+'.js');if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),e);}
 vm.runInContext(raw.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split('/* ---------- 初始化 ---------- */')[0],e);
 e.drawCoins=()=>{};e.renderPan=()=>{};e.scheduleFitFont=()=>{};e.animateToss=(coins,done)=>done();
 return {e,el,store,radios};
}
function period(year,basis='lichun'){const {e}=load();assert(e.AnnualGua&&typeof e.AnnualGua.makePeriod==='function','缺少流年曆法模組 AnnualGua.makePeriod');return e.AnnualGua.makePeriod(year,basis,lunar.Solar);}
function enable(rt,year=2027,basis='lichun'){assert.equal(typeof rt.e.configureAnnual,'function','缺少流年模式入口 configureAnnual');rt.e.configureAnnual({year,basis});assert(rt.e.annualState,'未啟用年度設定');}
function run(rt,state,q='我的年度總運',sel='世',date='2026-11-29T12:00:00+08:00'){
 const e=rt.e,coins=[[0,0,0],[1,0,0],[1,1,0],[1,1,1]];rt.el('question').value=q;rt.el('yongShen').value=sel;
 e.castTime=new Date(date);e.timeInfo=e.computeTimeInfo(e.castTime);e.yaos=Array.from({length:6},(_,i)=>e.makeYao(coins[(state>>>(2*i))&3]));
 const gua=e.analyzeGua(),result=e.buildDetailedAnalysis(gua);return {gua,result};
}
const plain=r=>r.sections.flatMap(s=>[s.title,...(s.items||[]).map(i=>i.text),...(s.table?.rows||[]).map(row=>row.join('｜'))]).join('\n');
const rows=[];function test(id,fn){try{fn();rows.push({id,pass:true})}catch(err){rows.push({id,pass:false,error:err.message})}}


function annualFor(q,gender='男',state=161){const rt=load();rt.radios.gender=gender;enable(rt);rt.el('question').value=q;rt.e.autoPickYong();return run(rt,state,q,rt.el('yongShen').value,'2026-01-15T12:00:00+08:00').result;}
function topic(r){return [r.annual.subject.label,...r.annual.fields.map(f=>f.name)].join('|');}
test('男性年度感情保留妻財取用，但主題不能變成財務',()=>{const r=annualFor('我明年的感情運如何','男');assert.equal(r.annual.subject.selection,'妻財');assert(/感情|婚姻/.test(topic(r)),topic(r));assert(!r.annual.fields.some(f=>f.name==='財務'));});
test('女性年度感情保留官鬼取用，但主題不能變成工作',()=>{const r=annualFor('我明年的感情運如何','女');assert.equal(r.annual.subject.selection,'官鬼');assert(/感情|婚姻/.test(topic(r)),topic(r));assert(!r.annual.fields.some(f=>f.name==='工作'));});
test('年度感情性別未指定仍需確認取用',()=>{const r=annualFor('我明年的感情運如何','');assert(r.requiresConfirmation);assert.equal(r.annual.subject.pending,true);});
test('年度健康聚焦健康平安，不回答未問的工作財務',()=>{const r=annualFor('我明年的健康運如何');assert.equal(r.annual.subject.selection,'世');assert(r.annual.fields.some(f=>/健康|平安/.test(f.name)),topic(r));assert(!r.annual.fields.some(f=>/^(工作|財務|文書)$/.test(f.name)));assert(!/你已經生病|你患有|你目前的病是/.test(plain(r)));});
test('醫院只是工作背景，不誤成健康專項',()=>{const r=annualFor('我在醫院明年的工作運如何');assert.equal(r.annual.subject.selection,'官鬼');assert(r.annual.fields.some(f=>f.name==='工作'),topic(r));});
test('分手只是背景，財運主問仍為財務',()=>{const r=annualFor('分手後，我明年的財運如何');assert.equal(r.annual.subject.selection,'妻財');assert(r.annual.fields.some(f=>f.name==='財務'),topic(r));assert(!r.annual.fields.some(f=>/感情|婚姻/.test(f.name)));});
for(const state of [160,3])test('年度離職方向沿用既有反看：state'+state,()=>{const normal=annualFor('我的年度工作運如何','男',state),quit=annualFor('我明年能順利離職嗎','男',state);assert.equal(quit.annual.subject.selection,'官鬼');assert(/離職|辭職/.test(topic(quit)),topic(quit));assert.equal(quit.annual.subject.score,-normal.annual.subject.score,'工作越強不應被當成越容易離職');});
test('否定離職的留任題不反看',()=>{const normal=annualFor('我的年度工作運如何','男',3),stay=annualFor('我明年能保住工作不離職嗎','男',3);assert.equal(stay.annual.subject.score,normal.annual.subject.score);});
test('本人總運仍有原本三個分項',()=>{const r=annualFor('我的年度總運');assert.equal(r.annual.subject.selection,'世');for(const n of ['工作','財務','文書'])assert(r.annual.fields.some(f=>f.name===n),topic(r));});
const failures=rows.filter(r=>!r.pass);console.log(JSON.stringify({sourceHash,tested:rows.length,failures:failures.length,records:rows},null,2));if(failures.length)process.exitCode=1;
