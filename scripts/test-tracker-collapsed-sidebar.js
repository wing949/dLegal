'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createDlegalServer } = require('./dev-server');

async function inspectCollapsedSidebar(page, baseUrl, viewport) {
    await page.setViewportSize(viewport);
    await page.goto(`${baseUrl}/scripts/fixtures/tracker-collapsed-sidebar.html`, { waitUntil: 'networkidle' });
    return page.evaluate(() => {
        const shell = document.getElementById('tabTracker');
        const sidebar = shell.querySelector(':scope > .tracker-sidebar');
        const createPanel = sidebar.querySelector(':scope > .tracker-create-panel');
        const main = shell.querySelector(':scope > .tracker-main');
        const firstIcon = sidebar.querySelector('.tracker-side-link > i:first-child');
        const isVisible = element => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const sidebarContent = [...sidebar.querySelectorAll('span, label, input, select')];
        const sidebarRect = sidebar.getBoundingClientRect();
        const mainRect = main.getBoundingClientRect();

        return {
            viewport: [window.innerWidth, window.innerHeight],
            bodyOverflows: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            sidebarOverflows: sidebar.scrollWidth > sidebar.clientWidth,
            sidebarDisplay: getComputedStyle(sidebar).display,
            sidebarWidth: sidebarRect.width,
            createPanelDisplay: getComputedStyle(createPanel).display,
            visibleSidebarContent: sidebarContent.filter(isVisible).map(element => element.tagName),
            iconVisible: isVisible(firstIcon),
            mainLeft: mainRect.left,
            mainRight: mainRect.right,
            sidebarRight: sidebarRect.right,
        };
    });
}

async function main() {
    const server = createDlegalServer();
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const browser = await chromium.launch({ headless: true });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
        const page = await browser.newPage();
        for (const viewport of [
            { width: 1920, height: 1080 },
            { width: 1366, height: 768 },
            { width: 1280, height: 720 },
            { width: 390, height: 844 },
            { width: 360, height: 800 },
        ]) {
            const result = await inspectCollapsedSidebar(page, baseUrl, viewport);
            assert.equal(result.bodyOverflows, false, `${viewport.width}px không được có thanh cuộn ngang toàn trang.`);

            if (viewport.width >= 1025) {
                assert.ok(result.sidebarWidth <= 70, `${viewport.width}px sidebar thu gọn không được rộng quá 70px.`);
                assert.equal(result.createPanelDisplay, 'none', `${viewport.width}px phải ẩn toàn bộ form tạo dự án khi sidebar thu gọn.`);
                assert.deepEqual(result.visibleSidebarContent, [], `${viewport.width}px không được để text, label hoặc control còn hiển thị trong sidebar thu gọn.`);
                assert.equal(result.iconVisible, true, `${viewport.width}px phải giữ icon điều hướng cần thiết.`);
                assert.equal(result.sidebarOverflows, false, `${viewport.width}px nội dung sidebar không được tràn khỏi cột.`);
                assert.ok(result.mainLeft >= result.sidebarRight - 1, `${viewport.width}px vùng Công việc của tôi phải bắt đầu sau sidebar.`);
                assert.ok(result.mainRight <= viewport.width + 1, `${viewport.width}px vùng Công việc của tôi phải nằm gọn trong viewport.`);
            } else {
                assert.equal(result.sidebarDisplay, 'none', `${viewport.width}px phải bỏ hẳn sidebar thu gọn trên mobile.`);
            }
        }
        console.log('Tracker collapsed sidebar responsive checks passed.');
    } finally {
        await browser.close();
        await new Promise(resolve => server.close(resolve));
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
