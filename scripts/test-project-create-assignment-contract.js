const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const readUtf8 = relativePath => fs.readFileSync(path.join(root, relativePath), 'utf8');

function testProjectIsPersistedBeforeRenderingUpload() {
    const tracker = readUtf8('assets/js/tracker.js');
    const createStart = tracker.indexOf('async function createNewProject()');
    const createEnd = tracker.indexOf('// Xóa dự án', createStart);
    const createBody = tracker.slice(createStart, createEnd);

    const projectInsert = createBody.indexOf('projects.push(newProj);');
    const initialFlush = createBody.indexOf('await flushProjectChanges();');
    const renderingUpload = createBody.indexOf('window.dLegalCloudStore.uploadProjectRendering');
    const renderingPersist = createBody.lastIndexOf('await flushProjectChanges();');

    assert(projectInsert >= 0, 'New project must be placed in the project state before files are uploaded.');
    assert(initialFlush >= 0, 'New project must be flushed to Firebase before files are uploaded.');
    assert(renderingUpload >= 0, 'Rendering upload integration must remain available.');
    assert(projectInsert < initialFlush, 'Project state must be queued before the initial Firebase flush.');
    assert(initialFlush < renderingUpload, 'Firebase project marker must exist before Firebase Storage upload.');
    assert(renderingPersist > renderingUpload, 'Uploaded rendering descriptors must be persisted after upload.');
}

function testPendingMembersCanReceiveAssignments() {
    const rules = readUtf8('firestore.rules');
    const assigneeStart = rules.indexOf('function validAssigneeMember(uid, name)');
    const assigneeEnd = rules.indexOf('function validAssigneeIdentity', assigneeStart);
    const assigneeRule = rules.slice(assigneeStart, assigneeEnd);

    assert(
        assigneeRule.includes("data.status in ['pending', 'active']"),
        'Assignment rules must allow a pending member selected by the assignment picker.'
    );
}

function run() {
    testProjectIsPersistedBeforeRenderingUpload();
    testPendingMembersCanReceiveAssignments();
    console.log('Project creation and assignment permission contracts passed.');
}

run();
