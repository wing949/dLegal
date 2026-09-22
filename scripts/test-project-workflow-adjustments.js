"use strict";

const assert = require("node:assert/strict");
const Requirements = require("../assets/js/data/project-requirements");
const { DLEGAL_PROJECT_WORKFLOW_STEPS: catalog } = require("../assets/js/data/project-workflow-catalog");

function item(stepId, key) {
    return catalog[String(stepId)].find(entry => entry.key === key);
}

function testPlanningRouteUsesLocationAndArea() {
    const compactIndustrial = Requirements.deriveProjectRequirements({
        landAreaHa: 8,
        location: "kcn",
        industrialPark: "KCN Hòa Khánh",
        constructionGroup: "industrial",
        hasApprovedUpperPlan: "yes"
    });
    assert.equal(compactIndustrial.planning.route, "master_plan");
    assert.equal(compactIndustrial.planning.mode, "master_plan");

    const compactOutside = Requirements.deriveProjectRequirements({
        landAreaHa: 8,
        location: "outside",
        constructionGroup: "industrial"
    });
    assert.equal(compactOutside.planning.route, "detailed_1_500");
    assert.equal(Requirements.normalizeConstructionLevel("Cấp II"), "cap-ii");
    assert.equal(Requirements.normalizeConstructionLevel("Cấp III"), "cap-iii");
    assert.equal(Requirements.isBimRequired("Cấp II"), true);
    assert.equal(Requirements.isBimRequired("Cấp III"), false);
    assert.equal(Requirements.parseAreaHa(null, "20.000 m²"), 2, "Kích thước m² kiểu Việt Nam phải đổi đúng sang ha");
    assert.equal(Requirements.parseAreaHa(null, "20.000 m² đất"), 2);
    assert.equal(Requirements.parseAreaHa(null, "8,5 ha"), 8.5);
}

function testContextualLabelsAndVisibility() {
    const exemptSmallKcn = Requirements.deriveProjectRequirements({
        landAreaHa: 8,
        location: "kcn",
        constructionGroup: "industrial",
        hasApprovedUpperPlan: "yes",
        permitAssessment: "exempt_confirmed",
        constructionLevel: "cap-iii"
    });
    const resolved = Requirements.resolveWorkflowItems(2, catalog[2], exemptSmallKcn.input);
    assert.equal(resolved.find(entry => entry.key === "submission").text, "Tờ trình chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)");
    assert.equal(resolved.find(entry => entry.key === "drawings_1_500").text, "Bản vẽ Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)");
    assert.equal(resolved.find(entry => entry.key === "explanation_1_500").text, "Thuyết minh Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)");
    assert.equal(resolved.find(entry => entry.key === "draft_approval").text, "Dự thảo Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)");
    const detailed = Requirements.deriveProjectRequirements({ landAreaHa: 12, locationType: "kcn" });
    const detailedStepTwo = Requirements.resolveWorkflowItems(2, catalog[2], detailed.input);
    assert.equal(detailedStepTwo.find(entry => entry.key === "draft_approval").text, "Dự thảo Quyết định phê duyệt đồ án QH chi tiết 1/500 (kèm Dự thảo Quy định quản lý và Tờ trình Mẫu 07)");
    const detailedStepFive = Requirements.resolveWorkflowItems(5, catalog[5], detailed.input);
    assert.equal(detailedStepFive.find(entry => entry.key === "approval_1_500").text, "Quyết định phê duyệt đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 kèm bản vẽ được duyệt");
    const needsReview = Requirements.deriveProjectRequirements({ landAreaHa: 8, locationType: "kcn", hasApprovedUpperPlan: "no" });
    assert.equal(needsReview.planning.route, "review");
    assert.match(
        Requirements.resolveWorkflowItems(2, catalog[2], needsReview.input).find(entry => entry.key === "submission").text,
        /hoặc Tổng mặt bằng 1\/500/,
        "Khi chưa đủ điều kiện không được tự gán nhãn nhánh chi tiết",
    );

    const permitItems = Requirements.resolveWorkflowItems(8, catalog[8], exemptSmallKcn.input);
    assert.equal(permitItems.some(entry => entry.key === "permit_request"), false);
    assert.equal(permitItems.some(entry => entry.key === "construction_permit_certificate"), false);
    assert.equal(permitItems.some(entry => entry.key === "start_notice"), true);
    assert.equal(permitItems.some(entry => entry.key === "geology_report"), false);
    assert.equal(permitItems.find(entry => entry.key === "start_notice").text.includes("03 ngày làm việc"), true);
    assert.equal(Requirements.resolveWorkflowItems(5, catalog[5], { ...exemptSmallKcn.input, constructionLevel: "cap-iii" }).some(entry => entry.key === "bim_data"), false);
    assert.equal(Requirements.resolveWorkflowItems(5, catalog[5], { ...exemptSmallKcn.input, constructionLevel: "cap-ii" }).some(entry => entry.key === "bim_data"), true);
    const profileOnlyProject = { workflowRequirementProfile: exemptSmallKcn };
    assert.equal(
        Requirements.resolveWorkflowItems(2, catalog[2], profileOnlyProject)
            .find(entry => entry.key === "submission").text,
        "Tờ trình chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)",
        "Dự án chỉ còn workflowRequirementProfile vẫn phải dùng đúng nhánh quy hoạch",
    );
    const authorityAppraisal = Requirements.deriveProjectRequirements({ appraisalType: "cqcm", permitAssessment: "required" });
    assert.equal(authorityAppraisal.permit.status, "exempt_confirmed");
    assert.deepEqual(authorityAppraisal.permit.hideItemKeys, ["permit_request", "construction_permit_certificate"]);

    const legacyStepOne = Requirements.resolveWorkflowItems(1, [
        { key: "irc", text: "IRC (Chấp thuận chủ trương đầu tư)" },
        { key: "erc", text: "ERC (Giấy chứng nhận đăng ký doanh nghiệp)" },
        { key: "land_contract", text: "Hợp đồng thuê đất" },
    ], { locationType: "kcn" });
    assert.equal(
        legacyStepOne.find(entry => entry.key === "irc").text,
        "IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư",
        "Snapshot cũ phải được chuẩn hóa lại nhãn IRC theo key ổn định",
    );
    assert.equal(
        legacyStepOne.find(entry => entry.key === "land_contract").text,
        "Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)",
        "Snapshot cũ phải được chuẩn hóa lại gói giấy tờ đất đai theo key ổn định",
    );
}

function testCrossStepInheritanceMetadata() {
  assert.equal(item(7, "land_docs").isAutoFromStep1, true);
  assert.equal(item(8, "project_approval").isAutoFromStep6, true);
  assert.equal(item(2, "cdt_legal").isAutoFromStep1, true);
  assert.deepEqual(catalog[7].map(entry => entry.key), [
    "fire_request",
    "land_docs",
    "feasibility_appraisal",
    "total_investment_estimate",
    "fire_design",
    "fire_related_legal_docs",
  ]);
  assert.equal(
    item(7, "feasibility_appraisal").text,
    "Hồ sơ và kết quả Thẩm định BCNCKT (nếu có)",
  );
  assert.equal(item(7, "total_investment_estimate").text, "Dự toán tổng mức đầu tư");
  assert.equal(
    item(7, "fire_design").text,
    "Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)",
  );
  assert.equal(
    item(7, "fire_related_legal_docs").text,
    "Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).",
  );
  assert.deepEqual(catalog[6].map(entry => entry.key), [
    "project_approval",
    "construction_reviewed_drawings",
    "post_approval_design_reviewed_explanation",
    "construction_review_report",
    "post_approval_design_appraisal_notice",
    "drawing_approval",
  ]);
}

testPlanningRouteUsesLocationAndArea();
testContextualLabelsAndVisibility();
testCrossStepInheritanceMetadata();
console.log("Project workflow adjustment contracts passed.");
