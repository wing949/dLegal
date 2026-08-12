const { chromium } = require('playwright');
const path = require('path');

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

    // 1. Screenshot preview-admin-advanced.html
    console.log('Opening preview...');
    await page.goto('http://localhost:8765/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);
    await page.screenshot({
        path: path.join(__dirname, '..', 'screenshots', 'preview-admin-top.png'),
        fullPage: false
    });
    console.log('Saved: preview-admin-top.png');
    await page.screenshot({
        path: path.join(__dirname, '..', 'screenshots', 'preview-admin-full.png'),
        fullPage: true
    });
    console.log('Saved: preview-admin-full.png');

    // 2. Screenshot production
    console.log('Opening production...');
    await page.goto('https://legal.dacvn.top/app', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(3000);
    await page.screenshot({
        path: path.join(__dirname, '..', 'screenshots', 'production-app.png'),
        fullPage: false
    });
    console.log('Saved: production-app.png');

    await browser.close();
    console.log('Done!');
})();
