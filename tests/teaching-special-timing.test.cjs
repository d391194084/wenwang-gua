const assert=require('assert'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {load,cast,text,visible}=require('./teaching-guide.test.cjs');
const {book}=require('./teaching-priority.test.cjs');
function section(h,n){return text((h.match(/<section\b[\s\S]*?<\/section>/g)||[])[n]||'');}
function run(){const records=[];function test(id,fn){try{fn();records.push({id,pass:true});}catch(e){records.push({id,pass:false,error:e.message});}}
 test('birth dates selected independently are not excluded just because the same branch also ends emptiness',()=>{
  const x=book(load(),{monthZhi:'酉',dayGZ:'己酉',q:'我何時生產',sel:'子孫'}),s=section(x.html,4);
  assert.equal(x.r.sections.decision.kind,'birth');assert(visible(x.html).includes('真空'));assert(s.includes('寅日（生旺子孫）'));
  assert(!s.includes('出空、沖空的日子不算它的應期'),'blanket exclusion contradicts birth date');
 });
 test('true-empty resignation overview does not use a generic image to promise problem-resolution timing',()=>{
  const x=book(load(),{monthZhi:'寅',dayGZ:'甲子',q:'我想離職',sel:'官鬼'}),s=section(x.html,3);
  assert.equal(x.r.verdict,'吉');assert(visible(x.html).includes('真空'));
  assert(!s.includes('以用神之病（空、合）找應期'),'overview contradicts true-empty exception');
  assert(!s.includes('應爻真空：所測之事多半不成'),'generic background outcome contradicts actual resignation verdict');
  assert(s.includes('判斷依據')&&s.includes('吉'),'preserve actual conclusion and reasoning');
 });
 for(const q of ['我明年何時生產','我幾月生產','我三年後何時生產','我只問今天何時生產'])test(q+': raw branch rules are not labelled as dates answering an unsupported or empty requested scope',()=>{
  const x=cast(load(),{state:80,q,sel:'子孫',date:'2026-11-11T12:00:00+08:00'}),s=section(x.html,4);
  assert.equal(x.r.sections.timing.groups.length,0,'fixture must have no dates in requested scope');
  assert(!s.includes('卦中列出的候選時間：'),'raw rule branches presented as question-specific candidates');
  assert(/沒有|尚未|未推算|無法/.test(s),'state the limit directly');
 });
 test('ordinary birth guide retains its actual branch dates and medical reminder',()=>{
  const x=cast(load(),{state:80,q:'我何時生產',sel:'子孫'}),s=section(x.html,4);
  assert(s.includes('日')&&s.includes('醫院'));assert(x.r.sections.decision.kind==='birth');
  assert(visible(x.html).includes('只看產期')||visible(x.html).includes('只看時間'));
 });
 // 2026-11-15 第三輪補充：產期候選資料原樣保留、解病規則只限一般題；一般題的盡靜與應爻真空原文保留；九步資料一致；
 // 所問範圍有候選時照列、沒有時明講且原線索只當補充；書本無地支線索時不說只列地支日；多日期掃描。
 function vsection(h,n){return visible((h.match(/<section\b[\s\S]*?<\/section>/g)||[])[n]||'');}
 function focusOf(rt,x){const e=rt.env,roles=e.computeRoles(x.g),pick=e.pickYong(x.g,roles,x.A);if(pick)return x.A.lines[pick.idx];if(roles&&roles.fuYong.length)return x.A.lines[roles.fuYong[0]].fuA;return x.A.lines[x.g.shi];}
 test('birth true-empty: candidate data untouched, ordinary problem-resolution rule explicitly scoped away from birth dates',()=>{
  const rt=load(),x=book(rt,{monthZhi:'酉',dayGZ:'己酉',q:'我何時生產',sel:'子孫'}),v=vsection(x.html,4),s=section(x.html,4);
  assert.deepEqual(x.r.sections.timing.groups.map(g=>g.zhi),['子','亥','寅','卯'],'engine candidates changed');
  for(const z of ['子','亥','寅','卯'])assert(v.includes(z+'日（生旺子孫）'),z);
  assert(/真空：一般「出空填實」的解病規則不拿它取日；列出的出生日是依產期方法另外選的/.test(v),v);
  assert(/問產期另有取日方法[^。]*不受這裡「不取解開之日」的限制/.test(s));
  assert(rt.env.teachingSteps(x.g)[7].rule[0].includes('問產期另有取日方法'),'nine-step timing rules not scoped');
  assert(!/已判為無用/.test(v),'birth focus is not treated as a useless timing focus');
 });
 test('ordinary true-empty keeps the useless timing lead and no birth-specific scope text',()=>{
  const rt=load(),x=book(rt,{monthZhi:'酉',dayGZ:'己酉',q:'孩子近況',sel:'子孫'}),s=section(x.html,4);
  assert(vsection(x.html,4).includes('已判為無用')&&!/問產期另有取日方法|照產期方法/.test(s));
  assert(!rt.env.teachingSteps(x.g)[7].rule.some(t=>/問產期|胎爻/.test(t)));
 });
 test('image and special lines: state kept, timing/outcome rule rewritten only for useless focus or special decisions, in guide and nine-step data',()=>{
  const rt=load(),q=book(rt,{monthZhi:'寅',dayGZ:'甲子',q:'我想離職',sel:'官鬼'}),s=section(q.html,3);
  assert(/盡靜：六爻安靜[^。]*「靜者恆美」；本例五爻官鬼戌土已判為無用，卡住的地方解開之後也無法發揮，不從這裡取應期/.test(s),s);
  assert(/應爻真空：應爻（對方或要面對的環境）到底空；本題問離職，成敗依反著看的專門斷法判斷，不拿這一條定案/.test(s));
  assert(!rt.env.teachingSteps(q.g)[8].apply.some(t=>t.includes('以用神之病（空、合）找應期')),'nine-step image data keeps the contradiction');
  const o=book(load(),{monthZhi:'寅',dayGZ:'甲子',q:'我的工作能升職嗎',sel:'官鬼'}),os=section(o.html,3);
  assert(!o.r.sections.decision&&os.includes('應爻真空：所測之事多半不成'),'ordinary question must keep the original special note');
  assert(/盡靜[^。]*已判為無用/.test(os),'ordinary useless focus also drops the problem-resolution timing image');
  const n=cast(load(),{state:1365}),ns=section(n.html,3);
  assert(ns.includes('以用神之病（空、合）找應期，沖動之日應事'),'ordinary non-useless 盡靜 must keep the original text');
 });
 test('requested scope with in-scope dates keeps them, labels raw branches as rule clues; open questions keep the candidate label',()=>{
  const D='2026-11-11T12:00:00+08:00',w=cast(load(),{state:80,q:'我下週何時生產',sel:'子孫',date:D}),v=vsection(w.html,4);
  assert(w.r.sections.timing.groups.length>0);
  assert(v.includes('依取日規則推出的地支線索（符合所問「下週」的日子，見下面白話說明）')&&!v.includes('卦中列出的候選時間'));
  for(const g of w.r.sections.timing.groups)assert(v.includes(g.label),g.label);
  const a=cast(load(),{state:80,q:'我何時生產',sel:'子孫',date:D});assert(vsection(a.html,4).includes('卦中列出的候選時間：'));
  const y=cast(load(),{state:80,q:'我明年何時生產',sel:'子孫',date:D}),yv=vsection(y.html,4),ys=section(y.html,4);
  assert(yv.includes('沒有符合「明年」的候選時間')&&!yv.includes('巳日（子孫逢沖）'),'raw clue must not be visible as an answer');
  assert(ys.includes('不是「明年」範圍內的候選，只供對照規則')&&ys.includes('巳日（子孫逢沖）'),'raw clue kept as supplement');
  assert(!/列出的日子都註明了取法/.test(yv),'lead must not point to dates that are not listed');
  const j=cast(load(),{state:1,q:'我明年能升職嗎',sel:'官鬼',date:D});assert(vsection(j.html,4).includes('沒有符合「明年」的候選時間'));
 });
 test('book note only says branch days are listed when there are branch clues',()=>{
  const x=book(load(),{monthZhi:'寅',dayGZ:'甲子',q:'我想離職',sel:'官鬼'}),v=vsection(x.html,4);
  assert(v.includes('未提供國曆')&&!v.includes('所以只列地支日')&&v.includes('沒有列出地支日'),v);
 });
 test('sweep over two dates: empty or unsupported requested scope never presents raw clues as candidates; birth true-empty never excludes birth dates',()=>{
  const rt=load(),n={none:0,dates:0,birthTrue:0};
  for(const date of ['2026-11-11T12:00:00+08:00','2026-01-15T12:00:00+08:00'])
   for(const [q,sel] of [['我明年能升職嗎','官鬼'],['我的工作三天內能升職嗎','官鬼'],['我何時生產','子孫'],['我下週何時生產','子孫'],['我明年何時生產','子孫']])
    for(let s=0;s<4096;s+=97){const x=cast(rt,{state:s,q,sel,date}),t=x.r.sections.timing||{},v=vsection(x.html,4),f=focusOf(rt,x),id=date.slice(0,10)+'/'+q+'/'+s;
     const scoped=!!(t.horizon||t.deadline),branch=/[子丑寅卯辰巳午未申酉戌亥]日/.test(x.r.sections.filter(c=>c.title==='應期參考').flatMap(c=>c.items.map(i=>i.text)).join(''));
     if(scoped&&branch&&!(t.groups||[]).length){n.none++;assert(!v.includes('卦中列出的候選時間')&&v.includes('沒有符合「'),id);}
     if(!scoped&&branch&&(t.groups||[]).length){n.dates++;assert(v.includes('卦中列出的候選時間：'),id);}
     if((x.r.sections.decision||{}).kind==='birth'&&f.kongType.indexOf('真空')===0){n.birthTrue++;assert(!v.includes('出空、沖空的日子不算它的應期'),id);}
    }
  assert(n.none>50&&n.dates>20,JSON.stringify(n));
 });
 const raw=fs.readFileSync(path.join(__dirname,'..','3-2.html'));const failures=records.filter(x=>!x.pass).length;
 console.log(JSON.stringify({sourceHash:crypto.createHash('sha256').update(raw).digest('hex'),tested:records.length,failures,records},null,2));process.exitCode=failures?1:0;
}if(require.main===module)run();
