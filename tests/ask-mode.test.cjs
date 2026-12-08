// 自占／代占選項回歸：預設自占完全沿用既有判斷；代占時世爻仍是問卦者，
// 選了「替誰問」而所問沒寫人物時，判斷與直接在所問寫出該人物相同；自占專用的斷法不套用（第 40、42、84 集）。
// 不改既有語料、預期用神或判卦規則。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'..'),raw=fs.readFileSync(path.join(ROOT,'3-2.html'),'utf8');
const lunar=require(path.join(ROOT,'lib/lunar.js'));
function load(gender='男'){
 const els=new Map(),radios={castMode:'auto',ziMode:'00',gender};
 function el(id){if(!els.has(id))els.set(id,{value:'',disabled:false,innerHTML:'',textContent:'',children:[],options:['','世','應','父母','兄弟','子孫','妻財','官鬼'].map(text=>({text})),get selectedIndex(){return this.options.findIndex(x=>x.text===this.value)},classList:{s:new Set(),contains(n){return this.s.has(n)},add(n){this.s.add(n)},remove(n){this.s.delete(n)},toggle(n,on){if(on===undefined)on=!this.s.has(n);on?this.s.add(n):this.s.delete(n)}},getContext:()=>({}),addEventListener(){},setAttribute(){},removeAttribute(){},appendChild(x){this.children.push(x)},showModal(){this.open=true},close(){this.open=false},focus(){},select(){}});return els.get(id);}
 const e={Solar:lunar.Solar,Date,console,document:{getElementById:el,createElement:t=>el('new-'+t+'-'+els.size),querySelectorAll:()=>[],querySelector:s=>{const n=/name="([^"]+)"/.exec(s)?.[1],v=/value="([^"]+)"/.exec(s)?.[1];return n?(v?{value:v,set checked(b){if(b)radios[n]=v}}:{value:radios[n]}):null},documentElement:{style:{setProperty(){}}}},window:{matchMedia:()=>({matches:false}),addEventListener(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},confirm:()=>true};
 vm.createContext(e);
 for(const f of ['zhouyi','jiegua','annual'])vm.runInContext(fs.readFileSync(path.join(ROOT,'lib',f+'.js'),'utf8'),e);
 vm.runInContext(raw.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split('/* ---------- 初始化 ---------- */')[0],e);
 e.drawCoins=()=>{};e.renderPan=()=>{};e.scheduleFitFont=()=>{};
 return {e,el};
}
const COINS=[[0,0,0],[1,0,0],[1,1,0],[1,1,1]];
function ask(rt,mode,who=''){rt.el('askMode').value=mode;rt.el('proxyWho').value=who;}
// 起卦前依所問自動取用神（與畫面上的 autoPickYong 相同流程）
function auto(rt,q){const {e,el}=rt;e.yaos=[];e.yongManual=false;el('yongShen').value='';el('question').value=q;e.autoPickYong();return {value:el('yongShen').value,note:e.yongAutoNote};}
function cast(rt,state,q,sel,date='2026-11-11T12:00:00+08:00'){
 const {e,el}=rt;el('question').value=q;el('yongShen').value=sel;e.bookCase=null;e.castTime=new Date(date);e.timeInfo=e.computeTimeInfo(e.castTime);
 e.yaos=Array.from({length:6},(_,i)=>e.makeYao(COINS[(state>>>(2*i))&3]));const gua=e.analyzeGua();return {gua,r:e.buildDetailedAnalysis(gua)};
}
const text=r=>r.sections.flatMap(s=>[s.title,...(s.items||[]).map(i=>i.text)]).join('\n');
const WORD={elder:'長輩',sibling:'兄弟姊妹',friend:'朋友',child:'孩子',husband:'丈夫',wife:'妻子',other:'這個人'};
const SIX={elder:'父母',sibling:'兄弟',friend:'兄弟',child:'子孫',husband:'官鬼',wife:'妻財',other:'應'};
const QS=['身體什麼時候會好','手術會順利嗎','工作能升職嗎','這次考試能考上嗎','財運如何','今年運勢如何','出門旅行平安嗎','感情會順利嗎','什麼時候回來','能不能找到工作','官司能贏嗎','病會好嗎','這筆生意能成嗎'];
const records=[];function test(id,fn){try{fn();records.push({id,pass:true})}catch(err){records.push({id,pass:false,error:err.message})}}

test('預設與明選自占：分析用所問就是原句，自動用神與未設定時相同',()=>{
 const a=load(),b=load();ask(b,'self');
 for(const q of [...QS,'媽媽的手術會順利嗎','朋友會不會借我錢','我爸爸幫我去要債，錢要得回來嗎','鄰居會不會同意','[尋物]我的錢包在哪']){
  a.el('question').value=q;b.el('question').value=q;assert.equal(a.e.analysisQuestion(),q);assert.equal(b.e.analysisQuestion(),q);
  assert.deepStrictEqual(auto(a,q).value,auto(b,q).value,q);
 }
 assert.equal(auto(a,'身體什麼時候會好').value,'世');
});
test('代占補上當事人：沒寫人物才補；寫了人物、寫「我」或未選當事人時保留原句',()=>{
 const {e,el}=load();ask({el},'proxy','elder');const pq=q=>{el('question').value=q;return e.analysisQuestion();};
 assert.equal(pq('手術會順利嗎'),'長輩手術會順利嗎');
 assert.equal(pq('她的病會好嗎'),'長輩病會好嗎');
 assert.equal(pq('他什麼時候回來'),'長輩什麼時候回來');
 assert.equal(pq('我想知道手術會不會順利'),'長輩手術會不會順利');
 assert.equal(pq('[尋物]錢包在哪'),'[尋物]長輩錢包在哪');
 for(const q of ['媽媽的手術會順利嗎','朋友的工作能升職嗎','鄰居會不會同意','我能升職嗎','']) assert.equal(pq(q),q,q);
 ask({el},'proxy','');assert.equal(pq('手術會順利嗎'),'手術會順利嗎');
 ask({el},'self','elder');assert.equal(pq('手術會順利嗎'),'手術會順利嗎','自占時「替誰問」不起作用');
});
test('代占的自動用神與直接在所問寫出當事人相同（世爻與問卦者性別的感情取法除外）',()=>{
 for(const who of Object.keys(WORD)){
  const p=load(),s=load();ask(p,'proxy',who);
  for(const q of QS){
   const typed=s.e.inferYong(WORD[who]+q,'男'),got=auto(p,q).value;
   const expect=!typed||!typed.value?'':typed.value==='世'||/^感情，[男女]占取/.test(typed.why)?SIX[who]:typed.value;
   assert.equal(got,expect,who+'：'+q+' 直接寫出得 '+JSON.stringify(typed));
  }
 }
});
test('代占的代表性用神：長輩看父母、孩子考試看父母並看子孫、財運看妻財、丈夫看官鬼',()=>{
 const cases=[['elder','手術會順利嗎','父母'],['elder','身體什麼時候會好','父母'],['child','這次考試能考上嗎','父母'],['sibling','財運如何','妻財'],
  ['friend','工作能升職嗎','兄弟'],['husband','病會好嗎','官鬼'],['wife','手術會順利嗎','妻財'],['other','感情會順利嗎','應'],['other','什麼時候回來','應']];
 for(const [who,q,v] of cases){const rt=load();ask(rt,'proxy',who);const r=auto(rt,q);assert.equal(r.value,v,who+' '+q+' '+r.note);}
 const rt=load();ask(rt,'proxy','child');assert(/子孫/.test(auto(rt,'這次考試能考上嗎').note));
 const f=load('女');ask(f,'proxy','other');assert.equal(auto(f,'感情會順利嗎').value,'應','女占也不套用問卦者性別');
 const self=load();assert.equal(auto(self,'這個人感情會順利嗎').value,'妻財','自占沿用原本的性別取法');
});
test('代占但沒選當事人、所問也沒寫人物：世爻不代表當事人，要求確認；寫了人物就依所問',()=>{
 const rt=load();ask(rt,'proxy','');
 let r=auto(rt,'身體什麼時候會好');assert.equal(r.value,'');assert(/世爻是問卦的你/.test(r.note),r.note);
 rt.el('question').value='身體什麼時候會好';const pending=rt.e.pendingYongRule();assert(pending&&pending.requiresConfirmation);
 assert.equal(auto(rt,'媽媽的手術會順利嗎').value,'父母');
 assert.equal(auto(rt,'這筆生意能成嗎').value,'妻財','所問的事本身的用神照取');
 const rt2=load();ask(rt2,'proxy','elder');assert.equal(auto(rt2,'朋友的工作能升職嗎').value,'兄弟','所問寫出人物時以所問為準');
});
test('自占提示：所問的主角是別人時提示可改代占；交涉對象或自己的事不提示',()=>{
 const rt=load();assert(/改成「代占」/.test(auto(rt,'媽媽的手術會順利嗎').note));
 for(const q of ['我的工作能升職嗎','鄰居會不會同意','我爸爸幫我去要債，錢要得回來嗎'])assert(!/代占/.test(auto(rt,q).note),q);
 ask(rt,'proxy','elder');assert(!/改成「代占」/.test(auto(rt,'媽媽的手術會順利嗎').note));
});

// 找出會觸發自占專用斷法的卦：自占疾病官鬼持世、靜卦專門斷法、事業世爻門檻
function findState(q,sel,pred){const rt=load();for(let st=0;st<4096;st++){const {r}=cast(rt,st,q,sel);if(!r.requiresConfirmation&&pred(r))return st;}return -1;}
test('自占疾病官鬼持世的反看只用於自占；代占（手動選世爻）不套用',()=>{
 const st=findState('我的病什麼時候會好','世',r=>r.sections.decision&&r.sections.decision.kind==='illness');assert(st>=0,'找不到官鬼持世的病卦');
 const self=load(),proxy=load();ask(proxy,'proxy','');proxy.e.yongManual=true;
 assert.equal(cast(self,st,'病什麼時候會好','世').r.sections.decision.kind,'illness');
 const p=cast(proxy,st,'病什麼時候會好','世').r;assert(!(p.sections.decision&&p.sections.decision.kind==='illness'),'代占不應反看');
 assert(/你選的用神是世爻，代表你自己/.test(text(p)));
});
test('靜卦專門斷法只用於自占',()=>{
 const st=findState('工作能升職嗎','官鬼',r=>/靜卦（自占）/.test(text(r)));assert(st>=0,'找不到套用靜卦自占斷法的卦');
 const p=load();ask(p,'proxy','');assert(!/靜卦（自占）/.test(text(cast(p,st,'工作能升職嗎','官鬼').r)));
 const s=load();ask(s,'self');assert(/靜卦（自占）/.test(text(cast(s,st,'工作能升職嗎','官鬼').r)));
});
test('事業考試的世爻門檻只用於自占',()=>{
 const st=findState('工作能升職嗎','官鬼',r=>/世爻衰而無生扶|世爻不及格/.test(text(r)));assert(st>=0,'找不到觸發世爻門檻的卦');
 const p=load();ask(p,'proxy','');assert(!/世爻衰而無生扶|世爻不及格/.test(text(cast(p,st,'工作能升職嗎','官鬼').r)));
});
test('代占說明出現在分析、解卦、教學與紀錄；自占不出現',()=>{
 const p=load();ask(p,'proxy','elder');const {gua,r}=cast(p,341,'手術會順利嗎','父母');
 assert.equal(r.sections[0].title,'代占');assert(/代占（替父母・長輩・師長問）：世爻是問卦的你，不是當事人；用神取父母爻/.test(r.sections[0].items[0].text),r.sections[0].items[0].text);
 const jie=p.e.jieguaHtml(gua);assert(/代占（替父母・長輩・師長問）/.test(jie));
 assert(/你問的是「手術會順利嗎」/.test(jie),'引用給使用者看的是原句');assert(!/長輩手術/.test(jie),'不把補上的主詞當成原句');
 const steps=JSON.stringify(p.e.teachingSteps(gua));assert(/代占（替父母・長輩・師長問）/.test(steps));assert(/所問「手術會順利嗎」/.test(steps)||!/所問「/.test(steps));
 assert(/占者：代占（替父母・長輩・師長問）/.test(p.e.buildRecordText()));
 const s=load();const sr=cast(s,341,'媽媽的手術會順利嗎','父母');
 assert(!/代占（/.test(text(sr.r)));assert(!/占者：/.test(s.e.buildRecordText()));assert(!/代占（/.test(s.e.jieguaHtml(sr.gua)));
});
test('流年代占：補上當事人後看當事人的年運，世爻仍是你；沒選當事人時先確認',()=>{
 const rt=load();rt.e.configureAnnual({year:2027,basis:'lichun'});ask(rt,'proxy','elder');
 assert.equal(auto(rt,'今年運勢如何').value,'父母');
 const {r}=cast(rt,161,'今年運勢如何','父母','2026-11-29T12:00:00+08:00');assert(!r.requiresConfirmation);assert.equal(r.annual.subject.kind,'other');
 assert.equal(r.annual.question,'今年運勢如何','保存的是原句');assert(/世爻.*仍是問卦的你/.test(text(r)),'流年說明世爻是你');
 const rt2=load();rt2.e.configureAnnual({year:2027,basis:'lichun'});ask(rt2,'proxy','');
 const a=auto(rt2,'今年運勢如何');assert.equal(a.value,'');assert(/世爻是問卦的你/.test(a.note),a.note);
});
const failures=records.filter(r=>!r.pass).length;
console.log(JSON.stringify({sourceHash:crypto.createHash('sha256').update(raw).digest('hex'),tested:records.length,failures,records},null,2));process.exitCode=failures?1:0;
