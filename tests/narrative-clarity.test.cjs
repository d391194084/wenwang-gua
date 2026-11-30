// 實際執行排盤與解卦，檢查時間是否保留推導原因、時間尺度與必要限制。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'3-2.html'),'utf8');
function load(zi='0') {
 const fields=new Map(),choices=['','世','應','父母','兄弟','子孫','妻財','官鬼'];
 function el(id){if(!fields.has(id))fields.set(id,{value:'',options:choices.map(text=>({text})),get selectedIndex(){return choices.indexOf(this.value)},classList:{contains:()=>false,toggle(){}},getContext:()=>({}),addEventListener(){}});return fields.get(id);}
 const e={Solar:require(path.join(root,'lib/lunar.js')).Solar,Date,console,document:{getElementById:el,querySelectorAll:()=>[],querySelector:s=>({value:s.includes('gender')?'男':s.includes('ziMode')?zi:'auto'}),documentElement:{style:{}}},window:{matchMedia:()=>({matches:false}),addEventListener(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){}};
 vm.createContext(e);for(const n of ['zhouyi','jiegua'])vm.runInContext(fs.readFileSync(path.join(root,'lib',n+'.js'),'utf8'),e);
 vm.runInContext(source.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split('/* ---------- 初始化 ---------- */')[0],e);
 return {e,el};
}
const rt=load(),coins=[[0,0,0],[1,0,0],[1,1,0],[1,1,1]],strip=s=>s.replace(/<[^>]*>/g,'');
function cast(state=341,q='這筆款項什麼時候能收到',sel='妻財',date=new Date(2026,10,11,12),runtime=rt){
 const {e,el}=runtime;el('question').value=q;el('yongShen').value=sel;e.bookCase=null;e.castTime=date;e.timeInfo=e.computeTimeInfo(date);
 e.yaos=Array.from({length:6},(_,i)=>e.makeYao(coins[(state>>>(2*i))&3]));return build(runtime);
}
function build(runtime){const e=runtime.e,g=e.analyzeGua(),r=e.buildDetailedAnalysis(g),plain=r.sections.find(s=>s.title==='白話解讀');return {e,g,r,html:e.jieguaHtml(g),time:(plain?.items||[]).filter(i=>/^(可能有變化或結果的日子：|時間上：)/.test(i.text)).map(i=>i.text).join('\n')};}
const records=[];function test(id,fn){try{fn();records.push({id,pass:true})}catch(e){records.push({id,pass:false,error:e.message})}}

test('收款的每個候選日期帶有生扶或同五行依據，不再只列日期',()=>{
 const x=cast();assert.equal(x.r.verdict,'偏凶（阻礙較多）');
 assert(/11\/18（申日）[^。]*金生水/.test(x.time),x.time);
 assert(/11\/19（酉日）[^。]*金生水/.test(x.time),x.time);
 assert(/11\/21（亥日）[^。]*同.*水/.test(x.time),x.time);
 assert(/11\/22（子日）[^。]*同.*水/.test(x.time),x.time);
 assert(/11月11日|11\/11/.test(x.time),'應說明起卦基準');
});
test('近期題不附與問題無關的月份年份提醒',()=>{assert(!/幾個月或幾年|具體月份或年份/.test(cast().time))});
test('同一天解合及受沖的線索必須同時可見',()=>{
 const x=cast(161,'我的工作能升職嗎','官鬼');assert.equal(x.r.verdict,'吉');
 assert(/11\/18（申日）[^。]*合待沖/.test(x.time),x.time);
 assert(/同日|同一天/.test(x.time)&&/受沖|被沖/.test(x.time),x.time);
});
test('問明年的收款，近期地支日不能冒充明年的入帳日',()=>{
 const x=cast(341,'明年這筆款項什麼時候能收到');
 assert(!/^可能有變化或結果的日子：/.test(x.time),x.time);
 assert(/明年/.test(x.time)&&/無法|不足|不能/.test(x.time),x.time);
 assert(!/近期可留意的日期/.test(x.html));
});
test('問幾年後的工作，明說時間尺度未算到，不列近期日曆',()=>{
 const x=cast(161,'三年後我的工作能升職嗎','官鬼');
 assert(!/^可能有變化或結果的日子：/.test(x.time),x.time);
 assert(/年|長期/.test(x.time)&&/無法|不足|不能/.test(x.time),x.time);
});
test('起卦跨年後的日期必須標出年份',()=>{
 const x=cast(341,'這筆款項什麼時候能收到','妻財',new Date(2026,11,31,12));
 assert(/2027年/.test(x.time),x.time);
});
test('23點換日交代起卦日與日柱換日，不把次日說成起卦當天',()=>{
 const x=cast(341,'這筆款項什麼時候能收到','妻財',new Date(2026,10,11,23,30),load('23'));
 assert(/23|子時|換日/.test(x.time),x.time);
 assert(/11月11日|11\/11/.test(x.time),x.time);
});
test('離職的生扶線索說明是工作變強，不能被解讀為更易離開',()=>{
 const x=cast(3,'我想離職','官鬼');assert.equal(x.r.verdict,'凶');
 assert(/工作.*(旺|強).*難離|工作.*強.*難.*離|工作轉旺較難離開/.test(x.time),x.time);
});
test('產期每個日期附上採用的取日原因並保留醫院提醒',()=>{
 const x=cast(132,'我何時生產','子孫');
 assert(/^應期卦/.test(x.r.verdict));assert(/11\/18（申日）[^。]*子孫逢沖/.test(x.time),x.time);
 assert(/11\/22（子日）[^。]*世爻逢沖/.test(x.time),x.time);assert(/醫院/.test(x.time));
});
test('書本例不讀取今天，地支時間也必須附上原因',()=>{
 const rt=load(),e=rt.e,p=e.prepareBookCase({mainName:'澤天夬',chgName:'乾為天',monthZhi:'亥',dayGZ:'己丑'});
 e.bookCase={version:1,monthZhi:'亥',dayGZ:'己丑'};e.yaos=p.yaos;e.timeInfo=p.timeInfo;e.castTime=null;rt.el('question').value='這筆款項什麼時候能收到';rt.el('yongShen').value='妻財';
 e.Date=class extends Date{constructor(...args){if(!args.length)throw Error('讀取今天');super(...args)}};
 const x=build(rt);assert(/地支日/.test(x.time));assert(/生扶|生旺|同.*五行/.test(x.time),x.time);
 assert(!/\d+月\d+日|今日/.test(x.time));
});

const visible=x=>strip(x.html.split('class="teach-step jie-say"')[1]?.split('<details')[0]||'');
test('解卦先答收款主問，再給依據和日期，象義留在可展開補充',()=>{
 const x=cast(),body=visible(x),whole=strip(x.html);
 assert(body.indexOf('這筆款項')<body.indexOf('我是這樣判斷'));
 assert(/妻財亥水/.test(body),'應說清楚本題所看的爻');
 assert(/11月18日[^。]*金生水/.test(body),body);
 assert(!/至於卦名|用生活的畫面/.test(body),'象義不應打斷推導');
 assert(/<details[^>]*>[\s\S]*卦名/.test(x.html)&&whole.includes('澤天夬'),'保留可查閱的補充');
 assert(!x.html.slice(0,x.html.indexOf('class="teach-step jie-say"')).includes('11月18日'),'答案前不先鋪滿日期');
});
test('動爻受剋優先定凶的卦例，把原因放在日期前',()=>{
 const x=cast(147,'我的工作能升職嗎','官鬼',new Date(2026,0,15,12)),body=visible(x);
 assert.equal(x.r.verdict,'偏凶（阻礙較多）');
 assert(/動爻|發動/.test(body)&&/剋/.test(body),body);
 assert(/優先|更重要|不能.*抵銷/.test(body),body);
});
test('離職工作偏旺但被子孫剋，解釋真正有利離開的原因',()=>{
 const x=cast(140,'我想離職','官鬼',new Date(2026,0,15,12)),body=visible(x);
 assert.equal(x.r.verdict,'吉');assert(/子孫/.test(body)&&/剋/.test(body)&&/離開|離職/.test(body),body);
 assert(!/工作本身力量不強/.test(body),'不能由最後吉凶反推工作弱');
});
test('醫療限制在補充收起時仍看得見',()=>{
 const x=cast(296,'我身體的病何時好','世');assert(/醫師|醫療/.test(visible(x)),visible(x));
});
test('月份尺度的產期題不以近期日期代答月份',()=>{
 const x=cast(132,'寶寶幾月出生','子孫');assert(/^應期卦/.test(x.r.verdict));
 assert(!/11月18日/.test(visible(x)));assert(/無法|不足|不能/.test(visible(x)));
});

// ---- Claude 第一輪補強：先紅燈再修；只驗收列出的範圍，不代表所有問法或占測都正確 ----
const N11=new Date(2026,10,11,12),J15=new Date(2026,0,15,12),JUL15=new Date(2026,6,15,12);
const jieSay=x=>x.html.split('class="teach-step jie-say"')[1]?.split('</section>')[0]||'';
const supplement=x=>{const m=/<details class="jie-more"[^>]*>([\s\S]*?)<\/details>/.exec(jieSay(x));return m?strip(m[1]):'';};
const cardOf=x=>strip(x.html.slice(0,x.html.indexOf('class="teach-step jie-say"')));
const DATE_RE=/\d{1,2}月\d{1,2}日|\d{1,2}\/\d{1,2}/;
const firstDates=t=>(t.split('。')[0].match(/^可能有變化或結果的日子：(.*)$/)||[,''])[1].split('、').filter(Boolean);
function focusOf(x){const e=x.e,A=e.assessGua(x.g),roles=e.computeRoles(x.g),pick=e.pickYong(x.g,roles,A);
 if(pick)return A.lines[pick.idx];if(roles&&roles.fuYong.length)return A.lines[roles.fuYong[0]].fuA;return A.lines[x.g.shi];}

test('子時23換日後跨年：12/31 23:30 列出的 2027 年日期都標年份，並交代原起卦日',()=>{
 const x=cast(341,'這筆款項什麼時候能收到','妻財',new Date(2026,11,31,23,30),load('23')),days=firstDates(x.time);
 assert(days.length>0,x.time);for(const d of days)assert(/^2027年/.test(d),d+' / '+x.time);
 assert(/2026年12月31日/.test(x.time)&&/日柱/.test(x.time),x.time);
 assert(/2027年1月1日/.test(x.time),'應說出換用的是 2027 年 1 月 1 日的日柱：'+x.time);
 assert(/2027年1月\d+日/.test(visible(x)),'解卦正文的跨年日期也要標年份：'+visible(x));
});
test('子時23：11/11 23:30 說清楚原起卦日與換用的次日日柱；同一時刻 0 點換日則不說換日',()=>{
 const x=cast(341,'這筆款項什麼時候能收到','妻財',new Date(2026,10,11,23,30),load('23'));
 assert(/11月11日/.test(x.time)&&/11月12日/.test(x.time)&&/日柱/.test(x.time),x.time);
 assert(/11月11日/.test(visible(x))&&/11月12日/.test(visible(x)),visible(x));
 const y=cast(341,'這筆款項什麼時候能收到','妻財',new Date(2026,10,11,23,30),load('0'));
 assert(!/日柱|換日|換用/.test(y.time),y.time);
});
test('第一層自身化廢上限（state495 考試）：說出實際選中的爻、化回頭剋與第一層優先，且排在時間之前',()=>{
 const x=cast(495,'我考試能及格嗎','父母',JUL15),body=visible(x);
 assert.equal(x.r.verdict,'偏凶（阻礙較多）');assert(/上爻父母未土/.test(body),body);
 assert(/化回頭剋/.test(body)&&/第一層|自身變化/.test(body)&&/不能救回|不能抵銷|優先/.test(body),body);
 assert(body.indexOf('最關鍵')>=0&&body.indexOf('最關鍵')<body.indexOf('時間上'),body);
});
test('F02 解卦正文：寫出實際的二爻官鬼寅木、化進神優先於動爻剋，11/18 合併合待沖與被沖',()=>{
 const x=cast(161,'我的工作能升職嗎','官鬼'),body=visible(x);assert.equal(x.r.verdict,'吉');
 assert(/二爻官鬼寅木/.test(body),body);assert(/化進神/.test(body)&&/第一層|自身變化/.test(body),body);
 assert(/11月18日[^。]*合待沖/.test(body),body);assert(/同一天|同日/.test(body)&&/被沖|受沖/.test(body),body);
});
test('F02 反例（state3 離職，凶）：解卦正文的時間也以工作強弱反看，不把工作得生扶說成有利離職',()=>{
 const x=cast(3,'我想離職','官鬼'),body=visible(x);assert.equal(x.r.verdict,'凶');
 assert(/工作轉旺較難離開|工作.{0,6}旺.{0,10}難離開/.test(body),body);
 assert(/回頭生/.test(body)&&/難離開/.test(body),'依據應說出工作化回頭生而較難離開：'+body);
 assert(!/有利離職|較容易離開的日子/.test(body),body);
});
test('時間尺度：背景年月或過去時間不蓋過近期主問',()=>{
 // 沒有限定期限：照常列出近期候選
 for(const q of ['去年借給朋友的錢什麼時候能還','我2025年借出去的錢什麼時候能收回','這筆款項拖了好幾個月，什麼時候能收到',
  '今年借給朋友的錢什麼時候能還','三年前借的錢何時能拿回','這個月的薪水會順利入帳嗎','10月的獎金什麼時候會入帳','寶寶三個月大了，這筆保險金什麼時候能領到']){
  const x=cast(341,q,'妻財');assert(/^可能有變化或結果的日子：/.test(x.time),q+' → '+x.time);
 }
 // 主問限定近期期限、背景另有年份：不出現長期尺度的說明，改依所問期限處理（2026-11-11 是週三；下週 11/16～11/22 含全部四個候選）
 for(const q of ['明年要出國，這週這筆款項能收到嗎','最近幾個月都在等，這筆款項下週能收到嗎']){
  const x=cast(341,q,'妻財');assert(!/沒有推算月份或年份/.test(x.time),q+' → '+x.time);
 }
 assert(/^可能有變化或結果的日子：11\/18（申日）、11\/19（酉日）、11\/21（亥日）、11\/22（子日）。/.test(cast(341,'最近幾個月都在等，這筆款項下週能收到嗎','妻財').time));
});
test('近期期限：只列期限內的取日候選；期限內沒有就明說，不拿期限外的日子代答（今天、這週、這個月、書本例今天）',()=>{
 const a=cast(341,'這筆款項今天能收到嗎');assert(!/^可能有變化或結果的日子：/.test(a.time),a.time);assert(/今天/.test(a.time)&&/期限/.test(a.time)&&/無法|沒有/.test(a.time),a.time);
 assert(!DATE_RE.test(visible(a)),'正文不應列期限外日期：'+visible(a));
 const b=cast(341,'這筆款項這個月能收到嗎');assert(/^可能有變化或結果的日子：11\/18（申日）、11\/19（酉日）、11\/21（亥日）、11\/22（子日）。/.test(b.time),b.time);
 const c=cast(147,'今天我的工作能升職嗎','官鬼');assert(/^可能有變化或結果的日子：11\/11（起卦當天，丑日）。/.test(c.time),c.time);assert(/其餘取日候選不在你問的「今天」期限內/.test(c.time),c.time);
 assert(!/11\/22/.test(c.time),c.time);assert(/11月11日/.test(visible(c))&&!/11月22日/.test(visible(c)),visible(c));
 const rt=load(),e=rt.e,p=e.prepareBookCase({mainName:'澤天夬',chgName:'乾為天',monthZhi:'亥',dayGZ:'己丑'});
 e.bookCase={version:1,monthZhi:'亥',dayGZ:'己丑'};e.yaos=p.yaos;e.timeInfo=p.timeInfo;e.castTime=null;rt.el('question').value='今天這筆款項能收到嗎';rt.el('yongShen').value='妻財';
 e.Date=class extends Date{constructor(...args){if(!args.length)throw Error('讀取今天');super(...args)}};
 const d=build(rt);assert(/本例日辰己丑/.test(d.time)&&/期限/.test(d.time)&&!/\d+月\d+日/.test(d.time),d.time);assert(!/^時間上：可留意/.test(d.time),d.time);
});
test('發問當下與遠期裡的「今天」不蓋過遠期主問（明年今天、我目前想問明年、我現在想問三年後）',()=>{
 for(const [s,q,sel,word] of [[341,'明年今天這筆款項能收到嗎','妻財','明年'],[341,'明年的今天這筆款項能收到嗎','妻財','明年'],[341,'我目前想問明年這筆款項能收到嗎','妻財','明年'],[161,'我現在想問三年後我的工作能升職嗎','官鬼','三年後']]){
  const x=cast(s,q,sel);assert(!/^可能有變化或結果的日子：/.test(x.time),q+' → '+x.time);assert(x.time.includes('「'+word+'」')&&/無法/.test(x.time),q+' → '+x.time);
 }
});
test('時間尺度：問月份、年份或數月後的主問，不用近期日子代答',()=>{
 for(const [q,word,sel='妻財'] of [['這筆款項12月能收到嗎','12月'],['這筆款項下個月能收到嗎','下個月'],['2027年這筆款項能收到嗎','2027年'],['這筆款項幾個月後能收到','幾個月後'],
  ['這筆款項今年能收到嗎','今年'],['明年這筆款項什麼時候能收到','明年'],['寶寶預計哪個月出生','哪個月','子孫'],['目前的工作明年能升職嗎','明年','官鬼'],
  ['我現在很忙，三個月後能升職嗎','三個月後','官鬼']]){
  const x=cast(341,q,sel);assert(!/^可能有變化或結果的日子：/.test(x.time),q+' → '+x.time);
  assert(x.time.includes(word)&&/無法|不能|不足/.test(x.time),q+' → '+x.time);assert(!DATE_RE.test(visible(x)),q+' 解卦正文不應列近期日期：'+visible(x));
 }
});
test('休囚化進取日寫出化進規則與實際旺衰（state323，原 regex 未擷取「月或日」的候選）',()=>{
 const x=cast(323);assert(/11\/14（辰日）[^。]*化進/.test(x.time),x.time);assert(/化進神[^。]*不旺不衰/.test(x.time),x.time);
 assert(/11月14日[^。]*化進/.test(visible(x)),visible(x));
});
test('逢絕取日寫出「絕處逢生」，不只說力量不足（state128）',()=>{
 const x=cast(128);assert(/申日）[^。]*絕/.test(x.time),x.time);assert(!/力量不足/.test(x.time),x.time);
});
test('衰弱取日寫出實際的旺衰等級（F01 為不旺不衰），不一律說力量不足',()=>{
 const x=cast();assert(/不旺不衰/.test(x.time),x.time);assert(!/力量不足/.test(x.time),x.time);
});
test('獨發附帶線索寫出這一爻在本題的角色（state421 忌神、state410 原神）',()=>{
 const a=cast(421);assert(/11\/11（起卦當天，丑日）[^。]*忌神/.test(a.time),a.time);
 const b=cast(410);assert(/11\/11（起卦當天，丑日）[^。]*原神/.test(b.time),b.time);
 for(const x of [a,b])assert(!/仍要看它是助力還是阻力/.test(x.time),x.time);
});
test('收款偏凶：時間段明說不能把生扶日當成入帳日',()=>{
 const x=cast();assert(/入帳/.test(x.time)&&/不能/.test(x.time),x.time);assert(/入帳/.test(visible(x)),visible(x));
});
test('白話「關鍵在於」的離職說法引用工作實際旺衰，不由最後吉凶反推（我想離職 1/15 全部 4096 卦）',()=>{
 let n=0;for(let s=0;s<4096;s++){const x=cast(s,'我想離職','官鬼',J15),key=x.r.sections.find(t=>t.title==='白話解讀').items.map(i=>i.text).find(t=>/^關鍵在於：/.test(t));
  if(!key)continue;n++;const f=focusOf(x);assert(!/工作本身(?:力量不強|仍有力量)/.test(key)||key.includes('「'+f.level+'」'),'state'+s+' '+f.level+'：'+key);
  assert(!/沒有讓結論明顯偏向哪一邊/.test(key)||/^平/.test(x.r.verdict),'state'+s+' 反看後判詞為'+x.r.verdict+'，卻說不偏向哪一邊：'+key);}
 assert(n>20,String(n));
});
test('解卦版面掃描：先答、依據含實際的爻與最關鍵理由、時間在依據後；卦名爻辭宜忌比喻都在補充區；卡片不列日期',()=>{
 let n=0,mismatch=0;const RULE_RE=/優先|反著看|無用|貪生忘剋|專門斷法|上限|門檻|改看|改以|不能救回|不能抵銷|受剋來看|得生來看|化回頭|化進|化廢|最多只到|直接斷|靜卦|改判|仇忌同動|根蒂受傷/;
 for(const [q,sel,d] of [['這筆款項什麼時候能收到','妻財',N11],['我的工作能升職嗎','官鬼',J15],['我想離職','官鬼',J15],['我身體的病何時好','世',N11],['我考試能及格嗎','父母',JUL15],['他願意跟我交往嗎','官鬼',J15]])
  for(let s=0;s<4096;s+=97){const x=cast(s,q,sel,d),body=visible(x),sup=supplement(x),tag=q+' state'+s+' '+x.r.verdict+'：';n++;
   assert(!DATE_RE.test(cardOf(x)),tag+'卡片列了日期');
   assert(body.indexOf('你問的是')===0||body.indexOf('你問的是')<5,tag+'沒有先答');
   assert(!/至於卦名|用生活的畫面|如果要我多提醒一句|爻辭說「/.test(body),tag+'象義仍在正文');
   assert(sup.includes('這一卦起出來是')&&/只能當提醒/.test(sup),tag+'補充缺卦名');
   if(/^應期卦/.test(x.r.verdict))continue;
   assert(/如果要我多提醒一句/.test(sup)&&/用生活的畫面/.test(sup),tag+'補充缺宜忌或比喻');
   const at=body.indexOf('我是這樣判斷的'),key=body.indexOf('最關鍵的是');assert(at>0&&key>at,tag+body);
   const f=focusOf(x);if(f&&f.name)assert(body.includes(f.name.replace(/^伏/,''))||body.includes(f.name.slice(1)),tag+'沒有寫出實際的爻 '+f.name);
   const tm=body.indexOf('時間上');if(tm>=0)assert(tm>key,tag+'時間排在依據之前');
   if(/沒有讓結論明顯偏向哪一邊/.test(body))assert(/^平/.test(x.r.verdict),tag+'說不偏向哪一邊，判詞卻不是平');
   const differ=(x.e.isStrongLv(f.level)&&x.r.tone==='bad')||(x.e.isWeakLv(f.level)&&x.r.tone==='good');
   if(differ){mismatch++;const k=body.slice(key).split('。')[0];assert(RULE_RE.test(body.slice(key,key+400)),tag+'旺衰與判詞相反卻沒有規則說明：'+k);}
  }
 assert(n>200&&mismatch>5,JSON.stringify({n,mismatch}));
});
const firstP=x=>{const m=/<p>([\s\S]*?)<\/p>/.exec(jieSay(x));return m?strip(m[1]):'';};
test('產期主問沒有列出候選日期時，開頭不再指向不存在的日期清單',()=>{
 for(const q of ['寶寶幾月出生','寶寶明年幾月出生','寶寶今天會出生嗎']){
  const x=cast(132,q,'子孫'),f=firstP(x);
  assert(!x.r.sections.timing.groups.length,q+' 固定案例應沒有正文日期');
  assert(!/列出的日子|上述日期|以上日期/.test(f),q+' 開頭指向不存在的清單：'+f);
  assert(!/上面的日期|上述日期|以上日期|列出的日子/.test(supplement(x)),q+' 補充指向不存在的日期：'+supplement(x));
  assert(/醫院|醫療/.test(f),q+' 產期提醒應保留');
 }
 const control=cast(132,'寶寶哪一天出生','子孫');
 assert(control.r.sections.timing.groups.length>0,'無期限的日期主問仍應保留候選');
});

test('先答主問：離職直接回答離開工作的難易，升職直接回答升職，不用泛用的「工作方面」「可以積極去做」',()=>{
 for(const [s,q,d,re] of [[140,'我想離職',J15,/離開這份工作相對容易/],[3,'我想離職',N11,/要離開這份工作相當不容易/],[160,'我要不要離職',J15,/離開這份工作/]]){
  const x=cast(s,q,'官鬼',d),f=firstP(x);assert(re.test(f),q+' '+s+'：'+f);assert(!/可以積極去做|建議暫緩|工作方面/.test(f),q+' '+s+'：'+f);assert(f.includes(x.r.verdict),f);
 }
 for(const [s,d] of [[147,J15],[161,N11]]){const x=cast(s,'我的工作能升職嗎','官鬼',d),f=firstP(x);assert(/升職/.test(f.replace('你問的是「我的工作能升職嗎」','')),f);assert(!/工作方面/.test(f),f);}
 // 反例：不是本人升職或離職時不套用
 for(const [q,sel] of [['我想找新工作','官鬼'],['我老公能升職嗎','官鬼'],['同事能升職嗎','官鬼']]){const x=cast(147,q,sel,J15),f=firstP(x);assert(!/離開這份工作|升職的條件|升職大致|升職這件事|升職的機會|看來升職/.test(f),q+'：'+f);}
});
test('醫療、就醫、未來健康、用藥後出行的必要提醒在補充收起時仍在正文',()=>{
 for(const [s,q,sel] of [[296,'我身體的病何時好','世'],[132,'我要不要去看醫生','世'],[3,'我下個月會不會感冒','世'],[132,'我吃完藥可以開車嗎','世'],[132,'這個疫苗的副作用大嗎','子孫']]){
  const x=cast(s,q,sel),body=visible(x);assert(/醫師|藥師|醫療專業|專業意見/.test(body),q+'：'+body);
 }
});
test('書本例解卦：正文不出現國曆日期，時間附規則原因，補充區保留卦名',()=>{
 const rt=load(),e=rt.e,p=e.prepareBookCase({mainName:'澤天夬',chgName:'乾為天',monthZhi:'亥',dayGZ:'己丑'});
 e.bookCase={version:1,monthZhi:'亥',dayGZ:'己丑'};e.yaos=p.yaos;e.timeInfo=p.timeInfo;e.castTime=null;rt.el('question').value='這筆款項什麼時候能收到';rt.el('yongShen').value='妻財';
 e.Date=class extends Date{constructor(...args){if(!args.length)throw Error('讀取今天');super(...args)}};
 const x=build(rt),body=visible(x);assert(!DATE_RE.test(body),body);assert(/地支日/.test(body)&&/金生水|同屬水/.test(body),body);assert(supplement(x).includes('澤天夬'));
});
const failures=records.filter(r=>!r.pass).length;
console.log(JSON.stringify({sourceHash:crypto.createHash('sha256').update(source).digest('hex'),tested:records.length,failures,records},null,2));process.exitCode=failures?1:0;
