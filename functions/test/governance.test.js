"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { APP_STATE_PATH } = require("../src/deleted-projects");
const {
  allowedAiModels,
  getDefaultProjectWorkflowTemplate,
  getLegalTaxonomy,
  getGovernanceOverview,
  hasProjectEditorAccess,
  hasProjectRolePermission,
  getExecutiveAnalytics,
  listMyProjectAccess,
  projectAccessId,
  saveDepartment,
  saveGovernanceSetting,
  saveProjectAccess,
  listRoadmapRevisions,
  getRoadmapRevision,
  deleteRoadmapRevision,
  renameRoadmapRevision,
  saveRoadmap,
} = require("../src/governance");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  async get() {
    return this.db.snapshot(this);
  }

  collection(name) {
    const prefix = `${this.path}/${name}/`;
    return {
      doc: id => new Ref(this.db, `${prefix}${id}`),
      get: async () => ({
        docs: [...this.db.docs.entries()]
          .filter(([path]) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"))
          .map(([path, data]) => ({ id: path.slice(prefix.length), exists: true, data: () => data })),
      }),
    };
  }
}

class Query {
  constructor(db, collectionName, filters = [], maximum = Infinity) {
    this.db = db;
    this.collectionName = collectionName;
    this.filters = filters;
    this.maximum = maximum;
  }

  doc(id) {
    return new Ref(this.db, `${this.collectionName}/${id}`);
  }

  where(field, operator, value) {
    assert.equal(operator, "==");
    return new Query(this.db, this.collectionName, [...this.filters, { field, value }], this.maximum);
  }

  limit(value) {
    return new Query(this.db, this.collectionName, this.filters, value);
  }

  async get() {
    const prefix = `${this.collectionName}/`;
    const docs = [...this.db.docs.entries()]
      .filter(([path, value]) => (
        path.startsWith(prefix) &&
        path.slice(prefix.length).split("/").length === 1 &&
        this.filters.every(filter => value?.[filter.field] === filter.value)
      ))
      .slice(0, this.maximum)
      .map(([path, value]) => {
        const ref = new Ref(this.db, path);
        return { id: ref.id, exists: true, data: () => value };
      });
    return { docs, size: docs.length };
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }

  doc(path) {
    return new Ref(this, path);
  }

  collection(name) {
    return new Query(this, name);
  }

  snapshot(ref) {
    return {
      id: ref.id,
      exists: this.docs.has(ref.path),
      data: () => this.docs.get(ref.path),
    };
  }

  async runTransaction(worker) {
    const writes = [];
    const transaction = {
      get: ref => (typeof ref?.get === "function" && !ref.path ? ref.get() : this.snapshot(ref)),
      set: (ref, data) => writes.push({ type: "set", ref, data }),
      create: (ref, data) => writes.push({ type: "set", ref, data }),
      delete: ref => writes.push({ type: "delete", ref }),
    };
    const result = await worker(transaction);
    writes.forEach(write => {
      if (write.type === "delete") this.docs.delete(write.ref.path);
      else this.docs.set(write.ref.path, write.data);
    });
    return result;
  }
}

const owner = { uid: "owner-1", role: "owner" };

test("legal taxonomy is readable by workspace members and lifecycle codes remain system-controlled", async () => {
  const db = new Db({
    "dlegal_governance_settings/taxonomy": {
      revision: 4,
      value: {
        documentTypes: ["Luật", "Nghị định"],
        fields: ["Quy hoạch", "Xây dựng"],
        statuses: ["custom-status"],
      },
    },
  });
  const taxonomy = await getLegalTaxonomy({ db, actor: { uid: "member-1", role: "viewer" } });
  assert.deepEqual(taxonomy, {
    revision: 4,
    documentTypes: ["Luật", "Nghị định"],
    fields: ["Quy hoạch", "Xây dựng"],
  });

  const saved = await saveGovernanceSetting({
    db,
    actor: owner,
    scope: "taxonomy",
    value: {
      documentTypes: ["Luật"],
      fields: ["Quy hoạch"],
      statuses: ["custom-status"],
    },
    expectedRevision: 4,
    reason: "Chuẩn hóa danh mục pháp lý.",
  });
  assert.deepEqual(saved.statuses, ["draft", "active", "archived"]);
});

test("department hierarchy rejects indirect cycles", async () => {
  const db = new Db({
    "dlegal_departments/dept_a": { id: "dept_a", code: "A", name: "A", parentId: "dept_b", revision: 1 },
    "dlegal_departments/dept_b": { id: "dept_b", code: "B", name: "B", parentId: "", revision: 1 },
  });
  await assert.rejects(
    saveDepartment({
      db,
      actor: owner,
      input: {
        id: "dept_b",
        code: "B",
        name: "B",
        parentId: "dept_a",
        expectedRevision: 1,
      },
    }),
    error => error.code === "invalid-argument" && /cycle/i.test(error.message),
  );
});

test("department stores distinct active manager and deputy", async () => {
  const db = new Db({
    "dlegal_workspace_members/manager-1": { status: "active" },
    "dlegal_workspace_members/deputy-1": { status: "active" },
  });
  const department = await saveDepartment({
    db,
    actor: owner,
    input: {
      id: "dept_legal",
      code: "LEGAL",
      name: "Legal Department",
      parentId: "",
      managerUid: "manager-1",
      deputyUid: "deputy-1",
      expectedRevision: 0,
    },
  });
  assert.equal(department.managerUid, "manager-1");
  assert.equal(department.deputyUid, "deputy-1");
  await assert.rejects(
    saveDepartment({
      db,
      actor: owner,
      input: {
        id: "dept_legal",
        code: "LEGAL",
        name: "Legal Department",
        parentId: "",
        managerUid: "manager-1",
        deputyUid: "manager-1",
        expectedRevision: 1,
      },
    }),
    error => error.code === "invalid-argument" && /different/i.test(error.message),
  );
});

test("project editor grant is deterministic, discoverable, and scoped", async () => {
  const db = new Db({
    [APP_STATE_PATH]: { schemaVersion: 1, revision: 2, projects: [{ id: "project-a", name: "Project A" }] },
    "dlegal_workspace_members/member-1": { status: "active" },
  });
  const grant = await saveProjectAccess({
    db,
    actor: owner,
    input: { projectId: "project-a", uid: "member-1", role: "editor", expectedRevision: 0 },
  });
  assert.equal(grant.id, projectAccessId("project-a", "member-1"));
  assert.equal(await hasProjectEditorAccess({ db, projectId: "project-a", uid: "member-1" }), true);
  assert.equal(await hasProjectEditorAccess({ db, projectId: "project-b", uid: "member-1" }), false);
  const listed = await listMyProjectAccess({ db, actor: { uid: "member-1", role: "viewer" } });
  assert.deepEqual(listed.grants.map(item => [item.projectId, item.role]), [["project-a", "editor"]]);
});

test("executive analytics identifies overdue work items by procedure", async () => {
  const db = new Db({
    [APP_STATE_PATH]: {
      schemaVersion: 1,
      revision: 1,
      projects: [{ id: "project-a", code: "PA", name: "Project A", deadlines: { 2: "2026-08-09" } }],
    },
    "dlegal_project_work_items/item-1": {
      id: "item-1",
      projectId: "project-a",
      stepId: 2,
      status: "in_progress",
      plannedDeadlineDate: "2026-08-09",
    },
  });
  const report = await getExecutiveAnalytics({ db, actor: owner, now: new Date("2026-08-12T08:00:00.000Z") });
  assert.equal(report.totals.overdueWorkItems, 1);
  assert.deepEqual(report.procedureBottlenecks.map(item => [item.projectId, item.stepId, item.overdueItems]), [
    ["project-a", 2, 1],
  ]);
});

test("executive analytics totals are not truncated by the twenty-row dashboard list", async () => {
  const projects = Array.from({ length: 25 }, (_item, index) => ({
    id: `project-${index + 1}`,
    code: `P${index + 1}`,
    name: `Project ${index + 1}`,
    deadlines: { 1: "2026-08-01" },
    progress: 20,
  }));
  const db = new Db({ [APP_STATE_PATH]: { schemaVersion: 1, revision: 1, projects } });
  const report = await getExecutiveAnalytics({ db, actor: owner, now: new Date("2026-08-12T08:00:00.000Z") });
  assert.equal(report.totals.overdueProjects, 25);
  assert.equal(report.bottlenecks.length, 20);
});

test("executive analytics excludes archived projects from deadline risk totals", async () => {
  const db = new Db({
    [APP_STATE_PATH]: {
      schemaVersion: 1,
      revision: 1,
      projects: [
        {
          id: "project-active",
          code: "ACTIVE",
          name: "Active project",
          deadlines: { 1: "2026-08-01" },
          progress: 20,
        },
        {
          id: "project-archived",
          code: "ARCHIVED",
          name: "Archived project",
          lifecycleStatus: "archived",
          archived: true,
          deadlines: { 1: "2026-08-01" },
          progress: 20,
        },
      ],
    },
    "dlegal_project_work_items/item-active": {
      id: "item-active",
      projectId: "project-active",
      stepId: 1,
      status: "in_progress",
      plannedDeadlineDate: "2026-08-01",
    },
    "dlegal_project_work_items/item-archived": {
      id: "item-archived",
      projectId: "project-archived",
      stepId: 1,
      status: "in_progress",
      plannedDeadlineDate: "2026-08-01",
    },
  });

  const report = await getExecutiveAnalytics({
    db,
    actor: owner,
    now: new Date("2026-08-12T08:00:00.000Z"),
  });

  assert.deepEqual(report.totals, {
    projects: 1,
    overdueProjects: 1,
    overdueWorkItems: 1,
    watchProjects: 0,
  });
  assert.deepEqual(report.bottlenecks.map(item => item.projectId), ["project-active"]);
  assert.deepEqual(report.procedureBottlenecks.map(item => item.projectId), ["project-active"]);
});

test("governance overview exposes safe resource metadata and allowed AI models", async () => {
  const previousModels = process.env.NVIDIA_NIM_ALLOWED_MODELS;
  process.env.NVIDIA_NIM_ALLOWED_MODELS = "meta/test-model,z-ai/glm-5.2";
  try {
    const db = new Db({
      [APP_STATE_PATH]: { schemaVersion: 1, revision: 1, projects: [] },
      "dlegal_governance_settings/roadmap": {
        revision: 1,
        value: {
          nodes: [{
            id: "cp1", code: "CP1", parentId: "", title: "Legal", description: "", legalBasis: "",
            assetIds: ["shared-template"], order: 1, active: true,
          }],
        },
      },
      "dlegal_governance_settings/ai": {
        revision: 1,
        value: { systemPrompt: "", style: "professional", model: "meta/test-model", ragResources: ["shared-rag"] },
      },
      "dlegal_shared_resources/shared-template": {
        title: "Template CP1",
        type: "Template",
        stage: "CP1",
        file: { id: "file-template", name: "cp1.docx", contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", size: 120 },
      },
      "dlegal_shared_resources/shared-rag": {
        title: "Internal policy",
        type: "Knowledge",
        file: { id: "file-rag", name: "policy.txt", contentType: "text/plain", size: 80, storagePath: "private/secret" },
      },
    });
    const overview = await getGovernanceOverview({ db, actor: owner });
    assert.deepEqual(overview.allowedAiModels, ["z-ai/glm-5.2", "meta/test-model"]);
    assert.deepEqual(overview.resources.map(resource => [resource.id, resource.file.name]), [
      ["shared-template", "cp1.docx"],
      ["shared-rag", "policy.txt"],
    ]);
    assert.equal("storagePath" in overview.resources[1].file, false);
  } finally {
    if (previousModels === undefined) delete process.env.NVIDIA_NIM_ALLOWED_MODELS;
    else process.env.NVIDIA_NIM_ALLOWED_MODELS = previousModels;
  }
});

test("AI governance rejects a model outside the environment allowlist", async () => {
  const previousModels = process.env.NVIDIA_NIM_ALLOWED_MODELS;
  delete process.env.NVIDIA_NIM_ALLOWED_MODELS;
  try {
    assert.deepEqual(allowedAiModels(), ["z-ai/glm-5.2"]);
    await assert.rejects(
      saveGovernanceSetting({
        db: new Db(),
        actor: owner,
        scope: "ai",
        value: { systemPrompt: "", style: "professional", model: "unsupported/model", ragResources: [] },
        expectedRevision: 0,
        reason: "Verify allowed model",
      }),
      error => error.code === "invalid-argument" && /not allowed/i.test(error.message),
    );
  } finally {
    if (previousModels === undefined) delete process.env.NVIDIA_NIM_ALLOWED_MODELS;
    else process.env.NVIDIA_NIM_ALLOWED_MODELS = previousModels;
  }
});

test("roadmap governance limits template assets per node", async () => {
  await assert.rejects(
    saveRoadmap({
      db: new Db(),
      actor: owner,
      nodes: [{
        id: "cp1",
        code: "CP1",
        parentId: "",
        title: "Legal documents",
        description: "",
        legalBasis: "",
        assetIds: Array.from({ length: 51 }, (_item, index) => `template-${index + 1}`),
        order: 1,
        active: true,
      }],
      expectedRevision: 0,
      reason: "Verify template asset limit",
    }),
    error => error.code === "invalid-argument" && /too many template assets/i.test(error.message),
  );
});

test("roadmap stores the full editable work-item catalog per procedure", async () => {
  const db = new Db();
  const result = await saveRoadmap({
    db,
    actor: owner,
    nodes: [{
      id: "cp1",
      code: "CP1",
      parentId: "",
      title: "Giấy tờ pháp lý của Chủ đầu tư",
      description: "",
      legalBasis: "",
      assetIds: [],
      workItems: [
        {
          id: "cp1_item_1",
          key: "preparation",
          parentId: "",
          title: "Chuẩn bị hồ sơ",
          legalBasis: "Luật đầu tư",
          assetIds: ["shared-work-item-template"],
          context: "both",
          order: 1,
          active: true,
        },
        {
          id: "cp1_item_2",
          key: "evidence",
          parentId: "cp1_item_1",
          title: "Thu thập tài liệu chứng minh",
          legalBasis: "",
          context: "kcn",
          order: 2,
          active: true,
        },
      ],
      order: 1,
      active: true,
    }],
    expectedRevision: 0,
    reason: "Lưu đầy đủ đầu việc lộ trình.",
  });
  assert.deepEqual(result.nodes[0].workItems.map(item => item.id), ["cp1_item_1", "cp1_item_2"]);
  assert.deepEqual(result.nodes[0].workItems.map(item => item.key), ["preparation", "evidence"]);
  assert.equal(result.nodes[0].workItems[1].parentId, "cp1_item_1");
  assert.equal(result.nodes[0].workItems[1].context, "kcn");
  assert.deepEqual(result.nodes[0].workItems[0].assetIds, ["shared-work-item-template"]);
});

test("project roles reuse their policy only within the granted project", async () => {
  const db = new Db({
    [APP_STATE_PATH]: { schemaVersion: 1, revision: 2, projects: [{ id: "project-a", name: "Project A" }] },
    "dlegal_workspace_members/member-1": { status: "active" },
    "dlegal_role_policies/moderator": {
      schemaVersion: 1,
      role: "moderator",
      permissions: ["workspace.access", "work_item.check_in_any", "member.manage"],
      revision: 1,
      updatedBy: "owner-1",
      reason: "Kiểm thử chặn quyền workspace qua cấp dự án.",
    },
  });
  const grant = await saveProjectAccess({
    db,
    actor: owner,
    input: { projectId: "project-a", uid: "member-1", role: "moderator", expectedRevision: 0 },
  });

  assert.equal(grant.role, "moderator");
  assert.equal(await hasProjectRolePermission({
    db, projectId: "project-a", uid: "member-1", permission: "work_item.check_in_any",
  }), true);
  assert.equal(await hasProjectRolePermission({
    db, projectId: "project-b", uid: "member-1", permission: "work_item.check_in_any",
  }), false);
  assert.equal(await hasProjectRolePermission({
    db, projectId: "project-a", uid: "member-1", permission: "member.manage",
  }), false);
  const listed = await listMyProjectAccess({ db, actor: { uid: "member-1", role: "viewer" } });
  assert.deepEqual(listed.grants[0].permissions, ["work_item.check_in_any"]);
});

test("project creators receive the roadmap work-item catalog, not investment-roadmap children", async () => {
  const db = new Db({
    "dlegal_governance_settings/roadmap": {
      revision: 7,
      value: {
        nodes: [{
          id: "cp2", code: "CP2", title: "Quy hoạch tỷ lệ 1/500", active: true,
          workItems: [{ id: "cp2_cdt_legal", key: "cdt_legal", title: "Hồ sơ pháp lý", legalBasis: "", assetIds: ["shared-work-item-template"], active: true, order: 1 }],
        }],
      },
    },
  });
  const template = await getDefaultProjectWorkflowTemplate({
    db,
    actor: { uid: "editor-1", role: "editor", permissions: ["project.create"] },
  });
  assert.equal(template.revision, 7);
  assert.deepEqual(template.nodes[0].workItems.map(item => item.key), ["cdt_legal"]);
  assert.equal("children" in template.nodes[0].workItems[0], false);
  assert.deepEqual(template.nodes[0].workItems[0].assetIds, ["shared-work-item-template"]);
  assert.equal(template.nodes[0].workItems[0].isAutoFromStep1, true, "Catalog chuẩn phải giữ cờ kế thừa khi đọc template");
  assert.equal(template.nodes[0].workItems[0].isAutoFromStep6, false);
  assert.equal(template.nodes[0].workItems[0].isConditionalPermit, false);

  const stepEightTemplate = await getDefaultProjectWorkflowTemplate({
    db: new Db({
      "dlegal_governance_settings/roadmap": {
        revision: 8,
        value: {
          nodes: [{
            id: "cp8", code: "CP8", title: "Giấy phép xây dựng/ Thông báo khởi công", active: true,
            workItems: [
              { id: "cp8_project_approval", key: "project_approval", title: "Quyết định phê duyệt dự án", active: true, order: 1 },
              { id: "cp8_permit", key: "permit_request", title: "Đơn GPXD", active: true, order: 2 },
            ],
          }],
        },
      },
    }),
    actor: { uid: "editor-1", role: "editor", permissions: ["project.create"] },
  });
  assert.equal(stepEightTemplate.nodes[0].workItems[0].isAutoFromStep6, true);
  assert.equal(stepEightTemplate.nodes[0].workItems[1].isConditionalPermit, true);
});

test("roadmap revisions can be selected and old snapshots can be deleted safely", async () => {
  const db = new Db();
  const nodes = [{
    id: "cp1", code: "CP1", parentId: "", title: "Legal documents", description: "", legalBasis: "",
    assetIds: [], order: 1, active: true,
  }];
  const first = await saveRoadmap({ db, actor: owner, nodes, expectedRevision: 0, reason: "Tạo revision lộ trình đầu tiên." });
  const second = await saveRoadmap({
    db, actor: owner,
    nodes: [{ ...nodes[0], title: "Updated legal documents" }],
    expectedRevision: first.revision,
    reason: "Cập nhật revision lộ trình thứ hai.",
  });
  const revisions = await listRoadmapRevisions({ db, actor: owner });
  assert.deepEqual(revisions.map(item => item.revision), [2, 1]);
  assert.equal(
    (await getRoadmapRevision({ db, actor: owner, revision: 1 })).nodes[0].title,
    "Giấy tờ pháp lý của Chủ đầu tư",
  );
  await assert.rejects(
    deleteRoadmapRevision({ db, actor: owner, revision: second.revision }),
    error => error.code === "failed-precondition",
  );

  db.docs.set("dlegal_schedule_templates/default", { revision: 5, roadmapRevision: first.revision });
  await assert.rejects(
    deleteRoadmapRevision({ db, actor: owner, revision: first.revision }),
    error => error.code === "failed-precondition",
  );
  db.docs.delete("dlegal_schedule_templates/default");

  db.docs.set("dlegal_schedule_templates/default/revisions/3", {
    revision: 3,
    roadmapRevision: first.revision,
  });
  await assert.rejects(
    deleteRoadmapRevision({ db, actor: owner, revision: first.revision }),
    error => error.code === "failed-precondition",
  );
  db.docs.delete("dlegal_schedule_templates/default/revisions/3");
  await deleteRoadmapRevision({ db, actor: owner, revision: first.revision });
  assert.equal(db.docs.has("dlegal_governance_settings/roadmap/revisions/1"), false);
});

test("tên tùy chỉnh của revision lộ trình được lưu, đổi và xóa độc lập với số revision", async () => {
  const db = new Db();
  const nodes = [{
    id: "cp1", code: "CP1", parentId: "", title: "Legal documents", description: "", legalBasis: "",
    assetIds: [], order: 1, active: true,
  }];
  const saved = await saveRoadmap({
    db,
    actor: owner,
    nodes,
    expectedRevision: 0,
    reason: "Tạo revision lộ trình đầu tiên.",
    revisionName: "Mẫu lộ trình 1",
  });
  assert.equal(saved.revision, 1);
  assert.equal(saved.revisionName, "Mẫu lộ trình 1");

  const renamed = await renameRoadmapRevision({
    db,
    actor: owner,
    revision: 1,
    revisionName: "Mốc pháp lý",
  });
  assert.equal(renamed.revision, 1);
  assert.equal(renamed.revisionName, "Mốc pháp lý");
  assert.equal((await getRoadmapRevision({ db, actor: owner, revision: 1 })).revisionName, "Mốc pháp lý");
  assert.equal((await listRoadmapRevisions({ db, actor: owner }))[0].revisionName, "Mốc pháp lý");

  const cleared = await renameRoadmapRevision({ db, actor: owner, revision: 1, revisionName: "" });
  assert.equal(cleared.revisionName, "");
  assert.equal(db.docs.size, 2);
});

test("schedule template managers can list roadmap revisions without roadmap edit permission", async () => {
  const db = new Db({
    "dlegal_governance_settings/roadmap/revisions/1": {
      revision: 1,
      reason: "Nguồn lộ trình đã duyệt.",
    },
  });
  const scheduleTemplateManager = {
    uid: "schedule-template-manager",
    role: "editor",
    permissions: ["schedule.template.manage"],
  };
  const revisions = await listRoadmapRevisions({ db, actor: scheduleTemplateManager });
  assert.deepEqual(revisions.map(item => item.revision), [1]);
  await assert.rejects(
    getRoadmapRevision({ db, actor: scheduleTemplateManager, revision: 1 }),
    error => error.code === "permission-denied",
  );
});
