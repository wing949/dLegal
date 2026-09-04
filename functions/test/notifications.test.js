"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { runDeadlineNotifications } = require("../src/notifications");

class Ref {
  constructor(db, path) {
    this.db = db;
    this.path = path;
    this.id = path.split("/").at(-1);
  }

  async get() {
    return { exists: this.db.docs.has(this.path), data: () => this.db.docs.get(this.path) };
  }

  async create(data) {
    if (this.db.docs.has(this.path)) {
      const error = new Error("already exists");
      error.code = 6;
      throw error;
    }
    this.db.docs.set(this.path, data);
  }
}

class Query {
  constructor(db, collectionName, maximum = Infinity) {
    this.db = db;
    this.collectionName = collectionName;
    this.maximum = maximum;
  }

  doc(id) {
    return new Ref(this.db, `${this.collectionName}/${id}`);
  }

  limit(value) {
    return new Query(this.db, this.collectionName, value);
  }

  async get() {
    const prefix = `${this.collectionName}/`;
    const docs = [...this.db.docs.entries()]
      .filter(([path]) => path.startsWith(prefix) && path.slice(prefix.length).split("/").length === 1)
      .slice(0, this.maximum)
      .map(([path, value]) => {
        const ref = new Ref(this.db, path);
        return { id: ref.id, data: () => value };
      });
    return { docs, size: docs.length };
  }
}

class Db {
  constructor(seed = {}) {
    this.docs = new Map(Object.entries(seed));
  }

  collection(name) {
    return new Query(this, name);
  }

  doc(path) {
    return new Ref(this, path);
  }
}

test("deadline notifications are idempotent across cron runs", async () => {
  const db = new Db({
    "dlegal_project_work_items/item-1": {
      id: "item-1",
      title: "Submit legal dossier",
      projectId: "project-a",
      deadlineDate: "2026-08-15",
      status: "in_progress",
      assignees: { "member-1": "Member" },
    },
  });
  const now = new Date("2026-08-12T08:00:00.000Z");
  const emitted = [];
  const first = await runDeadlineNotifications({ db, now, onNotification: item => emitted.push(item.id) });
  assert.deepEqual({ created: first.created, skipped: first.skipped, candidates: first.candidates }, { created: 1, skipped: 0, candidates: 1 });
  assert.equal(emitted.length, 1);

  const second = await runDeadlineNotifications({ db, now, onNotification: item => emitted.push(item.id) });
  assert.deepEqual({ created: second.created, skipped: second.skipped, candidates: second.candidates }, { created: 0, skipped: 1, candidates: 1 });
  assert.equal(emitted.length, 1);
});

test("scheduled procedure deadline notifies an assignee even before an item-specific deadline is projected", async () => {
  const db = new Db({
    "dlegal/app_state": {
      projects: [{
        id: "project-scheduled",
        deadlines: { 2: "2026-08-15" },
      }],
    },
    "dlegal_project_work_items/item-scheduled": {
      id: "item-scheduled",
      title: "Quy hoạch 1/500",
      projectId: "project-scheduled",
      stepId: 2,
      status: "in_progress",
      assignees: { "member-2": "Member" },
    },
  });

  const result = await runDeadlineNotifications({ db, now: new Date("2026-08-12T08:00:00.000Z") });
  assert.deepEqual({ created: result.created, candidates: result.candidates }, { created: 1, candidates: 1 });
  const notification = [...db.docs.values()].find(item => item?.workItemId === "item-scheduled");
  assert.equal(notification?.recipientUid, "member-2");
  assert.equal(notification?.deadline, "2026-08-15");
});

test("archived project does not generate new deadline notifications", async () => {
  const db = new Db({
    "dlegal/app_state": {
      projects: [{
        id: "project-archived",
        lifecycleStatus: "archived",
        archived: true,
        deadlines: { 2: "2026-08-15" },
      }],
    },
    "dlegal_project_work_items/item-archived": {
      id: "item-archived",
      title: "Archived dossier",
      projectId: "project-archived",
      stepId: 2,
      status: "in_progress",
      assignees: { "member-archived": "Member" },
    },
  });

  const result = await runDeadlineNotifications({
    db,
    now: new Date("2026-08-12T08:00:00.000Z"),
  });

  assert.deepEqual(
    { created: result.created, candidates: result.candidates },
    { created: 0, candidates: 0 },
  );
  assert.equal(
    [...db.docs.values()].some(item => item?.workItemId === "item-archived"),
    false,
  );
});

test("overdue notifications go only to related assignees and ignore legacy manual recipients", async () => {
  const db = new Db({
    "dlegal_governance_settings/notifications": {
      value: {
        reminderDays: [7, 3, 1],
        escalationDays: 3,
        escalationRecipientUids: ["manager-1"],
        templates: [
          { key: "deadline_reminder", subject: "Reminder", body: "{{workItem}}", enabled: true },
          { key: "deadline_overdue", subject: "Overdue", body: "{{workItem}}", enabled: true },
        ],
      },
    },
    "dlegal_project_work_items/item-2": {
      id: "item-2",
      title: "Overdue dossier",
      projectId: "project-a",
      deadlineDate: "2026-08-09",
      status: "in_progress",
      assignees: { "member-1": "Member" },
    },
  });
  const result = await runDeadlineNotifications({ db, now: new Date("2026-08-12T08:00:00.000Z") });
  assert.deepEqual({ created: result.created, candidates: result.candidates }, { created: 1, candidates: 1 });
  const recipients = [...db.docs.values()]
    .filter(item => item?.workItemId === "item-2")
    .map(item => item.recipientUid)
    .sort();
  assert.deepEqual(recipients, ["member-1"]);
});

test("disabled notification templates do not fall back to enabled defaults", async () => {
  const db = new Db({
    "dlegal_governance_settings/notifications": {
      value: {
        reminderDays: [3],
        escalationDays: 3,
        escalationRecipientUids: [],
        templates: [
          { key: "deadline_reminder", subject: "Reminder", body: "{{workItem}}", enabled: false },
          { key: "deadline_overdue", subject: "Overdue", body: "{{workItem}}", enabled: true },
        ],
      },
    },
    "dlegal_project_work_items/item-disabled": {
      id: "item-disabled",
      title: "Disabled reminder",
      projectId: "project-a",
      deadlineDate: "2026-08-15",
      status: "in_progress",
      assignees: { "member-1": "Member" },
    },
  });
  const result = await runDeadlineNotifications({ db, now: new Date("2026-08-12T08:00:00.000Z") });
  assert.deepEqual({ created: result.created, candidates: result.candidates }, { created: 0, candidates: 0 });
});
