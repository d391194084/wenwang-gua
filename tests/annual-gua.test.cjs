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

test('2027立春年度從官方09:46分鐘起算、12段連續且到次年立春',()=>{
 const p=period(2027);assert.equal(p.segments.length,12);assert.equal(new Date(p.startMs).toISOString().slice(0,16),'2027-02-04T01:46');
 assert.equal(p.segments[0].monthZhi,'寅');assert.equal(p.segments[11].monthZhi,'丑');assert(p.endMs>p.startMs);
 assert.equal(p.segments[0].startMs,p.startMs);assert.equal(p.segments[11].endMs,p.endMs);
 assert.equal(Array.from(p.segments,s=>s.monthZhi).join(''),'寅卯辰巳午未申酉戌亥子丑');
 for(let i=0;i<p.segments.length;i++){const s=p.segments[i];assert(s.endMs>s.startMs);assert.equal(s.yearGZ,'丁未');if(i)assert.equal(p.segments[i-1].endMs,s.startMs);}
});
test('公曆全年13段，保留年初年末子月並正確分歲',()=>{
 const p=period(2027,'calendar');assert.equal(p.startMs,Date.parse('2027-01-01T00:00:00+08:00'));assert.equal(p.endMs,Date.parse('2028-01-01T00:00:00+08:00'));
 assert.equal(p.segments.length,13);assert.equal(p.segments[0].monthZhi,'子');assert.equal(p.segments[12].monthZhi,'子');assert.equal(p.segments[0].yearGZ,'丙午');assert.equal(p.segments[12].yearGZ,'丁未');
 for(let i=0;i<13;i++){assert(p.segments[i].startMs>=p.startMs&&p.segments[i].endMs<=p.endMs);assert(p.segments[i].endMs>p.segments[i].startMs);if(i)assert.equal(p.segments[i-1].endMs,p.segments[i].startMs);}
});
test('閏年公曆區間包含完整366日',()=>{const p=period(2028,'calendar');assert.equal((p.endMs-p.startMs)/86400000,366);assert.equal(p.segments.length,13)});
test('1901與2099邊界均有完整連續期間',()=>{for(const y of [1901,2099])for(const b of ['lichun','calendar']){const p=period(y,b);assert(p.endMs>p.startMs);assert.equal(p.segments[0].startMs,p.startMs);assert.equal(p.segments.at(-1).endMs,p.endMs)}});
test('不合法年度與期間不得悄悄回退成另一年',()=>{for(const y of [1900,2100,2027.5,NaN,Infinity,'2027x','',null,true])assert.throws(()=>period(y));assert.throws(()=>period(2027,'unknown'))});

test('設定流年不改動實際起卦月日與旬空',()=>{const rt=load(),e=rt.e;e.castTime=new Date('2026-11-29T12:00:00+08:00');e.timeInfo=e.computeTimeInfo(e.castTime);const before=JSON.stringify(e.timeInfo);enable(rt);assert.equal(JSON.stringify(e.timeInfo),before);assert.equal(e.castTime.toISOString(),'2026-11-29T04:00:00.000Z')});
test('年度錯誤設定不破壞已選設定或占時',()=>{const rt=load();enable(rt);const before=JSON.stringify({a:rt.e.annualState,t:rt.e.timeInfo});assert.throws(()=>rt.e.configureAnnual({year:2027.5,basis:'lichun'}));assert.equal(JSON.stringify({a:rt.e.annualState,t:rt.e.timeInfo}),before)});
test('起卦後鎖定年度，重新卜卦保留模式與年度',()=>{const rt=load();enable(rt);run(rt,161);assert.throws(()=>rt.e.configureAnnual({year:2028,basis:'calendar'}));rt.e.resetAll();assert.equal(rt.e.yaos.length,0);assert.equal(rt.e.annualState.year,2027);assert.equal(rt.e.annualState.basis,'lichun')});
test('電子逐爻、一鍵及手搖均沿用流年年度',()=>{for(const mode of ['one','all','manual']){const rt=load();enable(rt);rt.e.randomCoins=()=>[1,0,0];if(mode==='all')rt.e.castAllYaos();else for(let i=0;i<6;i++)mode==='one'?rt.e.castNextYao():rt.e.manualCast(1);assert.equal(rt.e.yaos.length,6);assert.equal(rt.e.annualState.year,2027);const r=rt.e.buildDetailedAnalysis(rt.e.analyzeGua());assert(r.annual,mode);assert.equal(r.annual.period.segments.length,12,mode)}});
test('手搖撤銷重填仍為同一年度，刪掉未完成紀錄',()=>{const rt=load();enable(rt);for(let i=0;i<6;i++)rt.e.manualCast(1);assert(rt.e.readHistory().length>0);rt.e.undoLast();assert.equal(rt.e.yaos.length,5);assert.equal(rt.e.readHistory().length,0);assert.equal(rt.e.annualState.year,2027);rt.e.manualCast(2);assert.equal(rt.e.readHistory().length,1)});

test('流年詳細結果確有原局、主體、分項與流月資料',()=>{const rt=load();enable(rt);const {result:r}=run(rt,161);assert(r.annual);assert.equal(r.annual.subject.selection,'世');assert.equal(r.annual.period.segments.length,12);assert.equal(r.annual.months.length,12);assert(r.annual.fields.length>=3);assert(plain(r).includes('流年'));assert(plain(r).includes('2027'));assert(!/無法.*換算.*年份|尚未.*推算.*年份/.test(plain(r)))});
test('相異卦的年度依據不是同一份固定教材',()=>{const rt=load();enable(rt);const a=run(rt,161).result,b=run(rt,323).result;assert.notEqual(JSON.stringify(a.annual.subject),JSON.stringify(b.annual.subject));assert.notEqual(plain(a),plain(b))});
test('分項評估不改掉主體選擇、原局日月及爻序',()=>{const rt=load();enable(rt);const x=run(rt,323);const snap=JSON.stringify({time:rt.e.timeInfo,yaos:rt.e.yaos,sel:rt.el('yongShen').value});rt.e.buildDetailedAnalysis(x.gua);assert.equal(JSON.stringify({time:rt.e.timeInfo,yaos:rt.e.yaos,sel:rt.el('yongShen').value}),snap)});
test('月破化進案例不被說成全年每月已經順利',()=>{const rt=load();enable(rt);const r=run(rt,323,'我的流年財務','妻財','2026-01-15T12:00:00+08:00').result;assert(r.annual);assert(/月破|出月|待.*條件/.test(plain(r)));assert(!/全年(?:一定|必定|都會|每月都).*吉|每月.*必定.*順利/.test(plain(r)))});
test('代占媽媽主體父母，不冒稱自己的全部財官是媽媽年運',()=>{const rt=load();enable(rt);const r=run(rt,161,'媽媽的流年總運','父母').result;assert.equal(r.annual.subject.selection,'父母');assert(/父母/.test(plain(r)));assert(/代占|主體|分項.*另|另.*專問/.test(plain(r)));assert(!/你已經生病|媽媽患有|媽媽已經失業/.test(plain(r)))});
test('公曆年度在三分頁與複製均保留13段月份，不混近期日曆',()=>{const rt=load();enable(rt,2027,'calendar');const {gua,result:r}=run(rt,161);assert.equal(r.annual.months.length,13);for(const output of [rt.e.analysisHtml(gua),rt.e.teachingHtml(gua),rt.e.jieguaHtml(gua),rt.e.buildRecordText()]){assert(output.includes('流年'));assert(output.includes('2027'));assert(output.includes('2028'));assert(!/可能有變化或結果的日子|目前尚未換算到.*年份/.test(output))}});
test('書本六爻可做指定年度分析，仍承認原占時無國曆日期',()=>{const rt=load();enable(rt);[7,8,8,8,7,8].forEach((v,i)=>rt.el('bookLine'+(i+1)).value=String(v));for(const[k,v]of Object.entries({bookMonth:'巳',bookDay:'甲子',bookQuestion:'我的流年總運',bookYong:'世'}))rt.el(k).value=v;rt.e.applyBookCase();assert(rt.e.bookCase);assert.equal(rt.e.timeInfo.date,null);const r=rt.e.buildDetailedAnalysis(rt.e.analyzeGua());assert(r.annual);assert(/未提供.*國曆|沒有.*國曆/.test(plain(r)));assert.equal(r.annual.period.segments.length,12)});
test('複製與歷史保存流年模式、年度及歲界，舊紀錄不被重標',()=>{const rt=load();rt.e.writeHistory([{id:'old',question:'求財',text:'舊的一般卦',title:'乾為天'}]);enable(rt);run(rt,161);rt.e.saveHistory();const h=rt.e.readHistory();assert.equal(h[0].annual.year,2027);assert.equal(h[0].annual.basis,'lichun');assert(/流年/.test(h[0].text));assert(!h[1].annual);assert.equal(h[1].text,'舊的一般卦')});
test('切回一般模式後原有已知判詞保持不變',()=>{const rt=load();enable(rt);assert.equal(typeof rt.e.leaveAnnualMode,'function');rt.e.leaveAnnualMode();assert(!rt.e.annualState);for(const[state,expected]of [[147,'偏凶（阻礙較多）'],[161,'偏吉']]){const r=run(rt,state,'我的工作能升職嗎','官鬼','2026-01-15T12:00:00+08:00').result;assert.equal(r.verdict,expected);assert(!r.annual)}});
test('一般模式無流年模組也不應使排盤分析崩潰',()=>{const rt=load();rt.e.AnnualGua=undefined;assert.equal(run(rt,161,'我的工作能升職嗎','官鬼').result.verdict,'偏吉')});
test('首頁及排盤頁有可發現的流年入口，離線清單包含新模組',()=>{assert(raw.includes('流年'));assert(fs.readFileSync(path.join(ROOT,'index.html'),'utf8').includes('流年'));assert(fs.readFileSync(path.join(ROOT,'sw.js'),'utf8').includes('./lib/annual.js'));assert(/<script[^>]+src="lib\/annual\.js/.test(raw))});

const failures=rows.filter(r=>!r.pass);
console.log(JSON.stringify({sourceHash,tested:rows.length,failures:failures.length,records:rows},null,2));
if(failures.length)process.exitCode=1;
