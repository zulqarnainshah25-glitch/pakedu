const puppeteer = require('puppeteer');

(async () => {
  console.log('--- Launching Browser ---');
  const browser = await puppeteer.launch({
    headless: "new",
    executablePath: "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));

  try {
    console.log('--- Navigating to http://localhost:3000 ---');
    await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await new Promise(r => setTimeout(r, 2500));

    console.log('--- Looking for Sign In / Login button ---');
    const signInClicked = await page.evaluate(() => {
      const elements = Array.from(document.querySelectorAll('button, a'));
      for (const el of elements) {
        if (el.innerText && el.innerText.trim() === 'Sign In') {
          el.click();
          return true;
        }
      }
      return false;
    });

    if (!signInClicked) {
      console.log('Could not find Sign In button via evaluate. Taking screenshot...');
      await page.screenshot({ path: 'test_landing.png' });
    } else {
      console.log('Clicked Sign In button');
      await new Promise(r => setTimeout(r, 1500));

      // Enter student ID into email/GR field
      console.log('--- Typing student ID PAK-419080890-S-1001 ---');
      const emailInput = await page.$('input[type="text"], input[type="email"]');
      if (emailInput) {
        await emailInput.type('PAK-419080890-S-1001', { delay: 50 });
        console.log('Typed student ID, waiting 2000ms for auto-school debounce & firestore lookup...');
        await new Promise(r => setTimeout(r, 2500));

        await page.screenshot({ path: 'test_after_typing_id.png' });
        console.log('Saved test_after_typing_id.png');

        // Check if school selection or detected badge appeared
        const pageContent = await page.evaluate(() => document.body.innerText);
        const hasDetectedText = pageContent.includes('Student GR / ID detected') || pageContent.includes('Select Your School');
        console.log('Has School detection text in page:', hasDetectedText);

        // Type password
        console.log('--- Typing password STU-GR1001-0F5C ---');
        const passInput = await page.$('input[type="password"]');
        if (passInput) {
          await passInput.type('STU-GR1001-0F5C', { delay: 30 });
          
          // Submit login form
          console.log('--- Submitting login ---');
          const submitBtn = await page.$('button[type="submit"]');
          if (submitBtn) {
            await submitBtn.click();
            console.log('Clicked submit. Checking for Activating Dashboard spinner...');
            
            // Wait 500ms and check if Activating Your Dashboard text is present
            await new Promise(r => setTimeout(r, 600));
            const loadingTextPresent = await page.evaluate(() => {
              return document.body.innerText.includes('Activating Your Dashboard');
            });
            console.log('Activating Your Dashboard spinner displayed:', loadingTextPresent);
            await page.screenshot({ path: 'test_during_activation.png' });
            
            // Wait up to 5s for dashboard transition
            console.log('Waiting for dashboard transition...');
            await new Promise(r => setTimeout(r, 4000));
            await page.screenshot({ path: 'test_dashboard_result.png' });

            const finalUrl = page.url();
            console.log('Final URL:', finalUrl);
            const finalContent = await page.evaluate(() => document.body.innerText);
            console.log('Is Student Dashboard:', finalContent.includes('Student Portal') || finalContent.includes('Academic Progress'));
            console.log('Is Linking Form flashed:', finalContent.includes('Link Your Student Profile'));
          }
        }
      }
    }
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    await browser.close();
    console.log('--- Test Completed ---');
  }
})();
