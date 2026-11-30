// 流月表在窄畫面逐月直排的結構回歸（Node，不需瀏覽器；實際幾何由 annual-responsive.test.cjs 在瀏覽器檢查）。
// 正例：流年三分頁及待確認主體的流月表都帶 ana-stack、欄名 data-label 與明確表格角色；五欄表另有 ana-stack-wide。
// 反例：一般卦與流年的其他表格不帶任何直排標記，HTML 與修改前的寫法逐字相同；直排的 CSS 只作用在 ana-stack 類別。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),raw=fs.readFileSync(path.join(ROOT,'3-2.html'),'utf8');
const lunar=require(path.join(ROOT,'lib/lunar.js'));
function load(){
 const els=new Map(),store=new Map(),radios={castMode:'auto',ziMode:'00',gender:'男'};
 function el(id){if(!els.has(id))els.set(id,{value:'',disabled:false,innerHTML:'',textContent:'',children:[],options:['','世','應','父母','兄弟','子孫','妻財','官鬼'].map(text=>({text})),get selectedIndex(){return this.options.findIndex(x=>x.text===this.value)},classList:{s:new Set(),contains(n){return this.s.has(n)},add(n){this.s.add(n)},remove(n){this.s.delete(n)},toggle(n,on){if(on===undefined)on=!this.s.has(n);on?this.s.add(n):this.s.delete(n)}},getContext:()=>({}),addEventListener(){},setAttribute(){},removeAttribute(){},appendChild(x){this.children.push(x)},showModal(){this.open=true},close(){this.open=false},focus(){},select(){}});return els.get(id);}
 const e={Solar:lunar.Solar,Date,console,document:{getElementById:el,createElement:t=>el('new-'+t+'-'+els.size),querySelectorAll:()=>[],querySelector:s=>{const n=/name="([^"]+)"/.exec(s)?.[1],v=/value="([^"]+)"/.exec(s)?.[1];return n?(v?{value:v,set checked(b){if(b)radios[n]=v}}:{value:radios[n]}):null},documentElement:{style:{setProperty(){}}}},window:{matchMedia:()=>({matches:false}),addEventListener(){}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,String(v))},location:{search:'',hash:'',protocol:'https:'},navigator:{},confirm:()=>true,alert(){},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){}};
 vm.createContext(e);
 for(const f of ['zhouyi','jiegua','annual']){const p=path.join(ROOT,'lib',f+'.js');if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),e);}
 vm.runInContext(raw.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split('/* ---------- 初始化 ---------- */')[0],e);
 e.drawCoins=()=>{};e.renderPan=()=>{};e.scheduleFitFont=()=>{};e.animateToss=(coins,done)=>done();
 return {e,el};
}
function cast(rt,state,q,sel,date='2026-11-29T12:00:00+08:00'){
 const e=rt.e,coins=[[0,0,0],[1,0,0],[1,1,0],[1,1,1]];rt.el('question').value=q;rt.el('yongShen').value=sel;
 e.castTime=new Date(date);e.timeInfo=e.computeTimeInfo(e.castTime);e.yaos=Array.from({length:6},(_,i)=>e.makeYao(coins[(state>>>(2*i))&3]));
 return e.analyzeGua();
}
const views=(e,gua)=>({analysis:e.analysisHtml(gua),teach:e.teachingHtml(gua),jie:e.jieguaHtml(gua)});
const unesc=s=>s.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
// 每個表格：外框 class、表格 class、表頭文字、各列每格的 data-label
function tables(html){
 const out=[],re=/<div class="(ana-table-wrap[^"]*)"><table class="([^"]*)"([^>]*)>([\s\S]*?)<\/table><\/div>/g;let m;
 while((m=re.exec(html))){
  const body=m[4],head=[...(/<thead[^>]*>([\s\S]*?)<\/thead>/.exec(body)||['',''])[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(x=>unesc(x[1]));
  const tbody=(/<tbody[^>]*>([\s\S]*?)<\/tbody>/.exec(body)||['',''])[1];
  const rows=[...tbody.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/g)].map(c=>({attrs:c[1],label:(/data-label="([^"]*)"/.exec(c[1])||[])[1],text:unesc(c[2])})));
  out.push({wrap:m[1].split(/\s+/),cls:m[2].split(/\s+/),tableAttrs:m[3],raw:m[0],head,rows});
 }
 return out;
}
// 修改前 analysisSectionsHtml 的表格寫法，用來確認一般表格逐字不變
const legacyTable=(t,esc)=>'<div class="ana-table-wrap"><table class="ana-table'+(t.cls?' '+t.cls:'')+'"><thead><tr>'+t.head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(row=>'<tr'+(row[3]==='伏'?' class="fu-row"':'')+'>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function assertStacked(t,segments,wide,where){
 assert(t.cls.includes('ana-stack'),where+'：流月表缺 ana-stack');
 assert.equal(t.cls.includes('ana-stack-wide'),wide,where+'：五欄表才標 ana-stack-wide');
 assert(t.wrap.includes('ana-stack-wrap'),where+'：外框缺容器查詢用的 ana-stack-wrap');
 assert(/role="table"/.test(t.tableAttrs)&&/<thead role="rowgroup"><tr role="row"><th role="columnheader">/.test(t.raw)&&/<tbody role="rowgroup">/.test(t.raw),where+'：直排後要保留明確的表格角色');
 assert.equal(t.rows.length,segments,where+'：流月段數');
 assert.equal(t.head.length,wide?5:3,where+'：欄數');
 for(const row of t.rows){
  assert.equal(row.length,t.head.length,where+'：每列格數要等於欄數');
  row.forEach((c,j)=>{assert(/role="cell"/.test(c.attrs),where+'：格子缺 role=cell');assert.equal(unesc(c.label||''),t.head[j],where+'：第'+(j+1)+'格的欄名標籤要對應表頭');assert(c.text.length>0,where+'：格子內容不可為空')});
 }
}
function assertPlain(t,where){
 assert(!t.cls.some(c=>/^ana-stack/.test(c))&&!t.wrap.includes('ana-stack-wrap'),where+'：不是流月表卻帶直排 class');
 assert(!/data-label=|role="/.test(t.raw),where+'：不是流月表卻帶欄名標籤或角色');
}

const rows=[];function test(id,fn){try{fn();rows.push({id,pass:true})}catch(err){rows.push({id,pass:false,error:err.message})}}

for(const [basis,segments] of [['lichun',12],['calendar',13]])for(const state of [0b011011100111,0b101010101010,0])
 test(`流年${basis}三分頁的流月表都可直排（卦${state}）`,()=>{
  const rt=load();rt.e.configureAnnual({year:2027,basis});const gua=cast(rt,state,'我的年度總運','世');const v=views(rt.e,gua);
  const a=tables(v.analysis).filter(t=>t.cls.includes('annual-month-table')),te=tables(v.teach).filter(t=>t.cls.includes('annual-month-table')),j=tables(v.jie).filter(t=>t.cls.includes('annual-month-table'));
  assert.equal(a.length,1,'詳細分析要有一個流月表');assert.equal(te.length,1,'教學要有一個流月表');assert.equal(j.length,1,'解卦要有一個流月表');
  assertStacked(a[0],segments,true,'詳細分析');assertStacked(te[0],segments,false,'教學');assertStacked(j[0],segments,false,'解卦');
  // 詳細分析的直排內容與年度模型同一份資料：格子文字等於 sections 的流月表列
  const r=rt.e.buildDetailedAnalysis(gua),sec=r.sections.find(s=>s.table&&s.table.cls==='annual-month-table');
  assert(sec,'年度模型缺流月表');assert.deepEqual(a[0].rows.map(row=>row.map(c=>c.text)),sec.table.rows,'直排不得改動流月表文字');
 });

test('待確認主體時的流月表也可直排',()=>{
 const rt=load();rt.e.configureAnnual({year:2027,basis:'lichun'});const gua=cast(rt,0b011011100111,'媽媽今年的運勢','');
 const v=views(rt.e,gua);
 for(const k of ['analysis','teach','jie']){const ts=tables(v[k]).filter(t=>t.cls.includes('annual-month-table'));assert.equal(ts.length,1,k+'：待確認也列流月期間');assertStacked(ts[0],12,k==='analysis',k+'（待確認）');}
 assert(/待確認/.test(v.jie),'待確認主體不得當成本人判讀');
});

test('流年的其他表格（分項、各爻明細）不帶直排標記',()=>{
 const rt=load();rt.e.configureAnnual({year:2027,basis:'lichun'});const gua=cast(rt,0b011011100111,'我的年度總運','世');
 const others=tables(rt.e.analysisHtml(gua)).filter(t=>!t.cls.includes('annual-month-table'));
 assert(others.length>=2,'流年詳細分析應另有分項與各爻表');others.forEach((t,i)=>assertPlain(t,'流年其他表'+i));
});

for(const [q,sel,state,date] of [['升職','官鬼',0b011011100111,'2026-01-15T12:00:00+08:00'],['這次考試能否通過','父母',0b101010101010,'2026-11-29T12:00:00+08:00'],['財運','妻財',0,'2026-06-01T09:00:00+08:00'],['找工作','官鬼',0b110001101100,'2026-03-10T15:00:00+08:00']])
 test(`一般卦表格不變：${q}`,()=>{
  const rt=load(),e=rt.e;assert.equal(e.annualState,null);const gua=cast(rt,state,q,sel,date);const v=views(e,gua);
  for(const k of ['analysis','teach','jie'])tables(v[k]).forEach((t,i)=>assertPlain(t,'一般'+k+'表'+i));
  const r=e.buildDetailedAnalysis(gua),sec=r.sections.filter(s=>s.table);assert(sec.length>=1,'一般詳細分析應有表格');
  for(const s of sec)assert(v.analysis.includes(legacyTable(s.table,e.escapeHtml)),'一般表格 HTML 要與修改前逐字相同：'+s.title);
  assert.equal(e.analysisSectionsHtml(r.sections).split('<table').length-1,sec.length);
 });

test('欄名標籤會跳脫引號，空白欄名不留下undefined',()=>{
 const {e}=load();const h=e.anaTableHtml({stack:true,head:['a"b<c'],rows:[['x','多一格']]});
 assert(/data-label="a&quot;b&lt;c"/.test(h),'data-label 要跳脫');assert(!/undefined/.test(h),'多出的格子不可出現 undefined');
 assert.equal(e.anaTableHtml({head:['欄'],rows:[['值']]}),'<div class="ana-table-wrap"><table class="ana-table"><thead><tr><th>欄</th></tr></thead><tbody><tr><td>值</td></tr></tbody></table></div>','沒有 stack 時與原寫法相同');
});

test('直排 CSS 只作用在 ana-stack，並以容器寬度判斷',()=>{
 const css=raw.match(/<style>([\s\S]*?)<\/style>/)[1].replace(/\/\*[\s\S]*?\*\//g,'');
 assert(/\.ana-stack-wrap\s*\{\s*container-type:\s*inline-size;\s*\}/.test(css),'外框要是 inline-size 查詢容器');
 const blocks=[...css.matchAll(/@container\s*\(max-width:\s*([\d.]+)em\)\s*\{([\s\S]*?)\n\s{4}\}/g)];
 assert.equal(blocks.length,2,'三欄與五欄各一段容器查詢');
 const byWidth=Object.fromEntries(blocks.map(b=>[b[1],b[2]]));
 assert(byWidth['31']&&byWidth['42'],'門檻：三欄31em、五欄42em');
 for(const [w,cls] of [['31','.ana-stack'],['42','.ana-stack-wide']]){
  const body=byWidth[w],sels=[...body.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(m=>m[1].split(',').map(s=>s.trim())).filter(Boolean);
  assert(sels.length>=6,'直排規則不完整');
  sels.forEach(s=>assert(s.startsWith(cls+' ')||s===cls||s.startsWith(cls+':'),w+'em 段的選擇器只能作用在 '+cls+'：'+s));
  assert(new RegExp(cls.replace('.','\\.')+', '+cls.replace('.','\\.')+' tbody, '+cls.replace('.','\\.')+' tr, '+cls.replace('.','\\.')+' td \\{ display: block;').test(body),w+'em 段要把表、列、格改成直排');
  assert(/content: attr\(data-label\)/.test(body),w+'em 段要以 data-label 顯示欄名');
  assert(/thead \{[^}]*clip-path: inset\(50%\)/.test(body)&&!/thead \{[^}]*display: none/.test(body),w+'em 段的表頭要視覺收起但保留給報讀器');
 }
 assert(!/@media[^{]*\{[^@]*\.ana-table\s+td[^{]*\{[^}]*display:\s*block/.test(css),'不得用媒體查詢把一般 ana-table 改成直排');
});

const failures=rows.filter(r=>!r.pass);
console.log(JSON.stringify({tested:rows.length,failures:failures.length,rows},null,1));
if(failures.length)process.exitCode=1;
