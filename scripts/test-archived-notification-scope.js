"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { filterActiveProjectNotifications } = require("../assets/js/data/project-notification-scope.js");

test("archived project notifications are hidden while active notifications remain", () => {
  const projects = [
    { id: "active", code: "ACTIVE", lifecycleStatus: "active", archived: false },
    { id: "archived", code: "ARCHIVED", lifecycleStatus: "archived", archived: true },
  ];
  const notifications = [
    { id: "n-active", projectId: "active" },
    { id: "n-archived", projectId: "archived" },
    { id: "n-archived-code", projectId: "ARCHIVED" },
    { id: "n-unknown", projectId: "legacy-project" },
  ];

  assert.deepEqual(
    filterActiveProjectNotifications(notifications, projects).map(item => item.id),
    ["n-active", "n-unknown"],
  );
});

test("custom lifecycle predicate is used when filtering notifications", () => {
  const projects = [
    { id: "paused", state: "paused" },
    { id: "active", state: "active" },
  ];
  const notifications = [
    { id: "n-paused", projectId: "paused" },
    { id: "n-active", projectId: "active" },
  ];

  assert.deepEqual(
    filterActiveProjectNotifications(notifications, projects, project => project.state === "paused")
      .map(item => item.id),
    ["n-active"],
  );
});

test("tracker loads the lifecycle filter before subscribing and rendering notifications", () => {
  const root = path.join(__dirname, "..");
  const appSource = fs.readFileSync(path.join(root, "app.html"), "utf8");
  const trackerSource = fs.readFileSync(path.join(root, "assets/js/tracker.js"), "utf8");

  assert.match(appSource, /project-notification-scope\.js\?v=20260905-01/);
  assert.match(appSource, /tracker\.js\?v=20260905-01/);
  assert.match(trackerSource, /const nextNotifications = filterTrackerNotificationsForActiveProjects\(notifications\);/);
  assert.match(trackerSource, /const projectNotifications = projects\s+\.filter\(project => !isProjectArchived\(project\)\)/);
  assert.match(trackerSource, /const serverNotifications = filterTrackerNotificationsForActiveProjects\(workspaceDeadlineNotifications\)/);
});
