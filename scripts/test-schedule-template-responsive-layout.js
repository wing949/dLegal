'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createDlegalServer } = require('./dev-server');

function rectanglesOverlap(first, second) {
    return first.left < second.right
        && first.right > second.left
        && first.top < second.bottom
        && first.bottom > second.top;
}

async function inspectScheduleHeader(page, viewport) {
    await page.setViewportSize(viewport);
    await page.goto(`${page.baseUrl}/scripts/fixtures/schedule-template-alignment.html`, {
        waitUntil: 'networkidle',
    });

    return page.evaluate(() => {
        const header = document.querySelector('.admin-schedule-template-header');
        const copy = document.querySelector('.admin-schedule-template-copy');
        const title = document.querySelector('.admin-schedule-template-copy h2');
        const actions = document.querySelector('.admin-schedule-template-actions');
        const anchor = document.querySelector('.admin-schedule-anchor-field');
        const sidebar = document.querySelector('.admin-side-nav-shell');
        const workspace = document.querySelector('.admin-workspace-content');
        const actionItems = Array.from(actions.children);
        const rect = element => {
            const box = element.getBoundingClientRect();
            return {
                left: box.left,
                right: box.right,
                top: box.top,
                bottom: box.bottom,
            };
        };

        return {
            bodyOverflows: document.documentElement.scrollWidth > document.documentElement.clientWidth,
            headerOverflows: header.scrollWidth > header.clientWidth,
            actionsOverflow: actions.scrollWidth > actions.clientWidth,
            actionsHeight: actions.getBoundingClientRect().height,
            headerFlexDirection: getComputedStyle(header).flexDirection,
            actionsDisplay: getComputedStyle(actions).display,
            actionGridColumnCount: getComputedStyle(actions).gridTemplateColumns.split(' ').filter(Boolean).length,
            anchorVisible: !anchor.hidden && getComputedStyle(anchor).display !== 'none',
            copy: rect(copy),
            title: rect(title),
            actions: rect(actions),
            sidebar: rect(sidebar),
            workspace: rect(workspace),
            actionItems: actionItems.map(item => ({
                label: item.textContent.trim() || item.getAttribute('aria-label') || item.tagName,
                rect: rect(item),
            })),
        };
    });
}

async function main() {
    const server = createDlegalServer();
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });

    const address = server.address();
    const browser = await chromium.launch({ headless: true });

    try {
        const page = await browser.newPage();
        page.baseUrl = `http://127.0.0.1:${address.port}`;

        for (const viewport of [
            { width: 1920, height: 1080 },
            { width: 1366, height: 768 },
            { width: 1280, height: 720 },
            { width: 390, height: 844 },
            { width: 360, height: 800 },
        ]) {
            const result = await inspectScheduleHeader(page, viewport);
            const collidingItem = result.actionItems.find(item => rectanglesOverlap(result.title, item.rect));

            assert.equal(result.bodyOverflows, false, `${viewport.width}px không được làm toàn trang tràn ngang.`);
            assert.equal(result.headerOverflows, false, `${viewport.width}px không được làm header Mẫu tiến độ tràn ngang.`);
            assert.equal(result.actionsOverflow, false, `${viewport.width}px không được làm nhóm thao tác Mẫu tiến độ tràn ngang.`);
            assert.equal(result.anchorVisible, true, `${viewport.width}px phải kiểm tra cả trường Bước mốc neo đang hiển thị.`);

            if (viewport.width === 1920) {
                assert.equal(result.headerFlexDirection, 'row', '1920px phải giữ header ngang hiện có.');
                assert.ok(result.actions.left >= result.copy.right, '1920px phải đặt nhóm thao tác bên phải phần tiêu đề.');
            } else if (viewport.width >= 901) {
                assert.equal(result.headerFlexDirection, 'column', `${viewport.width}px phải tách tiêu đề và nhóm thao tác thành hai vùng dọc.`);
                assert.ok(result.actions.top >= result.copy.bottom, `${viewport.width}px phải đặt nhóm thao tác dưới phần tiêu đề.`);
                assert.ok(
                    result.actionsHeight <= 110,
                    `${viewport.width}px chỉ được dùng tối đa hai hàng thao tác gọn, hiện cao ${result.actionsHeight}px.`,
                );
                assert.ok(Math.abs(result.sidebar.right - result.sidebar.left - 248) <= 1, `${viewport.width}px phải mô phỏng sidebar 248px của Production.`);
                assert.ok(result.workspace.left >= result.sidebar.right - 1, `${viewport.width}px phải đặt workspace sau sidebar.`);
            } else {
                assert.equal(result.headerFlexDirection, 'column', `${viewport.width}px phải giữ header Mobile xếp dọc.`);
                assert.equal(result.actionsDisplay, 'grid', `${viewport.width}px phải giữ nhóm thao tác Mobile dạng grid.`);
                assert.equal(result.actionGridColumnCount, 2, `${viewport.width}px phải giữ hai cột thao tác Mobile.`);
            }
            assert.equal(
                collidingItem,
                undefined,
                `${viewport.width}px: tiêu đề đang chồng lên control “${collidingItem?.label || ''}”.`,
            );
        }

        console.log('Schedule template responsive layout tests passed.');
    } finally {
        await browser.close();
        await new Promise(resolve => server.close(resolve));
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
