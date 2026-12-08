// 萬年曆回歸：任一日期時間的年月日時干支、農曆、節氣與旬空。
// 定點取公認曆法事實（2000-01-01 戊午日、2026 春節 2/17、2026 立春 2/4 04:02、2025 閏六月），
// 並逐一比對萬年曆的四柱與起卦畫面（computeTimeInfo）一致；不改起卦、用神或判卦規則。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'3-2.html'),'utf8');
function load(zi){
 const fields=new Map();
 function el(id){if(!fields.has(id))fields.set(id,{value:'',options:[],classList:{contains:()=>false,toggle(){}},getContext:()=>({}),addEventListener(){}});return fields.get(id);}
 const env={Solar:require(path.join(root,'lib/lunar.js')).Solar,Date,console,document:{getElementById:el,querySelectorAll:()=>[],querySelector:s=>({value:s.includes('ziMode')?zi:s.includes('gender')?'':'auto'}),documentElement:{style:{}}},window:{matchMedia:()=>({matches:false}),addEventListener(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){}};
 vm.createContext(env);for(const n of ['zhouyi','jiegua'])vm.runInContext(fs.readFileSync(path.join(root,'lib',n+'.js'),'utf8'),env);
 vm.runInContext(source.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split('/* ---------- 初始化 ---------- */')[0],env);
 return env;
}
const z00=load('00'),z23=load('23');
const at=(y,m,d,h=12,mi=0)=>new Date(y,m-1,d,h,mi,0,0);
const SIMPLIFIED=/[惊满种处腊马猪鸡龙闰]/;
const records=[];function test(id,fn){try{fn();records.push({id,pass:true})}catch(e){records.push({id,pass:false,error:e.message})}}

test('一般時刻的四柱、農曆、節令與下一個節氣',()=>{
 const c=z00.calendarInfo(at(2026,12,8,22,30));
 assert.deepStrictEqual({...c.pillars},{year:'丙午',month:'庚子',day:'丙辰',time:'己亥'});
 assert.equal(c.lunarText,'丙午年十月三十');assert.equal(c.zodiac,'馬');assert.equal(c.weekText,'週二');
 assert.equal(c.jieName,'大雪');assert.equal(c.jieText,'12/07 10:52');
 assert.equal(c.nextName,'冬至');assert.equal(c.nextText,'12/22 04:50');
 assert.equal(c.xunKong,'子丑');
});
test('年柱與月柱以立春交節時刻為界，農曆年仍以春節為界',()=>{
 const before=z00.calendarInfo(at(2026,2,4,3,0)),after=z00.calendarInfo(at(2026,2,4,5,0));
 assert.equal(before.pillars.year,'乙巳');assert.equal(before.pillars.month,'己丑');
 assert.equal(after.pillars.year,'丙午');assert.equal(after.pillars.month,'庚寅');
 assert(before.lunarText.startsWith('乙巳年十二月'),before.lunarText);assert(after.lunarText.startsWith('乙巳年十二月'),after.lunarText);
 assert.equal(after.termToday,'立春');assert.equal(after.jieName,'立春');assert.equal(after.jieText,'02/04 04:02');
});
test('春節當天是農曆正月初一，生肖依農曆年',()=>{
 const c=z00.calendarInfo(at(2026,2,17));assert.equal(c.lunarText,'丙午年正月初一');assert.equal(c.zodiac,'馬');
 assert.equal(z00.calendarInfo(at(2026,2,16)).zodiac,'蛇');
});
test('公認日柱定點',()=>{
 assert.equal(z00.calendarInfo(at(2000,1,1)).pillars.day,'戊午');
 assert.equal(z00.calendarInfo(at(1900,1,1)).pillars.day,'甲戌');
});
test('晚子時依設定：00:00 換日日柱不變，23:00 換日算次日',()=>{
 const a=z00.calendarInfo(at(2026,12,8,23,30)),b=z23.calendarInfo(at(2026,12,8,23,30));
 assert.equal(a.pillars.day,'丙辰');assert.equal(a.lateZiNextDay,false);assert.equal(a.ziMode,'00');
 assert.equal(b.pillars.day,'丁巳');assert.equal(b.lateZiNextDay,true);assert.equal(b.ziMode,'23');
 assert.equal(a.pillars.time,b.pillars.time);
 for(const e of [z00,z23])assert.equal(e.calendarInfo(at(2026,12,9,0,30)).pillars.day,'丁巳');
 assert.equal(z23.calendarInfo(at(2026,12,8,22,59)).lateZiNextDay,false);
});
test('閏月顯示「閏」且月曆初一格標出月份',()=>{
 assert.equal(z00.calendarInfo(at(2025,7,25)).lunarText,'乙巳年閏六月初一');
 const cell=z00.calendarMonth(2025,7).cells[24];assert.equal(cell.sub,'閏六月');assert.equal(cell.isTerm,false);
 assert.equal(z00.calendarInfo(at(2025,6,25)).lunarText,'乙巳年六月初一');
});
test('節氣與農曆月份一律繁體（主畫面節令也是）',()=>{
 assert.equal(z00.computeTimeInfo(at(2026,3,10)).jieName,'驚蟄');
 assert.equal(z00.calendarInfo(at(2026,6,10)).jieName,'芒種');
 const terms=[];
 for(let m=1;m<=12;m++){
  for(const c of z00.calendarMonth(2026,m).cells){assert(!SIMPLIFIED.test(c.sub+c.lunarText),m+'/'+c.day+' '+c.sub+' '+c.lunarText);if(c.isTerm)terms.push(c.sub);}
  const i=z00.calendarInfo(at(2026,m,15));assert(!SIMPLIFIED.test([i.lunarText,i.zodiac,i.jieName,i.nextName,i.termToday].join('')),JSON.stringify(i));
 }
 assert.equal(terms.length,24,'一年應有 24 個節氣格：'+terms.join(','));
 for(const t of ['驚蟄','小滿','芒種','處暑','冬至','立春'])assert(terms.includes(t),t);
 assert.equal(z00.calendarMonth(2026,12).cells[8].sub,'十一月','冬月初一（2026-12-09）以「十一月」表示');
 assert(z00.calendarMonth(2027,1).cells.some(c=>c.sub==='十二月'),'臘月初一以「十二月」表示');
});
test('月曆格：一號星期、天數、日柱與節氣日',()=>{
 const dec=z00.calendarMonth(2026,12);assert.equal(dec.lead,2);assert.equal(dec.cells.length,31);
 assert.equal(dec.cells[7].dayGZ,'丙辰');assert.equal(dec.cells[6].sub,'大雪');assert(dec.cells[6].isTerm);
 assert.equal(dec.cells[0].ymd,'2026-12-01');
 assert.equal(z00.calendarMonth(2028,2).cells.length,29);assert.equal(z00.calendarMonth(2026,2).cells.length,28);
 const jan2000=z00.calendarMonth(2000,1);assert.equal(jan2000.lead,6);assert.equal(jan2000.cells[0].dayGZ,'戊午');
 for(let i=1;i<dec.cells.length;i++){const g='甲乙丙丁戊己庚辛壬癸',b='子丑寅卯辰巳午未申酉戌亥',p=dec.cells[i-1].dayGZ,q=dec.cells[i].dayGZ;
  assert.equal(g.indexOf(q[0]),(g.indexOf(p[0])+1)%10);assert.equal(b.indexOf(q[1]),(b.indexOf(p[1])+1)%12);}
});
test('十三段時辰：五鼠遁時柱、晚子時日柱跟著設定',()=>{
 const a=z00.calendarHours(2026,12,8),b=z23.calendarHours(2026,12,8);
 assert.equal(a.length,13);
 assert.deepStrictEqual([...a.map(r=>r.timeGZ)],['戊子','己丑','庚寅','辛卯','壬辰','癸巳','甲午','乙未','丙申','丁酉','戊戌','己亥','庚子']);
 assert(a.every(r=>r.dayGZ==='丙辰'),'00:00 換日時整天日柱不變');
 assert(b.slice(0,12).every(r=>r.dayGZ==='丙辰'));assert.equal(b[12].dayGZ,'丁巳');
 assert.equal(z00.calendarHours(2000,1,1)[0].timeGZ,'壬子','戊日子時為壬子');
});
test('每個整點都落在正確的時辰段',()=>{
 for(let h=0;h<24;h++){const i=h===0?0:h===23?12:Math.floor((h+1)/2),slot=z00.CAL_HOURS[z00.calendarHourIndex(h)];
  assert.equal(z00.calendarHourIndex(h),i,'hour '+h);const [s,e]=slot.range.split('–').map(t=>+t.slice(0,2));assert(h>=s&&h<=e,h+' 不在 '+slot.range);}
});
test('輸入檢查：不存在的日期、範圍外年份與錯誤時間都拒絕',()=>{
 const ok=z00.parseCalendarInput('2026-12-08','22:30');assert.equal(ok.date.getTime(),at(2026,12,8,22,30).getTime());
 assert.equal(z00.parseCalendarInput('2026-12-08','').date.getHours(),0);
 for(const [d,t] of [['2026-02-30','12:00'],['2026-13-01','12:00'],['1899-12-31','12:00'],['2101-01-01','00:00'],['','12:00'],['2026-12-08','24:00'],['2026-12-08','12:60'],['2026/12/08','12:00']])
  assert(z00.parseCalendarInput(d,t).error,d+' '+t+' 應被拒絕');
 assert(!z00.parseCalendarInput('1900-01-01','00:00').error);assert(!z00.parseCalendarInput('2100-12-31','23:59').error);
});
test('查詢範圍兩端可以計算',()=>{
 for(const d of [at(1900,1,1,0,0),at(2100,12,31,23,59)]){const c=z00.calendarInfo(d);
  for(const k of ['year','month','day','time'])assert(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/.test(c.pillars[k]),JSON.stringify(c.pillars));}
 assert.equal(z00.calendarMonth(1900,1).cells.length,31);assert.equal(z00.calendarMonth(2100,12).cells.length,31);
});
test('萬年曆四柱與起卦畫面一致（兩種子時設定、1900–2100 抽樣）',()=>{
 let seed=20261208;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n;};
 for(let k=0;k<300;k++){
  const d=new Date(1900+rnd(201),rnd(12),1+rnd(28),rnd(24),rnd(60));
  for(const e of [z00,z23]){const c=e.calendarInfo(d),t=e.computeTimeInfo(d);
   assert.deepStrictEqual([c.pillars.year,c.pillars.month,c.pillars.day,c.pillars.time,c.xunKong,c.jieName],[t.yearGZ,t.monthGZ,t.dayGZ,t.timeGZ,t.xunKong,t.jieName],d.toString());}
 }
});
const failures=records.filter(r=>!r.pass).length;
console.log(JSON.stringify({sourceHash:crypto.createHash('sha256').update(source).digest('hex'),tested:records.length,failures,records},null,2));process.exitCode=failures?1:0;
