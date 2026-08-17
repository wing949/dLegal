const { chromium } = require('playwright');
const path = require('path');

(async () => {
    console.log('Launching Playwright browser for production fixture UI measurement...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();

    console.log('Navigating to http://localhost:8765/scripts/fixtures/governance-ui.html ...');
    await page.goto('http://localhost:8765/scripts/fixtures/governance-ui.html', { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(2000);

    const measurements = await page.evaluate(() => {
        const codeInput = document.querySelector('.admin-governance-table input[data-roadmap-field="code"]');
        const parentSelect = document.querySelector('.admin-governance-table select[data-roadmap-field="parentId"]');
        const titleInput = document.querySelector('.admin-governance-table input[data-roadmap-field="title"]');
        const stageSelect = document.querySelector('#governanceTemplateStage');
        
        // Find buttons by query selector inside uploadbar and savebar
        const uploadBtn = document.querySelector('.admin-governance-uploadbar .auth-button, .admin-governance-uploadbar button');
        const saveRoadmapBtn = document.querySelector('button[data-action="save-roadmap"], .admin-governance-savebar button');

        const thElements = Array.from(document.querySelectorAll('.admin-governance-table th'));
        const thTexts = thElements.map(th => th.textContent.trim());

        return {
            codeInput: codeInput ? {
                height: codeInput.getBoundingClientRect().height,
                width: codeInput.getBoundingClientRect().width,
                cssHeight: window.getComputedStyle(codeInput).height
            } : null,
            parentSelect: parentSelect ? {
                height: parentSelect.getBoundingClientRect().height,
                width: parentSelect.getBoundingClientRect().width,
                cssHeight: window.getComputedStyle(parentSelect).height
            } : null,
            titleInput: titleInput ? {
                height: titleInput.getBoundingClientRect().height,
                width: titleInput.getBoundingClientRect().width,
                cssHeight: window.getComputedStyle(titleInput).height
            } : null,
            stageSelect: stageSelect ? {
                height: stageSelect.getBoundingClientRect().height,
                width: stageSelect.getBoundingClientRect().width,
                cssHeight: window.getComputedStyle(stageSelect).height
            } : null,
            uploadButton: uploadBtn ? {
                height: uploadBtn.getBoundingClientRect().height,
                width: uploadBtn.getBoundingClientRect().width,
                cssHeight: window.getComputedStyle(uploadBtn).height,
                text: uploadBtn.textContent.trim()
            } : null,
            saveRoadmapButton: saveRoadmapBtn ? {
                height: saveRoadmapBtn.getBoundingClientRect().height,
                width: saveRoadmapBtn.getBoundingClientRect().width,
                cssHeight: window.getComputedStyle(saveRoadmapBtn).height,
                text: saveRoadmapBtn.textContent.trim()
            } : null,
            tableHeaders: thTexts
        };
    });

    console.log('--- PRODUCTION COMPONENT PLAYWRIGHT MEASUREMENTS ---');
    console.log(JSON.stringify(measurements, null, 2));

    const screenshotPath = path.join(__dirname, '..', 'screenshots', 'production-governance-fixture.png');
    await page.screenshot({ path: screenshotPath, fullPage: true });
    console.log('Saved screenshot to:', screenshotPath);

    await browser.close();
})();
