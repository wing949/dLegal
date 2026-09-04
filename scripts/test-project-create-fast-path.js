const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const moduleSource = fs.readFileSync(
    path.join(root, 'assets/js/project-create-fast-path.js'),
    'utf8'
);

function loadModule() {
    const window = {};
    const testConsole = { warn() {}, error() {}, log() {} };
    vm.runInNewContext(moduleSource, { window, console: testConsole, Promise, Set, String, Error });
    assert.ok(window.DLegalProjectCreateFastPath, 'Fast-path module must expose its public API.');
    return window.DLegalProjectCreateFastPath;
}

async function testOptimisticCreateRendersBeforePersistence() {
    const api = loadModule();
    const projects = [];
    const renders = [];
    let resolvePersistence;
    const persistedProject = { id: 'p-1', name: 'Demo' };

    projects.push(persistedProject);
    const operation = api.begin({
        project: persistedProject,
        projects,
        render: () => renders.push(projects.map(project => project.id)),
        persist: () => new Promise(resolve => { resolvePersistence = resolve; })
    });

    assert.deepEqual(renders, [['p-1']], 'The project must render before the persistence promise resolves.');
    assert.equal(api.isPending('p-1'), true, 'The project must be marked pending while persistence is running.');

    await Promise.resolve();
    resolvePersistence({ ok: true, revision: 42 });
    const result = await operation.promise;

    assert.equal(result.ok, true);
    assert.equal(api.isPending('p-1'), false, 'Pending state must clear after persistence succeeds.');
    assert.deepEqual(projects, [persistedProject], 'A successful persistence must keep the project in state.');
    assert.equal(renders.length, 2, 'The committed state must trigger one reconciliation render.');
}

async function testFailedPersistenceRollsBackOptimisticProject() {
    const api = loadModule();
    const projects = [{ id: 'p-2', name: 'Demo lỗi' }];
    const renders = [];
    let failure;

    const operation = api.begin({
        project: projects[0],
        projects,
        render: () => renders.push(projects.map(project => project.id)),
        persist: async () => ({ ok: false, reason: 'write-error', error: new Error('offline') }),
        onFailed: error => { failure = error; }
    });

    const result = await operation.promise;

    assert.equal(result.ok, false, 'The operation must report persistence failure.');
    assert.deepEqual(projects, [], 'A failed optimistic create must be removed from local state.');
    assert.equal(api.isPending('p-2'), false, 'Pending state must clear after rollback.');
    assert.equal(failure?.message, 'offline', 'The original failure must be available to the error handler.');
    assert.deepEqual(renders, [['p-2'], []], 'Rollback must re-render the list without the failed project.');
}

async function testUiCallbackFailureDoesNotRollbackPersistedProject() {
    const api = loadModule();
    const projects = [{ id: 'p-3', name: 'Callback lỗi' }];
    let failureCalled = false;
    const operation = api.begin({
        project: projects[0],
        projects,
        render: () => {},
        persist: async () => ({ ok: true, revision: 43 }),
        onCommitted: () => { throw new Error('render callback failed'); },
        onFailed: () => { failureCalled = true; }
    });

    const result = await operation.promise;

    assert.equal(result.ok, true, 'A UI callback error must not turn a successful write into a failed create.');
    assert.deepEqual(projects, [{ id: 'p-3', name: 'Callback lỗi' }]);
    assert.equal(failureCalled, false);
}

function testResetFormClearsCreationFields() {
    const api = loadModule();
    const ids = [
        'newProjCode', 'newProjShortName', 'newProjName', 'newProjInvestor',
        'newProjAddress', 'newProjIndustrialPark', 'newProjScaleDescription',
        'newProjLogo', 'newProjRenderings', 'newProjProvince', 'newProjConstructionLevel'
    ];
    const elements = Object.fromEntries(ids.map(id => [id, {
        value: 'old-value',
        dataset: { industrialZoneId: 'zone-1', industrialZoneName: 'KCN cũ' }
    }]));
    api.resetForm({ getElementById: id => elements[id] });

    ids.filter(id => id !== 'newProjConstructionLevel').forEach(id => {
        assert.equal(elements[id].value, '', `${id} must be cleared after a successful create.`);
    });
    assert.equal(elements.newProjConstructionLevel.value, 'cap-ii');
    assert.deepEqual(elements.newProjIndustrialPark.dataset, {});
}

function testTrackerIsWiredToFastPath() {
    const tracker = fs.readFileSync(path.join(root, 'assets/js/tracker.js'), 'utf8');
    const app = fs.readFileSync(path.join(root, 'app.html'), 'utf8');
    assert.match(tracker, /DLegalProjectCreateFastPath/);
    assert.match(tracker, /fastPath\.begin\(/, 'Create flow must start the optimistic operation.');
    assert.match(tracker, /DLegalProjectCreateFastPath\?\.isPending/);
    assert.match(tracker, /Dự án đang được lưu/);
    assert.match(app, /assets\/js\/project-create-fast-path\.js\?v=\d{8}-\d{2}/);
}

async function run() {
    await testOptimisticCreateRendersBeforePersistence();
    await testFailedPersistenceRollsBackOptimisticProject();
    await testUiCallbackFailureDoesNotRollbackPersistedProject();
    testResetFormClearsCreationFields();
    testTrackerIsWiredToFastPath();
    console.log('Project create fast-path tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
