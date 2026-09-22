"use strict";

// Danh mục khóa đầu việc có thẩm quyền phía máy chủ. Thứ tự trong từng bước
// phải giữ đồng bộ với STEP_DOCUMENTS vì dữ liệu legacy lưu trạng thái hoàn
// thành theo chỉ số của đầu việc trong project.checkedItems.
const RAW_WORK_ITEM_CATALOG = Object.freeze({
  1: Object.freeze([
    "irc",
    "erc",
    "land_contract",
  ]),
  2: Object.freeze([
    "submission",
    "drawings_1_500",
    "explanation_1_500",
    "consultation_request",
    "draft_approval",
    "consultant_decision",
    "consultation_report",
    "certificates",
    "cdt_legal",
    "gis_database",
  ]),
  3: Object.freeze([
    "infra_submission",
    "infra_drawings",
  ]),
  4: Object.freeze([
    "cdt_legal",
    "basic_design_drawings",
    "consultant_tasks",
  ]),
  5: Object.freeze([
    "power_of_attorney",
    "geology_report",
    "cdt_legal",
    "partners_legal",
    "feasibility_submission",
    "basic_design_docs",
    "basic_design_explanation",
    "feasibility_report",
    "basic_design_review_report",
    "basic_design_reviewed_drawings",
    "approval_1_500",
    "technical_infrastructure_connection_agreement",
    "bim_data",
  ]),
  6: Object.freeze([
    "project_approval",
    "construction_reviewed_drawings",
    "post_approval_design_reviewed_explanation",
    "construction_review_report",
    "post_approval_design_appraisal_notice",
    "drawing_approval",
  ]),
  7: Object.freeze([
    "fire_request",
    "land_docs",
    "feasibility_appraisal",
    "total_investment_estimate",
    "fire_design",
    "fire_related_legal_docs",
  ]),
  8: Object.freeze([
    "permit_request",
    "construction_permit_certificate",
    "cdt_legal",
    "partners_legal",
    "construction_review_report",
    "construction_design_reviewed_explanation",
    "construction_reviewed_drawings",
    "drawing_approval",
    "approval_1_500",
    "project_approval",
    "permit_technical_infrastructure_connection_agreement",
    "geology_report",
    "env_permit",
    "fire_approval",
    "start_notice",
  ]),
});

const AUTO_FROM_STEP_ONE = Object.freeze(new Set([
  "2:cdt_legal",
  "4:cdt_legal",
  "5:cdt_legal",
  "7:land_docs",
  "8:cdt_legal",
]));

const AUTO_FROM_STEP_SIX = Object.freeze(new Set([
  "8:project_approval",
]));

const CONDITIONAL_PERMIT = "8:permit_request";

const WORK_ITEM_CATALOG = Object.freeze(Object.fromEntries(
  Object.entries(RAW_WORK_ITEM_CATALOG).map(([rawStepId, itemKeys]) => {
    const stepId = Number(rawStepId);
    return [rawStepId, Object.freeze(itemKeys.map((itemKey, itemIndex) => Object.freeze({
      stepId,
      itemKey,
      itemIndex,
      isAutoFromStep1: AUTO_FROM_STEP_ONE.has(`${stepId}:${itemKey}`),
      isAutoFromStep6: AUTO_FROM_STEP_SIX.has(`${stepId}:${itemKey}`),
      isConditionalPermit: `${stepId}:${itemKey}` === CONDITIONAL_PERMIT,
    })))];
  }),
));

function getWorkItemCatalogEntry(stepId, itemKey) {
  const normalizedStepId = Number(stepId);
  if (!Number.isInteger(normalizedStepId)) return null;
  const normalizedItemKey = String(itemKey ?? "").normalize("NFC");
  const baseItemKey = normalizedItemKey.replace(/__(?:amendment)_([1-9]\d*)$/, "");
  return WORK_ITEM_CATALOG[String(normalizedStepId)]
    ?.find(item => item.itemKey === normalizedItemKey || item.itemKey === baseItemKey) || null;
}

function numberSet(value) {
  if (!Array.isArray(value)) return new Set();
  return new Set(value.map(Number).filter(Number.isInteger));
}

function legacyWorkItemStatus(project, catalogEntry) {
  if (!project || !catalogEntry) return "not_started";
  if (
    catalogEntry.isConditionalPermit &&
    String(project.appraisalType || "").trim() === "cqcm"
  ) {
    return "not_applicable";
  }

  const completedSteps = numberSet(project.completedSteps);
  if (completedSteps.has(catalogEntry.stepId)) return "completed";

  const checkedItems = numberSet(
    project.checkedItems?.[catalogEntry.stepId] ??
    project.checkedItems?.[String(catalogEntry.stepId)],
  );
  if (checkedItems.has(catalogEntry.itemIndex)) return "completed";

  const inheritedStepId = catalogEntry.isAutoFromStep1 ? 1 : catalogEntry.isAutoFromStep6 ? 6 : 0;
  if (inheritedStepId) {
    if (completedSteps.has(inheritedStepId)) return "completed";
    const stepOneChecks = numberSet(
      project.checkedItems?.[inheritedStepId] ?? project.checkedItems?.[String(inheritedStepId)],
    );
    const stepOneItems = WORK_ITEM_CATALOG[String(inheritedStepId)] || [];
    if (
      stepOneItems.length &&
      stepOneItems.every(item => stepOneChecks.has(item.itemIndex))
    ) {
      return "completed";
    }
  }

  return "not_started";
}

module.exports = {
  WORK_ITEM_CATALOG,
  getWorkItemCatalogEntry,
  legacyWorkItemStatus,
};
