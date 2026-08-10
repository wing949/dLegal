(function attachDLegalAppIntelligence(root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.dLegalAppIntelligence = Object.freeze(api);
})(typeof window !== 'undefined' ? window : globalThis, function createDLegalAppIntelligence() {
    const APP_DATA_STATUS = 'application_data';
    const MAX_PROJECTS = 120;
    const MAX_WORK_ITEMS = 800;
    const MAX_ORGANIZATIONS = 300;
    const MAX_LIST_ITEMS = 15;

    function normalizeText(value) {
        return String(value || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/[^a-z0-9\s/.-]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function cleanText(value, maximum = 500) {
        return String(value || '').normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, maximum);
    }

    function cleanInteger(value, fallback = 0, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
        const normalized = Number(value);
        if (!Number.isFinite(normalized)) return fallback;
        return Math.min(maximum, Math.max(minimum, Math.round(normalized)));
    }

    function cleanBoolean(value) {
        return value === true;
    }

    function cleanDate(value) {
        const normalized = cleanText(value, 32);
        return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : '';
    }

    function getUtf8ByteLength(value) {
        const serialized = typeof value === 'string' ? value : JSON.stringify(value);
        if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
            return Buffer.byteLength(serialized, 'utf8');
        }
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(serialized).length;
        return unescape(encodeURIComponent(serialized)).length;
    }

    function fitSnapshotToByteBudget(rawSnapshot, maximumBytes = 380 * 1024) {
        const safeMaximum = cleanInteger(maximumBytes, 380 * 1024, 64 * 1024, 480 * 1024);
        const input = rawSnapshot && typeof rawSnapshot === 'object' ? rawSnapshot : {};
        const snapshot = {
            ...input,
            projects: Array.isArray(input.projects) ? [...input.projects] : [],
            workItems: Array.isArray(input.workItems) ? [...input.workItems] : [],
            organizations: Array.isArray(input.organizations) ? [...input.organizations] : []
        };
        snapshot.projectTotalAvailable = Math.max(
            cleanInteger(snapshot.projectTotalAvailable, 0, 0),
            snapshot.projects.length
        );
        snapshot.workItemTotalAvailable = Math.max(
            cleanInteger(snapshot.workItemTotalAvailable, 0, 0),
            snapshot.workItems.length
        );
        snapshot.organizationTotalAvailable = Math.max(
            cleanInteger(snapshot.organizationTotalAvailable, 0, 0),
            snapshot.organizations.length
        );
        while (getUtf8ByteLength(snapshot) > safeMaximum) {
            if (snapshot.workItems.length > 0) {
                snapshot.workItems.splice(Math.max(0, snapshot.workItems.length - 50));
                snapshot.workItemsTruncated = true;
                continue;
            }
            if (snapshot.organizations.length > 0) {
                snapshot.organizations.splice(Math.max(0, snapshot.organizations.length - 10));
                snapshot.organizationsTruncated = true;
                continue;
            }
            if (snapshot.projects.length > 1) {
                snapshot.projects.splice(snapshot.projects.length - 1, 1);
                snapshot.projectsTruncated = true;
                continue;
            }
            if (snapshot.projects.length === 1 && Array.isArray(snapshot.projects[0]?.steps) && snapshot.projects[0].steps.length) {
                snapshot.projects[0] = {
                    ...snapshot.projects[0],
                    steps: snapshot.projects[0].steps.slice(0, Math.max(0, snapshot.projects[0].steps.length - 1))
                };
                snapshot.projectsTruncated = true;
                continue;
            }
            if (snapshot.projects.length === 1) {
                snapshot.projects = [];
                snapshot.projectsTruncated = true;
                continue;
            }
            break;
        }
        if (getUtf8ByteLength(snapshot) > safeMaximum) {
            return {
                schemaVersion: 1,
                syncState: ['ready', 'loading', 'error', 'legacy'].includes(snapshot.syncState)
                    ? snapshot.syncState
                    : 'ready',
                generatedAt: cleanText(snapshot.generatedAt, 64),
                projectRevision: cleanInteger(snapshot.projectRevision, 0, 0),
                activeProjectId: cleanText(snapshot.activeProjectId, 120),
                userDisplayName: cleanText(snapshot.userDisplayName, 240),
                projectTotalAvailable: snapshot.projectTotalAvailable,
                workItemTotalAvailable: snapshot.workItemTotalAvailable,
                organizationTotalAvailable: snapshot.organizationTotalAvailable,
                projectsTruncated: snapshot.projectTotalAvailable > 0,
                workItemsTruncated: snapshot.workItemTotalAvailable > 0,
                organizationsTruncated: snapshot.organizationTotalAvailable > 0,
                projects: [],
                workItems: [],
                organizations: []
            };
        }
        return snapshot;
    }

    function formatDate(value) {
        const match = cleanDate(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return match ? `${match[3]}/${match[2]}/${match[1]}` : 'Chưa đặt';
    }

    function getRequestedStepId(value) {
        const match = normalizeText(value).match(/\b(?:buoc|thu tuc)\s*(?:so|thu)?\s*(\d{1,3})\b/);
        return cleanInteger(match?.[1], 0, 0, 100);
    }

    function statusLabel(status) {
        const labels = {
            overdue: 'Quá hạn',
            warning: 'Sắp đến hạn',
            'on-track': 'Đúng tiến độ',
            completed: 'Hoàn thành',
            in_progress: 'Đang thực hiện',
            awaiting_result: 'Chờ kết quả',
            revision_required: 'Cần chỉnh sửa',
            not_started: 'Chưa bắt đầu',
            not_applicable: 'Không áp dụng'
        };
        return labels[status] || cleanText(status, 80) || 'Chưa xác định';
    }

    function hasAny(value, patterns) {
        return patterns.some(pattern => pattern.test(value));
    }

    function classifyQuestion(question) {
        const query = normalizeText(question);
        if (!query) return '';

        const hasProjectReference = /(?:^|[^a-z0-9])(?=[a-z0-9_/-]*[a-z])(?=[a-z0-9_/-]*\d)[a-z]{1,8}[-_/]?\d{1,6}(?:$|[^a-z0-9])/.test(query);
        const legalSignals = /\b(luat|nghi dinh|thong tu|quy chuan|tieu chuan|dieu \d+|khoan \d+|can cu|quy dinh phap luat|tham quyen|dieu kien phap ly)\b/.test(query);
        const templateSignals = /\b(mau|bieu mau|to trinh|van ban de nghi|phu luc)\b/.test(query);
        const appEntitySignals = /\b(du an|tien do|deadline|han|buoc|thu tuc|dau viec|nhiem vu|phu trach|check in|checkin|revision|cong viec cua toi|ho so dang)\b/.test(query);
        const organizationSignals = /\b(doi tac|to chuc|danh ba|nha thau|co quan chinh quyen|tu van tham tra|tu van thiet ke|tu van moi truong|tu van irc|tu van erc|don vi tu van irc|don vi tu van erc|ho so nang luc)\b/.test(query);
        const organizationDirectorySignals = /\b(danh sach|dang co|trong he thong|dang lam|hop tac|du an nao|o dau|o [a-z]|dia chi|thong tin|lien he|nguoi lien he|email|dien thoai|sdt|tep|file|dinh kem|danh ba)\b/.test(query);
        const namedOrganizationOperationalSignal = /\b(cong ty|doanh nghiep|co quan|don vi)\b.*\b(dang lam|hop tac|tham gia|du an nao|dia chi|thong tin|lien he|email|dien thoai|sdt|tep|file|dinh kem|ho so nang luc)\b/.test(query)
            || /\b(email|dien thoai|sdt|lien he|dia chi|tep|file|dinh kem|ho so nang luc)\b.*\b(cong ty|doanh nghiep|co quan|don vi)\b/.test(query);
        const namedOrganizationContactSignal = /\b(email|dien thoai|sdt|lien he)\b(?:\s+cua)?\s+(?!toi\b)[a-z0-9][a-z0-9 .&/-]{1,100}$/.test(query);
        const namedCapabilityProfileLookupSignal = /\bho so nang luc(?:\s+cua)?\s+(?!cua\b|tu van\b|to chuc\b|doanh nghiep\b|nha thau\b|doi tac\b|cong ty\b|co quan\b|don vi\b)[a-z0-9][a-z0-9 .&/-]{1,100}\b/.test(query);
        const namedOrganizationStoredLookupSignal = /\b(email|dien thoai|sdt|lien he|dia chi|tep|file|dinh kem|portfolio)\b(?:\s+portfolio)?(?:\s+cua)?\s+(?!toi\b|du an\b)[a-z0-9][a-z0-9 .&/-]{1,100}$/.test(query)
            || namedCapabilityProfileLookupSignal
            || /\bso\s+[a-z0-9][a-z0-9 .&/-]{1,100}\s+(?:nam\s+)?o dau\b/.test(query);
        const organizationStoredFieldSignal = /\b(email|dien thoai|sdt|lien he|dia chi|tep|file|dinh kem|portfolio)\b/.test(query)
            || namedCapabilityProfileLookupSignal
            || /\b(?:nam\s+)?o dau\b/.test(query);
        const organizationComplianceSignals = /\b(co can|can co|phai co|du dieu kien|co du nang luc|du nang luc|chung chi|giay phep|tham quyen|yeu cau|theo luat|theo phap luat)\b/.test(query)
            || /\bho so nang luc\b.*\b(can|gom)\b.*\b(gi|nhung gi)\b/.test(query);
        const legalAdviceSignals = /\b(quy hoach gi|loai quy hoach nao|co phai|co can|can xin|xin giay phep|theo luat|phap luat quy dinh|thu tuc phap ly|tham quyen nao)\b/.test(query)
            || /\b(ho so|thanh phan)\b.*\b(gom gi|can gi|nhung gi)\b/.test(query)
            || /\b(can|phai co|yeu cau)\b.*\b(chung chi|dieu kien|giay phep|nang luc)\b/.test(query)
            || /\b(chung chi|dieu kien)\b.*\b(gi|nao|phap ly|khoi cong)\b/.test(query)
            || /\b(co du dieu kien|du dieu kien|co du nang luc|du nang luc)\b/.test(query)
            || /\b(co quan nao|don vi nao)\b.*\b(phe duyet|tham dinh|chap thuan|giai quyet)\b/.test(query)
            || /\b(thoi han|thoi gian)\b.*\b(giai quyet|xu ly|cap phep|tham dinh|phe duyet)\b/.test(query)
            || /\b(het han|con han)\b.*\b(giay phep|chung chi|quyet dinh|van ban)\b/.test(query)
            || /\b(giay phep|chung chi|quyet dinh|van ban)\b.*\b(hieu luc|het han|con han|bao lau)\b/.test(query);
        const normativeLegalSignals = /\b(thuoc doi tuong|duoc mien|bat buoc|co bat buoc|can co quan (?:nha nuoc|chuyen mon) phe duyet)\b/.test(query)
            || (
                /\b(?:phai|can) (?:lam|lap|thuc hien|tham duyet)\b/.test(query)
                && /\b(pccc|quy hoach|moi truong|danh gia tac dong moi truong|dtm|giay phep|tham dinh)\b/.test(query)
            );
        const operationalDocumentSignals = /\b(to trinh|van ban|ban ve|quyet dinh|bao cao|thuyet minh|cong van|ho so|irc|erc)\b/.test(query)
            && /\b(qua han|tre|cham|deadline|sap den han|sap het han|gan den han|chua giao|chua phan cong|chua gan|phan cong|phu trach|ai dang lam|do ai thuc hien|giao cho ai|cho ket qua|cho phan hoi|doi ket qua|ket qua cuoi|ket qua cuoi cung|ket qua phe duyet|can sua|can chinh sua|chinh lai|phai sua|sua doi|check[- ]?in|revision|phien ban|ban r|chua nop|hoan thanh|hoan tat|da xong|dang lam|dang thuc hien|chua bat dau|trang thai|comment|ghi chu|van ban den|van ban di|dau vao|dau ra|da co|chua co)\b/.test(query);
        const earlyStepAggregateSignal = hasProjectReference
            && /\b(bao nhieu|co may|may)\b.*\b(dau viec|ho so|nhiem vu)\b/.test(query)
            && (getRequestedStepId(query) > 0
                || /\b(buoc\s+[a-z]|thu tuc\s+[a-z]|giay to phap ly|quy hoach|dau noi|moi truong|bcnckt|pccc|thiet ke sau phe duyet|giay phep xay dung|thong bao khoi cong)\b/.test(query));
        const constructionReadinessSignal = (
            /\b(du dieu kien|san sang)\b.*\bkhoi cong\b/.test(query)
            || /\bkhoi cong\b.*\b(du dieu kien|san sang)\b/.test(query)
        );
        const explicitLegalReadinessSignal = /\b(theo luat|theo phap luat|quy dinh phap luat|ve mat phap ly|can cu phap ly|dieu kien phap ly|duoc phep)\b/.test(query);
        const constructionPermissionSignal = (
            /\b(co the|duoc phep)\b.*\b(khoi cong|thi cong xay dung)\b/.test(query)
            || /\b(khoi cong|thi cong xay dung)\b.*\b(co the|duoc phep)\b/.test(query)
        );
        const constructionLegalQuestionSignal = (
            /\b(khoi cong|thi cong xay dung)\b.*\b(hop phap|theo quy dinh|hien hanh|ho so phap ly)\b/.test(query)
            || /\b(hop phap|theo quy dinh|hien hanh|ho so phap ly)\b.*\b(khoi cong|thi cong xay dung)\b/.test(query)
        );
        const operationalReadinessQualifier = /\b(theo tien do|ve tien do|theo du lieu|tren dlegal|trang thai dlegal|buoc khoi cong|lo trinh dlegal)\b/.test(query);
        const broadLegalReadinessQualifier = /\b(theo quy dinh|quy dinh hien hanh|hien hanh|hop phap|ho so phap ly|phap ly hien co|can cu hien hanh)\b/.test(query);

        // Câu hỏi này cần dữ liệu tiến độ của chính dự án trước khi có thể
        // chuyển sang tư vấn pháp lý. Trả lời trạng thái vận hành ngay, đồng
        // thời nói rõ đây không phải kết luận thay thế việc kiểm tra pháp luật.
        if (
            constructionReadinessSignal
            && (hasProjectReference || /\bdu an\b/.test(query))
            && !legalSignals
            && !explicitLegalReadinessSignal
            && !broadLegalReadinessQualifier
            && !normativeLegalSignals
        ) {
            if (operationalReadinessQualifier) {
                return hasProjectReference ? 'project_readiness' : 'projects_readiness';
            }
            return hasProjectReference ? 'project_readiness_hybrid' : 'projects_readiness_hybrid';
        }
        if (constructionPermissionSignal || constructionLegalQuestionSignal) return '';

        const asksProjectsByStepStatus = !hasProjectReference
            && !legalSignals
            && !legalAdviceSignals
            && !normativeLegalSignals
            && /\b(du an nao|cac du an|danh sach du an)\b/.test(query)
            && (
                getRequestedStepId(query) > 0
                || /\b(?:buoc|thu tuc)\s+[a-z]/.test(query)
                || /\b(giay to phap ly|buoc phap ly|quy hoach|dau noi|moi truong|bcnckt|pccc|thiet ke sau phe duyet|giay phep xay dung|thong bao khoi cong)\b/.test(query)
            )
            && /\b(hoan thanh|hoan tat|da xong|dang thuc hien|dang lam|dang tien hanh|chua bat dau|chua khoi dong|qua han|tre han|qua deadline|trang thai)\b/.test(query);
        if (asksProjectsByStepStatus) return 'projects_step_status';

        if (earlyStepAggregateSignal && !legalSignals && !legalAdviceSignals && !normativeLegalSignals) {
            return 'project_detail';
        }

        // Các câu hỏi tổng hợp cấp dự án phải được ưu tiên trước từ “hồ sơ”.
        // Nếu không, “dự án chưa có hồ sơ” sẽ bị hiểu nhầm thành danh sách đầu việc.
        if (
            /\bdu an\b/.test(query)
            && !hasProjectReference
            && !/\b(cua toi|toi co|toi tham gia|toi phu trach)\b/.test(query)
            && !legalSignals
            && !legalAdviceSignals
            && !normativeLegalSignals
        ) {
            if (/\b(sap den han|sap het han|gan den han|den han trong|canh bao han)\b/.test(query)) return 'projects_due_soon';
            if (/\b(chua khoi dong|chua bat dau|chua co ho so)\b/.test(query)) return 'projects_unstarted';
            if (/\b(hoan thanh|hoan tat|da xong)\b/.test(query)) return 'projects_completed';
        }

        // Biểu mẫu và tư vấn pháp lý phải tiếp tục đi qua catalog/RAG, không được
        // hiểu nhầm thành câu hỏi về trạng thái dữ liệu vận hành.
        if (operationalDocumentSignals && !legalSignals) {
            const isNamedWorkItemListQuestion = /^(?:co )?(?:to trinh|van ban|ban ve|bao cao|quyet dinh|thuyet minh|cong van|ho so|irc|erc)\s+nao\b/.test(query)
                || /^(?:nhung|cac)\s+(?:to trinh|van ban|ban ve|bao cao|quyet dinh|thuyet minh|cong van|ho so|irc|erc)\b/.test(query);
            if (
                /\b(ket qua cuoi|ket qua cuoi cung|ket qua phe duyet|quyet dinh phe duyet|dau ra)\b/.test(query)
                && /\b(da co|chua co|co chua|ket qua|dau ra)\b/.test(query)
            ) return 'work_items_results';
            if (
                !isNamedWorkItemListQuestion
                && /\b(check[- ]?in|revision|phien ban|ban r|can sua|can chinh sua|chinh lai|phai sua|sua doi|phan cong|phu trach|ai dang lam|ai phu trach|do ai thuc hien|giao cho ai|hoan thanh|hoan tat|da xong|qua han|tre|deadline|trang thai)\b/.test(query)
            ) return 'work_items_status';
            if (/\b(qua han|tre|cham|qua deadline)\b/.test(query)) return 'work_items_overdue';
            if (/\b(sap den han|gan den han|den han trong)\b/.test(query)) return 'work_items_due_soon';
            if (/\b(chua giao|chua duoc giao|chua phan cong|chua duoc phan cong|chua gan|thieu nguoi phu trach|khong co nguoi phu trach)\b/.test(query)) return 'work_items_unassigned';
            if (/\b(cho ket qua|dang cho ket qua|cho phan hoi|dang cho phan hoi|doi ket qua|dang doi ket qua)\b/.test(query)) return 'work_items_awaiting_result';
            if (/\b(can sua|can chinh sua|chinh lai|sua doi|revision required|yeu cau sua)\b/.test(query)) return 'work_items_revision_required';
            if (/\b(chua check[- ]?in|chua nop|chua co revision|chua co phien ban)\b/.test(query)) return 'work_items_not_checked_in';
            if (/\b(da check[- ]?in|check[- ]?in|phien ban|revision)\b/.test(query)) return 'work_items_checked_in';
            if (/\b(ket qua cuoi|ket qua cuoi cung|ket qua phe duyet|dau ra)\b/.test(query)) return 'work_items_results';
            if (/\b(van ban den|van ban di|van ban den\/di|dau vao)\b/.test(query)) return 'work_items_correspondence';
            if (/\b(hoan thanh|hoan tat|da xong|co ket qua)\b/.test(query)) return 'work_items_completed';
            if (/\b(dang lam|dang thuc hien)\b/.test(query)) return 'work_items_in_progress';
            if (/\b(chua bat dau|chua lam)\b/.test(query)) return 'work_items_not_started';
            if (/\b(khong ap dung|mien ap dung)\b/.test(query)) return 'work_items_not_applicable';
            if (/\b(lien ket tu buoc|dong bo tu buoc|tu dong lien ket)\b/.test(query)) return 'work_items_linked';
            if (/\b(comment|ghi chu)\b/.test(query)) return 'work_items_comments';
            return 'work_items';
        }

        if (templateSignals || legalSignals || normativeLegalSignals) return '';
        if (
            (organizationSignals || namedOrganizationOperationalSignal || namedOrganizationContactSignal || namedOrganizationStoredLookupSignal)
            && organizationComplianceSignals
            && !organizationStoredFieldSignal
        ) return '';
        if (
            (organizationSignals || namedOrganizationOperationalSignal || namedOrganizationContactSignal || namedOrganizationStoredLookupSignal)
            && (
                !legalAdviceSignals
                || organizationStoredFieldSignal
                || (namedOrganizationOperationalSignal && !organizationComplianceSignals)
                || namedOrganizationContactSignal
                || namedOrganizationStoredLookupSignal
            )
        ) return 'organizations';
        if (legalAdviceSignals) return '';

        const hasStepReference = getRequestedStepId(query) > 0;
        const hasNamedStepReference = /\b(?:buoc|thu tuc)\s+[a-z]/.test(query);
        const hasStepTopicReference = /\b(giay to phap ly|buoc phap ly|quy hoach|dau noi|moi truong|bcnckt|pccc|thiet ke sau phe duyet|giay phep xay dung|thong bao khoi cong)\b/.test(query);
        const asksStepAggregate = /\b(bao nhieu|co may|may)\b.*\b(dau viec|ho so|nhiem vu)\b/.test(query);
        const asksStepMetric = asksStepAggregate
            || /\b(tien do|trang thai|hoan thanh|hoan tat|da xong|ngay bat dau|khoi dong|deadline|ngay ket thuc|thoi luong|bao nhieu ngay|trong may ngay|bao lau|dai bao lau|co ai duoc giao|da giao)\b/.test(query);
        const asksStepWorkItems = /\b(ai phu trach|nguoi phu trach|phan cong|danh sach dau viec|dau viec nao|ho so nao|nhiem vu nao)\b/.test(query)
            || (/\b(dau viec|ho so|nhiem vu)\b/.test(query) && !asksStepAggregate);
        if (
            (hasStepReference || ((hasNamedStepReference || hasStepTopicReference) && asksStepMetric))
            && (hasProjectReference || /\bdu an(?: nay| hien tai| dang mo| dang xem|\s+[a-z0-9])/.test(query))
            && !asksStepWorkItems
        ) {
            return 'project_detail';
        }

        if (/\b(toi dang tham gia du an (?:nao|gi)|du an (?:nao|gi) toi dang tham gia|du an cua toi|du an toi tham gia|toi phu trach du an (?:nao|gi)|toi co du an (?:nao|gi))\b/.test(query)
            || /\bdu an\b.*\b(toi phu trach|toi tham gia|cua toi)\b/.test(query)
            || /\btoi\b.*\b(phu trach|tham gia)\b.*\bdu an\b/.test(query)) {
            if (/\b(qua han|bi tre|dang tre|tre han|cham tien do|qua deadline)\b/.test(query)) return 'my_projects_overdue';
            if (/\b(sap den han|sap het han|gan den han|den han trong|trong vong \d+ ngay)\b/.test(query)) return 'my_projects_due_soon';
            if (/\b(hoan thanh|hoan tat|da xong)\b/.test(query)) return 'my_projects_completed';
            return 'my_projects';
        }

        if (/\b(tong so|bao nhieu|co may)\b.*\b(buoc|thu tuc)\b.*\b(hoan thanh|da xong)\b/.test(query)) {
            return 'completed_steps_count';
        }
        if (!hasProjectReference
            && /\b(tong so|bao nhieu|co may)\b.*\b(thu tuc|ho so|dau viec)\b/.test(query)
            && !/\b(qua han|tre|sap den han|gan den han|chua giao|chua phan cong|chua gan|cho ket qua|can sua|sua doi|check[- ]?in|hoan thanh|da xong|chua xong|dang mo|dang lam|dang thuc hien|chua bat dau|comment|ghi chu)\b/.test(query)) {
            return 'procedures_count';
        }

        if (!/\bcho toi\b/.test(query) && /\btoi\b.*\b(cho ket qua|cho phan hoi|doi ket qua|can sua|can chinh sua|chinh lai|phai sua|sua doi|chua check[- ]?in|chua nop|da check[- ]?in|hoan thanh|hoan tat|da xong|qua han|tre)\b/.test(query)) {
            if (/\b(qua han|tre|cham|qua deadline)\b/.test(query)) return 'my_work_overdue';
            if (/\b(can sua|can chinh sua|chinh lai|phai sua|sua doi|yeu cau sua)\b/.test(query)) return 'my_work_revision_required';
            if (/\b(cho ket qua|dang cho ket qua|cho phan hoi|dang cho phan hoi|doi ket qua|dang doi ket qua)\b/.test(query)) return 'my_work_awaiting_result';
            if (/\b(chua check[- ]?in|chua nop|chua co revision|chua co phien ban)\b/.test(query)) return 'my_work_not_checked_in';
            if (/\b(da check[- ]?in)\b/.test(query)) return 'my_work_checked_in';
            if (/\b(hoan thanh|hoan tat|da xong|co ket qua)\b/.test(query)) return 'my_work_completed';
        }

        if (/\b(cong viec|nhiem vu|dau viec|viec)\b.*\b(cua toi|toi duoc giao|toi phu trach)\b/.test(query)
            || /\b(?:cong )?viec toi\b/.test(query)
            || /\b(cua toi|toi duoc giao|toi phu trach)\b.*\b(cong viec|nhiem vu|dau viec)\b/.test(query)
            || /\btoi co\b.*\b(cong viec|nhiem vu|dau viec)\b/.test(query)) {
            if (/\b(qua han|tre|cham|qua deadline)\b/.test(query)) return 'my_work_overdue';
            if (/\b(sap den han|sap het han|gan den han|den han trong|phai lam trong|trong \d{1,3} ngay)\b/.test(query)) return 'my_work_due_soon';
            if (/\b(can sua|can chinh sua|chinh lai|phai sua|sua doi|yeu cau sua)\b/.test(query)) return 'my_work_revision_required';
            if (/\b(cho ket qua|dang cho ket qua|cho phan hoi|dang cho phan hoi|doi ket qua|dang doi ket qua)\b/.test(query)) return 'my_work_awaiting_result';
            if (/\b(chua check[- ]?in|chua nop|chua co revision|chua co phien ban)\b/.test(query)) return 'my_work_not_checked_in';
            if (/\b(da check[- ]?in)\b/.test(query)) return 'my_work_checked_in';
            if (/\b(hoan thanh|hoan tat|da xong|co ket qua)\b/.test(query)) return 'my_work_completed';
            if (/\b(chua bat dau|chua lam)\b/.test(query)) return 'my_work_not_started';
            if (/\b(dang mo|chua xong|can lam|dang lam)\b/.test(query)) return 'my_work_open';
            return 'my_work';
        }

        if (/\b(du an nao|tham gia du an nao|du an)\b.*\b(do|cua)\b.+\b(phu trach|tham gia)\b/.test(query)
            || /\b(phu trach|tham gia)\b.*\bdu an nao\b/.test(query)
            || /\bdu an nao\b.+\btham gia\b/.test(query)
            || /^du an cua (?!toi\b)(?:[a-z]{2,}\s+){1,6}[a-z]{2,}$/.test(query)
            || /\bdu an\s+(?!nao\b)(?:(?:[a-z]{2,})\s+){2,6}(?:dang )?phu trach\b/.test(query)
            || /^(?!toi\b)(?:[a-z]{2,}\s+){2,6}(?:dang )?(?:phu trach|tham gia)\s+du an\s+(?:gi|nao)\b/.test(query)
            || /^(?!toi\b)(?:[a-z]{2,}\s+){2,6}(?:co mat trong|thuoc)\s+du an\s+(?:gi|nao)\b/.test(query)) {
            return 'projects_by_assignee';
        }

        if (
            !/\b(can sua|can chinh sua|chinh lai|phai sua|sua doi|yeu cau sua|cho ket qua|cho phan hoi|chua nop|chua check[- ]?in|hoan thanh|hoan tat|da xong)\b/.test(query)
            &&
            (
                (
                    /\b(cong viec cua|dau viec cua|nhiem vu cua|phu trach gi|dang phu trach gi|dang phu trach dau viec)\b/.test(query)
                    && !/\b(cua toi|toi phu trach)\b/.test(query)
                )
                || /^(?:[a-z]{2,}\s+){2,6}dang lam gi\b/.test(query)
                || /^(?:cong viec|dau viec|nhiem vu)\s+(?!cua toi\b)(?:[a-z]{2,}\s+){2,6}(?:la gi|gi)?$/.test(query)
                || /^(?!toi\b|du an\b|dau viec\b|nhiem vu\b|ho so\b|cac\b|nhung\b|co\b)(?:[a-z]{2,}\s+){2,6}(?:dang )?(?:lam|phu trach)(?:\s+(?:dau viec|cong viec|nhiem vu))?(?:\s+gi)?$/.test(query)
            )
        ) {
            return 'work_items';
        }

        if (/\b(dau viec|nhiem vu|ho so)\b/.test(query)) {
            if (/\b(qua han|tre|cham|qua deadline)\b/.test(query)) return 'work_items_overdue';
            if (/\b(sap den han|sap het han|gan den han|den han trong)\b/.test(query)) return 'work_items_due_soon';
            if (/\b(chua giao|chua duoc giao|chua phan cong|chua duoc phan cong|chua gan|thieu nguoi phu trach|khong co nguoi phu trach)\b/.test(query)) return 'work_items_unassigned';
            if (/\b(cho ket qua|dang cho ket qua|cho phan hoi|dang cho phan hoi|doi ket qua|dang doi ket qua)\b/.test(query)) return 'work_items_awaiting_result';
            if (/\b(can sua|can chinh sua|chinh lai|sua doi|revision required|yeu cau sua)\b/.test(query)) return 'work_items_revision_required';
            if (/\b(chua check[- ]?in|chua nop|chua co revision|chua co phien ban)\b/.test(query)) return 'work_items_not_checked_in';
            if (/\b(da check[- ]?in|check[- ]?in|phien ban|revision)\b/.test(query)) return 'work_items_checked_in';
            if (/\b(ket qua cuoi|ket qua cuoi cung|ket qua phe duyet|dau ra)\b/.test(query)) return 'work_items_results';
            if (/\b(van ban den|van ban di|van ban den\/di|dau vao)\b/.test(query)) return 'work_items_correspondence';
            if (/\b(hoan thanh|hoan tat|da xong|co ket qua)\b/.test(query)) return 'work_items_completed';
            if (/\b(chua xong|dang mo|can lam)\b/.test(query)) return 'work_items_open';
            if (/\b(dang lam|dang thuc hien)\b/.test(query)) return 'work_items_in_progress';
            if (/\b(chua bat dau|chua lam)\b/.test(query)) return 'work_items_not_started';
            if (/\b(khong ap dung|mien ap dung)\b/.test(query)) return 'work_items_not_applicable';
            if (/\b(lien ket tu buoc|dong bo tu buoc|tu dong lien ket)\b/.test(query)) return 'work_items_linked';
            if (/\b(comment|ghi chu)\b/.test(query)) return 'work_items_comments';
            return 'work_items';
        }

        if (hasProjectReference && /\b(ai phu trach|nguoi phu trach|phan cong)\b/.test(query)) return 'work_items';

        if (/\bdu an\b/.test(query) || hasProjectReference) {
            if (hasStepReference) return 'project_detail';
            if (hasProjectReference && /\bbuoc\s*\d{1,3}\b/.test(query)) return 'project_detail';
            if (/\b(diem nghen|can xu ly|can uu tien|co van de)\b/.test(query)) return 'projects_bottlenecks';
            if (/\b(qua han|bi tre|dang tre|tre han|cham tien do|qua deadline)\b/.test(query)) return 'projects_overdue';
            if (/\b(sap den han|sap het han|gan den han|den han trong|canh bao han)\b/.test(query)) return 'projects_due_soon';
            if (/\b(thieu nguoi phu trach|chua phan cong|thieu phan cong)\b/.test(query)) return 'projects_assignment_gap';
            if (/\b(tien do duoi|tien do thap|duoi 25)\b/.test(query)) return 'projects_low_progress';
            if (/\b(chua khoi dong|chua bat dau|chua co ho so)\b/.test(query)) return 'projects_unstarted';
            if (/\b(hoan thanh|hoan tat|da xong)\b/.test(query)) return 'projects_completed';
            if (/\b(dung tien do|dung han|on track)\b/.test(query)) return 'projects_on_track';
            if (!hasProjectReference && /\b(bao nhieu|tong so|co may)\b/.test(query) && !/\bbuoc|thu tuc\b/.test(query)) return 'projects_count';
            if (!hasProjectReference && /\b(tong quan|tinh hinh|danh muc|danh sach|cac du an)\b/.test(query)) return 'projects_summary';
            if (hasProjectReference || /\b(chu dau tu|quy mo|nhom du an|cap cong trinh|khu cong nghiep|kcn|ccn|tinh|dia diem|o dau|buoc nao|bao nhieu buoc|co may buoc|giai doan|deadline|han|tien do|trang thai|cac buoc|lo trinh)\b/.test(query)) {
                return 'project_detail';
            }
            if (/\b(tong quan|tinh hinh|danh sach|cac du an|du an nao)\b/.test(query)) return 'projects_summary';
        }

        if (!legalSignals && !templateSignals && appEntitySignals) return 'application_summary';
        return '';
    }

    function normalizeStep(step) {
        if (!step || typeof step !== 'object') return null;
        const id = cleanInteger(step.id, 0, 1, 100);
        if (!id) return null;
        return {
            id,
            title: cleanText(step.title, 240),
            status: cleanText(step.status, 60),
            progress: cleanInteger(step.progress, 0, 0, 100),
            startDate: cleanDate(step.startDate),
            deadline: cleanDate(step.deadline),
            duration: cleanInteger(step.duration, 0, 0, 5000),
            daysToDeadline: Number.isFinite(Number(step.daysToDeadline))
                ? cleanInteger(step.daysToDeadline, 0, -5000, 5000)
                : null,
            done: cleanInteger(step.done, 0, 0, 5000),
            total: cleanInteger(step.total, 0, 0, 5000),
            assigned: cleanInteger(step.assigned, 0, 0, 5000)
        };
    }

    function normalizeProject(project) {
        if (!project || typeof project !== 'object') return null;
        const id = cleanText(project.id || project.code, 120);
        if (!id) return null;
        return {
            id,
            code: cleanText(project.code || project.id, 60),
            name: cleanText(project.name, 500),
            province: cleanText(project.province, 160),
            investor: cleanText(project.investor, 300),
            scale: cleanText(project.scale, 240),
            projectGroup: cleanText(project.projectGroup, 120),
            constructionLevel: cleanText(project.constructionLevel, 120),
            industrialPark: cleanText(project.industrialPark, 240),
            status: ['overdue', 'warning', 'on-track', 'completed'].includes(project.status)
                ? project.status
                : 'on-track',
            progress: cleanInteger(project.progress, 0, 0, 100),
            activeStepId: cleanInteger(project.activeStepId, 0, 0, 100),
            activeStepTitle: cleanText(project.activeStepTitle, 240),
            activeDeadline: cleanDate(project.activeDeadline),
            daysToDeadline: Number.isFinite(Number(project.daysToDeadline))
                ? cleanInteger(project.daysToDeadline, 0, -5000, 5000)
                : null,
            assignmentGap: cleanBoolean(project.assignmentGap),
            lowProgress: cleanBoolean(project.lowProgress),
            unstarted: cleanBoolean(project.unstarted),
            enabledStepCount: cleanInteger(project.enabledStepCount, 0, 0, 100),
            completedStepCount: cleanInteger(project.completedStepCount, 0, 0, 100),
            procedureTotal: cleanInteger(project.procedureTotal, 0, 0, 10000),
            procedureDone: cleanInteger(project.procedureDone, 0, 0, 10000),
            steps: (Array.isArray(project.steps) ? project.steps : []).map(normalizeStep).filter(Boolean).slice(0, 100)
        };
    }

    function normalizeWorkItem(item) {
        if (!item || typeof item !== 'object') return null;
        const title = cleanText(item.title, 500);
        const projectId = cleanText(item.projectId || item.projectCode, 120);
        if (!title || !projectId) return null;
        const hasCheckedIn = cleanBoolean(item.hasCheckedIn);
        const revisionLabel = cleanText(item.revisionLabel || item.currentRevisionLabel, 80);
        const explicitRevisionCount = cleanInteger(item.revisionCount ?? item.checkInCount, 0, 0, 10000);
        const inferredRevisionCount = hasCheckedIn
            ? cleanInteger(normalizeText(revisionLabel).match(/\br\s*(\d{1,5})\b/)?.[1], 1, 1, 10000)
            : 0;
        return {
            projectId,
            projectCode: cleanText(item.projectCode || item.projectId, 60),
            projectName: cleanText(item.projectName, 500),
            stepId: cleanInteger(item.stepId, 0, 0, 100),
            stepTitle: cleanText(item.stepTitle, 240),
            itemIndex: cleanInteger(item.itemIndex, 0, 0, 5000),
            title,
            status: cleanText(item.status, 60),
            statusLabel: cleanText(item.statusLabel, 120),
            assigneeName: cleanText(item.assigneeName, 240),
            assigneeNames: item?.assignees && typeof item.assignees === 'object' && !Array.isArray(item.assignees)
                ? Object.values(item.assignees).map(value => cleanText(value, 120)).filter(Boolean).slice(0, 20)
                : Array.isArray(item.assigneeNames)
                    ? item.assigneeNames.map(value => cleanText(value, 120)).filter(Boolean).slice(0, 20)
                    : [],
            deadline: cleanDate(item.deadline),
            daysToDeadline: Number.isFinite(Number(item.daysToDeadline))
                ? cleanInteger(item.daysToDeadline, 0, -5000, 5000)
                : null,
            overdue: cleanBoolean(item.overdue),
            completed: cleanBoolean(item.completed),
            hasCheckedIn,
            hasFinalResult: cleanBoolean(item.hasFinalResult),
            finalResultSubject: cleanText(item.finalResultSubject, 300),
            isMine: cleanBoolean(item.isMine),
            revisionLabel,
            revisionCount: explicitRevisionCount || inferredRevisionCount,
            linkedFromStepId: cleanInteger(item.linkedFromStepId, 0, 0, 100),
            commentText: cleanText(item.commentText, 500),
            commentDone: cleanBoolean(item.commentDone)
        };
    }

    function normalizeOrganizationContact(contact) {
        if (!contact || typeof contact !== 'object') return null;
        const name = cleanText(contact.name, 240);
        const email = cleanText(contact.email, 240);
        const phone = cleanText(contact.phone, 80);
        if (!name && !email && !phone) return null;
        return {
            name,
            title: cleanText(contact.title, 160),
            email,
            phone,
            isPrimary: cleanBoolean(contact.isPrimary)
        };
    }

    function normalizeOrganization(organization) {
        if (!organization || typeof organization !== 'object') return null;
        const id = cleanText(organization.id, 120);
        const name = cleanText(organization.name, 500);
        if (!id || !name) return null;
        return {
            id,
            name,
            type: cleanText(organization.type, 160),
            province: cleanText(organization.province, 160),
            address: cleanText(organization.address, 500),
            certificateCode: cleanText(organization.certificateCode, 240),
            capabilityProfile: cleanText(organization.capabilityProfile, 1200),
            notes: cleanText(organization.notes, 800),
            attachmentCount: cleanInteger(organization.attachmentCount, 0, 0, 1000),
            attachmentNames: (Array.isArray(organization.attachmentNames) ? organization.attachmentNames : [])
                .map(value => cleanText(value, 240))
                .filter(Boolean)
                .slice(0, 20),
            contacts: (Array.isArray(organization.contacts) ? organization.contacts : [])
                .map(normalizeOrganizationContact)
                .filter(Boolean)
                .slice(0, 10),
            projectIds: (Array.isArray(organization.projectIds) ? organization.projectIds : [])
                .map(value => cleanText(value, 120))
                .filter(Boolean)
                .slice(0, 120)
        };
    }

    function normalizeSnapshot(snapshot) {
        const input = snapshot && typeof snapshot === 'object' ? snapshot : {};
        const projects = (Array.isArray(input.projects) ? input.projects : [])
            .map(normalizeProject)
            .filter(Boolean)
            .slice(0, MAX_PROJECTS);
        const projectIds = new Set(projects.map(project => project.id));
        const projectMap = new Map(projects.flatMap(project => [[project.id, project], [project.code, project]]));
        const workItems = (Array.isArray(input.workItems) ? input.workItems : [])
            .map(normalizeWorkItem)
            .filter(item => item && (projectIds.has(item.projectId) || projects.some(project => project.code === item.projectCode)))
            .map(item => {
                const project = projectMap.get(item.projectId) || projectMap.get(item.projectCode);
                const step = project?.steps.find(candidate => candidate.id === item.stepId);
                return {
                    ...item,
                    projectName: item.projectName || project?.name || '',
                    stepTitle: item.stepTitle || step?.title || '',
                    statusLabel: item.statusLabel || statusLabel(item.status)
                };
            })
            .slice(0, MAX_WORK_ITEMS);
        const explicitMyWork = Array.isArray(input.myWork)
            ? input.myWork.map(normalizeWorkItem).filter(Boolean).slice(0, MAX_WORK_ITEMS)
            : [];
        const myWork = explicitMyWork.length
            ? explicitMyWork
            : workItems.filter(item => item.isMine);
        const organizations = (Array.isArray(input.organizations) ? input.organizations : [])
            .map(normalizeOrganization)
            .filter(Boolean)
            .slice(0, MAX_ORGANIZATIONS);

        return {
            schemaVersion: 1,
            syncState: ['ready', 'loading', 'error', 'legacy'].includes(input.syncState)
                ? input.syncState
                : 'ready',
            generatedAt: cleanText(input.generatedAt, 64),
            projectRevision: cleanInteger(input.projectRevision, 0, 0),
            activeProjectId: cleanText(input.activeProjectId, 120),
            userDisplayName: cleanText(input.userDisplayName, 240),
            projectTotalAvailable: cleanInteger(input.projectTotalAvailable, projects.length, 0),
            workItemTotalAvailable: cleanInteger(input.workItemTotalAvailable, workItems.length, 0),
            organizationTotalAvailable: cleanInteger(input.organizationTotalAvailable, organizations.length, 0),
            projectsTruncated: cleanBoolean(input.projectsTruncated),
            workItemsTruncated: cleanBoolean(input.workItemsTruncated),
            organizationsTruncated: cleanBoolean(input.organizationsTruncated),
            projects,
            workItems,
            myWork,
            organizations
        };
    }

    function projectSearchText(project) {
        return normalizeText([
            project.id,
            project.code,
            project.name,
            project.province,
            project.investor,
            project.industrialPark
        ].join(' '));
    }

    function getReferencedProjects(question, snapshot) {
        const query = normalizeText(question);
        const exactCodeMatches = snapshot.projects.filter(project => {
            const code = normalizeText(project.code || project.id);
            return code && new RegExp(`(?:^|[^a-z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`).test(query);
        });
        if (exactCodeMatches.length) return exactCodeMatches;

        const provinceMatches = snapshot.projects.filter(project => {
            const province = normalizeText(project.province);
            return province.length >= 2 && query.includes(province);
        });
        if (provinceMatches.length) return provinceMatches;

        const projectQueryStopWords = new Set([
            'du', 'an', 'nao', 'cua', 'cho', 'biet', 'khong', 'phai',
            'tien', 'trang', 'thai', 'deadline', 'hien', 'tai', 'dang', 'xem',
            'thong', 'tin', 'chi', 'tiet', 'buoc', 'tong', 'quan', 'dung', 'tre',
            'cham', 'qua', 'han', 'sap', 'gan', 'den', 'thieu', 'nguoi', 'phu',
            'trach', 'hoan', 'thanh', 'thap', 'duoi', 'khoi', 'dong', 'bat', 'dau'
        ]);
        const queryTokens = query.split(' ')
            .filter(token => token.length >= 4 && !projectQueryStopWords.has(token));
        const ranked = snapshot.projects.map(project => {
            const searchable = projectSearchText(project);
            const searchableTokens = new Set(searchable.split(' ').filter(Boolean));
            const matchedTokens = queryTokens.filter(token => searchableTokens.has(token));
            return { project, score: matchedTokens.length, matchedTokens };
        }).filter(item => item.score > 0).sort((left, right) => right.score - left.score);
        const strongMatches = ranked.filter(item => item.score >= 2);
        if (strongMatches.length) {
            const bestScore = strongMatches[0].score;
            return strongMatches
                .filter(item => item.score === bestScore)
                .slice(0, 3)
                .map(item => item.project);
        }
        if (ranked.length === 1 && ranked[0].matchedTokens.some(token => token.length >= 4)) {
            return [ranked[0].project];
        }

        const mayUseActiveProject = /\b(du an nay|du an hien tai|du an dang mo|du an dang xem)\b/.test(query);
        const active = mayUseActiveProject
            ? snapshot.projects.find(project => project.id === snapshot.activeProjectId)
            : null;
        return active ? [active] : [];
    }

    function deadlineCopy(days) {
        if (!Number.isFinite(days)) return '';
        if (days < 0) return `trễ ${Math.abs(days)} ngày`;
        if (days === 0) return 'đến hạn hôm nay';
        return `còn ${days} ngày`;
    }

    function getRequestedDayWindow(question, fallback = 7) {
        const query = normalizeText(question);
        const match = query.match(/\b(?:trong|trong vong|toi|sap toi)\s*(\d{1,3})\s*ngay\b/)
            || query.match(/\b(\d{1,3})\s*ngay\s*(?:toi|sap toi)\b/);
        return match ? cleanInteger(match[1], fallback, 1, 365) : fallback;
    }

    function projectLine(project) {
        const deadline = project.activeDeadline ? `deadline ${formatDate(project.activeDeadline)}` : 'chưa đặt deadline';
        const step = project.activeStepTitle
            ? `Bước ${project.activeStepId || '?'}: ${project.activeStepTitle}`
            : 'chưa xác định bước hiện tại';
        const timing = deadlineCopy(project.daysToDeadline);
        return `- ${project.code || project.id} — ${project.name || 'Chưa đặt tên'}: ${step}; ${deadline}${timing ? ` (${timing})` : ''}; tiến độ ${project.progress}%.`;
    }

    function workItemLine(item) {
        const deadline = item.deadline ? `deadline ${formatDate(item.deadline)}` : 'chưa đặt deadline';
        const timing = deadlineCopy(item.daysToDeadline);
        const assignee = item.assigneeName || 'chưa phân công';
        const revision = item.revisionLabel
            ? `; ${item.revisionLabel}${!item.hasCheckedIn && !/\bdu kien\b/.test(normalizeText(item.revisionLabel)) ? ' dự kiến' : ''}`
            : '';
        return `- ${item.projectCode || item.projectId} · Bước ${item.stepId || '?'} · ${item.title}: ${item.statusLabel || statusLabel(item.status)}; ${assignee}; ${deadline}${timing ? ` (${timing})` : ''}${revision}.`;
    }

    function listWithRemainder(items, formatter, emptyCopy) {
        if (!items.length) return emptyCopy;
        const visible = items.slice(0, MAX_LIST_ITEMS);
        const remainder = items.length - visible.length;
        return visible.map(formatter).join('\n') + (remainder > 0 ? `\n- Còn ${remainder} mục khác; hãy lọc theo mã dự án để xem gọn hơn.` : '');
    }

    function workItemAssigneeNames(item) {
        const source = item?.assignees && typeof item.assignees === 'object' && !Array.isArray(item.assignees)
            ? Object.values(item.assignees)
            : Array.isArray(item?.assigneeNames) && item.assigneeNames.length
                ? item.assigneeNames
                : [item?.assigneeName];
        return source.map(value => cleanText(value, 120)).filter(Boolean);
    }

    function workItemHasAssigneeName(item, name) {
        return workItemAssigneeNames(item).includes(name);
    }

    function getRequestedAssigneeName(question, workItems) {
        const query = normalizeText(question);
        const names = [...new Set((Array.isArray(workItems) ? workItems : [])
            .flatMap(workItemAssigneeNames)
            .filter(Boolean))];
        const exact = names.filter(name => query.includes(normalizeText(name)));
        if (exact.length === 1) return exact[0];
        if (exact.length > 1) {
            return exact.sort((left, right) => normalizeText(right).length - normalizeText(left).length)[0];
        }

        const personStopWords = new Set([
            'ai', 'cua', 'do', 'dang', 'dau', 'viec', 'nhiem', 'vu', 'cong',
            'phu', 'trach', 'tham', 'gia', 'gi', 'nao', 'nhung', 'du', 'an',
            'cho', 'toi', 'trong', 'he', 'thong', 'la'
        ]);
        const queryTokens = query.split(' ').filter(token => token.length >= 2 && !personStopWords.has(token));
        const ranked = names.map(name => {
            const normalizedName = normalizeText(name);
            const nameTokens = normalizedName.split(' ').filter(token => token.length >= 2);
            const matched = nameTokens.filter(token => queryTokens.includes(token));
            return {
                name,
                score: matched.length,
                tokenCount: nameTokens.length,
                longestMatchedToken: Math.max(0, ...matched.map(token => token.length))
            };
        }).filter(entry => entry.score > 0)
            .sort((left, right) => right.score - left.score || right.tokenCount - left.tokenCount);
        if (!ranked.length) return '';
        const bestScore = ranked[0].score;
        const best = ranked.filter(entry => entry.score === bestScore);
        if (
            ranked[0].score < Math.min(2, ranked[0].tokenCount)
            && !(best.length === 1 && ranked[0].longestMatchedToken >= 4)
        ) return '';
        return best.length === 1 ? best[0].name : '';
    }

    const STEP_QUERY_STOP_WORDS = new Set([
        'buoc', 'thu', 'tuc', 'du', 'an', 'nao', 'cac', 'danh', 'sach',
        'co', 'may', 'bao', 'nhieu', 'ho', 'so', 'dau', 'viec', 'nhiem',
        'vu', 'cua', 'dang', 'la', 'gi', 'trang', 'thai', 'tien', 'do',
        'deadline', 'han', 'da', 'hoan', 'thanh', 'tat', 'xong', 'thuc',
        'hien', 'lam', 'tien', 'hanh', 'chua', 'bat', 'khoi', 'qua',
        'tren', 'dlegal'
    ]);

    function findRequestedProjectStep(project, normalizedQuery) {
        const queryTokens = normalizedQuery.split(' ')
            .filter(token => token.length >= 2 && !STEP_QUERY_STOP_WORDS.has(token) && !/\d/.test(token));
        if (!queryTokens.length) return null;

        const rankedSteps = project.steps.map(step => {
            const searchable = normalizeText(step.title);
            return {
                step,
                score: queryTokens.filter(token => searchable.includes(token)).length
            };
        }).filter(entry => entry.score > 0)
            .sort((left, right) => right.score - left.score);
        if (!rankedSteps.length) return null;
        if (rankedSteps.length > 1 && rankedSteps[0].score === rankedSteps[1].score) return null;
        return rankedSteps[0].step;
    }

    function answerProjectsByStepStatus(question, snapshot) {
        const query = normalizeText(question);
        const requestedStepId = getRequestedStepId(query);
        const matched = snapshot.projects.map(project => ({
            project,
            step: requestedStepId
                ? project.steps.find(candidate => candidate.id === requestedStepId)
                : findRequestedProjectStep(project, query)
        })).filter(entry => entry.step);
        const asksCompleted = /\b(hoan thanh|hoan tat|da xong)\b/.test(query);
        const asksInProgress = /\b(dang thuc hien|dang lam|dang tien hanh)\b/.test(query);
        const asksNotStarted = /\b(chua bat dau|chua khoi dong)\b/.test(query);
        const asksOverdue = /\b(qua han|tre han|qua deadline)\b/.test(query);
        const filtered = matched.filter(({ step }) => {
            const completed = step.status === 'completed'
                || step.progress >= 100
                || (step.total > 0 && step.done >= step.total);
            if (asksCompleted) return completed;
            if (asksInProgress) return step.status === 'in_progress' && !completed;
            if (asksNotStarted) return step.status === 'not_started' && !completed;
            if (asksOverdue) return step.status === 'overdue' || (Number.isFinite(step.daysToDeadline) && step.daysToDeadline < 0 && !completed);
            return true;
        });
        const requestedStepTitle = matched[0]?.step?.title || (requestedStepId ? `Bước ${requestedStepId}` : 'bước được hỏi');
        const requestedStatus = asksCompleted
            ? 'đã hoàn thành'
            : asksInProgress
                ? 'đang thực hiện'
                : asksNotStarted
                    ? 'chưa bắt đầu'
                    : asksOverdue
                        ? 'đang quá hạn'
                        : 'có dữ liệu';
        const details = listWithRemainder(filtered, ({ project, step }) => (
            `${projectLine(project)} ${step.title}: ${statusLabel(step.status)}, tiến độ ${step.progress}%, hoàn thành ${step.done}/${step.total} đầu việc.`
        ), 'Không có dự án nào phù hợp với điều kiện này.');
        const truncationWarning = snapshot.projectsTruncated
            ? `\n\nLưu ý: Đã tải ${snapshot.projects.length}/${snapshot.projectTotalAvailable || snapshot.projects.length} dự án; kết quả có thể chưa đầy đủ.`
            : '';
        return `Có ${filtered.length} dự án ${requestedStatus} bước “${requestedStepTitle}”.\n\n${details}${truncationWarning}`;
    }

    function answerProjectCollection(intent, question, snapshot) {
        const referenced = getReferencedProjects(question, snapshot);
        const query = normalizeText(question);
        const explicitlyFiltersLocation = /\bdu an\b.*\b(?:o|tai|thuoc)\s+[a-z]/.test(query);
        let filtered = referenced.length
            ? referenced
            : explicitlyFiltersLocation
                ? []
                : snapshot.projects;
        let heading = '';
        if (intent.startsWith('my_projects')) {
            const assignedProjectIds = new Set(snapshot.myWork.flatMap(item => [item.projectId, item.projectCode]).filter(Boolean));
            filtered = snapshot.projects.filter(project => assignedProjectIds.has(project.id) || assignedProjectIds.has(project.code));
            if (intent === 'my_projects_overdue') {
                filtered = filtered.filter(project => project.status === 'overdue');
                heading = `Bạn có ${filtered.length} dự án đang quá hạn.`;
            } else if (intent === 'my_projects_due_soon') {
                const dayWindow = getRequestedDayWindow(question);
                filtered = filtered.filter(project => (
                    Number.isFinite(project.daysToDeadline)
                    && project.daysToDeadline >= 0
                    && project.daysToDeadline <= dayWindow
                    && project.progress < 100
                ));
                heading = `Bạn có ${filtered.length} dự án sắp đến hạn trong ${dayWindow} ngày.`;
            } else if (intent === 'my_projects_completed') {
                filtered = filtered.filter(project => project.status === 'completed' || project.progress >= 100);
                heading = `Bạn đang tham gia ${filtered.length} dự án đã hoàn thành.`;
            } else {
                heading = `Bạn đang tham gia ${filtered.length} dự án qua ${snapshot.myWork.length} đầu việc được giao.`;
            }
        } else if (intent === 'projects_by_assignee') {
            const requestedAssignee = getRequestedAssigneeName(question, snapshot.workItems);
            if (!requestedAssignee) {
                return 'Tôi chưa xác định được người phụ trách cần tra cứu. Hãy nhập đầy đủ họ và tên.';
            }
            const projectIds = new Set(snapshot.workItems
                .filter(item => workItemHasAssigneeName(item, requestedAssignee))
                .flatMap(item => [item.projectId, item.projectCode])
                .filter(Boolean));
            filtered = snapshot.projects.filter(project => projectIds.has(project.id) || projectIds.has(project.code));
            heading = `${requestedAssignee} đang tham gia ${filtered.length} dự án qua ${snapshot.workItems.filter(item => workItemHasAssigneeName(item, requestedAssignee)).length} đầu việc được giao.`;
        } else if (intent === 'completed_steps_count') {
            const completedStepTotal = filtered.reduce((sum, project) => sum + project.completedStepCount, 0);
            const enabledStepTotal = filtered.reduce((sum, project) => sum + project.enabledStepCount, 0);
            return `Hệ thống hiện có ${completedStepTotal} bước thủ tục đã hoàn thành trên tổng ${enabledStepTotal} bước đang áp dụng trong ${filtered.length} dự án.`;
        } else if (intent === 'procedures_count') {
            const procedureTotal = filtered.reduce((sum, project) => sum + project.procedureTotal, 0);
            const enabledStepTotal = filtered.reduce((sum, project) => sum + project.enabledStepCount, 0);
            return `Hệ thống hiện theo dõi ${procedureTotal} đầu việc/hồ sơ trong ${enabledStepTotal} bước thủ tục của ${filtered.length} dự án.`;
        } else if (intent === 'projects_bottlenecks') {
            filtered = filtered.filter(project => (
                project.status === 'overdue'
                || project.assignmentGap
                || project.lowProgress
                || project.unstarted
            ));
            heading = `Hiện có ${filtered.length} dự án có điểm cần ưu tiên xử lý.`;
            const details = listWithRemainder(filtered, project => {
                const reasons = [];
                if (project.status === 'overdue') reasons.push('trễ deadline bước hiện hành');
                if (project.assignmentGap) reasons.push('còn đầu việc chưa phân công');
                if (project.lowProgress) reasons.push('tiến độ dưới 25%');
                if (project.unstarted) reasons.push('chưa khởi động hồ sơ');
                return `${projectLine(project)} Điểm cần xử lý: ${reasons.join('; ')}.`;
            }, 'Không có dự án nào đang phát sinh điểm nghẽn theo dữ liệu hiện tại.');
            return `${heading}\n\n${details}`;
        } else if (intent === 'projects_overdue') {
            filtered = filtered.filter(project => project.status === 'overdue');
            heading = `Hiện có ${filtered.length} dự án đang bị trễ theo deadline của bước hiện hành.`;
        } else if (intent === 'projects_due_soon') {
            const dayWindow = getRequestedDayWindow(question);
            filtered = filtered.filter(project => (
                Number.isFinite(project.daysToDeadline)
                && project.daysToDeadline >= 0
                && project.daysToDeadline <= dayWindow
                && project.progress < 100
            ));
            heading = `Hiện có ${filtered.length} dự án sắp đến hạn trong ${dayWindow} ngày.`;
        } else if (intent === 'projects_assignment_gap') {
            filtered = filtered.filter(project => project.assignmentGap);
            heading = `Hiện có ${filtered.length} dự án còn đầu việc chưa có người phụ trách.`;
        } else if (intent === 'projects_low_progress') {
            filtered = filtered.filter(project => project.lowProgress);
            heading = `Hiện có ${filtered.length} dự án có tiến độ dưới 25%.`;
        } else if (intent === 'projects_unstarted') {
            filtered = filtered.filter(project => project.unstarted);
            heading = `Hiện có ${filtered.length} dự án chưa khởi động hồ sơ.`;
        } else if (intent === 'projects_completed') {
            filtered = filtered.filter(project => project.status === 'completed' || project.progress >= 100);
            heading = `Hiện có ${filtered.length} dự án đã hoàn thành toàn bộ lộ trình áp dụng.`;
        } else if (intent === 'projects_on_track') {
            filtered = filtered.filter(project => project.status === 'on-track');
            heading = `Hiện có ${filtered.length} dự án đang đúng tiến độ.`;
        } else if (intent === 'projects_count') {
            return `Hệ thống hiện có ${filtered.length} dự án đang được theo dõi.`;
        } else {
            const counts = {
                overdue: filtered.filter(project => project.status === 'overdue').length,
                warning: filtered.filter(project => project.status === 'warning').length,
                onTrack: filtered.filter(project => project.status === 'on-track' || project.status === 'completed').length
            };
            heading = `Hệ thống đang theo dõi ${filtered.length} dự án: ${counts.overdue} dự án trễ hạn, ${counts.warning} dự án sắp đến hạn và ${counts.onTrack} dự án còn lại đúng tiến độ hoặc đã hoàn thành.`;
        }
        const details = listWithRemainder(filtered, projectLine, 'Không có dự án phù hợp với điều kiện này.');
        const truncationWarning = snapshot.projectsTruncated
            ? `\n\nLưu ý: Đã tải ${snapshot.projects.length}/${snapshot.projectTotalAvailable || snapshot.projects.length} dự án; hãy hỏi theo mã, tên hoặc tỉnh/thành để thu hẹp.`
            : '';
        return `${heading}\n\n${details}${truncationWarning}`;
    }

    function answerProjectDetail(question, snapshot) {
        const query = normalizeText(question);
        const matches = getReferencedProjects(question, snapshot);
        if (!matches.length) {
            return 'Tôi chưa xác định được dự án cần xem. Hãy nhập mã dự án, ví dụ D2503.';
        }

        return matches.map(project => {
            const requestedStepId = getRequestedStepId(query);
            let step = requestedStepId
                ? project.steps.find(candidate => candidate.id === requestedStepId)
                : /\b(?:buoc phap ly|thu tuc phap ly|giay to phap ly|quy hoach|dau noi|moi truong|bcnckt|pccc|thiet ke sau phe duyet|giay phep xay dung|thong bao khoi cong)\b/.test(query)
                    ? findRequestedProjectStep(project, query)
                    : null;
            if (requestedStepId || step) {
                if (!step) {
                    return `${project.code}: Bước ${requestedStepId} không nằm trong lộ trình đang áp dụng của dự án.`;
                }
                if (/\b(ngay bat dau|bat dau khi nao|bat dau ngay nao|ngay khoi dong|khoi dong khi nao|khoi dong ngay nao|khoi dau)\b/.test(query)) {
                    return `${project.code} · Bước ${step.id} — ${step.title}: ngày bắt đầu ${formatDate(step.startDate)}.`;
                }
                if (/\b(thoi luong|so ngay|bao nhieu ngay|trong may ngay|mat bao nhieu ngay|bao lau|dai bao lau)\b/.test(query)) {
                    return step.duration > 0
                        ? `${project.code} · Bước ${step.id} — ${step.title}: thời lượng ${step.duration} ngày làm việc; từ ${formatDate(step.startDate)} đến ${formatDate(step.deadline)}.`
                        : `${project.code} · Bước ${step.id} — ${step.title}: thời lượng chưa được cập nhật.`;
                }
                if (/\b(bao nhieu|co may|may)\b.*\b(dau viec|ho so|nhiem vu)\b/.test(query)) {
                    return `${project.code} · Bước ${step.id} — ${step.title}: có ${step.total} đầu việc áp dụng; đã hoàn thành ${step.done}/${step.total} đầu việc; đã giao ${step.assigned}/${step.total}.`;
                }
                if (/\b(co ai duoc giao|da giao|phan cong|nguoi phu trach)\b/.test(query)) {
                    return `${project.code} · Bước ${step.id} — ${step.title}: đã giao ${step.assigned}/${step.total} đầu việc.`;
                }
                if (/\b(deadline|han|ngay ket thuc|ket thuc)\b/.test(query)) {
                    return `${project.code} · Bước ${step.id} — ${step.title}: deadline ${formatDate(step.deadline)}${Number.isFinite(step.daysToDeadline) ? ` (${deadlineCopy(step.daysToDeadline)})` : ''}.`;
                }
                if (/\b(hoan thanh|da xong|trang thai|tien do)\b/.test(query)) {
                    return `${project.code} · Bước ${step.id} — ${step.title}: ${statusLabel(step.status)}, tiến độ ${step.progress}%, hoàn thành ${step.done}/${step.total} đầu việc.`;
                }
                return `${project.code} · Bước ${step.id} — ${step.title}: ${statusLabel(step.status)}, tiến độ ${step.progress}%, deadline ${formatDate(step.deadline)}.`;
            }
            if (/\bchu dau tu\b/.test(query)) {
                return `${project.code}: Chủ đầu tư là ${project.investor || 'chưa được cập nhật'}.`;
            }
            if (/\bquy mo\b/.test(query)) {
                return `${project.code}: Quy mô dự án là ${project.scale || 'chưa được cập nhật'}.`;
            }
            if (/\bnhom du an\b/.test(query)) {
                return `${project.code}: Nhóm dự án là ${project.projectGroup || 'chưa được cập nhật'}.`;
            }
            if (/\bcap cong trinh\b/.test(query)) {
                return `${project.code}: Cấp công trình là ${project.constructionLevel || 'chưa được cập nhật'}.`;
            }
            if (/\b(khu cong nghiep|kcn|ccn)\b/.test(query)) {
                return `${project.code}: Khu công nghiệp/CCN là ${project.industrialPark || 'chưa được cập nhật'}.`;
            }
            if (/\b(tinh nao|tinh\/thanh|dia diem|o dau)\b/.test(query)) {
                return `${project.code}: Địa điểm là ${project.province || 'chưa được cập nhật'}.`;
            }
            if (/\b(bao nhieu buoc|co may buoc|bao nhieu thu tuc|co may thu tuc)\b/.test(query)) {
                return `${project.code} hiện áp dụng ${project.enabledStepCount || project.steps.length} bước thủ tục.`;
            }
            if (/\b(cac buoc|lo trinh|buoc nao)\b/.test(query) && project.steps.length) {
                return `${project.code} áp dụng ${project.enabledStepCount || project.steps.length} bước:\n`
                    + project.steps.map(step => `- Bước ${step.id}: ${step.title} — ${statusLabel(step.status)}, ${step.progress}%, deadline ${formatDate(step.deadline)}.`).join('\n');
            }
            return `${project.code} — ${project.name}\n`
                + `- Trạng thái: ${statusLabel(project.status)}; tiến độ ${project.progress}%.\n`
                + `- Bước hiện tại: Bước ${project.activeStepId || '?'} — ${project.activeStepTitle || 'chưa xác định'}.\n`
                + `- Deadline bước hiện tại: ${formatDate(project.activeDeadline)}${Number.isFinite(project.daysToDeadline) ? ` (${deadlineCopy(project.daysToDeadline)})` : ''}.\n`
                + `- Hồ sơ hoàn thành: ${project.procedureDone}/${project.procedureTotal}; bước áp dụng: ${project.enabledStepCount}; bước đã xong: ${project.completedStepCount}.`;
        }).join('\n\n');
    }

    function getConstructionReadinessSteps(project) {
        return project.steps.filter(step => (
            /\b(giay phep xay dung|thong bao khoi cong)\b/.test(normalizeText(step.title))
        ));
    }

    function hasRequiredConstructionStepCoverage(steps) {
        const titles = steps.map(step => normalizeText(step.title));
        const hasCombinedStep = titles.some(title => (
            /\bgiay phep xay dung\b/.test(title) && /\bthong bao khoi cong\b/.test(title)
        ));
        const hasPermitStep = titles.some(title => /\bgiay phep xay dung\b/.test(title));
        const hasNoticeStep = titles.some(title => /\bthong bao khoi cong\b/.test(title));
        return hasCombinedStep || (hasPermitStep && hasNoticeStep);
    }

    function hasCompletedConstructionReadinessSteps(project) {
        const constructionSteps = getConstructionReadinessSteps(project);
        if (!hasRequiredConstructionStepCoverage(constructionSteps)) return false;
        return constructionSteps.every(step => {
            const dossierComplete = step.total <= 0 || step.done >= step.total;
            return step.progress >= 100
                && step.status === 'completed'
                && dossierComplete;
        });
    }

    function answerProjectReadiness(question, snapshot, options = {}) {
        const listReadyProjects = options.listReadyProjects === true;
        const hybridQuestion = options.hybridQuestion === true;
        const projects = listReadyProjects
            ? snapshot.projects
            : getReferencedProjects(question, snapshot);
        if (!projects.length) {
            return 'Tôi chưa xác định được dự án cần kiểm tra. Hãy nhập mã dự án, ví dụ D2503.';
        }

        if (listReadyProjects) {
            const readyProjects = projects.filter(hasCompletedConstructionReadinessSteps);
            const details = listWithRemainder(
                readyProjects,
                project => {
                    const constructionSteps = getConstructionReadinessSteps(project);
                    return `${project.code} — ${project.name}: ${constructionSteps.map(step => step.title).join(' + ')} đã hoàn thành, tiến độ các bước ${constructionSteps.map(step => `${step.progress}%`).join(' / ')}.`;
                },
                'Chưa có dự án nào hoàn tất bước Giấy phép xây dựng và Thông báo khởi công trong dữ liệu đã tải.'
            );
            const truncationWarning = snapshot.projectsTruncated
                ? `\n\nLưu ý về dữ liệu: Đã tải ${snapshot.projects.length}/${snapshot.projectTotalAvailable || snapshot.projects.length} dự án hoặc một phần bước thủ tục; kết quả trên có thể chưa đầy đủ.`
                : '';
            const hybridLead = hybridQuestion
                ? 'Câu hỏi này có cả phần tiến độ và phần pháp lý. Dưới đây là trạng thái tiến độ trên DLegal; hệ thống chưa dùng trạng thái này để kết luận điều kiện pháp lý.\n\n'
                : '';
            return `${hybridLead}Theo dữ liệu tiến độ, có ${readyProjects.length} dự án đã hoàn tất bước Giấy phép xây dựng và Thông báo khởi công trên DLegal.\n\n`
                + `${details}\n\n`
                + 'Lưu ý: DLegal chỉ xác nhận trạng thái bước công việc. Đây không phải kết luận pháp lý rằng dự án đã đủ điều kiện khởi công.'
                + truncationWarning;
        }

        return projects.map(project => {
            const incompleteSteps = project.steps
                .filter(step => step.progress < 100 && step.status !== 'completed')
                .sort((left, right) => left.id - right.id);
            const constructionSteps = getConstructionReadinessSteps(project);
            const constructionStepComplete = hasCompletedConstructionReadinessSteps(project);
            const hasRequiredCoverage = hasRequiredConstructionStepCoverage(constructionSteps);
            const stepSnapshotIncomplete = project.enabledStepCount > project.steps.length;
            const incompleteCopy = incompleteSteps.length
                ? incompleteSteps.slice(0, 5).map(step => (
                    `Bước ${step.id} — ${step.title} (${step.progress}%, ${statusLabel(step.status)})`
                )).join('; ')
                : stepSnapshotIncomplete
                    ? 'snapshot hiện tại chưa tải đủ toàn bộ bước để liệt kê'
                    : 'không còn bước nào chưa hoàn thành';
            const constructionCopy = constructionSteps.length
                ? constructionSteps.map(step => (
                    `Bước ${step.id} — ${step.title}: ${statusLabel(step.status)}, ${step.progress}%, hồ sơ ${step.done}/${step.total}.`
                )).join(' ')
                : stepSnapshotIncomplete
                    ? 'Snapshot hiện tại chưa tải đủ bước Giấy phép xây dựng và Thông báo khởi công.'
                    : 'Lộ trình hiện tại chưa có bước Giấy phép xây dựng và Thông báo khởi công.';
            const coverageCopy = hasRequiredCoverage
                ? ''
                : ' Chưa thấy đủ cả nội dung Giấy phép xây dựng và Thông báo khởi công trong các bước đã tải.';
            const hybridLead = hybridQuestion
                ? 'Câu hỏi có cả phần tiến độ và phần pháp lý. DLegal chỉ trả lời phần tiến độ dưới đây; phần pháp lý chưa được kết luận.\n'
                : '';

            return `${hybridLead}${project.code}: ${constructionStepComplete
                ? 'Đã hoàn tất bước Giấy phép xây dựng và Thông báo khởi công trên DLegal.'
                : 'Dữ liệu tiến độ chưa đủ để xác nhận sẵn sàng khởi công.'}\n`
                + `- Tiến độ dự án: ${project.progress}%; đã hoàn thành ${project.completedStepCount}/${project.enabledStepCount || project.steps.length} bước.\n`
                + `- Bước hiện tại: Bước ${project.activeStepId || '?'} — ${project.activeStepTitle || 'chưa xác định'}; deadline ${formatDate(project.activeDeadline)}.\n`
                + `- Các bước còn mở: ${incompleteCopy}.\n`
                + `- Kiểm tra khởi công trong lộ trình: ${constructionCopy}${coverageCopy}\n`
                + 'Lưu ý: Ngay cả khi bước trên đã hoàn tất, DLegal không tự kết luận dự án đủ điều kiện khởi công theo pháp luật. Cần kiểm tra hồ sơ thực tế và căn cứ pháp luật áp dụng.';
        }).join('\n\n');
    }

    function filterWorkItems(intent, question, snapshot) {
        const query = normalizeText(question);
        const dayWindow = getRequestedDayWindow(question);
        let items = intent.startsWith('my_work') ? snapshot.myWork : snapshot.workItems;
        const requestedAssignee = getRequestedAssigneeName(question, items);
        const hasExplicitProjectContext = /\bdu an\b/.test(query)
            || snapshot.projects.some(project => {
                const code = normalizeText(project.code || project.id);
                return code && new RegExp(`(?:^|[^a-z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`).test(query);
            });
        const referenced = hasExplicitProjectContext
            ? getReferencedProjects(question, snapshot)
            : [];
        if (referenced.length) {
            const projectIds = new Set(referenced.flatMap(project => [project.id, project.code]));
            items = items.filter(item => projectIds.has(item.projectId) || projectIds.has(item.projectCode));
        }
        const requestedStepId = cleanInteger(query.match(/\bbuoc\s*(\d{1,3})\b/)?.[1], 0, 0, 100);
        if (requestedStepId) items = items.filter(item => item.stepId === requestedStepId);
        if (requestedAssignee) items = items.filter(item => workItemHasAssigneeName(item, requestedAssignee));

        if (intent === 'work_items_overdue') items = items.filter(item => item.overdue);
        if (intent === 'work_items_due_soon') {
            items = items.filter(item => !item.completed && Number.isFinite(item.daysToDeadline) && item.daysToDeadline >= 0 && item.daysToDeadline <= dayWindow);
        }
        if (intent === 'work_items_unassigned') items = items.filter(item => !item.assigneeName && !item.completed);
        if (intent === 'work_items_awaiting_result') items = items.filter(item => item.status === 'awaiting_result');
        if (intent === 'work_items_revision_required') items = items.filter(item => item.status === 'revision_required');
        if (intent === 'work_items_completed') items = items.filter(item => item.completed);
        if (intent === 'work_items_open') items = items.filter(item => !item.completed && item.status !== 'not_applicable');
        if (intent === 'work_items_in_progress') items = items.filter(item => item.status === 'in_progress');
        if (intent === 'work_items_not_started') items = items.filter(item => item.status === 'not_started');
        if (intent === 'work_items_not_checked_in') items = items.filter(item => !item.hasCheckedIn && !item.completed);
        if (intent === 'work_items_not_applicable') items = items.filter(item => item.status === 'not_applicable');
        if (intent === 'work_items_linked') {
            const linkedFromStepId = cleanInteger(query.match(/\b(?:lien ket|dong bo)\s+tu\s+buoc\s*(\d{1,3})\b/)?.[1], 0, 0, 100);
            items = items.filter(item => item.linkedFromStepId > 0 && (!linkedFromStepId || item.linkedFromStepId === linkedFromStepId));
        }
        if (intent === 'work_items_comments') {
            items = items.filter(item => item.commentText);
            if (/\b(chua xu ly|dang mo|chua xong)\b/.test(query)) {
                items = items.filter(item => !item.commentDone);
            } else if (/\b(da xu ly|da xong)\b/.test(query)) {
                items = items.filter(item => item.commentDone);
            }
        }
        if (intent === 'work_items_results' && /\b(nao|danh sach|nhung)\b/.test(query)) {
            items = items.filter(item => item.hasFinalResult);
        }
        if (intent === 'work_items_checked_in') {
            items = items.filter(item => item.hasCheckedIn);
        }
        if (intent === 'my_work_overdue') items = items.filter(item => item.overdue);
        if (intent === 'my_work_due_soon') {
            items = items.filter(item => !item.completed && Number.isFinite(item.daysToDeadline) && item.daysToDeadline >= 0 && item.daysToDeadline <= dayWindow);
        }
        if (intent === 'my_work_revision_required') items = items.filter(item => item.status === 'revision_required');
        if (intent === 'my_work_awaiting_result') items = items.filter(item => item.status === 'awaiting_result');
        if (intent === 'my_work_not_checked_in') items = items.filter(item => !item.hasCheckedIn && !item.completed);
        if (intent === 'my_work_checked_in') {
            items = items.filter(item => item.hasCheckedIn);
        }
        if (intent === 'my_work_completed') items = items.filter(item => item.completed);
        if (intent === 'my_work_not_started') items = items.filter(item => item.status === 'not_started');
        if (intent === 'my_work_open') items = items.filter(item => !item.completed && item.status !== 'not_applicable');

        const titleStopWords = new Set([
            'dau', 'viec', 'nhiem', 'cong', 'ho', 'so', 'du', 'an', 'project',
            'cua', 'toi', 'duoc', 'giao', 'phu', 'trach', 'nao', 'nhung', 'gi',
            'dang', 'da', 'chua', 'qua', 'han', 'tre', 'cham', 'deadline', 'sap',
            'gan', 'den', 'check', 'checkin', 'revision', 'phien', 'ban', 'cho',
            'ket', 'qua', 'can', 'sua', 'doi', 'yeu', 'cau', 'hoan', 'thanh',
            'lam', 'thuc', 'hien', 'trang', 'thai', 'theo', 'ma', 'van', 'den',
            'di', 'vao', 'ra', 'cuoi', 'cung', 'comment', 'ghi', 'chu', 'hien',
            'hanh', 'bao', 'nhieu', 'lan', 'xu', 'ly', 'khong', 'ap', 'dung',
            'lien', 'ket', 'tu', 'buoc', 'check-in', 'phai', 'roi', 'chinh',
            'lai', 'phan', 'hoi', 'nop', 'hoan', 'tat', 'gom'
        ]);
        const titleTokens = query.split(' ')
            .filter(token => token.length >= 3 && !titleStopWords.has(token));
        for (const phrase of ['to trinh', 'ban ve', 'thuyet minh', 'cong van', 'quyet dinh', 'bao cao']) {
            if (query.includes(phrase)) titleTokens.push(phrase);
        }
        if (titleTokens.length) {
            const ranked = items.map(item => {
                const searchable = normalizeText(`${item.title} ${item.stepTitle} ${item.projectCode} ${item.projectName} ${item.assigneeName}`);
                return { item, score: titleTokens.filter(token => searchable.includes(token)).length };
            }).filter(entry => entry.score >= Math.min(2, titleTokens.length))
                .sort((left, right) => right.score - left.score);
            if (ranked.length) {
                const bestScore = ranked[0].score;
                items = ranked.filter(entry => entry.score === bestScore).map(entry => entry.item);
            }
        }
        return items;
    }

    function answerWorkItems(intent, question, snapshot) {
        const normalizedQuestion = normalizeText(question);
        const asksNamedAssignee = (
            /\b(?:dau viec|cong viec|nhiem vu)\s+cua\s+(?!toi\b|du an\b)/.test(normalizedQuestion)
            || /\bphu trach gi\b/.test(normalizedQuestion)
            || /^(?:cong viec|dau viec|nhiem vu)\s+(?!cua toi\b|toi\b)(?:[a-z]{2,}\s+){2,6}(?:la gi|gi)?$/.test(normalizedQuestion)
            || /^(?!toi\b|du an\b|dau viec\b|nhiem vu\b|ho so\b|cac\b|nhung\b|co\b)(?:[a-z]{2,}\s+){2,6}(?:dang )?(?:lam|phu trach)(?:\s+(?:dau viec|cong viec|nhiem vu))?(?:\s+gi)?$/.test(normalizedQuestion)
        );
        const requestedAssignee = getRequestedAssigneeName(question, snapshot.workItems);
        if (intent === 'work_items' && asksNamedAssignee && !requestedAssignee) {
            return 'Tôi chưa tìm thấy người phụ trách khớp với tên đã nhập trong danh sách đầu việc hiện tại.';
        }
        const items = filterWorkItems(intent, question, snapshot);
        const dayWindow = getRequestedDayWindow(question);
        const labels = {
            my_work: `Bạn đang được giao ${items.length} đầu việc.`,
            my_work_overdue: `Bạn có ${items.length} đầu việc đang quá hạn.`,
            my_work_due_soon: `Bạn có ${items.length} đầu việc sắp đến hạn trong ${dayWindow} ngày.`,
            my_work_revision_required: `Bạn có ${items.length} đầu việc cần chỉnh sửa.`,
            my_work_awaiting_result: `Bạn có ${items.length} đầu việc đang chờ kết quả.`,
            my_work_not_checked_in: `Bạn có ${items.length} đầu việc chưa check-in.`,
            my_work_checked_in: `Bạn có ${items.length} đầu việc đã phát sinh check-in/revision.`,
            my_work_completed: `Bạn có ${items.length} đầu việc đã hoàn thành.`,
            my_work_not_started: `Bạn có ${items.length} đầu việc chưa bắt đầu.`,
            my_work_open: `Bạn có ${items.length} đầu việc đang mở.`,
            work_items_overdue: `Hiện có ${items.length} đầu việc đang quá hạn.`,
            work_items_due_soon: `Hiện có ${items.length} đầu việc sắp đến hạn trong ${dayWindow} ngày.`,
            work_items_unassigned: `Hiện có ${items.length} đầu việc chưa được phân công.`,
            work_items_awaiting_result: `Hiện có ${items.length} đầu việc đang chờ kết quả.`,
            work_items_revision_required: `Hiện có ${items.length} đầu việc cần chỉnh sửa.`,
            work_items_not_checked_in: `Hiện có ${items.length} đầu việc chưa check-in.`,
            work_items_checked_in: `Hiện có ${items.length} đầu việc đã phát sinh check-in/revision.`,
            work_items_status: `Tìm thấy ${items.length} đầu việc khớp với nội dung cần kiểm tra.`,
            work_items_completed: `Hiện có ${items.length} đầu việc đã hoàn thành.`,
            work_items_open: `Hiện có ${items.length} đầu việc chưa hoàn thành.`,
            work_items_in_progress: `Hiện có ${items.length} đầu việc đang thực hiện.`,
            work_items_not_started: `Hiện có ${items.length} đầu việc chưa bắt đầu.`,
            work_items_not_applicable: `Hiện có ${items.length} đầu việc không áp dụng.`,
            work_items_linked: `Hiện có ${items.length} đầu việc liên kết từ bước khác.`,
            work_items_comments: `Tìm thấy ${items.length} đầu việc có comment/ghi chú.`,
            work_items_results: `Tìm thấy ${items.length} đầu việc phù hợp để kiểm tra kết quả cuối cùng.`,
            work_items_correspondence: `Tìm thấy ${items.length} đầu việc phù hợp để kiểm tra văn bản đến/đi.`,
            work_items: `Tìm thấy ${items.length} đầu việc phù hợp.`
        };
        let formatter = workItemLine;
        if (intent === 'work_items_status') {
            formatter = item => {
                if (/\b(check[- ]?in|revision|phien ban|ban r)\b/.test(normalizedQuestion)) {
                    const revision = item.revisionLabel || 'R1';
                    const checkInStatus = item.hasCheckedIn
                        ? `Trạng thái check-in: đã check-in ${item.revisionCount || 1} lần; revision hiện hành ${revision}.`
                        : `Trạng thái check-in: chưa check-in; ${revision}${/\bdu kien\b/.test(normalizeText(revision)) ? '' : ' dự kiến'}.`;
                    return `${workItemLine(item)} ${checkInStatus}`;
                }
                if (/\b(ai dang lam|ai phu trach|nguoi phu trach|phan cong|do ai thuc hien|giao cho ai)\b/.test(normalizedQuestion)) {
                    return `${workItemLine(item)} Người phụ trách: ${item.assigneeName || 'chưa được phân công'}.`;
                }
                if (/\b(qua han|tre|cham|deadline)\b/.test(normalizedQuestion)) {
                    return `${workItemLine(item)} Đánh giá thời hạn: ${item.overdue ? 'đang quá hạn' : 'không quá hạn'}.`;
                }
                if (/\b(hoan thanh|da xong)\b/.test(normalizedQuestion)) {
                    return `${workItemLine(item)} Đánh giá hoàn thành: ${item.completed ? 'đã hoàn thành' : 'chưa hoàn thành'}.`;
                }
                if (/\b(can sua|can chinh sua|chinh lai|phai sua|sua doi|yeu cau sua)\b/.test(normalizedQuestion)) {
                    return `${workItemLine(item)} Đánh giá sửa đổi: ${item.status === 'revision_required' ? 'đang cần chỉnh sửa' : 'không ở trạng thái cần chỉnh sửa'}.`;
                }
                return `${workItemLine(item)} Trạng thái thực tế: ${item.statusLabel || statusLabel(item.status)}.`;
            };
        } else if (intent === 'work_items_comments') {
            formatter = item => `${workItemLine(item)} Comment: ${item.commentText}${item.commentDone ? ' (đã xử lý)' : ' (đang mở)'}.`;
        } else if (intent === 'work_items_results') {
            formatter = item => `${workItemLine(item)} Kết quả cuối cùng: ${item.hasFinalResult ? item.finalResultSubject || 'đã được ghi nhận' : 'chưa có'}.`;
        } else if (intent === 'work_items_correspondence') {
            formatter = item => `${workItemLine(item)} Danh sách văn bản chi tiết được tải khi mở đầu việc và chọn tab “Văn bản”.`;
        } else if (intent === 'work_items_linked') {
            formatter = item => {
                const project = snapshot.projects.find(candidate => candidate.id === item.projectId || candidate.code === item.projectCode);
                const sourceStep = project?.steps.find(step => step.id === item.linkedFromStepId);
                return `${workItemLine(item)} Liên kết từ Bước ${item.linkedFromStepId}${sourceStep?.title ? ` — ${sourceStep.title}` : ''}.`;
            };
        } else if (intent === 'work_items_checked_in' && /\b(revision hien hanh|revision moi nhat|phien ban hien hanh)\b/.test(normalizeText(question))) {
            formatter = item => `${workItemLine(item)} Revision hiện hành: ${item.revisionLabel || 'chưa có revision đã check-in'}.`;
        } else if (intent === 'work_items_checked_in' && /\b(check[- ]?in (?:bao nhieu|may) lan|(?:bao nhieu|may) lan check[- ]?in|so lan check[- ]?in)\b/.test(normalizeText(question))) {
            formatter = item => `${workItemLine(item)} đã check-in ${item.revisionCount || 0} lần; revision hiện hành ${item.revisionLabel || 'chưa có'}.`;
        }
        const truncationWarning = snapshot.workItemsTruncated
            ? `\n\nLưu ý: Đã tải ${snapshot.workItems.length}/${snapshot.workItemTotalAvailable || snapshot.workItems.length} đầu việc; hãy lọc thêm theo mã dự án, bước hoặc người phụ trách.`
            : '';
        return `${labels[intent] || labels.work_items}\n\n`
            + listWithRemainder(items, formatter, 'Không có đầu việc phù hợp với điều kiện này.')
            + truncationWarning;
    }

    function answerOrganizations(question, snapshot) {
        const query = normalizeText(question);
        const allOrganizations = snapshot.organizations;
        let organizations = allOrganizations;
        let matchedNamedOrganization = false;
        const typeFilters = [
            ['co quan chinh quyen', 'Cơ quan chính quyền'],
            ['tu van tham tra', 'Tư vấn thẩm tra'],
            ['tu van thiet ke', 'Tư vấn thiết kế'],
            ['tu van moi truong', 'Tư vấn môi trường/ IRC/ ERC'],
            ['don vi tu van irc', 'Tư vấn môi trường/ IRC/ ERC'],
            ['don vi tu van erc', 'Tư vấn môi trường/ IRC/ ERC'],
            ['tu van irc', 'Tư vấn môi trường/ IRC/ ERC'],
            ['tu van erc', 'Tư vấn môi trường/ IRC/ ERC']
        ];
        const requestedType = typeFilters.find(([token]) => query.includes(token))?.[1]
            || (/\b(irc|erc)\b/.test(query) ? 'Tư vấn môi trường/ IRC/ ERC' : '');
        const namedOrganizations = allOrganizations
            .map(organization => ({
                organization,
                normalizedName: normalizeText(organization.name)
            }))
            .filter(entry => entry.normalizedName.length >= 4 && query.includes(entry.normalizedName));
        if (namedOrganizations.length) {
            organizations = namedOrganizations.map(entry => entry.organization);
            matchedNamedOrganization = true;
        } else {
            const organizationStopWords = new Set([
                'ho', 'so', 'nang', 'luc', 'cua', 'cong', 'ty', 'to', 'chuc',
                'doi', 'tac', 'thong', 'tin', 'lien', 'he', 'email', 'dien',
                'thoai', 'tep', 'file', 'dinh', 'kem', 'co', 'gi', 'nao', 'cho',
                'toi', 'dang', 'lam', 'hop', 'du', 'an', 'nhung', 'nguoi', 'dia',
                'chi', 'o', 'gom', 'trong', 'danh', 'ba', 'tham', 'gia', 'tu',
                'van', 'thiet', 'ke', 'tra', 'moi', 'truong', 'irc', 'erc', 'don',
                'vi', 'chinh', 'quyen', 'dung', 'khong'
            ]);
            const nameTokens = query.split(' ').filter(token => token.length >= 3 && !organizationStopWords.has(token));
            const ranked = allOrganizations.map(organization => {
                const searchable = normalizeText(organization.name);
                return {
                    organization,
                    score: nameTokens.filter(token => searchable.includes(token)).length,
                    longestToken: Math.max(0, ...nameTokens.filter(token => searchable.includes(token)).map(token => token.length))
                };
            }).filter(entry => entry.score > 0).sort((left, right) => right.score - left.score);
            if (ranked.length && (ranked[0].score >= 2 || (ranked[0].longestToken >= 4 && ranked.filter(entry => entry.score === ranked[0].score).length === 1))) {
                const bestScore = ranked[0].score;
                organizations = ranked.filter(entry => entry.score === bestScore).map(entry => entry.organization);
                matchedNamedOrganization = true;
            }
        }

        if (requestedType) {
            organizations = organizations.filter(item => normalizeText(item.type).includes(normalizeText(requestedType)));
        }

        const provinceMatches = organizations.filter(organization => {
            const province = normalizeText(organization.province);
            return province.length >= 2 && query.includes(province);
        });
        if (provinceMatches.length) organizations = provinceMatches;

        const hasExplicitProjectReference = snapshot.projects.some(project => {
            const code = normalizeText(project.code || project.id);
            return code && new RegExp(`(?:^|[^a-z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`).test(query);
        });
        const referencedProjects = !matchedNamedOrganization && (/\bdu an\b/.test(query) || hasExplicitProjectReference)
            ? getReferencedProjects(question, snapshot)
            : [];
        if (referencedProjects.length) {
            const ids = new Set(referencedProjects.flatMap(project => [project.id, project.code]));
            organizations = organizations.filter(item => item.projectIds.some(projectId => ids.has(projectId)));
        }

        const projectMap = new Map(snapshot.projects.flatMap(project => [[project.id, project], [project.code, project]]));
        const details = listWithRemainder(organizations, organization => {
            const linkedProjects = organization.projectIds
                .map(projectId => projectMap.get(projectId))
                .filter(Boolean);
            const projectCodes = linkedProjects.map(project => project.code).join(', ');
            const projectNames = linkedProjects.map(project => `${project.code} — ${project.name}`).join('; ');
            const asksProjectDetails = /\b(du an nao|dang lam|hop tac|tham gia)\b/.test(query);
            const asksAttachments = /\b(tep|file|dinh kem|ho so nang luc|portfolio)\b/.test(query);
            const capability = /\b(ho so nang luc|nang luc|chuyen mon|kinh nghiem)\b/.test(query)
                ? `; hồ sơ năng lực: ${organization.capabilityProfile || 'chưa cập nhật'}`
                : '';
            const attachments = asksAttachments
                ? `; ${organization.attachmentCount} tệp đính kèm${organization.attachmentNames.length ? ` (${organization.attachmentNames.join(', ')})` : ''}`
                : '';
            const contact = /\b(lien he|email|dien thoai|so dien thoai|sdt|nguoi lien he)\b/.test(query)
                ? (() => {
                    if (!organization.contacts.length) return '; liên hệ: chưa cập nhật';
                    const asksAllContacts = /\b(nhung nguoi|cac nguoi|danh sach|nhung ai|tat ca)\b/.test(query);
                    const contacts = asksAllContacts
                        ? organization.contacts
                        : [organization.contacts.find(item => item.isPrimary) || organization.contacts[0]];
                    return `; liên hệ: ${contacts.map(person => (
                        `${person.name || 'chưa ghi tên'}${person.title ? ` (${person.title})` : ''}${person.phone ? `, ${person.phone}` : ''}${person.email ? `, ${person.email}` : ''}`
                    )).join('; ')}`;
                })()
                : '';
            const address = /\b(dia chi|o dau)\b/.test(query)
                ? `; địa chỉ: ${organization.address || 'chưa cập nhật'}`
                : '';
            const notes = /\b(ghi chu|luu y)\b/.test(query)
                ? `; ghi chú: ${organization.notes || 'chưa cập nhật'}`
                : '';
            const linkedProjectsCopy = projectCodes
                ? `; đang liên kết: ${projectCodes}${asksProjectDetails ? ` (${projectNames})` : ''}`
                : '';
            return `- ${organization.name} — ${organization.type || 'Chưa phân loại'}${organization.province ? `; ${organization.province}` : ''}${address}${capability}${attachments}${contact}${notes}${linkedProjectsCopy}.`;
        }, 'Không có tổ chức/đối tác phù hợp trong dữ liệu đã đồng bộ.');
        const truncationWarning = snapshot.organizationsTruncated
            ? `\n\nLưu ý: Đã tải ${snapshot.organizations.length}/${snapshot.organizationTotalAvailable || snapshot.organizations.length} tổ chức; hãy hỏi theo tên, tỉnh/thành hoặc loại tổ chức để thu hẹp.`
            : '';
        return `Tìm thấy ${organizations.length} tổ chức/đối tác phù hợp.\n\n${details}${truncationWarning}`;
    }

    function createAnswer(question, rawSnapshot) {
        const intent = classifyQuestion(question);
        if (!intent) return { matched: false, intent: '', answer: '' };

        const snapshot = normalizeSnapshot(rawSnapshot);
        if (snapshot.syncState === 'loading') {
            return {
                matched: true,
                intent,
                answer: 'Dữ liệu dự án đang đồng bộ. Vui lòng hỏi lại sau vài giây.',
                sourceStatus: APP_DATA_STATUS,
                dataRevision: snapshot.projectRevision,
                generatedAt: snapshot.generatedAt
            };
        }
        if (snapshot.syncState === 'error') {
            return {
                matched: true,
                intent,
                answer: intent === 'organizations'
                    ? 'Danh bạ đối tác/tổ chức chưa đồng bộ được. Vui lòng tải lại trang rồi thử lại.'
                    : 'Dữ liệu đầu việc chưa đồng bộ được. Vui lòng tải lại trang rồi thử lại.',
                sourceStatus: APP_DATA_STATUS,
                dataRevision: snapshot.projectRevision,
                generatedAt: snapshot.generatedAt
            };
        }
        if (!snapshot.projects.length && intent !== 'organizations') {
            return {
                matched: true,
                intent,
                answer: 'Dữ liệu dự án chưa đồng bộ xong. Vui lòng thử lại sau vài giây.'
            };
        }

        let answer = '';
        if (intent === 'project_detail') {
            answer = answerProjectDetail(question, snapshot);
        } else if (intent === 'project_readiness' || intent === 'project_readiness_hybrid') {
            answer = answerProjectReadiness(question, snapshot, {
                hybridQuestion: intent === 'project_readiness_hybrid'
            });
        } else if (intent === 'projects_readiness' || intent === 'projects_readiness_hybrid') {
            answer = answerProjectReadiness(question, snapshot, {
                listReadyProjects: true,
                hybridQuestion: intent === 'projects_readiness_hybrid'
            });
        } else if (intent === 'projects_step_status') {
            answer = answerProjectsByStepStatus(question, snapshot);
        } else if (intent.startsWith('work_items') || intent.startsWith('my_work')) {
            answer = answerWorkItems(intent, question, snapshot);
        } else if (intent === 'organizations') {
            answer = answerOrganizations(question, snapshot);
        } else if (intent === 'application_summary') {
            answer = answerProjectCollection('projects_summary', question, snapshot);
        } else {
            answer = answerProjectCollection(intent, question, snapshot);
        }

        return {
            matched: true,
            intent,
            answer: `Theo dữ liệu đang hiển thị trong DLegal:\n\n${answer}`,
            sourceStatus: APP_DATA_STATUS,
            dataRevision: snapshot.projectRevision,
            generatedAt: snapshot.generatedAt
        };
    }

    return {
        APP_DATA_STATUS,
        classifyQuestion,
        createAnswer,
        fitSnapshotToByteBudget,
        getUtf8ByteLength,
        normalizeSnapshot,
        normalizeText,
        statusLabel
    };
});
