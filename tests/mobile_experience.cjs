// Isolated responsive journey: no live provider, customer, or payment calls.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = 'http://127.0.0.1:4173';
const snapshots = 'mobile-qa';
const quote = { countryCode: 'NG', monthly: { amount: 690000, currency: 'NGN', localized: true }, annual: { amount: 5190000, currency: 'NGN', localized: true } };
async function measure(page, width, label, selectors = []) {
  const dimensions = await page.evaluate((selectors) => ({
    viewport: innerWidth, document: document.documentElement.scrollWidth,
    elements: selectors.map(selector => {
      const element = document.querySelector(selector);
      if (!element) return { selector, missing: true };
      const r = element.getBoundingClientRect();
      return { selector, left: r.left, right: r.right, top: r.top + scrollY, width: r.width, height: r.height };
    }),
  }), selectors);
  assert.ok(dimensions.document <= width + 1, label + ': page overflow: ' + JSON.stringify(dimensions));
  for (const item of dimensions.elements) {
    assert.ok(!item.missing && item.width > 0 && item.height > 0 && item.left >= -1 && item.right <= width + 1, label + ': clipped/missing control: ' + JSON.stringify(item));
  }
  console.log(width, label, JSON.stringify(dimensions));
  await page.screenshot({ path: snapshots + '/' + width + '-' + label + '.png', fullPage: true, animations: 'disabled' });
}
async function assertPulseRingGeometry(page, label) {
  const rings = await page.locator('.score-stack .metric-ring').evaluateAll(elements => elements.map(element => {
    const ring = element.getBoundingClientRect();
    const core = element.querySelector('.donut-core').getBoundingClientRect();
    const graphic = element.querySelector('.metric-ring-svg').getBoundingClientRect();
    const caption = element.closest('.meter-unit').querySelector('.meter-caption').getBoundingClientRect();
    return { w: ring.width, h: ring.height, coreW: core.width, coreH: core.height,
      graphicW: graphic.width, graphicH: graphic.height, ringBottom: ring.bottom, captionTop: caption.top,
      textBounds: Array.from(element.querySelectorAll('.donut-core > *')).map(child => ({text:child.textContent,w:child.getBoundingClientRect().width,h:child.getBoundingClientRect().height,scrollW:child.scrollWidth,clientW:child.clientWidth})),
      coreTextFits: Array.from(element.querySelectorAll('.donut-core > *')).every(child => {
        const text = child.getBoundingClientRect();
        return text.left >= core.left - 1 && text.right <= core.right + 1 && text.top >= core.top - 1 && text.bottom <= core.bottom + 1 && child.scrollWidth <= child.clientWidth + 1;
      }) };
  }));
  console.log('RING_GEOMETRY',label,JSON.stringify(rings));
  assert.equal(rings.length, 2, label + ': both meters should be present');
  for (const ring of rings) {
    assert.ok(Math.abs(ring.w - ring.h) <= 1, label + ': progress meter is not circular: ' + JSON.stringify(ring));
    assert.ok(Math.abs(ring.graphicW - ring.w) <= 1 && Math.abs(ring.graphicH - ring.h) <= 1, label + ': track size differs from meter: ' + JSON.stringify(ring));
    assert.ok(ring.coreW <= ring.w - 12 && ring.coreH <= ring.h - 12 && ring.coreTextFits, label + ': meter reading overflows: ' + JSON.stringify(ring));
    assert.ok(ring.captionTop >= ring.ringBottom, label + ': caption overlaps meter: ' + JSON.stringify(ring));
  }
}
async function assertPulseStarterLayout(page) {
  const custom = page.getByRole('link', {name:'Make my own reset',exact:true});
  await custom.scrollIntoViewIfNeeded();
  const layout=await page.evaluate(() => {
    const card=document.querySelector('.lp-pulse-moment-card');
    const copy=card.querySelector('.lp-pulse-starter-copy').getBoundingClientRect();
    const link=card.querySelector('.lp-pulse-custom');
    const bounds=link.getBoundingClientRect();
    const hit=document.elementFromPoint(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
    const box=card.getBoundingClientRect();
    return {copyBottom:copy.bottom,linkTop:bounds.top,linkBottom:bounds.bottom,cardBottom:box.bottom,hit:link.contains(hit),float:Boolean(document.querySelector('.lp-pulse-moment-wrap .lp-preview-floating'))};
  });
  assert.ok(layout.linkTop>=layout.copyBottom, 'Starter copy overlaps its alternative action: '+JSON.stringify(layout));
  assert.ok(layout.linkBottom<=layout.cardBottom && layout.hit && !layout.float, 'Custom reset link is obscured: '+JSON.stringify(layout));
}
async function decline(page) {
  const button = page.getByRole('button', { name: 'No thanks', exact: true });
  if (await button.isVisible()) await button.click();
}
(async () => {
  await fs.mkdir(snapshots, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    for (const width of [320, 360, 390, 430, 1366]) {
      const height = width === 320 ? 740 : width === 360 ? 800 : width === 390 ? 844 : width === 1366 ? 900 : 932;
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: width < 760, hasTouch: width < 760, reducedMotion: 'reduce' });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== base) return route.abort();
        if (url.pathname === '/api/pricing') return route.fulfill({ json: quote });
        // Explicitly prohibit external AI, checkout, analytics and account requests.
        if (url.pathname.startsWith('/api/')) return route.fulfill({ status: 503, json: { error: 'Local mobile QA fixture' } });
        return route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base);
      await decline(page);
      const firstEntry = page.getByRole('link', { name: 'Find my first move', exact: true });
      await firstEntry.waitFor();
      assert.equal(await firstEntry.getAttribute('href'), '#pulse-moment', 'Hero CTA must lead to the optional moment before reset');
      await measure(page, width, 'landing', ['.lp-hero-actions', '.lp-pulse-moment-card']);
      if (width === 320 || width === 390) {
        await page.goto(base + '/app?tab=journey');
        await page.getByRole('button', { name:'Make my first move', exact:true }).waitFor();
        assert.equal(await page.locator('.replay-filter-disclosure').count(),0);
        assert.equal(await page.locator('#future-self-module').getAttribute('open'),null);
        await measure(page,width,'replay-first',['#replay-history','#future-self-module']);
        await page.goto(base);
      }
      if (width === 390) {
        await firstEntry.click();
        await page.waitForURL(/#pulse-moment$/);
        await page.getByRole('button', { name: 'A confidence boost', exact: true }).click();
        assert.match(await page.locator('.lp-pulse-message').innerText(), /real proof you can take another step/);
        await page.getByRole('link', { name: 'Make my own reset', exact: true }).click();
        await page.getByRole('textbox', { name: 'What matters most to you right now?' }).fill('Draft a project outline');
        await page.getByRole('button', { name: '5 MIN', exact: true }).click();
        await page.getByRole('button', { name: 'Save my next move', exact: true }).click();
      } else {
        await page.goto(base + '/app');
        await decline(page);
      }
      const input = page.getByRole('textbox', { name: 'Your next real move' });
      await input.waitFor();
      const position = await input.evaluate(el => el.getBoundingClientRect().top + scrollY);
      await measure(page, width, 'first-use', ['.top-actions', '#mission-first-input', '.mission-add-button', '.first-use-score-stack .donut-score', '.first-use-score-stack .balance-donut']);
      await assertPulseRingGeometry(page, 'first use');
      assert.ok(position < height + 120, 'First input is too far down the mobile page: ' + position + ' at ' + width);
      if (width !== 390) await input.fill('Draft a project outline');
      const firstMoveText=(await input.inputValue()).trim();
      assert.ok(firstMoveText.length > 0, 'First-use input must hold a real move');
      await page.getByRole('button', { name: 'Save my move', exact: true }).click();
      await page.getByRole('button', { name: /^Mark .* as did it$/ }).click();
      const keepGoing = page.getByRole('button', { name: 'Keep going', exact: true });
      await keepGoing.waitFor();
      await keepGoing.click();
      await page.locator('.first-win-receipt').waitFor();
      assert.match(await page.locator('.first-win-receipt').innerText(), /15 XP/);
      await measure(page, width, 'first-win', ['.first-win-receipt', '.xp-onramp', '.task-copy', '.seal-action']);
      const outcomeLayout = await page.locator('.tasks .task').evaluate(el => {
        const row=el.getBoundingClientRect(), copy=el.querySelector('.task-copy').getBoundingClientRect();
        const title=el.querySelector('.task-copy strong'), css=getComputedStyle(el);
        const controls=Array.from(el.querySelectorAll('.outcome-button')).filter(b=>b.getBoundingClientRect().width>0).map(b=>{const r=b.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};});
        const padding=parseFloat(css.paddingLeft)+parseFloat(css.paddingRight)+parseFloat(css.borderLeftWidth)+parseFloat(css.borderRightWidth);
        const gap=parseFloat(css.columnGap)||0;
        return {width:row.width,copy:copy.width,copyLeft:copy.left,copyRight:copy.right,padding,gap,controls,titleFits:title.scrollWidth<=title.clientWidth+1};
      });
      assert.ok(outcomeLayout.titleFits, 'Task title overflow: '+JSON.stringify(outcomeLayout));
      if(width<=760) {
        assert.ok(outcomeLayout.copy>=outcomeLayout.width-35,'Mobile task title is squeezed into a narrow column: '+JSON.stringify(outcomeLayout));
      } else {
        const available=outcomeLayout.width-outcomeLayout.padding-outcomeLayout.controls.reduce((sum,b)=>sum+b.width,0)-2*outcomeLayout.gap;
        assert.ok(outcomeLayout.copy>=available-2 && outcomeLayout.copy>=outcomeLayout.width*.55,'Desktop task title is squeezed into a narrow column: '+JSON.stringify(outcomeLayout));
        assert.ok(outcomeLayout.controls.every(b=>b.right<=outcomeLayout.copyLeft+1||b.left>=outcomeLayout.copyRight-1),'Desktop outcome control overlaps the title.');
      }
      console.log('TASK_LAYOUT_PASS',width,JSON.stringify(outcomeLayout));
      await page.getByRole('button', { name: 'Seal My Day', exact: true }).click();
      await page.getByRole('button', {name:'Try a free decision read',exact:true}).waitFor();
      await page.getByRole('button', { name: 'Back to Today', exact: true }).click();
      await page.locator('.daily-return-hero').waitFor();
      assert.match(await page.locator('.return-status-line').innerText(), /40 XP/);
      assert.equal(await page.locator('.daily-deep-details').getAttribute('open'), null);
      assert.equal(await page.locator('#mission-first-input').count(), 0, 'A sealed day must not offer a writable composer');
      await page.reload();
      await page.locator('.return-status-line').waitFor();
      assert.match(await page.locator('.return-status-line').innerText(), /40 XP/);
      await measure(page, width, 'returning', ['.daily-return-hero', '.daily-return-hero .donut-score', '.daily-return-hero .balance-donut', '.return-status-line', '.hero-decision', '.daily-deep-details']);
      await assertPulseRingGeometry(page, 'sealed returning');
      await page.clock.setFixedTime(new Date(Date.now() + 24 * 60 * 60 * 1000));
      await page.reload();
      await page.getByRole('textbox', { name: 'Your next real move' }).waitFor();
      assert.match(await page.locator('.return-status-line').innerText(), /40 XP/);
      await page.getByRole('button', { name: 'Do this next', exact: true }).waitFor();
      await measure(page, width, 'next-day', ['.daily-return-hero', '.hero-decision', '#mission-first-input']);
      await assertPulseRingGeometry(page, 'unsealed returning');
      await page.getByRole('button', { name: 'Replay', exact: true }).click();
      await page.locator('#replay-history').waitFor();
      await measure(page, width, 'replay', ['.top-actions', '#replay-history','.replay-card']);
      assert.equal(await page.locator('.replay-record-disclosure[open]').count(),0);
      assert.equal(await page.locator('#future-self-module').getAttribute('open'),null);
      assert.match(await page.locator('.replay-card .replay-score').innerText(),/51.*\+1/s);
      await page.locator('.replay-record-disclosure summary').first().click();
      await page.locator('.replay-record-disclosure').first().getByText(firstMoveText,{exact:true}).waitFor();
      await measure(page,width,'replay-outcomes',['.replay-record-disclosure','.replay-missions']);
      await page.locator('.replay-record-disclosure summary').first().click();
      await page.getByRole('button', { name: 'Premium', exact: true }).click();
      await page.getByRole('button', { name: /Start Premium Monthly/ }).waitFor();
      assert.match(await page.getByRole('button', { name: /Start Premium Monthly/ }).innerText(), /6,900/);
      assert.match(await page.getByRole('button', { name: /Start Premium Annual/ }).innerText(), /51,900/);
      assert.equal(await page.locator('.premium-example-preview').getAttribute('open'), null);
      for (const period of await page.locator('.plan-price-period').evaluateAll(els => els.map(e => getComputedStyle(e).whiteSpace))) assert.equal(period, 'nowrap');
      await measure(page, width, 'premium', ['.premium-hero-cta', '#life-pulse-decision-room-input', '.premium-plan-card', '.premium-plan-card > button']);
      if (width === 390) {
        // Synthetic local history: validate pagination and intersection filters, never a real user's data.
        await page.evaluate(() => {
          const key='life-pulse-engine-v8-history';
          const result=JSON.parse(localStorage.getItem(key));
          const history=Array.from({length:12},(_,i)=>({...result[0],id:'fixture-'+i,date:new Date(Date.now()-(i+1)*86400000).toISOString().slice(0,10),score:60-i,scoreDelta:1,completed:1,total:2,missed:1,areas:['Work'],coverage:1,missions:[{id:'work-'+i,text:'Complete proposal',area:'Work',priority:'medium',outcome:'did'},{id:'health-'+i,text:'Go for a walk',area:'Health',priority:'low',outcome:'missed'}]}));
          localStorage.setItem(key,JSON.stringify(history));
          localStorage.removeItem('life-pulse-engine-v8-state');
        });
        await page.goto(base+'/app?tab=journey');
        await page.locator('.replay-card').first().waitFor();
        // The synthetic twelve-day history can legitimately unlock milestones. Dismiss the real dialog before testing the underlying UI.
        const celebration=page.getByRole('button',{name:'Close badge celebration',exact:true});
        if (await celebration.waitFor({state:'visible',timeout:1500}).then(()=>true).catch(()=>false)) await celebration.click();
        assert.equal(await page.locator('.replay-card').count(),7);
        await page.getByRole('button',{name:/Show older days/}).click();
        assert.equal(await page.locator('.replay-card').count(),12);
        await page.locator('.replay-filter-disclosure summary').click();
        await page.locator('.replay-filters').getByLabel('Life lane').selectOption('Work');
        await page.locator('.replay-filters').getByLabel('Outcome').selectOption('missed');
        await page.getByText('No sealed days match these filters.',{exact:false}).waitFor();
        assert.equal(await page.locator('.replay-card').count(),0);
        await page.locator('.replay-filters').getByLabel('Life lane').selectOption('Health');
        assert.equal(await page.locator('.replay-card').count(),7);
        await page.locator('.replay-record-disclosure summary').first().click();
        await page.locator('.replay-record-disclosure').first().getByText('Go for a walk',{exact:true}).waitFor();
        assert.equal(await page.getByText('Complete proposal',{exact:true}).count(),0);
        await measure(page,width,'replay-filtered',['.replay-filters','.replay-record-disclosure','.replay-missions']);
        await page.getByRole('button',{name:'Clear filters'}).click();
        const weekly=page.locator('.replay-module').filter({has:page.locator('summary strong',{hasText:'Weekly Strategy'})});
        await weekly.locator('summary').first().click();
        assert.ok(await page.getByRole('button',{name:'Build My Week',exact:true}).isVisible());
        await page.goto(base+'/app?tab=journey&focus=character');
        await page.locator('#future-self-title').waitFor();
        assert.equal(await page.locator('#future-self-module').getAttribute('open'),'');
        await measure(page,width,'replay-character',['#future-self-module','.future-self-panel']);
        await page.goto(base+'/privacy/');
        await page.getByRole('heading',{name:'Privacy notice',exact:true}).waitFor();
        assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
        assert.ok(await page.getByRole('link',{name:'Billing & cancellation'}).isVisible());
        await measure(page,width,'privacy',['main','footer']);
      }
      assert.deepEqual(errors, [], 'Unexpected browser runtime errors');
      await context.close();
    }
    // Campaign traffic fixture: six ad promises, plus unknown entry. Isolated browser profiles.
    const campaignCases = [
      ['relief', 'Give me a little relief', 'Let your shoulders drop', 'Write one thing that can safely wait'],
      ['confidence', 'Find my first win', 'real proof you can take another step', 'Take the first five-minute step'],
      ['fresh-start', 'Give me a fresh start', 'Your next five minutes', 'Pick one realistic action'],
      ['joy', 'Take my moment', 'one tiny thing', 'Spend five minutes on something you genuinely enjoy'],
      ['decision', 'Try my decision free'],
      ['future-self', 'Design my Future Self'],
      ['unknown', 'Find my first move'],
      ['relief', 'Give me a little relief', 'Let your shoulders drop', 'Write one thing that can safely wait', 680],
      ['relief', 'Give me a little relief', 'Let your shoulders drop', 'Write one thing that can safely wait', 1366],
    ];
    for (const [entry, label, phrase, expectedMove, width=390] of campaignCases) {
      const context = await browser.newContext({ viewport:{width,height:width===1366?900:844},deviceScaleFactor:1,isMobile:width<760,hasTouch:width<760,reducedMotion:'reduce' });
      let expertCalls=0;
      const expertRequests=[];
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== base) return route.abort();
        if (url.pathname === '/api/pricing') return route.fulfill({json:quote});
        if (url.pathname === '/api/expert/pulse') {
          expertCalls++;
          expertRequests.push(route.request().postDataJSON());
          return expertCalls === 1
            ? route.fulfill({status:503,json:{error:'Simulated unavailable provider'}})
            : route.fulfill({json:{advice:'Compare the two deadlines and choose a reversible five-minute action.',provider:'fixture',model:'fixture'}});
        }
        if (url.pathname.startsWith('/api/')) return route.fulfill({status:503,json:{error:'Isolated campaign fixture'}});
        return route.continue();
      });
      try {
        const page=await context.newPage();
        page.setDefaultTimeout(12000);
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        await page.goto(base+'/?entry='+entry);
        await decline(page);
        const cta=page.locator('.lp-hero-actions').getByRole('link',{name:label,exact:true});
        await cta.waitFor();
        if (phrase) {
          await cta.click();
          await page.waitForURL(/#pulse-moment$/);
          assert.ok((await page.locator('.lp-pulse-message').innerText()).includes(phrase),entry+' campaign did not reveal the promised moment');
          await assertPulseStarterLayout(page);
          await measure(page,width,'campaign-'+entry,['.lp-pulse-moment-card','.lp-pulse-starter-copy','.lp-pulse-custom']);
          await page.getByRole('button',{name:'Try my 5-minute move',exact:true}).click();
          const draft=page.getByRole('textbox',{name:'Your next real move'});
          await draft.waitFor();
          assert.ok((await draft.inputValue()).startsWith(expectedMove),entry+' did not hand off its editable move');
          assert.equal(await page.locator('.tasks .task').count(),0,'A landing action must not create a task or award points');
          await page.getByRole('button',{name:'Save my move',exact:true}).click();
          assert.equal(await page.locator('.tasks .task').count(),1);
          assert.equal(await page.locator('.first-win-receipt').count(),0,'Saving a draft is not a completed win');
          await page.goto(base+'/?entry='+entry);
          await page.locator('.lp-hero-actions').getByRole('link',{name:'Continue my progress',exact:true}).click();
          await page.getByRole('button',{name:/Mark .* as did it$/}).waitFor();
        } else if (entry==='decision') {
          await cta.click();
          await page.locator('.premium-price-jump').filter({hasText:/6,900/}).waitFor();
          assert.match(await page.locator('.premium-price-jump').innerText(),/6,900/);
          const question=page.getByRole('textbox',{name:'What decision are you trying to make?'});
          await question.fill('Should I study for a test or finish a work proposal first?');
          await page.getByRole('button',{name:'Get my free decision read',exact:true}).click();
          await page.getByRole('button',{name:'Retry decision read',exact:true}).waitFor();
          assert.match(await question.inputValue(),/study for a test/);
          assert.equal(await page.locator('.decision-next-step').count(),0,'Provider failure cannot trigger a paid upsell');
          assert.equal(await page.locator('.decision-local-fallback').count(),1);
          const blockedPlans=page.getByRole('button',{name:'Retry decision support first',exact:true});
          assert.equal(await blockedPlans.count(),2);
          assert.equal(await blockedPlans.first().isEnabled(),false);
          assert.equal(await blockedPlans.last().isEnabled(),false);
          await page.getByRole('button',{name:'Retry decision read',exact:true}).click();
          await page.getByText('Compare the two deadlines and choose a reversible five-minute action.',{exact:true}).waitFor();
          assert.equal(expertCalls,2);
          assert.deepEqual(expertRequests[1].conversation,[],'Local fallback must not appear in the AI conversation');
          assert.equal(await page.locator('.decision-local-fallback').count(),0);
          await page.getByRole('link',{name:'Compare Premium plans',exact:true}).click();
          await page.getByRole('button',{name:/Start Premium Monthly/}).click();
          await page.locator('.account-checkout-summary').waitFor();
          assert.match(await page.locator('.account-checkout-summary').innerText(),/6,900/);
          // The click merely opens the account step; no signup or charge is made.
          await page.getByRole('button',{name:'Close account panel',exact:true}).click();
        } else if (entry==='future-self') {
          await cta.click();
          await page.locator('#future-self-title').waitFor();
          assert.equal(await page.locator('#future-self-module').getAttribute('open'),'');
        } else {
          assert.equal(await cta.getAttribute('href'),'#pulse-moment');
        }
        assert.deepEqual(errors,[]);
        console.log('PERSONA PATH PASS',entry);
      } finally { await context.close(); }
    }
    // Check actual monthly/annual button labels (not a checkout screenshot or just API data)
    // for every localized market and for the US/unsupported currency fallback.
    const regionalButtonCases = [
      ['NG','en-NG',690000,'NGN',5190000], ['IN','en-IN',44900,'INR',339900],
      ['BD','en-BD',59900,'BDT',449900], ['PK','en-PK',120000,'PKR',900000],
      ['KE','en-KE',69900,'KES',519900], ['GH','en-GH',5990,'GHS',44900],
      ['PH','en-PH',32900,'PHP',249900], ['ID','en-ID',8900000,'IDR',66900000],
      ['ZA','en-ZA',8900,'ZAR',66900], ['BR','pt-BR',2790,'BRL',20900],
      ['EG','en-EG',24900,'EGP',189900], ['US','en-US',799,'USD',5999], ['unsupported','en-US',799,'USD',5999],
    ];
    for (const [market,locale,monthlyAmount,currency,annualAmount] of regionalButtonCases) {
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      let expertCalls=0;
      try {
        await context.route('**/*', async route=>{
          const url=new URL(route.request().url());
          if(url.origin!==base) return route.abort();
          if(url.pathname==='/api/pricing') return route.fulfill({json:{countryCode:currency==='USD'?null:market,monthly:{amount:monthlyAmount,currency,localized:currency!=='USD'},annual:{amount:annualAmount,currency,localized:currency!=='USD'}}});
          if(url.pathname.startsWith('/api/expert/')) expertCalls++;
          if(url.pathname.startsWith('/api/')) return route.fulfill({status:503,json:{error:'Isolated regional fixture'}});
          return route.continue();
        });
        const page=await context.newPage();
        await page.goto(base+'/app?tab=premium'); await decline(page);
        const format=amount=>new Intl.NumberFormat(locale,{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100);
        const normalize=text=>text.replace(/\s+/g,' ').trim();
        const monthly=page.getByRole('button',{name:normalize('Start Premium Monthly · '+format(monthlyAmount)+'/mo'),exact:true});
        const annual=page.getByRole('button',{name:normalize('Start Premium Annual · '+format(annualAmount)+'/year'),exact:true});
        await monthly.waitFor(); await annual.waitFor();
        assert.equal(await monthly.isEnabled(),true,market+' monthly pricing');
        assert.equal(await annual.isEnabled(),true,market+' annual pricing');
        await page.getByRole('textbox',{name:'What decision are you trying to make?'}).fill('I have 90 minutes tonight. The proposal needs 60 minutes and test revision needs 45 minutes. What should I do?');
        await page.getByText(/Built-in time check:.*105 minutes.*15-minute shortfall/).waitFor();
        assert.equal(expertCalls,0,'A local time check must not call an external AI');
        console.log('PREMIUM BUTTONS PASS',market,normalize(await monthly.innerText()),normalize(await annual.innerText()));
      } finally {await context.close();}
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });

