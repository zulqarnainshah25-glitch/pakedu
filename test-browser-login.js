const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch({
    headless: false,
    executablePath: 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    defaultViewport: { width: 1920, height: 1080 }
  });
  const page = await browser.newPage();
  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push({ type: msg.type(), text: msg.text() }));
  page.on('pageerror', err => consoleLogs.push({ type: 'pageerror', text: err.message }));

  try {
    await page.goto('http://localhost:3000/login', { waitUntil: 'networkidle2' });
    console.log('Page loaded:', await page.title());

    // Wait for the login form
    await page.waitForSelector('input[type="text"]', { timeout: 15000 });

    // Enter Student ID
    const emailInput = await page.$('input[type="text"]');
    await emailInput.type('PAK-419080890-S-1001');
    console.log('Entered Student ID');
    await page.waitForTimeout(2000);

    // Wait for portal lookup / auto school selection
    await page.waitForTimeout(2000);

    // Enter Password
    const passwordInput = await page.$('input[type="password"]');
    await passwordInput.type('STU-GR1001-0F5C');
    console.log('Entered Password');

    // Try to select school SEMIS 419080890
    // Look for school dropdown/select
    const select = await page.$('select');
    if (select) {
      console.log('Found school select');
      await select.select('419080890');
      console.log('Selected school SEMIS 419080890');
    } else {
      console.log('No select found - auto-select may have worked or school not yet populated');
    }

    // Click Sign In
    const buttons = await page.$$('button');
    let signInBtn = null;
    for (const btn of buttons) {
      const text = await (await btn.getProperty('textContent')).jsonValue();
      if (text && text.includes('Sign In')) {
        signInBtn = btn;
        break;
      }
    }
    if (signInBtn) {
      await signInBtn.click();
      console.log('Clicked Sign In');
    } else {
      console.log('No Sign In button found');
    }

    // Wait for navigation/dashboard
    await page.waitForTimeout(8000);

    const url = page.url();
    console.log('Final URL:', url);

    // Check for dashboard vs link form
    const hasDashboard = (await page.$('text=Student Dashboard')) !== null;
    const hasLinkForm = (await page.$('text=Link Your Student Profile')) !== null;
    const hasPlatformOverview = (await page.$('text=Platform Overview')) !== null;
    console.log('Has Student Dashboard:', hasDashboard);
    console.log('Has Link Your Student Profile form:', hasLinkForm);
    console.log('Has Platform Overview:', hasPlatformOverview);

    // Capture page text
    const bodyText = await page.evaluate(() => document.body.innerText.substring(0, 2000));
    console.log('Page text preview:', bodyText);

    // Take screenshot
    await page.screenshot({ path: 'login-result.png', fullPage: true });
    console.log('Screenshot saved');

  } catch (err) {
    console.error('Test error:', err.message);
  }

  console.log('=== CONSOLE LOGS ===');
  consoleLogs.forEach(l => console.log('[' + l.type + ']', l.text));
  console.log('=== END LOGS ===');

  await browser.close();
})();
