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



function annualAuto(q,state=161,year=2027){const rt=load();enable(rt,year);rt.el('question').value=q;rt.e.autoPickYong();const value=rt.el('yongShen').value;return {rt,...run(rt,state,q,value)};}
for(const q of ['小明今年的運勢','阿華今年的運勢','王先生今年的運勢','老王今年的運勢','客戶今年的運勢','房東今年的運勢'])test('未知代問主體需確認：'+q,()=>{const {result:r}=annualAuto(q);assert(r.requiresConfirmation,JSON.stringify(r.annual.subject));assert(r.annual.subject.pending);});
test('未知人物明確手動選應後可繼續',()=>{const {rt}=annualAuto('小明今年的運勢');rt.e.yongManual=true;const r=run(rt,161,'小明今年的運勢','應').result;assert(!r.requiresConfirmation);assert.equal(r.annual.subject.kind,'other');assert.equal(r.annual.subject.selection,'應');});
test('省略本人且無其他人物的財運不用確認身分',()=>{const {result:r}=annualAuto('今年財運');assert(!r.requiresConfirmation);assert.equal(r.annual.subject.selection,'妻財');assert(r.annual.fields.some(f=>f.name==='財務'));});
test('客戶還款主問不是客戶本人的年運',()=>{const {result:r}=annualAuto('我的客戶今年能還款嗎');assert(!r.requiresConfirmation);});
test('年支未沖旺動忌神丑土先辨沖，再辨旺衰',()=>{const {rt,result:r}=annualAuto('我的年度總運',340);const c=rt.e.annualCore(rt.e.analyzeGua(),'世');assert(c.jiHit.some(j=>j.branch==='丑'&&rt.e.isStrongLv(j.level)),'固定卦應存在旺動忌神丑土');const y=r.annual.yearBackground.filter(s=>/忌神.*丑土/.test(s.text));assert(y.some(s=>/沖/.test(s.text)),JSON.stringify(y));assert(!y.some(s=>/生助/.test(s.text)));assert(y.some(s=>s.effect==='watch'),'旺動忌神逢沖不能直接斷助成或阻力增加');});
test('年支沖有力原神與流月同樣保留作用起伏',()=>{const {rt,result:r}=annualAuto('我的年度總運',161,2023);const c=rt.e.annualCore(rt.e.analyzeGua(),'世');assert(c.yuanHit.some(y=>y.branch==='酉'&&rt.e.isStrongLv(y.level)),'固定卦應存在有力原神酉');const y=r.annual.yearBackground.filter(s=>/原神.*酉金/.test(s.text));assert(y.some(s=>/沖/.test(s.text)&&s.effect==='watch'),JSON.stringify(y));});
test('整年已過去時三分頁明確說明回顧，不假裝沒有觸發',()=>{const {rt,gua,result:r}=annualAuto('我的年度總運',161,2025);assert(r.annual.months.every(m=>m.past));for(const [name,text] of [['analysis',plain(r)],['teaching',rt.e.teachingHtml(gua)],['jiegua',rt.e.jieguaHtml(gua)]]){assert(/回顧/.test(text),name+' missing 回顧');assert(!/流月沒有特別突出的觸發/.test(text),name);}});
test('書本卦例沒有國曆日期，不以今天臆定是過去年份',()=>{const rt=load();enable(rt,2025);[7,8,8,8,7,8].forEach((v,i)=>rt.el('bookLine'+(i+1)).value=String(v));for(const[k,v]of Object.entries({bookMonth:'巳',bookDay:'甲子',bookQuestion:'我的流年總運',bookYong:'世'}))rt.el(k).value=v;rt.e.applyBookCase();const r=rt.e.buildDetailedAnalysis(rt.e.analyzeGua());assert(r.annual.book);assert(!r.annual.months.some(m=>m.past));});
test('最多四個重點流月保留實際主體壓力窗',()=>{const {result:r}=annualAuto('我的年度總運',3);const a=r.annual,pressure=a.months.filter(m=>!m.past&&!m.current&&m.signals.some(s=>s.effect==='pressure'&&s.labels.includes('本人'))).map(m=>m.index);assert(pressure.length>0);assert(a.highlights.length<=4);assert(a.highlights.some(i=>pressure.includes(i)),JSON.stringify({highlight:a.highlights,pressure}));});
const failures=rows.filter(r=>!r.pass);console.log(JSON.stringify({sourceHash,tested:rows.length,failures:failures.length,records:rows},null,2));if(failures.length)process.exitCode=1;
