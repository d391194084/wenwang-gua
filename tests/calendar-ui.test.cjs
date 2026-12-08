// 萬年曆實際瀏覽器回歸：傳入已安裝的 Playwright 模組路徑及證據目錄。
// node tests/calendar-ui.test.cjs <playwright-module> <evidence-directory>
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert'),crypto=require('crypto');
const {chromium}=require(process.argv[2]||'playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.resolve(process.argv[3]||path.join(ROOT,'output/calendar-ui'));
fs.mkdirSync(OUT,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
const records=[];let server,browser;
async function check(id,fn){try{await fn();records.push({id,pass:true})}catch(e){records.push({id,pass:false,error:e.message})}}
async function setInput(p,sel,value){await p.locator(sel).fill(value);await p.locator(sel).dispatchEvent('change');}
const pillars=p=>p.locator('#calResult .cal-pillar strong').allTextContents();
async function layout(p){return p.evaluate(()=>{const d=document.getElementById('dlgCalendar'),r=d.getBoundingClientRect(),body=d.querySelector('.dlg-body');
 const bad=[...d.querySelectorAll('.cal-day,.cal-pillar,.cal-hours,.cal-controls input,.cal-nav button')].filter(e=>{const b=e.getBoundingClientRect();return b.left<r.left-1||b.right>r.right+1}).map(e=>e.className||e.id);
 const clipped=[...d.querySelectorAll('.cal-day')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent);
 return {viewport:innerWidth,dialogLeft:r.left,dialogRight:r.right,bodyOverflow:body.scrollWidth-body.clientWidth,bad,clipped};});}
(async()=>{
 server=http.createServer((req,res)=>{const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=url==='/'?'/index.html':url;if(!/^\/(index\.html|3-2\.html|sw\.js|manifest\.webmanifest|lib\/[a-z0-9.-]+|icons\/[a-z0-9.-]+)$/.test(p)){res.writeHead(404);res.end();return;}const f=path.join(ROOT,p);if(!fs.existsSync(f)){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'msedge',headless:true});
 const errors=[];
 for(const [name,view] of [['mobile',{viewport:{width:393,height:851},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['narrow-320',{viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['desktop',{viewport:{width:1280,height:800}}]]){
  const ctx=await browser.newContext({...view,timezoneId:'Asia/Taipei'}),p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errors.push(name+': '+m.text())});
  await p.goto(base+'/3-2.html#calendar',{waitUntil:'networkidle'});
  await check(name+'：網址 #calendar 直接開啟萬年曆並顯示現在的四柱',async()=>{
   assert(await p.locator('#dlgCalendar').evaluate(d=>d.open));const t=await pillars(p);assert.equal(t.length,4);t.forEach(x=>assert(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/.test(x),x));
   const days=await p.locator('#calGrid .cal-day').count();assert(days>=28&&days<=31,days);assert.equal(await p.locator('#calHours tbody tr').count(),13);
  });
  await check(name+'：立春前後年柱、月柱跟著交節時刻改變',async()=>{
   await setInput(p,'#calDate','2026-02-04');await setInput(p,'#calTime','03:00');
   assert.deepStrictEqual(await pillars(p),['乙巳','己丑','己酉','丙寅']);
   await setInput(p,'#calTime','05:00');assert.deepStrictEqual(await pillars(p),['丙午','庚寅','己酉','丁卯']);
   assert(/乙巳年十二月/.test(await p.locator('#calResult').textContent()));
  });
  await check(name+'：點月曆日期只換日期、保留時間；換月按鈕可用',async()=>{
   await p.locator('#calGrid .cal-day').filter({has:p.locator('.cal-n',{hasText:/^17$/})}).click();
   assert.equal(await p.locator('#calDate').inputValue(),'2026-02-17');assert.equal(await p.locator('#calTime').inputValue(),'05:00');
   assert(/丙午年正月初一（生肖馬）/.test(await p.locator('#calResult').textContent()));
   assert.equal(await p.locator('#calGrid .cal-day.is-sel .cal-n').textContent(),'17');
   await p.getByRole('button',{name:'下個月'}).click();assert.equal(await p.locator('#calMonthTitle').textContent(),'2026 年 3 月');
   assert.equal(await p.locator('#calDate').inputValue(),'2026-02-17','換月不改查詢日期');
   assert(await p.locator('#calGrid .cal-sub.cal-term',{hasText:'驚蟄'}).count(),'三月應標出驚蟄');
  });
  await check(name+'：不存在的日期或範圍外年份顯示說明並保留上一次結果',async()=>{
   const before=await pillars(p);await setInput(p,'#calDate','2101-01-01');
   assert(/1900–2100/.test(await p.locator('#calError').textContent()));assert.deepStrictEqual(await pillars(p),before);
   await p.getByRole('button',{name:'現在',exact:true}).click();assert.equal(await p.locator('#calError').textContent(),'');
  });
  await check(name+'：版面不需要橫向捲動、日期格文字沒有被截掉',async()=>{
   await setInput(p,'#calDate','2026-12-08');await setInput(p,'#calTime','22:30');
   const m=await layout(p);assert(m.bodyOverflow<=1,JSON.stringify(m));assert.deepStrictEqual(m.bad,[],JSON.stringify(m));assert.deepStrictEqual(m.clipped,[],JSON.stringify(m));
   assert(m.dialogLeft>=0&&m.dialogRight<=m.viewport+1,JSON.stringify(m));
   await p.screenshot({path:path.join(OUT,name+'-calendar.png'),fullPage:false});
   await p.locator('#calGrid').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(OUT,name+'-calendar-grid.png'),fullPage:false});
  });
  await check(name+'：晚子時依「設定」換日',async()=>{
   await p.getByRole('button',{name:'關閉'}).first().click();
   await p.getByRole('button',{name:'設定',exact:true}).click();await p.locator('input[name="ziMode"][value="23"]').check();await p.locator('#dlgSettings button',{hasText:'關閉'}).click();
   await p.getByRole('button',{name:'萬年曆',exact:true}).click();
   await setInput(p,'#calDate','2026-12-08');await setInput(p,'#calTime','23:30');
   assert.equal((await pillars(p))[2],'丁巳');assert(/晚子時/.test(await p.locator('#calResult').textContent()));
   assert.equal(await p.locator('#calHours tr.is-sel td').first().textContent(),'晚子時');
   await p.getByRole('button',{name:'關閉'}).first().click();await p.getByRole('button',{name:'設定',exact:true}).click();await p.locator('input[name="ziMode"][value="00"]').check();await p.locator('#dlgSettings button',{hasText:'關閉'}).click();
   await p.getByRole('button',{name:'萬年曆',exact:true}).click();await setInput(p,'#calDate','2026-12-08');await setInput(p,'#calTime','23:30');
   assert.equal((await pillars(p))[2],'丙辰');
  });
  await check(name+'：頂端按鈕列沒有超出畫面',async()=>{
   await p.getByRole('button',{name:'關閉'}).first().click();
   const m=await p.evaluate(()=>[...document.querySelectorAll('.top-actions button')].map(b=>{const r=b.getBoundingClientRect();return {t:b.textContent,l:r.left,r:r.right}}).filter(b=>b.l<0||b.r>innerWidth+1));
   assert.deepStrictEqual(m,[]);await p.screenshot({path:path.join(OUT,name+'-topbar.png'),fullPage:false});
   const rows=await p.evaluate(()=>new Set([...document.querySelectorAll('.top-actions button')].map(b=>Math.round(b.getBoundingClientRect().top))).size);
   assert.equal(rows,1,'加入萬年曆後按鈕仍應排成一行，不多佔版面');
  });
  if(name==='mobile')await check('首頁的萬年曆入口打開萬年曆',async()=>{
   await p.goto(base+'/index.html',{waitUntil:'networkidle'});await p.getByRole('link',{name:/^萬年曆/}).click();await p.waitForLoadState('networkidle');
   assert(await p.locator('#dlgCalendar').evaluate(d=>d.open));assert.equal((await pillars(p)).length,4);
  });
  await ctx.close();
 }
 await check('沒有頁面錯誤或主控台錯誤',async()=>assert.deepStrictEqual(errors,[]));
})().catch(e=>records.push({id:'執行',pass:false,error:e.stack})).finally(async()=>{
 if(browser)await browser.close();if(server)server.close();
 const failures=records.filter(r=>!r.pass).length,source=fs.readFileSync(path.join(ROOT,'3-2.html'));
 const result={sourceHash:crypto.createHash('sha256').update(source).digest('hex'),tested:records.length,failures,records};
 fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));process.exitCode=failures?1:0;
});
