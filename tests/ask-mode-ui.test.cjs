// 自占／代占選項的實際瀏覽器回歸：傳入已安裝的 Playwright 模組路徑及證據目錄。
// node tests/ask-mode-ui.test.cjs <playwright-module> <evidence-directory>
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert'),crypto=require('crypto');
const {chromium}=require(process.argv[2]||'playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.resolve(process.argv[3]||path.join(ROOT,'output/ask-mode-ui'));
fs.mkdirSync(OUT,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
const records=[];let server,browser;
async function check(id,fn){try{await fn();records.push({id,pass:true})}catch(e){records.push({id,pass:false,error:e.message})}}
async function rowLayout(p){return p.evaluate(()=>{const row=document.querySelector('.question-row'),r=row.getBoundingClientRect();
 const parts=[...row.children,...document.getElementById('proxyRow').children].filter(e=>e.offsetParent).map(e=>{const b=e.getBoundingClientRect();return {id:e.id||e.tagName,l:b.left,r:b.right,w:b.width}});
 return {viewport:innerWidth,rowRight:r.right,parts,overflow:document.documentElement.scrollWidth-innerWidth,question:document.getElementById('question').getBoundingClientRect().width};});}
(async()=>{
 server=http.createServer((req,res)=>{const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=url==='/'?'/index.html':url;if(!/^\/(index\.html|3-2\.html|sw\.js|manifest\.webmanifest|lib\/[a-z0-9.-]+|icons\/[a-z0-9.-]+)$/.test(p)){res.writeHead(404);res.end();return;}const f=path.join(ROOT,p);if(!fs.existsSync(f)){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'msedge',headless:true});const errors=[];
 for(const [name,view] of [['mobile',{viewport:{width:393,height:851},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['narrow-320',{viewport:{width:320,height:640},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['desktop',{viewport:{width:1280,height:800}}]]){
  const ctx=await browser.newContext({...view,timezoneId:'Asia/Taipei'}),p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errors.push(name+': '+m.text())});
  p.on('dialog',d=>d.accept());
  await p.goto(base+'/3-2.html',{waitUntil:'networkidle'});
  await check(name+'：預設自占，「替誰問」隱藏',async()=>{
   assert.equal(await p.locator('#askMode').inputValue(),'self');assert(!(await p.locator('#proxyRow').isVisible()));
   const m=await rowLayout(p);assert(m.overflow<=0,JSON.stringify(m));assert(m.parts.every(x=>x.r<=m.viewport+1),JSON.stringify(m));assert(m.question>=120,'所問輸入框太窄：'+JSON.stringify(m));
  });
  await check(name+'：自占問別人的事時提示可改代占',async()=>{
   await p.locator('#question').fill('媽媽的手術會順利嗎');assert.equal(await p.locator('#yongShen').inputValue(),'父母');
   assert(/改成「代占」/.test(await p.locator('#questionLine').textContent()));await p.locator('#question').fill('');
  });
  await check(name+'：選代占與當事人後，依當事人自動取用神，盤面標出代占',async()=>{
   await p.locator('#askMode').selectOption('proxy');assert(await p.locator('#proxyRow').isVisible());
   await p.locator('#question').fill('身體什麼時候會好');assert.equal(await p.locator('#yongShen').inputValue(),'','未選當事人時不能用世爻代表別人');
   await p.locator('#proxyWho').selectOption('elder');assert.equal(await p.locator('#yongShen').inputValue(),'父母');
   assert(/【代占】所問：身體什麼時候會好/.test(await p.locator('#questionLine').textContent()));
   const m=await rowLayout(p);assert(m.overflow<=0,JSON.stringify(m));assert(m.parts.every(x=>x.r<=m.viewport+1),JSON.stringify(m));
   await p.screenshot({path:path.join(OUT,name+'-proxy.png'),fullPage:false});
  });
  await check(name+'：起卦後與所問一起鎖定；分析、解卦與紀錄都標明代占',async()=>{
   await p.locator('#btnAll').click();await p.locator('#btnAnalysis').waitFor({state:'visible',timeout:15000});
   assert(await p.locator('#askMode').isDisabled());assert(await p.locator('#proxyWho').isDisabled());
   await p.locator('#btnAnalysis').click();
   assert(/代占（替父母・長輩・師長問）：世爻是問卦的你/.test(await p.locator('#analysisContent').textContent()));
   await p.locator('#tabJie').click();const jie=await p.locator('#jieContent').textContent();
   assert(/你問的是「身體什麼時候會好」/.test(jie),'引用原句');assert(/代占（替父母・長輩・師長問）/.test(jie));
   await p.locator('#dlgAnalysis .dlg-head button').click();
   await p.getByRole('button',{name:'紀錄',exact:true}).click();assert(/占者：代占（替父母・長輩・師長問）/.test(await p.locator('#historyList').textContent()));
   await p.locator('#dlgHistory .dlg-head button').click();
  });
  await check(name+'：重新卜卦回到自占；重新整理也是自占',async()=>{
   await p.getByRole('button',{name:'重新卜卦'}).first().click();
   assert.equal(await p.locator('#askMode').inputValue(),'self');assert(!(await p.locator('#askMode').isDisabled()));assert(!(await p.locator('#proxyRow').isVisible()));
   await p.locator('#askMode').selectOption('proxy');await p.locator('#proxyWho').selectOption('child');
   await p.reload({waitUntil:'networkidle'});assert.equal(await p.locator('#askMode').inputValue(),'self');assert(!(await p.locator('#proxyRow').isVisible()));
  });
  await check(name+'：書本卦例可選代占，套用後鎖定並沿用',async()=>{
   await p.getByRole('button',{name:'書本卦例',exact:true}).click();
   for(const [i,n] of [7,8,6,9,7,7].entries())await p.locator('#bookLine'+(i+1)).selectOption(String(n));
   await p.locator('#bookMonth').selectOption('巳');await p.locator('#bookDay').selectOption('甲子');await p.locator('#bookQuestion').fill('這次考試能考上嗎');
   await p.locator('#bookAsk').selectOption('proxy:child');await p.locator('button[onclick="applyBookCase()"]').click();
   assert.equal(await p.locator('#askMode').inputValue(),'proxy');assert.equal(await p.locator('#proxyWho').inputValue(),'child');
   assert(await p.locator('#askMode').isDisabled());assert.equal(await p.locator('#yongShen').inputValue(),'父母');
   await p.getByRole('button',{name:'書本卦例',exact:true}).click();assert.equal(await p.locator('#bookAsk').inputValue(),'proxy:child','再開書本卦例保留目前選項');
   await p.locator('#dlgBook .dlg-head button').click();
   await p.screenshot({path:path.join(OUT,name+'-book-proxy.png'),fullPage:false});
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
