(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DLegalProjectRequirements = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const POLICY_VERSION = '2026-09-04-v2';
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
        REVIEW_REQUIRED: 'review_required',
        EXEMPT_REVIEW: 'exempt_review',
        EXEMPT_CONFIRMED: 'exempt_confirmed'
    });
    // 500 m² is the statutory size boundary commonly used for the small
    // level-IV exemption. The project form only captures a scale/land-area
    // description, so this is deliberately a conservative seed classification:
    // every other known level/size combination stays in the permit-required
    // branch, while incomplete data remains review-required.
    const SMALL_LEVEL_IV_MAX_AREA_HA = 0.05;
    const CONSTRUCTION_GROUPS = Object.freeze({
        INDUSTRIAL: 'industrial',
        HOUSING: 'housing',
        EDUCATION: 'education',
        LINEAR_INFRASTRUCTURE: 'linear_infrastructure',
        OTHER: 'other'
    });
    const LOCATION_TYPES = Object.freeze({
        INDUSTRIAL_PARK: 'kcn',
        INDUSTRIAL_CLUSTER: 'ccn',
        OUTSIDE: 'outside',
        UNKNOWN: 'unknown'
    });
    const LEGACY_WORKFLOW_ITEM_KEYS = Object.freeze({
        7: Object.freeze(['fire_request', 'land_docs', 'fire_design'])
    });

    function text(value) {
        return String(value == null ? '' : value).trim().normalize('NFC');
    }

    function mergeLegacyWorkflowItems(stepId, items, catalog) {
        const normalizedStepId = Number(stepId);
        const legacyKeys = LEGACY_WORKFLOW_ITEM_KEYS[normalizedStepId];
        if (!legacyKeys || !Array.isArray(items) || !Array.isArray(catalog?.[normalizedStepId])) return items;
        const currentKeys = items.map(item => text(item?.key));
        const isLegacySnapshot = currentKeys.length === legacyKeys.length
            && currentKeys.every((key, index) => key === legacyKeys[index]);
        if (!isLegacySnapshot) return items;
        const currentByKey = new Map(items.map(item => [text(item?.key), item]));
        return catalog[normalizedStepId].map(item => currentByKey.get(text(item?.key)) || item);
    }

    function parseLocalizedNumber(value) {
        const raw = text(value).replace(/\s+/g, '');
        if (!raw) return NaN;
        // Vietnamese-style thousands separators (20.000 / 20,000) are
        // common in the project form; do not read them as decimal 20.
        if (/^\d{1,3}(?:[.,]\d{3})+$/.test(raw)) return Number(raw.replace(/[.,]/g, ''));
        const normalized = raw.replace(',', '.');
        return Number(normalized);
    }

    function parseAreaHa(value, scaleDescription) {
        const direct = parseLocalizedNumber(value);
        if (Number.isFinite(direct) && direct > 0 && direct <= 100000) return Math.round(direct * 10000) / 10000;
        const source = text(scaleDescription).toLowerCase();
        const hectare = source.match(/([\d.,]+)\s*(?:ha|hecta|hectare|hecta)\b/i);
        if (hectare) {
            const hectares = parseLocalizedNumber(hectare[1]);
            if (Number.isFinite(hectares) && hectares > 0) return hectares;
        }
        const squareMetre = source.match(/([\d.,]+)\s*(?:m2|m²|m\^2|mét vuông)/i);
        if (squareMetre) {
            const squareMetres = parseLocalizedNumber(squareMetre[1]);
            if (Number.isFinite(squareMetres) && squareMetres > 0) {
                return Math.round((squareMetres / 10000) * 10000) / 10000;
            }
        }
        return null;
    }

    function normalizeBooleanChoice(value) {
        const normalized = text(value).toLowerCase();
        if (['yes', 'true', 'co', 'có'].includes(normalized)) return 'yes';
        if (['no', 'false', 'khong', 'không'].includes(normalized)) return 'no';
        return 'unknown';
    }

    function normalizeLocationType(value) {
        const normalized = text(value).toLowerCase();
        if (['kcn', 'industrial_park', 'industrial-park', 'khu_cong_nghiep', 'khu công nghiệp'].includes(normalized)) {
            return LOCATION_TYPES.INDUSTRIAL_PARK;
        }
        if (['ccn', 'industrial_cluster', 'industrial-cluster', 'cum_cong_nghiep', 'cụm công nghiệp'].includes(normalized)) {
            return LOCATION_TYPES.INDUSTRIAL_CLUSTER;
        }
        if (['outside', 'non-kcn', 'non_kcn', 'ngoai_kcn', 'ngoài kcn', 'ngoai'].includes(normalized)) {
            return LOCATION_TYPES.OUTSIDE;
        }
        return LOCATION_TYPES.UNKNOWN;
    }

    function deriveLocationType(input) {
        const explicit = normalizeLocationType(input?.locationType || input?.location);
        if (explicit !== LOCATION_TYPES.UNKNOWN) return explicit;
        if (text(input?.industrialZoneId)) return LOCATION_TYPES.INDUSTRIAL_PARK;
        if (text(input?.industrialPark)) return LOCATION_TYPES.INDUSTRIAL_PARK;
        return LOCATION_TYPES.OUTSIDE;
    }

    function normalizeConstructionLevel(value) {
        const normalized = text(value).toLowerCase();
        // Check multi-character Roman numerals first: "cấp II/III/IV" also
        // contains the substring "cấp I" and must not be misclassified.
        if (/^cap[-_ ]?v$/.test(normalized) || normalized === 'v' || normalized.includes('cấp v')) return 'cap-v';
        if (/^cap[-_ ]?iv$/.test(normalized) || normalized === 'iv' || normalized.includes('cấp iv')) return 'cap-iv';
        if (/^cap[-_ ]?iii$/.test(normalized) || normalized === 'iii' || normalized.includes('cấp iii')) return 'cap-iii';
        if (/^cap[-_ ]?ii$/.test(normalized) || normalized === 'ii' || normalized.includes('cấp ii')) return 'cap-ii';
        if (/^cap[-_ ]?i$/.test(normalized) || normalized === 'i' || normalized.includes('cấp i')) return 'cap-i';
        return 'unknown';
    }

    function isBimRequired(value) {
        return ['cap-i', 'cap-ii'].includes(normalizeConstructionLevel(value));
    }

    function normalizedInput(source = {}) {
        if (source?.input && typeof source.input === 'object') return source.input;
        const profile = source?.workflowRequirementProfile;
        const profileInput = profile?.input && typeof profile.input === 'object' ? profile.input : {};
        if (Object.keys(profileInput).length > 0) {
            return {
                ...profileInput,
                ...(source && typeof source === 'object' ? source : {}),
                planning: source?.planning || profile.planning,
                permit: source?.permit || profile.permit,
            };
        }
        return source && typeof source === 'object' ? source : {};
    }

    function getThreshold(group) {
        if (group === CONSTRUCTION_GROUPS.HOUSING) return 2;
        if ([CONSTRUCTION_GROUPS.INDUSTRIAL, CONSTRUCTION_GROUPS.EDUCATION, CONSTRUCTION_GROUPS.LINEAR_INFRASTRUCTURE].includes(group)) return 10;
        return 5;
    }

    function derivePlanning(input, areaHa, group, locationType) {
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

        const threshold = 10;
        const hasUpperPlan = normalizeBooleanChoice(input.hasApprovedUpperPlan == null || text(input.hasApprovedUpperPlan) === ''
            ? 'yes'
            : input.hasApprovedUpperPlan);
        const singleInvestor = normalizeBooleanChoice(input.singleInvestor == null || text(input.singleInvestor) === ''
            ? 'yes'
            : input.singleInvestor);
        if ([LOCATION_TYPES.INDUSTRIAL_PARK, LOCATION_TYPES.INDUSTRIAL_CLUSTER].includes(locationType)
            && areaHa != null && areaHa < threshold && hasUpperPlan === 'yes') {
            return {
                route: PLANNING_ROUTES.MASTER_PLAN,
                mode: PLANNING_ROUTES.MASTER_PLAN,
                status: 'derived',
                requiresReview: true,
                title: 'Quy hoạch tổng mặt bằng',
                basis: `Diện tích ${areaHa} ha nhỏ hơn 10 ha, địa điểm thuộc KCN/CCN và đã xác nhận quy hoạch cấp trên; áp dụng nhánh tổng mặt bằng rút gọn, vẫn cần rà soát hồ sơ địa phương.`
            };
        }
        if (locationType === LOCATION_TYPES.OUTSIDE || (areaHa != null && areaHa >= threshold)) {
            return {
                route: PLANNING_ROUTES.DETAILED_1_500,
                mode: PLANNING_ROUTES.DETAILED_1_500,
                status: 'derived',
                requiresReview: false,
                title: 'Quy hoạch chi tiết xây dựng 1/500',
                basis: locationType === LOCATION_TYPES.OUTSIDE
                    ? 'Địa điểm ngoài KCN/CCN; giữ nhánh quy hoạch chi tiết xây dựng 1/500 để rà soát.'
                    : `Diện tích ${areaHa} ha không nhỏ hơn 10 ha; giữ nhánh quy hoạch chi tiết xây dựng 1/500 để rà soát.`
            };
        }
        return {
            route: PLANNING_ROUTES.REVIEW,
            mode: PLANNING_ROUTES.REVIEW,
            status: 'review_required',
            requiresReview: true,
            title: 'Quy hoạch dự án 1/500',
            basis: 'Chưa đủ dữ liệu diện tích hoặc điều kiện quy hoạch cấp trên để tự chọn nhánh; giữ thủ tục và yêu cầu rà soát thủ công.'
        };
    }

    function derivePermit(input) {
        const selected = text(input.permitAssessment || PERMIT_ASSESSMENTS.AUTO).toLowerCase();
        const explicitExempt = input.isPermitExempt === true || input.is_permit_exempt === true;
        const authorityAppraisalExempt = text(input.appraisalType).toLowerCase() === 'cqcm';
        if (authorityAppraisalExempt) {
            return {
                status: 'exempt_confirmed',
                requiresReview: true,
                includeStep: true,
                hideItemKeys: ['permit_request', 'construction_permit_certificate'],
                basis: 'Cơ quan chuyên môn đã thẩm định thiết kế cơ sở; theo dõi nhánh miễn GPXD và thông báo khởi công.'
            };
        }
        if (selected === PERMIT_ASSESSMENTS.REQUIRED) {
            return { status: 'required', requiresReview: false, includeStep: true, basis: 'Người dùng xác nhận dự án cần thực hiện thủ tục giấy phép xây dựng.' };
        }
        if (selected === PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED || explicitExempt) {
            return {
                status: 'exempt_confirmed',
                requiresReview: true,
                includeStep: true,
                hideItemKeys: ['permit_request', 'construction_permit_certificate'],
                basis: 'Người dùng xác nhận đã có căn cứ miễn giấy phép xây dựng; ẩn hồ sơ GPXD nhưng vẫn theo dõi thông báo khởi công và điều kiện liên quan.'
            };
        }
        if (selected === PERMIT_ASSESSMENTS.EXEMPT_REVIEW) {
            return { status: 'exempt_review', requiresReview: true, includeStep: true, basis: 'Có dấu hiệu thuộc trường hợp miễn giấy phép xây dựng nhưng chưa có xác nhận đủ căn cứ; giữ bước để rà soát.' };
        }
        if (selected === PERMIT_ASSESSMENTS.AUTO) {
            const areaHa = parseAreaHa(input.landAreaHa, input.scaleDescription);
            const constructionLevel = normalizeConstructionLevel(input.constructionLevel);
            if (areaHa != null && constructionLevel === 'cap-iv' && areaHa <= SMALL_LEVEL_IV_MAX_AREA_HA) {
                return {
                    status: 'exempt_confirmed',
                    requiresReview: true,
                    includeStep: true,
                    hideItemKeys: ['permit_request', 'construction_permit_certificate'],
                    basis: `Tự động nhận diện công trình cấp IV có quy mô không quá 500 m² (${areaHa} ha); ẩn hồ sơ GPXD để người dùng rà soát điều kiện miễn và thông báo khởi công.`
                };
            }
            if (areaHa != null && ['cap-i', 'cap-ii', 'cap-iii', 'cap-iv', 'cap-v'].includes(constructionLevel)) {
                return {
                    status: 'required',
                    requiresReview: false,
                    includeStep: true,
                    basis: `Tự động nhận diện cấp công trình ${constructionLevel.replace('cap-', '')} với quy mô ${areaHa} ha; giữ đầy đủ thủ tục cấp GPXD.`
                };
            }
        }
        return { status: 'review_required', requiresReview: true, includeStep: true, hideItemKeys: [], basis: 'Chưa đủ dữ liệu để kết luận miễn giấy phép xây dựng; giữ thủ tục và yêu cầu rà soát căn cứ pháp lý.' };
    }

    function workflowItemText(stepId, itemKey, planningRoute) {
        if (![PLANNING_ROUTES.MASTER_PLAN, PLANNING_ROUTES.DETAILED_1_500].includes(planningRoute)) return null;
        const route = planningRoute === PLANNING_ROUTES.MASTER_PLAN ? 'master' : 'detailed';
        const labels = {
            [`2:submission:${route}`]: route === 'master'
                ? 'Tờ trình chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)'
                : 'Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết xây dựng tỷ lệ 1/500',
            [`2:drawings_1_500:${route}`]: route === 'master'
                ? 'Bản vẽ Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)'
                : 'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
            [`2:explanation_1_500:${route}`]: route === 'master'
                ? 'Thuyết minh Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)'
                : 'Thuyết minh đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
            [`2:draft_approval:${route}`]: route === 'master'
                ? 'Dự thảo Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)'
                : 'Dự thảo Quyết định phê duyệt đồ án QH chi tiết 1/500 (kèm Dự thảo Quy định quản lý và Tờ trình Mẫu 07)',
            [`5:approval_1_500:${route}`]: route === 'master'
                ? 'Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500) kèm bản vẽ được duyệt'
                : 'Quyết định phê duyệt đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 kèm bản vẽ được duyệt',
            [`8:approval_1_500:${route}`]: route === 'master'
                ? 'Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500) kèm bản vẽ được duyệt'
                : 'Quyết định phê duyệt đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 kèm bản vẽ được duyệt'
        };
        return labels[`${Number(stepId)}:${String(itemKey)}:${route}`] || null;
    }

    function resolveWorkflowItems(stepId, items, source = {}) {
        const input = normalizedInput(source);
        const areaHa = parseAreaHa(input.landAreaHa, input.scaleDescription);
        const locationType = deriveLocationType(input);
        const group = Object.values(CONSTRUCTION_GROUPS).includes(text(input.constructionGroup).toLowerCase())
            ? text(input.constructionGroup).toLowerCase()
            : CONSTRUCTION_GROUPS.INDUSTRIAL;
        const planning = input.planning?.route
            ? input.planning
            : derivePlanning(input, areaHa, group, locationType);
        let permit = input.permit?.status
            ? input.permit
            : derivePermit(input);
        if (String(input.appraisalType || '').trim().toLowerCase() === 'cqcm'
            && permit.status !== PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED) {
            permit = {
                ...permit,
                status: PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED,
                requiresReview: true,
                includeStep: true,
                hideItemKeys: ['permit_request', 'construction_permit_certificate']
            };
        }
        const level = normalizeConstructionLevel(input.constructionLevel);
        const hidden = new Set((permit.hideItemKeys || []).map(String));
        const mappedItems = (Array.isArray(items) ? items : []).map((item, sourceIndex) => {
            const key = String(item?.key || '').trim();
            const dynamicText = workflowItemText(stepId, key, planning.route);
            let textValue = dynamicText || String(item?.text || item?.title || '').trim();
            // Legacy project snapshots may still carry the former Step 1
            // labels. Resolve by stable key so existing projects receive the
            // canonical wording without requiring a destructive snapshot
            // rewrite.
            if (Number(stepId) === 1 && key === 'irc') {
                textValue = 'IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư';
            }
            if (Number(stepId) === 1 && key === 'land_contract') {
                textValue = 'Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)';
            }
            if (key === 'cdt_legal' || (Number(stepId) === 7 && key === 'land_docs')) {
                textValue = 'Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)';
            }
            if (Number(stepId) === 5 && key === 'basic_design_docs') {
                textValue = 'Bản vẽ thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)';
            }
            if (Number(stepId) === 5 && key === 'basic_design_explanation') {
                textValue = 'Thuyết minh thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)';
            }
            if (Number(stepId) === 5 && key === 'bim_data') {
                textValue = 'Dữ liệu BIM (áp dụng đối với công trình cấp II trở lên)';
            }
            if (Number(stepId) === 6 && key === 'post_approval_design_reviewed_explanation') {
                textValue = 'Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra';
            }
            if (Number(stepId) === 7 && key === 'fire_design') {
                textValue = 'Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)';
            }
            if (Number(stepId) === 7 && key === 'fire_related_legal_docs') {
                textValue = 'Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).';
            }
            if (Number(stepId) === 8 && key === 'start_notice') {
                textValue = 'Thông báo khởi công gửi cơ quan thẩm quyền (gửi trước ngày khởi công tối thiểu 03 ngày làm việc)';
            }
            if (Number(stepId) === 2 && key === 'gis_database') {
                textValue = 'Cơ sở dữ liệu GIS (tùy địa phương)';
            }
            const isHidden = hidden.has(key)
                || (Number(stepId) === 8 && key === 'geology_report')
                || (Number(stepId) === 5 && key === 'bim_data' && !isBimRequired(level));
            return { ...item, text: textValue, sourceIndex, isHiddenByRequirements: isHidden };
        });
        const requirementFiltered = mappedItems.some(item => item.isHiddenByRequirements);
        return mappedItems
            .filter(item => item.active !== false && !item.isHiddenByRequirements && item.text)
            .map(item => {
                if (requirementFiltered || !Object.prototype.hasOwnProperty.call(item, 'sourceIndex')) return item;
                const { sourceIndex, ...withoutSourceIndex } = item;
                void sourceIndex;
                return withoutSourceIndex;
            });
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
        const locationType = deriveLocationType(source);
        const constructionLevel = normalizeConstructionLevel(source.constructionLevel);
        const planning = derivePlanning(source, areaHa, group, locationType);
        const permit = derivePermit(source);
        const workflowStepIds = [...DEFAULT_WORKFLOW_STEP_IDS];
        return {
            schemaVersion: 2,
            policyVersion: POLICY_VERSION,
            input: {
                landAreaHa: areaHa,
                constructionGroup: group,
                locationType,
                industrialPark: text(source.industrialPark),
                industrialZoneId: text(source.industrialZoneId),
                constructionLevel,
                planningRoute: text(source.planningRoute || PLANNING_ROUTES.AUTO).toLowerCase() || PLANNING_ROUTES.AUTO,
                permitAssessment: permit.status === PERMIT_ASSESSMENTS.REVIEW_REQUIRED
                    ? PERMIT_ASSESSMENTS.AUTO
                    : permit.status,
                isPermitExempt: source.isPermitExempt === true || source.is_permit_exempt === true || permit.status === PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED,
                appraisalType: text(source.appraisalType),
                hasApprovedUpperPlan,
                singleInvestor
            },
            planning,
            permit,
            workflowStepIds,
            workflowStepOverrides: {
                2: { title: planning.title },
                ...(permit.status === PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED ? { 8: { title: 'Khởi công (đã xác nhận miễn GPXD)' } } : {})
            },
            workflowItemVisibility: {
                5: { hiddenKeys: isBimRequired(constructionLevel) ? [] : ['bim_data'] },
                8: { hiddenKeys: [...new Set([...(permit.hideItemKeys || []), 'geology_report'])] }
            },
            decisions: [
                { code: 'planning_route', status: planning.status, value: planning.route, basis: planning.basis },
                { code: 'construction_permit', status: permit.status, value: permit.includeStep ? 'keep_step' : 'exclude_step', basis: permit.basis },
                { code: 'planning_location', status: locationType, value: planning.route, basis: planning.basis },
                { code: 'bim', status: isBimRequired(constructionLevel) ? 'required' : 'not_applicable', value: constructionLevel, basis: 'Chỉ hiển thị BIM cho công trình cấp I/II.' }
            ]
        };
    }

    function derivePermitFields(input = {}) {
        const profile = deriveProjectRequirements(input);
        return {
            profile,
            permitAssessment: profile.input.permitAssessment,
            isPermitExempt: profile.permit.status === PERMIT_ASSESSMENTS.EXEMPT_CONFIRMED
        };
    }

    return Object.freeze({
        CONSTRUCTION_GROUPS,
        DEFAULT_WORKFLOW_STEP_IDS,
        PERMIT_ASSESSMENTS,
        PLANNING_ROUTES,
        LOCATION_TYPES,
        POLICY_VERSION,
        deriveProjectRequirements,
        derivePermitFields,
        parseAreaHa,
        parseLocalizedNumber,
        normalizeLocationType,
        deriveLocationType,
        normalizeConstructionLevel,
        isBimRequired,
        resolveWorkflowItems,
        mergeLegacyWorkflowItems
    });
}));
