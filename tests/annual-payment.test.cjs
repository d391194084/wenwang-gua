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



function payment(q,manual=''){const rt=load();enable(rt);rt.el('question').value=q;rt.e.autoPickYong();if(manual)rt.e.yongManual=true;return run(rt,161,q,manual||rt.el('yongShen').value).result;}
for(const q of ['我的客戶今年能還款嗎','客戶明年能把欠款還清嗎'])test('明確年度款項主問取財務：'+q,()=>{const r=payment(q);assert(!r.requiresConfirmation);assert.equal(r.annual.subject.selection,'妻財');assert(r.annual.fields.some(f=>f.name==='財務'));assert(!r.annual.fields.some(f=>f.name==='工作'));});
test('年度款項主問保留手動官鬼選擇及差異說明',()=>{const r=payment('我的客戶今年能還款嗎','官鬼');assert.equal(r.annual.subject.selection,'官鬼');assert(r.annual.fields.some(f=>f.name==='工作'));assert(/所問是「財務」/.test(plain(r)));});
const failures=rows.filter(r=>!r.pass);console.log(JSON.stringify({sourceHash,tested:rows.length,failures:failures.length,records:rows},null,2));if(failures.length)process.exitCode=1;
