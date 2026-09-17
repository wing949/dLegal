'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const cacheModulePath = path.join(root, 'assets', 'js', 'tracker-work-item-cache.js');
const cacheSource = fs.readFileSync(cacheModulePath, 'utf8');

function createSandbox(initialStorage = {}) {
    const storage = new Map(Object.entries(initialStorage));
    const mockLocalStorage = {
        getItem: key => storage.has(key) ? storage.get(key) : null,
        setItem: (key, value) => { storage.set(String(key), String(value)); },
        removeItem: key => { storage.delete(String(key)); },
        clear: () => { storage.clear(); },
        get length() { return storage.size; },
        key: index => Array.from(storage.keys())[index] || null
    };

    const sandbox = {
        window: {},
        localStorage: mockLocalStorage,
        console: {
            warn: () => {},
            error: () => {},
            log: () => {}
        },
        Date,
        Map,
        Set,
        Array,
        Object,
        String,
        Number,
        Boolean,
        JSON
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;

    const context = vm.createContext(sandbox);
    vm.runInContext(cacheSource, context, { filename: cacheModulePath });
    return { sandbox, storage, context };
}

// 1. Kiểm tra lưu và khôi phục cache
(() => {
    const { sandbox, storage } = createSandbox();
    const cache = sandbox.window.DLegalWorkItemCache;
    assert.ok(cache, 'DLegalWorkItemCache phải được export.');

    const groupedItems = new Map();
    const p1Items = new Map();
    p1Items.set('D2503:step:1:item:1:initial', {
        id: 'D2503:step:1:item:1:initial',
        projectId: 'D2503',
        stepId: 1,
        itemKey: 'item_1',
        title: 'Giấy chứng nhận đầu tư',
        status: 'completed',
        actualCompletionDate: '2026-06-15'
    });
    groupedItems.set('D2503', p1Items);

    const saved = cache.save(groupedItems);
    assert.equal(saved, true, 'Lưu cache thành công.');
    assert.ok(storage.has(cache.CACHE_KEY), 'localStorage phải có CACHE_KEY.');

    const targetMap = new Map();
    const restored = cache.restore(targetMap);
    assert.equal(restored, targetMap, 'restore trả về chính targetMap.');
    assert.ok(restored.has('D2503'), 'Map phải chứa D2503.');
    const restoredItems = restored.get('D2503');
    assert.equal(restoredItems.size, 1, 'D2503 phải có 1 item.');
    const record = restoredItems.get('D2503:step:1:item:1:initial');
    assert.equal(record?.status, 'completed', 'Item phải có status completed.');
    assert.equal(record?.actualCompletionDate, '2026-06-15', 'Item phải có ngày hoàn thành.');
})();

// 2. Kiểm tra lọc theo validProjectIds
(() => {
    const { sandbox } = createSandbox();
    const cache = sandbox.window.DLegalWorkItemCache;

    const groupedItems = new Map();
    const p1 = new Map([['item-1', { id: 'item-1', projectId: 'P1', status: 'completed' }]]);
    const p2 = new Map([['item-2', { id: 'item-2', projectId: 'P2', status: 'completed' }]]);
    groupedItems.set('P1', p1);
    groupedItems.set('P2', p2);
    cache.save(groupedItems);

    const filtered = cache.restore(null, ['P1']);
    assert.ok(filtered.has('P1'), 'Phải giữ P1.');
    assert.ok(!filtered.has('P2'), 'P2 không nằm trong allowed list thì không nạp.');
})();

// 3. Kiểm tra dữ liệu hỏng hoặc hết hạn
(() => {
    const { sandbox, storage } = createSandbox();
    const cache = sandbox.window.DLegalWorkItemCache;

    storage.set(cache.CACHE_KEY, 'invalid-json{{{');
    const safeMap = cache.restore();
    assert.equal(safeMap.size, 0, 'Dữ liệu JSON hỏng phải trả Map rỗng an toàn.');

    // Hết hạn 8 ngày (> 7 ngày)
    const expiredPayload = {
        timestamp: Date.now() - (8 * 24 * 60 * 60 * 1000),
        version: 1,
        itemsByProject: { P1: [{ id: 'item-1', projectId: 'P1' }] }
    };
    storage.set(cache.CACHE_KEY, JSON.stringify(expiredPayload));
    const expiredResult = cache.restore();
    assert.equal(expiredResult.size, 0, 'Cache hết hạn phải được xóa và trả Map rỗng.');
    assert.ok(!storage.has(cache.CACHE_KEY), 'Key hết hạn phải bị xóa khỏi storage.');
})();

// 4. Kiểm tra lưu và khôi phục cache danh sách dự án
(() => {
    const { sandbox, storage } = createSandbox();
    const cache = sandbox.window.DLegalWorkItemCache;

    const sampleProjects = [
        { id: 101, name: 'Dự án A', code: 'DA-0101' },
        { id: 102, name: 'Dự án B', code: 'DA-0102' }
    ];

    const saved = cache.saveProjects(sampleProjects);
    assert.equal(saved, true, 'Lưu projects cache thành công.');
    assert.ok(storage.has(cache.CACHE_KEY_PROJECTS), 'localStorage phải có CACHE_KEY_PROJECTS.');

    const restored = cache.restoreProjects();
    assert.equal(restored.length, 2, 'Phải khôi phục đủ 2 dự án.');
    assert.equal(restored[0].name, 'Dự án A');
    assert.equal(restored[1].name, 'Dự án B');

    // Hết hạn 8 ngày
    const expiredProjectsPayload = {
        timestamp: Date.now() - (8 * 24 * 60 * 60 * 1000),
        version: 1,
        projects: sampleProjects
    };
    storage.set(cache.CACHE_KEY_PROJECTS, JSON.stringify(expiredProjectsPayload));
    const expiredResult = cache.restoreProjects();
    assert.equal(expiredResult.length, 0, 'Projects cache hết hạn phải trả mảng rỗng.');
    assert.ok(!storage.has(cache.CACHE_KEY_PROJECTS), 'Key projects hết hạn phải bị xóa.');
})();

// 5. Kiểm tra clear cache xóa cả hai keys
(() => {
    const { sandbox, storage } = createSandbox();
    const cache = sandbox.window.DLegalWorkItemCache;
    const grouped = new Map([['P1', new Map([['i1', { id: 'i1', projectId: 'P1' }]])]]);
    cache.save(grouped);
    cache.saveProjects([{ id: 1 }]);
    assert.ok(storage.has(cache.CACHE_KEY));
    assert.ok(storage.has(cache.CACHE_KEY_PROJECTS));
    cache.clear();
    assert.ok(!storage.has(cache.CACHE_KEY), 'clear() phải xóa CACHE_KEY.');
    assert.ok(!storage.has(cache.CACHE_KEY_PROJECTS), 'clear() phải xóa CACHE_KEY_PROJECTS.');
})();

console.log('Tất cả các bài kiểm tra tracker-work-item-cache đã vượt qua thành công.');
