// 獨立時間範圍回歸：日期依起卦日，背景年份／發問時間不蓋過事件的期限。
// 固定日期與卦例來自已重現輸出，驗證使用者看到的說明；不改吉凶、用神或原語料。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'3-2.html'),'utf8');
function load(zi='0') {
 const fields=new Map(),choices=['','世','應','父母','兄弟','子孫','妻財','官鬼'];
 function el(id){if(!fields.has(id))fields.set(id,{value:'',options:choices.map(text=>({text})),get selectedIndex(){return choices.indexOf(this.value)},classList:{contains:()=>false,toggle(){}},getContext:()=>({}),addEventListener(){}});return fields.get(id);}
 const env={Solar:require(path.join(root,'lib/lunar.js')).Solar,Date,console,document:{getElementById:el,querySelectorAll:()=>[],querySelector:s=>({value:s.includes('gender')?'男':s.includes('ziMode')?zi:'auto'}),documentElement:{style:{}}},window:{matchMedia:()=>({matches:false}),addEventListener(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){}};
 vm.createContext(env);for(const n of ['zhouyi','jiegua'])vm.runInContext(fs.readFileSync(path.join(root,'lib',n+'.js'),'utf8'),env);
 vm.runInContext(source.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split('/* ---------- 初始化 ---------- */')[0],env);
 return {env,el};
}
const rt=load(),coins=[[0,0,0],[1,0,0],[1,1,0],[1,1,1]],strip=s=>s.replace(/<[^>]*>/g,'');
function build(runtime){const e=runtime.env,g=e.analyzeGua(),r=e.buildDetailedAnalysis(g),plain=r.sections.find(s=>s.title==='白話解讀');return {r,time:(plain?.items||[]).filter(i=>/^(可能有變化或結果的日子：|時間上：)/.test(i.text)).map(i=>i.text).join('\n'),html:e.jieguaHtml(g)};}
function cast(q,state=341,sel='妻財',date=new Date(2026,10,11,12),runtime=rt){const {env:e,el}=runtime;el('question').value=q;el('yongShen').value=sel;e.bookCase=null;e.castTime=date;e.timeInfo=e.computeTimeInfo(date);e.yaos=Array.from({length:6},(_,i)=>e.makeYao(coins[(state>>>(2*i))&3]));return build(runtime);}
const records=[];function test(id,fn){try{fn();records.push({id,pass:true})}catch(e){records.push({id,pass:false,error:e.message})}}
function noNearDatesForLong(x){assert(!/^可能有變化或結果的日子：/.test(x.time),x.time);assert(/明年|三年後|年份|長期|數年/.test(x.time),x.time);assert(/無法|不足|不能|未推算|沒有推算/.test(x.time),x.time);}
function noDatesOutsideDeadline(x,period){
 assert(!/^可能有變化或結果的日子：/.test(x.time),'此卦在所問期限內沒有這四個日子，不能列為期限內的結果日期：'+x.time);
 assert(period.test(x.time),x.time);
 assert(/範圍|期限|期間|限定|所問|只問/.test(x.time),x.time);
 assert(/不足|沒有|無法|未能|尚無|不能|未推算|未找到/.test(x.time),x.time);
}
for(const q of ['今天這筆款項能收到嗎','我只問這筆款項今天能收到嗎'])test('今天的主問不拿11月18日起的日期代答：'+q,()=>{const x=cast(q);assert.equal(x.r.verdict,'偏凶（阻礙較多）');noDatesOutsideDeadline(x,/今天|今日|11(?:月|\/)11/);});
test('明天的主問不拿一週後的日期代答',()=>noDatesOutsideDeadline(cast('明天這筆款項能收到嗎'),/明天|明日|11(?:月|\/)12/));
for(const q of ['這週這筆款項能收到嗎','明年要繳學費，這筆款項這週能收到嗎','這份合約明年到期，本週款項能入帳嗎'])test('本週期限與背景年份分開：'+q,()=>{const x=cast(q);noDatesOutsideDeadline(x,/本週|這週|本周|這周/);});
test('今天確有原有候選時，保留當日取日原因，排除11月22日當作本日結果',()=>{
 const x=cast('今天我的工作能升職嗎',147,'官鬼');assert.equal(x.r.verdict,'偏凶（阻礙較多）');
 assert(/11(?:月|\/)11/.test(x.time)&&/值日|逢值/.test(x.time),x.time);
 const header=/^可能有變化或結果的日子：([^。]+)/.exec(x.time);
 if(header)assert(!/11(?:月|\/)22/.test(header[1]),x.time);
 else assert(!/11(?:月|\/)22/.test(x.time)||/範圍外|超出|不在/.test(x.time),x.time);
});
for(const q of ['明年今天這筆款項能收到嗎','明年的今天這筆款項能收到嗎','我目前想問明年這筆款項能收到嗎'])test('近的字詞不蓋過事件的明年：'+q,()=>noNearDatesForLong(cast(q)));
test('現在是發問時間，三年後才是結果範圍',()=>noNearDatesForLong(cast('我現在想問三年後我的工作能升職嗎',161,'官鬼')));
for(const q of ['明年這筆款項什麼時候能收到','三年後我的工作能升職嗎'])test('直接長期主問仍保留原有尺度限制：'+q,()=>noNearDatesForLong(cast(q,q.includes('升職')?161:341,q.includes('升職')?'官鬼':'妻財')));
test('未限定期限的收款問題保留原有四個日期與生扶原因',()=>{
 const x=cast('這筆款項什麼時候能收到');assert.equal(x.r.verdict,'偏凶（阻礙較多）');
 for(const day of ['11/18','11/19','11/21','11/22'])assert(x.time.includes(day),x.time);
 assert(/金生水/.test(x.time)&&/同類|同.*水/.test(x.time),x.time);
});
test('書本問今天不讀取時鐘，也不補國曆日期',()=>{
 const runtime=load(),{env:e,el}=runtime,p=e.prepareBookCase({mainName:'澤天夬',chgName:'乾為天',monthZhi:'亥',dayGZ:'己丑'});
 e.bookCase={version:1,monthZhi:'亥',dayGZ:'己丑'};e.yaos=p.yaos;e.timeInfo=p.timeInfo;e.castTime=null;el('question').value='今天這筆款項能收到嗎';el('yongShen').value='妻財';
 e.Date=class extends Date{constructor(...args){if(!args.length)throw Error('書本例讀取今天');super(...args)}};
 const x=build(runtime);assert(/未提供國曆|沒有國曆|無國曆/.test(strip(x.html)),x.time);assert(!/\d+月\d+日|今日即是/.test(x.time),x.time);
 // 本例日辰為己丑，既有四個候選子／亥／申／酉均不是本例當日。
 // 可按書本日辰對照，或明說不能對應現實的今天；不可讀今天或把其他地支日當當日答案。
 assert(!/^時間上：可留意/.test(x.time),x.time);
 assert(/本例|書本|未提供國曆|沒有國曆/.test(x.time),x.time);
});
test('中文多位數天數不切成尾端個位數，與相同阿拉伯天數保留相同候選',()=>{
 for(const [word,n] of [['一天內',1],['十天內',10],['十一天內',11],['十二天內',12],['十五天內',15],['二十天內',20],['二十一天內',21],['九十九天內',99]]){
  const a=cast('這筆款項'+word+'能收到嗎'),b=cast('這筆款項'+n+'天內能收到嗎');
  const at=a.r.sections.timing,bt=b.r.sections.timing;
  assert(at.deadline,word+' 應保留完整期限');
  assert.equal(at.deadline.word,word,word+' 不可切尾引用');
  assert.equal(at.deadline.to,n,word+' 截止天數');
  assert.equal(JSON.stringify(at.groups),JSON.stringify(bt.groups),word+' 候選應與數字寫法相同');
  assert.equal(a.r.verdict,b.r.verdict,word+' 不影響判詞');
  if(n>=11)for(const d of ['11/18','11/19','11/21','11/22'])assert(a.time.includes(d),word+' '+a.time);
 }
});
const failures=records.filter(r=>!r.pass).length;
console.log(JSON.stringify({sourceHash:crypto.createHash('sha256').update(source).digest('hex'),tested:records.length,failures,records},null,2));process.exitCode=failures?1:0;
