// 實際瀏覽器回歸：傳入已安裝的Playwright模組路徑及證據目錄；不依賴tmp的固定位置。
// node tests/annual-responsive.test.cjs <playwright-module> <evidence-directory>
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert'),crypto=require('crypto');
const {chromium}=require(process.argv[2]||'playwright');
const ROOT=path.resolve(__dirname,'..'),OUT=path.resolve(process.argv[3]||path.join(ROOT,'output/annual-responsive'));
fs.mkdirSync(OUT,{recursive:true});
let server,browser;const records=[];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
(async()=>{
 server=http.createServer((req,res)=>{const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname),p=url==='/'?'/index.html':url;if(!/^\/(index\.html|3-2\.html|sw\.js|manifest\.webmanifest|lib\/[a-z0-9.-]+|icons\/[a-z0-9.-]+)$/.test(p)){res.writeHead(404);res.end();return;}const f=path.join(ROOT,p);if(!fs.existsSync(f)){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({channel:'msedge',headless:true});const ctx=await browser.newContext({viewport:{width:393,height:851},isMobile:true,hasTouch:true,deviceScaleFactor:1,timezoneId:'Asia/Taipei'});const p=await ctx.newPage();
 await p.goto('http://127.0.0.1:'+server.address().port+'/3-2.html?annual=1&year=2027&basis=lichun',{waitUntil:'networkidle'});
 await p.getByRole('button',{name:'書本卦例',exact:true}).click();for(const[i,n]of [7,8,6,9,7,7].entries())await p.locator('#bookLine'+(i+1)).selectOption(String(n));await p.locator('#bookMonth').selectOption('巳');await p.locator('#bookDay').selectOption('甲子');await p.locator('#bookQuestion').fill('我的年度總運');await p.locator('#bookYong').selectOption('世');await p.locator('button[onclick="applyBookCase()"]').click();await p.locator('#btnAnalysis').click();
 for(const[tab,container]of [['tabAnalysis','analysisContent'],['tabTeach','teachContent'],['tabJie','jieContent']]){
  try{
   await p.locator('#'+tab).click();const tables=p.locator('#'+container+' table');let t=null;for(let i=0;i<await tables.count();i++)if(await tables.nth(i).locator('tbody tr').count()===12)t=tables.nth(i);assert(t,'找不到12段流月表');
   await t.locator('tbody tr').first().scrollIntoViewIfNeeded();
   const metrics=await t.evaluate(el=>{const r=el.getBoundingClientRect(),dialog=el.closest('dialog').getBoundingClientRect();const row=el.tBodies[0].rows[0],cells=Array.from(row.cells).map(c=>{const b=c.getBoundingClientRect();return {left:b.left,right:b.right,width:b.width,text:c.textContent.slice(0,30)}});return {tableWidth:r.width,dialogWidth:dialog.width,viewport:innerWidth,cells}});
   await p.screenshot({path:path.join(OUT,container+'.png'),fullPage:true});
   assert(metrics.tableWidth<=metrics.dialogWidth-10,'流月表需要橫向捲動才能讀重點：'+JSON.stringify(metrics));
   assert(metrics.cells.every(c=>c.left>=0&&c.right<=metrics.viewport+1),'月份或重點欄被擠到畫面外：'+JSON.stringify(metrics));
   records.push({id:container,pass:true,metrics});
  }catch(e){records.push({id:container,pass:false,error:e.message})}
 }
})().catch(e=>{records.push({id:'browser-execution',pass:false,error:e.stack})}).finally(async()=>{
 if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
 const result={sourceHash:crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,'3-2.html'))).digest('hex'),tested:records.length,failures:records.filter(r=>!r.pass).length,records,scope:'Installed Edge headless, mobile viewport 393x851, synthetic book case; checks actual geometry in all three annual views.'};
 fs.writeFileSync(path.join(OUT,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(result.failures)process.exitCode=1;
});
