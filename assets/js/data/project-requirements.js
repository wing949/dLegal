(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DLegalProjectRequirements = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const POLICY_VERSION = '2026-08-14-v1';
    const DEFAULT_WORKFLOW_STEP_IDS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
    const PLANNING_ROUTES = Object.freeze({
        AUTO: 'auto',
        MASTER_PLAN: 'master_plan',
        DETAILED_1_500: 'detailed_1_500',
        REVIEW: 'review'
    });
    const PERMIT_ASSESSMENTS = Object.freeze({
        AUTO: 'auto',
        REQUIRED: 'required',
        EXEMPT_REVIEW: 'exempt_review',
        EXEMPT_CONFIRMED: 'exempt_confirmed'
    });
    const CONSTRUCTION_GROUPS = Object.freeze({
        INDUSTRIAL: 'industrial',
        HOUSING: 'housing',
        EDUCATION: 'education',
        LINEAR_INFRASTRUCTURE: 'linear_infrastructure',
        OTHER: 'other'
    });

    function text(value) {
        return String(value == null ? '' : value).trim().normalize('NFC');
    }

    function parseAreaHa(value, scaleDescription) {
        const direct = Number(value);
        if (Number.isFinite(direct) && direct > 0 && direct <= 100000) return Math.round(direct * 10000) / 10000;
        const source = text(scaleDescription).toLowerCase().replace(/,/g, '.');
        const hectare = source.match(/(\d+(?:\.\d+)?)\s*(?:ha|hecta|hectare|hecta)/i);
        if (hectare) return Number(hectare[1]);
        const squareMetre = source.match(/(\d+(?:\.\d+)?)\s*(?:m2|m²|m\^2|mét vuông)/i);
        if (squareMetre) return Math.round((Number(squareMetre[1]) / 10000) * 10000) / 10000;
        return null;
    }

    function normalizeBooleanChoice(value) {
        const normalized = text(value).toLowerCase();
        if (['yes', 'true', 'co', 'có'].includes(normalized)) return 'yes';
        if (['no', 'false', 'khong', 'không'].includes(normalized)) return 'no';
        return 'unknown';
    }

    function getThreshold(group) {
        if (group === CONSTRUCTION_GROUPS.HOUSING) return 2;
        if ([CONSTRUCTION_GROUPS.INDUSTRIAL, CONSTRUCTION_GROUPS.EDUCATION, CONSTRUCTION_GROUPS.LINEAR_INFRASTRUCTURE].includes(group)) return 10;
        return 5;
    }

    function derivePlanning(input, areaHa, group) {
        const selected = text(input.planningRoute || PLANNING_ROUTES.AUTO).toLowerCase();
        if (selected === PLANNING_ROUTES.MASTER_PLAN) {
            return {
                route: PLANNING_ROUTES.MASTER_PLAN,
                status: 'selected',
                requiresReview: true,
                title: 'Quy hoạch tổng mặt bằng',
                basis: 'Người dùng chọn nhánh quy hoạch tổng mặt bằng; cần đối chiếu quy hoạch cấp trên và điều kiện áp dụng.'
            };
        }
        if (selected === PLANNING_ROUTES.DETAILED_1_500) {
            return {
                route: PLANNING_ROUTES.DETAILED_1_500,
                status: 'selected',
                requiresReview: false,
                title: 'Quy hoạch chi tiết xây dựng 1/500',
                basis: 'Người dùng chọn nhánh quy hoạch chi tiết xây dựng 1/500.'
            };
        }

        const threshold = getThreshold(group);
        const hasUpperPlan = normalizeBooleanChoice(input.hasApprovedUpperPlan == null || text(input.hasApprovedUpperPlan) === ''
            ? 'yes'
            : input.hasApprovedUpperPlan);
        const singleInvestor = normalizeBooleanChoice(input.singleInvestor == null || text(input.singleInvestor) === ''
            ? 'yes'
            : input.singleInvestor);
        if (areaHa != null && areaHa < threshold && hasUpperPlan === 'yes' && singleInvestor === 'yes') {
            return {
                route: PLANNING_ROUTES.MASTER_PLAN,
                status: 'derived',
                requiresReview: true,
                title: 'Quy hoạch tổng mặt bằng',
                basis: `Diện tích ${areaHa} ha nhỏ hơn ngưỡng tham chiếu ${threshold} ha cho nhóm công trình đã chọn, đồng thời đã xác nhận quy hoạch cấp trên và một chủ đầu tư; cần rà soát hồ sơ địa phương.`
            };
        }
        if (areaHa != null && areaHa >= threshold) {
            return {
                route: PLANNING_ROUTES.DETAILED_1_500,
                status: 'derived',
                requiresReview: false,
                title: 'Quy hoạch chi tiết xây dựng 1/500',
                basis: `Diện tích ${areaHa} ha không nhỏ hơn ngưỡng tham chiếu ${threshold} ha; giữ nhánh quy hoạch chi tiết 1/500 để rà soát.`
            };
        }
        return {
            route: PLANNING_ROUTES.REVIEW,
            status: 'review_required',
            requiresReview: true,
            title: 'Quy hoạch dự án 1/500',
            basis: 'Chưa đủ dữ liệu diện tích hoặc điều kiện quy hoạch cấp trên để tự chọn nhánh; giữ thủ tục và yêu cầu rà soát thủ công.'
        };
    }

    function derivePermit(input) {
        const selected = text(input.permitAssessment || PERMIT_ASSESSMENTS.AUTO).toLowerCase();
        if (selected === PERMIT_ASSESSMENTS.REQUIRED) {
            return { status: 'required', requiresReview: false, includeStep: true, basis: 'Người dùng xác nhận dự án cần thực hiện thủ tục giấy phép xây dựng.' };
        }
        if (selected === PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED) {
            return { status: 'exempt_confirmed', requiresReview: true, includeStep: false, basis: 'Người dùng xác nhận đã có căn cứ miễn giấy phép xây dựng; vẫn cần kiểm tra hồ sơ và nghĩa vụ thông báo/điều kiện liên quan.' };
        }
        if (selected === PERMIT_ASSESSMENTS.EXEMPT_REVIEW) {
            return { status: 'exempt_review', requiresReview: true, includeStep: true, basis: 'Có dấu hiệu thuộc trường hợp miễn giấy phép xây dựng nhưng chưa có xác nhận đủ căn cứ; giữ bước để rà soát.' };
        }
        return { status: 'review_required', requiresReview: true, includeStep: true, basis: 'Chưa đủ dữ liệu để kết luận miễn giấy phép xây dựng; giữ thủ tục và yêu cầu rà soát căn cứ pháp lý.' };
    }

    function deriveProjectRequirements(input = {}) {
        const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
        const areaHa = parseAreaHa(source.landAreaHa, source.scaleDescription);
        const sourceGroup = text(source.constructionGroup).toLowerCase();
        const group = Object.values(CONSTRUCTION_GROUPS).includes(sourceGroup)
            ? sourceGroup
            : CONSTRUCTION_GROUPS.INDUSTRIAL;
        const hasApprovedUpperPlan = normalizeBooleanChoice(source.hasApprovedUpperPlan == null || text(source.hasApprovedUpperPlan) === ''
            ? 'yes'
            : source.hasApprovedUpperPlan);
        const singleInvestor = normalizeBooleanChoice(source.singleInvestor == null || text(source.singleInvestor) === ''
            ? 'yes'
            : source.singleInvestor);
        const planning = derivePlanning(source, areaHa, group);
        const permit = derivePermit(source);
        const workflowStepIds = DEFAULT_WORKFLOW_STEP_IDS.filter(stepId => stepId !== 8 || permit.includeStep);
        return {
            schemaVersion: 1,
            policyVersion: POLICY_VERSION,
            input: {
                landAreaHa: areaHa,
                constructionGroup: group,
                planningRoute: text(source.planningRoute || PLANNING_ROUTES.AUTO).toLowerCase() || PLANNING_ROUTES.AUTO,
                permitAssessment: text(source.permitAssessment || PERMIT_ASSESSMENTS.AUTO).toLowerCase() || PERMIT_ASSESSMENTS.AUTO,
                hasApprovedUpperPlan,
                singleInvestor
            },
            planning,
            permit,
            workflowStepIds,
            workflowStepOverrides: {
                2: { title: planning.title },
                ...(permit.includeStep ? {} : { 8: { title: 'Giấy phép xây dựng (đã xác nhận miễn - rà soát hồ sơ)' } })
            },
            decisions: [
                { code: 'planning_route', status: planning.status, value: planning.route, basis: planning.basis },
                { code: 'construction_permit', status: permit.status, value: permit.includeStep ? 'keep_step' : 'exclude_step', basis: permit.basis }
            ]
        };
    }

    return Object.freeze({
        CONSTRUCTION_GROUPS,
        DEFAULT_WORKFLOW_STEP_IDS,
        PERMIT_ASSESSMENTS,
        PLANNING_ROUTES,
        POLICY_VERSION,
        deriveProjectRequirements,
        parseAreaHa
    });
}));
