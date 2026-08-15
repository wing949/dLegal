"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Requirements = require("../../assets/js/data/project-requirements");
const {
  normalizeProjectWorkflowRequirements,
  normalizeProjects,
} = require("../src/projects");

test("tự chọn quy hoạch tổng mặt bằng khi đủ điều kiện đầu vào tham chiếu", () => {
  const result = Requirements.deriveProjectRequirements({
    landAreaHa: 8,
    constructionGroup: "industrial",
    hasApprovedUpperPlan: "yes",
    singleInvestor: "yes",
  });
  assert.equal(result.planning.route, "master_plan");
  assert.equal(result.workflowStepOverrides["2"].title, "Quy hoạch tổng mặt bằng");
  assert.equal(result.permit.includeStep, true);
  assert.equal(result.permit.status, "review_required");
});

test("giữ nhánh 1/500 khi diện tích vượt ngưỡng tham chiếu", () => {
  const result = Requirements.deriveProjectRequirements({
    landAreaHa: 12,
    constructionGroup: "industrial",
  });
  assert.equal(result.planning.route, "detailed_1_500");
  assert.equal(result.workflowStepIds.includes(8), true);
});

test("tự phân loại dùng mặc định quy hoạch phân khu và một chủ đầu tư", () => {
  const result = Requirements.deriveProjectRequirements({
    scaleDescription: "8 ha",
  });
  assert.equal(result.input.hasApprovedUpperPlan, "yes");
  assert.equal(result.input.singleInvestor, "yes");
  assert.equal(result.input.constructionGroup, "industrial");
  assert.equal(result.input.landAreaHa, 8);
  assert.equal(result.planning.route, "master_plan");
  assert.equal(result.planning.status, "derived");
});

test("chỉ bỏ bước GPXD khi người dùng xác nhận đã có căn cứ miễn", () => {
  const review = Requirements.deriveProjectRequirements({ permitAssessment: "exempt_review" });
  const confirmed = Requirements.deriveProjectRequirements({ permitAssessment: "exempt_confirmed" });
  assert.equal(review.permit.includeStep, true);
  assert.equal(confirmed.permit.includeStep, false);
  assert.equal(confirmed.workflowStepIds.includes(8), false);
});

test("backend chuẩn hóa và chặn lộ trình không khớp quyết định đầu vào", () => {
  const project = {
    id: "P1",
    name: "Nhà máy thử nghiệm",
    landAreaHa: 8,
    constructionGroup: "industrial",
    hasApprovedUpperPlan: "yes",
    singleInvestor: "yes",
    workflowStepIds: [1, 2, 3, 4, 5, 6, 7, 8],
  };
  const normalized = normalizeProjects([project]).projects[0];
  assert.equal(normalized.workflowRequirementProfile.planning.route, "master_plan");
  assert.equal(normalized.workflowStepOverrides["2"].title, "Quy hoạch tổng mặt bằng");

  assert.throws(
    () => normalizeProjects([{ ...project, workflowStepIds: [1, 3, 4, 5, 6, 7, 8] }]),
    /chưa áp dụng đủ thủ tục/
  );
  assert.doesNotThrow(() => normalizeProjectWorkflowRequirements(
    { permitAssessment: "exempt_confirmed" },
    [1, 2, 3, 4, 5, 6, 7],
    {},
  ));
});
