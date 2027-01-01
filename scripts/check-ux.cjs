const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.ASHES_UX_ORIGIN ?? 'http://localhost:8788';
const dir = process.env.ASHES_UX_ARTIFACT_DIR ?? path.join(__dirname, '..', 'artifacts', 'ux-review');
fs.mkdirSync(dir, { recursive: true });
const widths = [320,375,390,430,768,1024,1440];
let browser;
let counter = 20 + Math.floor(Math.random() * 190);
const errors = [];
const layout = [];
async function context(width, extra = {}) {
 const ctx = await browser.newContext({ viewport:{width,height:width>=1024?900:844}, isMobile:width<768, hasTouch:width<768, reducedMotion:'reduce', acceptDownloads:true, permissions:['clipboard-read','clipboard-write'], ...extra });
 const ip = '192.0.2.'+counter++;
 await ctx.route('**/*', route => {
  if (new URL(route.request().url()).origin !== origin) return route.abort();
  return route.continue({ headers:{...route.request().headers(), 'cf-connecting-ip':ip} });
 });
 ctx.on('page', page => {
  page.on('pageerror',error => {errors.push(error.message); console.error('PAGE ERROR',error.message);});
  page.on('dialog',dialog => {errors.push(dialog.message());console.error('DIALOG',dialog.message());return dialog.dismiss();});
 });
 return ctx;
}
async function goto(page,path) {
 await page.goto(origin+path, { waitUntil: 'domcontentloaded', timeout: 30000 });
}
async function visible(page,selector) {
 const locator=page.locator(selector).first();
 await locator.waitFor({state:'visible'});
 return locator;
}
async function readDraftOrder(page) {
 const order = await page.locator('[data-board] .slot-name').allTextContents();
 assert.equal(order.length, 11, 'all draft slots are filled');
 return order;
}
async function checkLazyScorecard(details, homeOrder, awayOrder) {
 const body = details.locator('[data-match-scorecard-body]');
 assert.equal(await body.locator('tr').count(), 0, 'closed scorecard has no rendered rows');
 await details.locator('summary').click();
 await body.locator('tr').first().waitFor();
 for (const [side, expected] of [homeOrder, awayOrder].entries()) {
  if (!expected) continue;
  const actual = await body.locator('.batting-table').nth(side).locator('tbody td:first-child').allTextContents();
  // All-out scorecards can omit batters marked DNB.
  assert.ok(actual.length >= 5, 'scorecard displays the top five batters');
  assert.deepEqual(actual, expected.slice(0, actual.length), 'scorecard batting order follows the locked draft slots');
 }
 const rows = await body.locator('tr').count();
 await details.locator('summary').click();
 await details.locator('summary').click();
 assert.equal(await body.locator('tr').count(), rows, 'reopening preserves all rows');
 await details.locator('summary').click();
}

async function screenshot(page,name,fullPage=false) {
 await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0);});
 await page.screenshot({path:dir+'/'+name+'.png',fullPage,timeout:20000});
}
async function assertLayout(page,stage,width) {
 const dimensions=await page.evaluate(({stage,width})=>{
  const selected = document.querySelector(stage==='draft'?'[data-daily-player-id]:enabled':'[data-share-result]');
  const box = selected.getBoundingClientRect();
  return {stage,width,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,top:Math.round(box.top+scrollY),clipped:[...document.querySelectorAll('.player-name,.draft-confirm button,.actions-panel button,.slot-name')].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)};
 },{stage,width});
 assert.ok(dimensions.scrollWidth<=dimensions.viewport,JSON.stringify(dimensions));
 assert.deepEqual(dimensions.clipped,[]);
 layout.push(dimensions);
}
async function revealDaily(page) {
 const roll=page.locator('[data-roll-squad]');
 await roll.click();
 await visible(page,'[data-daily-player-id]:enabled');
}
async function pick(page, alternate = false) {
 const choices = page.locator('[data-daily-player-id]:enabled');
 await choices.first().waitFor({ state: 'visible' });
 const player = alternate ? choices.last() : choices.first();
 await player.click();
 await page.locator('[data-daily-lock]').click();
}
async function finishDaily(page,{begin=true,playback=false,alternate=false}={}) {
 if(begin) await revealDaily(page);
 for(let i=0;i<4;i++) await pick(page, alternate);
 await visible(page,'[data-start-series]:enabled');
 assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-start-series')),true,'final pick focused Play');
 const order = await readDraftOrder(page);
 await page.locator('[data-start-series]').click();
 if(playback) await (await visible(page,'[data-worm-skip]')).click();
 await visible(page,'[data-series-view]:visible [data-share-result]');
 return order;
}
async function finishFullDraft(page) {
 for (let i = 0; i < 11; i++) {
  await (await visible(page, '[data-roll-squad]:enabled')).click();
  await (await visible(page, '[data-player-id]:enabled')).click();
  await page.locator('[data-draft-lock]').click();
 }
}
(async()=>{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});
 const owner=await context(390);
 await owner.addInitScript(()=>{
  Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__testNativeShare=data;}});
 });
 const page=await owner.newPage();
 page.setDefaultTimeout(18000);
 await goto(page,'/daily');
 await revealDaily(page);
 await page.locator('.draft-name summary').click();
 await page.locator('[data-daily-display-name]').fill('Alex');
 await page.locator('.draft-name summary').click();
 await assertLayout(page,'draft',390);
 await screenshot(page,'after-draft-390');
 await (await visible(page,'[data-daily-player-id]:enabled')).click();
 await screenshot(page,'after-confirmation-390');
 await page.locator('[data-daily-lock]').click();
 await visible(page,'[data-daily-player-id]:enabled');
 await page.reload();
 await visible(page,'[data-daily-player-id]:enabled');
 assert.match(await page.locator('[data-lineup-status]').textContent(),/Pick 2 of 4/);
 assert.equal(await page.locator('[data-daily-display-name]').inputValue(),'Alex');
 await goto(page,'/');
 await goto(page,'/daily');
 assert.match(await (await visible(page,'[data-lineup-status]')).textContent(),/Pick 2 of 4/);
 for(let i=0;i<3;i++) await pick(page);
 await visible(page,'[data-start-series]:enabled');
 assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-start-series')),true);
 const ashesOrder = await readDraftOrder(page);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('[data-start-series]').click();
 await visible(page,'[data-worm-skip]');
 await screenshot(page,'after-live-test-390');
 await page.locator('[data-worm-skip]').click();
 await visible(page,'[data-share-result]');
 const resultText = await page.locator('[data-series-title]').textContent();
 await (await visible(page,'[data-worm-replay]')).click();
 await (await visible(page,'[data-worm-skip]')).click();
 assert.equal(await page.locator('[data-series-title]').textContent(),resultText);
 await assertLayout(page,'results',390);
 await page.waitForFunction(()=>document.querySelector('[data-daily-next]').textContent.includes('World Cup Daily'));
 await screenshot(page,'after-results-390',true);
 await checkLazyScorecard(page.locator('[data-daily-scorecard]'), ashesOrder);
 await page.locator('[data-share-result]').click();
 await page.waitForFunction(()=>Boolean(window.__testNativeShare));
 const shared=await page.evaluate(()=>window.__testNativeShare);
 assert.match(shared.url,/compare=[a-f0-9-]{36}/);
 const invitePath=new URL(shared.url).pathname+new URL(shared.url).search;
 await page.locator('.share-options summary').click();
 await page.locator('[data-copy-daily-recap]').click();
 await page.waitForFunction(()=>document.querySelector("[data-share-status]").textContent.includes("Daily recap copied"));
 await page.locator('[data-copy-link]').click();
 await page.waitForFunction(()=>document.querySelector("[data-share-status]").textContent.includes("Link copied"));
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),shared.url);
 const download=page.waitForEvent('download');
 await page.locator('[data-download-share]').click();
 await (await download).saveAs(dir+'/after-share-card.png');
 console.log('Ashes daily resume, skip, replay and sharing passed');

 const friend=await context(1440);
 const friendPage=await friend.newPage();
 friendPage.setDefaultTimeout(18000);
 await goto(friendPage,invitePath);
 await visible(friendPage,'.draft-invite');
 await friendPage.locator('.draft-name summary').click();
 await friendPage.locator('[data-daily-display-name]').fill('Sam');
 await friendPage.locator('.draft-name summary').click();
 await finishDaily(friendPage, { alternate: true });
 await visible(friendPage,'.friend-comparison-grid');
 const initialId=await friendPage.evaluate(()=>Object.entries(localStorage).find(([key])=>key.startsWith('ashes-daily-attempt:')&&key.endsWith(':ranked'))?.[1]);
 assert.match(await friendPage.locator('[data-daily-friend-comparison]').textContent(), /Alex/);
 await screenshot(friendPage,'after-friend-comparison-1440',true);
 await goto(friendPage,invitePath);
 await visible(friendPage,'.friend-comparison-grid');
 const currentId=await friendPage.evaluate(()=>Object.entries(localStorage).find(([key])=>key.startsWith('ashes-daily-attempt:')&&key.endsWith(':ranked'))?.[1]);
 assert.ok(initialId);assert.equal(currentId,initialId);
 console.log('Separate recipient and completed-recipient comparison passed');
 const expired = await context(390);
 const expiredPage = await expired.newPage();
 const previous = new Date(Date.now() - 86_400_000).toISOString().slice(0,10);
 await expiredPage.route('**/api/daily/comparison?*', route => route.fulfill({
  json: { ok:true, comparison:{ competition:'ashes', date:previous, displayName:'Alex', margin:'Won by 5 runs' } },
 }));
 await goto(expiredPage,invitePath);
 await (await visible(expiredPage,'[data-daily-load-error]')).getByText(/expired at midnight UTC/).waitFor();
 assert.equal(await expiredPage.locator('[data-daily-error-today]').getAttribute('href'), '/daily');
 await expired.close();
 console.log('Expired invite redirects the player to today’s daily passed');

 await goto(page,'/world-cup/daily');
 const worldCupOrder = await finishDaily(page,{playback:true});
 await page.waitForFunction(()=>document.querySelector('[data-daily-next]').textContent.includes('Mystery Cricketer'));
 await screenshot(page,'after-odi-results-390',true);
 await checkLazyScorecard(page.locator('[data-daily-scorecard]'), worldCupOrder);
 console.log('World Cup daily and context-aware quiz recommendation passed');

 await goto(page,'/');
 const question=page.locator('#daily-question');
 await question.locator('[data-choice]:enabled').first().click();
 await question.locator('.feedback').waitFor();
 const answer=await question.locator('.feedback').textContent();
 await goto(page,'/cricket-quiz');
 await question.locator('.feedback').waitFor();
 assert.equal(await question.locator('.feedback').textContent(),answer);
 await page.reload();
 assert.equal(await question.locator('.feedback').textContent(),answer);
 await screenshot(page,'after-quiz-390');
 await goto(page,'/cricket-quiz/archive');
 assert.equal(await page.locator('h1').count(),1);
 await page.selectOption('[name=category]','World Cup');
 await page.locator('.archive-filters button').click();
 const historical=page.locator('[data-archive-question]').first();
 await historical.locator('summary').click();
 await historical.locator('[data-choice]:enabled').first().click();
 await historical.locator('.feedback').waitFor();
 await visible(page,'[data-archive-record]');
 await page.reload();
 await page.locator('[data-archive-question] summary').first().click();
 await page.locator('[data-archive-question] .feedback').first().waitFor();
 await screenshot(page,'after-archive-390',true);
 console.log('Daily quiz sharing, archive filtering and local record passed');

 for (const width of widths) {
  await page.setViewportSize({width,height:width>=1024?900:844});
  // Use a fresh draft for each format without creating extra ranked attempts for layout checks.
  for(const path of ['/daily','/world-cup/daily']){
   await goto(page,path);
   await visible(page,'[data-share-result]');
   await assertLayout(page,'results',width);
  }
 }
 // Separate unfinished drafts allow viewport checks across both formats without replaying.
 const draftCtx=await context(1440);
 const draft=await draftCtx.newPage();
 for(const path of ['/daily','/world-cup/daily']){
  await goto(draft,path);
  await revealDaily(draft);
  for(const width of widths){
   await draft.setViewportSize({width,height:width>=1024?900:844});
   await assertLayout(draft,'draft',width);
   await (await visible(draft,'[data-daily-player-id]:enabled')).click();
   const confirm = await visible(draft, '[data-draft-confirm]');
   if (width <= 850) {
    const bounds = await confirm.boundingBox();
    assert.ok(Math.abs(bounds.y + bounds.height - 844) <= 1, 'confirmation at viewport edge');
   }
   const name = await draft.locator('[aria-pressed="true"][data-daily-player-id]').first().getAttribute('data-daily-player-id');
   await draft.locator(`[data-daily-player-id="${name}"]`).press('Enter');
  }
  if(path==='/daily') await screenshot(draft,'after-draft-1440');
 }
 await goto(page,'/daily');
 await page.setViewportSize({width:1440,height:900});
 await visible(page,'[data-share-result]');
 await screenshot(page,'after-results-1440',true);
 console.log('All seven widths for both formats passed');

 for (const path of ['/ashes?mode=classic','/ashes?mode=memory','/world-cup','/challenge']) {
  await draft.setViewportSize({width:390,height:844});
  await goto(draft,path);
  const play=draft.locator('[data-play-game]');
  if(await play.isVisible()) await play.click();
  await finishFullDraft(draft);
  const order = await readDraftOrder(draft);
  if(path==='/challenge'){
   const button=await visible(draft,'[data-copy-challenge-link]:enabled');
   await button.click();
   await draft.waitForFunction(()=>document.querySelector('[data-challenge-link]').value.includes('/c/'));
   const invite=await draft.locator('[data-challenge-link]').inputValue();
   assert.match(invite,/\/c\//);
   await goto(friendPage,new URL(invite).pathname);
   await (await visible(friendPage,'[data-play-game]')).click();
   await finishFullDraft(friendPage);
   const friendOrder = await readDraftOrder(friendPage);
   await (await visible(friendPage,'[data-start-series]:enabled')).click();
   await (await visible(friendPage,'[data-series-all]')).click();
   await visible(friendPage,'[data-share-result]');
   await checkLazyScorecard(friendPage.locator('[data-series-feed] [data-match-scorecard]:visible').last(), friendOrder, order);
  } else {
   const start=await visible(draft,'[data-start-series]:enabled');
   assert.equal(await draft.evaluate(()=>document.activeElement.hasAttribute('data-start-series')),true);
   await start.click();
   await (await visible(draft,'[data-series-all]')).click();
   await visible(draft,'[data-share-result]');
   await checkLazyScorecard(draft.locator('[data-series-feed] [data-match-scorecard]:visible').last(), order);
   const previous = draft.locator('.previous-match').first();
   await previous.locator('summary').first().click();
   await checkLazyScorecard(previous.locator('[data-match-scorecard]'));
  }
  console.log(path,'passed');
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/layout-checks.json',JSON.stringify(layout,null,2));
 await browser.close();
})().catch(async error=>{console.error(error);await browser?.close();process.exit(1)});
