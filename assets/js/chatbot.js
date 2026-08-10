(function () {
    const STORAGE_KEY_PREFIX = 'dlegal_chat_messages';
    const LEGACY_STORAGE_KEY = 'dlegal_chat_messages';
    const POSITION_KEY = 'dlegal_chat_position';
    const MAX_HISTORY = 12;
    const CHAT_MARGIN = 10;
    const TRUSTED_SOURCE_STATUSES = new Set([
        'application_data',
        'grounded',
        'partial',
        'external',
        'not_found',
        'document_catalog',
        'template_catalog'
    ]);
    const STOP_WORDS = new Set([
        'la', 'là', 'co', 'có', 'cua', 'của', 'cho', 'toi', 'tôi', 'ban', 'bạn',
        've', 'về', 'cac', 'các', 'nhung', 'những', 'nao', 'nào', 'thi', 'thì',
        'sao', 'hay', 'hoac', 'hoặc', 'trong', 'du', 'duan', 'du an', 'dự', 'án',
        'phap', 'pháp', 'ly', 'lý', 'thong', 'tin', 'thông', 'tin'
    ]);

    const welcomeMessage = {
        role: 'assistant',
        content: 'Chào bạn, tôi là Trợ lý AI pháp lý dự án. Bạn có thể hỏi về dự án đang trễ, công việc được giao, tiến độ, deadline, đối tác hoặc căn cứ pháp lý trong hệ thống.',
        thinking: ''
    };

    let chatMessages = [welcomeMessage];
    let chatHistoryOwnerUid = '';
    let unsubscribeChatAuthState = null;
    let activeChatRequest = null;
    let isSending = false;
    let chatDragState = null;

    function getElement(id) {
        return document.getElementById(id);
    }

    function escapeHtml(value) {
        return String(value || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function getLocalToday() {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }

    function parseDateInput(value) {
        if (!value) return null;
        if (value instanceof Date) {
            return Number.isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
        }
        const slashParts = String(value).split('/').map(Number);
        if (slashParts.length === 3 && slashParts.every(Number.isFinite)) {
            const [day, month, year] = slashParts;
            const date = new Date(year, month - 1, day);
            if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
                return date;
            }
            return null;
        }
        const parts = String(value).split('-').map(Number);
        if (parts.length === 3 && parts.every(Number.isFinite)) {
            const [year, month, day] = parts;
            const date = new Date(year, month - 1, day);
            if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
                return date;
            }
            return null;
        }
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }

    function formatVietnamDate(value) {
        const date = parseDateInput(value);
        if (!date) return '';
        return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
    }

    function getHistoryStorageKey(uid = chatHistoryOwnerUid) {
        const normalizedUid = String(uid || '').trim();
        return normalizedUid ? `${STORAGE_KEY_PREFIX}:${encodeURIComponent(normalizedUid)}` : '';
    }

    function loadHistory(uid = chatHistoryOwnerUid) {
        const storageKey = getHistoryStorageKey(uid);
        if (!storageKey) return [welcomeMessage];
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (Array.isArray(saved) && saved.length) return saved.slice(-MAX_HISTORY);
        } catch (error) {
            console.warn('Không thể đọc lịch sử chatbot', error);
        }
        return [welcomeMessage];
    }

    function persistHistory() {
        const storageKey = getHistoryStorageKey();
        if (!storageKey) return;
        try {
            localStorage.setItem(storageKey, JSON.stringify(chatMessages.slice(-MAX_HISTORY)));
        } catch (error) {
            console.warn('Không thể lưu lịch sử chatbot', error);
        }
    }

    function loadChatPosition() {
        try {
            const saved = JSON.parse(localStorage.getItem(POSITION_KEY) || 'null');
            if (saved && Number.isFinite(saved.right) && Number.isFinite(saved.bottom)) return saved;
        } catch (error) {
            console.warn('Không thể đọc vị trí chatbot', error);
        }
        return null;
    }

    function persistChatPosition(position) {
        try {
            localStorage.setItem(POSITION_KEY, JSON.stringify(position));
        } catch (error) {
            console.warn('Không thể lưu vị trí chatbot', error);
        }
    }

    function clampChatPosition(position, bubble) {
        const width = bubble?.offsetWidth || 54;
        const height = bubble?.offsetHeight || 54;
        const maxRight = Math.max(CHAT_MARGIN, window.innerWidth - width - CHAT_MARGIN);
        const maxBottom = Math.max(CHAT_MARGIN, window.innerHeight - height - CHAT_MARGIN);
        return {
            right: Math.min(Math.max(position.right, CHAT_MARGIN), maxRight),
            bottom: Math.min(Math.max(position.bottom, CHAT_MARGIN), maxBottom)
        };
    }

    function applyChatPosition(position) {
        if (!position) return;
        document.documentElement.style.setProperty('--legal-chat-right', `${Math.round(position.right)}px`);
        document.documentElement.style.setProperty('--legal-chat-bottom', `${Math.round(position.bottom)}px`);
    }

    function restoreChatPosition() {
        const bubble = getElement('legalChatBubble');
        const saved = loadChatPosition();
        if (saved) applyChatPosition(clampChatPosition(saved, bubble));
    }

    function handleChatBubblePointerDown(event) {
        const bubble = getElement('legalChatBubble');
        if (!bubble || event.button !== 0) return;
        const rect = bubble.getBoundingClientRect();
        chatDragState = {
            startX: event.clientX,
            startY: event.clientY,
            offsetX: event.clientX - rect.left,
            offsetY: event.clientY - rect.top,
            moved: false
        };
        bubble.setPointerCapture?.(event.pointerId);
        bubble.classList.add('is-dragging');
    }

    function handleChatBubblePointerMove(event) {
        const bubble = getElement('legalChatBubble');
        if (!bubble || !chatDragState) return;
        const deltaX = Math.abs(event.clientX - chatDragState.startX);
        const deltaY = Math.abs(event.clientY - chatDragState.startY);
        if (deltaX + deltaY > 4) chatDragState.moved = true;

        const left = event.clientX - chatDragState.offsetX;
        const top = event.clientY - chatDragState.offsetY;
        const next = clampChatPosition({
            right: window.innerWidth - left - bubble.offsetWidth,
            bottom: window.innerHeight - top - bubble.offsetHeight
        }, bubble);
        applyChatPosition(next);
    }

    function handleChatBubblePointerUp(event) {
        const bubble = getElement('legalChatBubble');
        if (!bubble || !chatDragState) return;
        const rect = bubble.getBoundingClientRect();
        const next = clampChatPosition({
            right: window.innerWidth - rect.right,
            bottom: window.innerHeight - rect.bottom
        }, bubble);
        applyChatPosition(next);
        persistChatPosition(next);
        bubble.classList.remove('is-dragging');
        if (chatDragState.moved) {
            bubble.dataset.dragged = 'true';
            setTimeout(() => {
                delete bubble.dataset.dragged;
            }, 120);
        }
        bubble.releasePointerCapture?.(event.pointerId);
        chatDragState = null;
    }

    function getCurrentPageLabel() {
        const active = document.querySelector('.tracker-side-link.active, .mobile-bottom-link.active');
        return active?.textContent?.trim() || 'Tổng quan dự án';
    }

    function flattenStepItems(items = [], depth = 0, output = []) {
        items.forEach(item => {
            const text = item?.text || item?.task || '';
            const basis = item?.law_basis || item?.basis || '';
            if (text) output.push(`${'  '.repeat(depth)}- ${text}${basis ? ` (${basis})` : ''}`);
            if (Array.isArray(item?.children) && depth < 2) flattenStepItems(item.children, depth + 1, output);
        });
        return output;
    }

    function normalizeSearchText(value) {
        return String(value || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/[^a-z0-9:/.\-\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function tokenizeSearch(value) {
        return normalizeSearchText(value)
            .split(' ')
            .map(token => token.trim())
            .filter(token => token.length >= 2 && !STOP_WORDS.has(token));
    }

    function scoreSearchText(text, tokens) {
        if (!tokens.length) return 0;
        const normalized = normalizeSearchText(text);
        return tokens.reduce((score, token) => {
            if (!normalized.includes(token)) return score;
            return score + (normalized.split(token).length - 1);
        }, 0);
    }

    function isTechnicalStandardsQuery(query) {
        const normalized = normalizeSearchText(query);
        return /\b(qcvn|tcvn|quy chuan|tieu chuan|pccc|phong chay|chua chay|moi truong|nuoc thai|khi thai|an toan chay)\b/.test(normalized);
    }

    function getDocFiles(doc) {
        if (typeof LOCAL_DOC_FILES === 'undefined' || !doc?.stt) return '';
        const files = LOCAL_DOC_FILES[String(doc.stt)] || [];
        return files
            .map(file => {
                if (!file.path) return '';
                const label = file.label || file.path.split('/').pop();
                return `[Tải ${label}](/${file.path})`;
            })
            .filter(Boolean)
            .join(', ');
    }

    function formatLegalDoc(doc) {
        const filePaths = getDocFiles(doc);
        return [
            `- ${doc.id}: ${doc.title}`,
            doc.type ? `loại: ${doc.type}` : '',
            doc.field ? `lĩnh vực: ${doc.field}` : '',
            doc.status ? `trạng thái: ${doc.status}` : '',
            doc.effective_date ? `hiệu lực: ${doc.effective_date}` : '',
            doc.basis ? `căn cứ/quan hệ: ${doc.basis}` : '',
            doc.summary ? `tóm tắt: ${doc.summary}` : '',
            filePaths ? `tải về từ repo: ${filePaths}` : ''
        ].filter(Boolean).join('; ');
    }

    function rankItems(items, query, textBuilder, limit, fallbackLimit = limit) {
        const tokens = tokenizeSearch(query);
        const ranked = items
            .map((item, index) => ({
                item,
                index,
                score: scoreSearchText(textBuilder(item), tokens)
            }))
            .filter(entry => entry.score > 0)
            .sort((a, b) => b.score - a.score || a.index - b.index)
            .slice(0, limit)
            .map(entry => entry.item);

        if (ranked.length) return ranked;
        return items.slice(0, fallbackLimit);
    }

    function buildRoadmapContext(query = '') {
        if (typeof STEPS_DATA === 'undefined' || !Array.isArray(STEPS_DATA)) return '';
        const tokens = tokenizeSearch(query);
        if (!tokens.length) return '';
        const relevantSteps = STEPS_DATA
            .map((step, index) => ({
                step,
                index,
                score: scoreSearchText(`${step.id} ${step.title} ${flattenStepItems(step.items || [], 0, []).join(' ')}`, tokens)
            }))
            .filter(entry => entry.score > 0)
            .sort((a, b) => b.score - a.score || a.index - b.index)
            .slice(0, 2)
            .map(entry => entry.step);
        if (!relevantSteps.length) return '';
        return relevantSteps.map(step => {
            const lines = flattenStepItems(step.items || [], 0, []).slice(0, 12);
            return `${step.id}. ${step.title}\n${lines.join('\n')}`;
        }).join('\n\n');
    }

    function buildLegalDocsContext(query = '') {
        if (typeof LEGAL_DOCS === 'undefined' || !Array.isArray(LEGAL_DOCS)) return '';
        const source = isTechnicalStandardsQuery(query)
            ? LEGAL_DOCS.filter(doc => doc.type !== 'QCVN' && doc.type !== 'TCVN')
            : LEGAL_DOCS;
        const relevant = rankItems(
            source,
            query,
            doc => `${doc.id} ${doc.type} ${doc.title} ${doc.field} ${doc.basis} ${doc.summary} ${doc.status}`,
            isTechnicalStandardsQuery(query) ? 14 : 18,
            18
        );
        const docs = relevant.filter((doc, index, array) => {
            return array.findIndex(item => item.id === doc.id) === index;
        }).slice(0, 18);

        return docs.map(formatLegalDoc).join('\n');
    }

    function buildTechnicalStandardsContext(query = '') {
        if (typeof LEGAL_DOCS === 'undefined' || !Array.isArray(LEGAL_DOCS)) return '';
        const standards = LEGAL_DOCS.filter(doc => doc.type === 'QCVN' || doc.type === 'TCVN');
        const relevant = isTechnicalStandardsQuery(query)
            ? rankItems(
                standards,
                query,
                doc => `${doc.id} ${doc.type} ${doc.title} ${doc.field} ${doc.basis} ${doc.summary} ${doc.status}`,
                24,
                24
            )
            : rankItems(
                standards,
                query,
                doc => `${doc.id} ${doc.type} ${doc.title} ${doc.field} ${doc.basis} ${doc.summary} ${doc.status}`,
                8,
                0
            );
        if (!relevant.length) return '';
        return relevant.map(formatLegalDoc).join('\n');
    }

    function buildLegalBasisContext(query = '') {
        if (typeof LEGAL_BASIS_EXTRACTS === 'undefined' || !Array.isArray(LEGAL_BASIS_EXTRACTS)) return '';
        const relevant = rankItems(
            LEGAL_BASIS_EXTRACTS,
            query,
            item => `${item.key} ${item.content}`,
            20,
            12
        );
        
        const enriched = [];
        const seenKeys = new Set(relevant.map(item => item.key));
        
        for (const item of relevant) {
            enriched.push(item);
            if (!item.docId || !item.content) continue;
            
            // Tìm các tham chiếu "Điều X"
            const matches = [...item.content.matchAll(/Điều\s+(\d+)/gi)];
            for (const match of matches) {
                const articleNum = match[1];
                if (item.title && item.title.includes(`Điều ${articleNum}`)) continue;
                
                // Tìm điều được tham chiếu cùng văn bản
                const refTarget = LEGAL_BASIS_EXTRACTS.find(x => 
                    x.docId === item.docId && 
                    x.title && x.title.includes(`Điều ${articleNum}.`)
                );
                
                if (refTarget && !seenKeys.has(refTarget.key)) {
                    enriched.push(refTarget);
                    seenKeys.add(refTarget.key);
                }
            }
        }
        
        // Giới hạn 15 kết quả xếp hàng đầu tiên để bảo đảm không vượt token limit
        const finalRelevant = enriched.slice(0, 15);
        return finalRelevant.map(item => {
            return `- ${item.key}: ${item.content}`;
        }).join('\n');
    }

    function buildProjectContext(query = '') {
        try {
            if (typeof projects === 'undefined' || !Array.isArray(projects) || !projects.length) return '';
            
            const normalizedQuery = normalizeSearchText(query);
            const queryTokens = tokenizeSearch(query);
            let matchedProjects = [];
            
            // Các từ khóa chung cần bỏ qua khi so khớp tên dự án để tránh trùng lặp vô nghĩa (ví dụ "nhà máy" trùng tất cả)
            const COMMON_PROJECT_WORDS = new Set([
                'du', 'an', 'nha', 'may', 'san', 'xuat', 'giai', 'doan', 'viet', 'nam',
                'tinh', 'thanh', 'pho', 'tnhh', 'cp', 'cong', 'ty', 'soi', 'vai', 'thun'
            ]);
            
            // 1. Quét tìm dự án cụ thể được nhắc đến trong câu hỏi
            projects.forEach(p => {
                const code = normalizeSearchText(p.code || p.id);
                
                // Khớp theo mã dự án (ví dụ: D2503)
                if (normalizedQuery.includes(code)) {
                    matchedProjects.push(p);
                    return;
                }
                
                // Khớp theo các từ khóa đặc trưng trong tên dự án (ví dụ: "Relats", "Freete")
                const normalizedName = normalizeSearchText(p.name);
                const nameTokens = tokenizeSearch(p.name).filter(t => !COMMON_PROJECT_WORDS.has(t));
                const matchingNameTokens = nameTokens.filter(t => queryTokens.includes(t)).length;
                const hasProjectNameMatch = (normalizedName.length >= 4 && normalizedQuery.includes(normalizedName))
                    || matchingNameTokens >= Math.min(2, nameTokens.length);
                if (hasProjectNameMatch) {
                    matchedProjects.push(p);
                }
            });
            
            const projectIntent = /\b(du an|tien do|ho so|checklist|han|qua han|sap den han|phu trach|buoc|giai doan)\b/.test(normalizedQuery);

            // 2. Với câu hỏi về tiến độ trên màn hình dự án, dùng dự án đang mở.
            const isViewingProject = /du an|tien do|tracker/i.test(normalizeSearchText(getCurrentPageLabel()));
            if (matchedProjects.length === 0 && projectIntent && isViewingProject) {
                const activeProject = projects.find(project => project.id === currentActiveProjectId) || projects[0];
                if (activeProject) matchedProjects.push(activeProject);
            }
            
            // 3. Chỉ gửi chi tiết dự án được gọi tên hoặc đang được xem, không gửi danh sách toàn bộ dự án.
            const details = matchedProjects.slice(0, 2).map(proj => {
                const matrixSteps = typeof getTrackerSteps === 'function' ? getTrackerSteps() : [];
                const workflowProjection = window.dLegalProjectWorkflowProjection?.getProjectProjection?.(proj) || {
                    completedSteps: Array.isArray(proj.completedSteps) ? proj.completedSteps : [],
                    activeStep: Number(proj.activeStep) || 1
                };
                const completedStepIds = new Set((workflowProjection.completedSteps || []).map(Number));
                const activeStepId = Number(workflowProjection.activeStep) || 1;
                
                const steps = matrixSteps.map(step => {
                    const items = (typeof STEP_DOCUMENTS !== 'undefined' && STEP_DOCUMENTS[step.id]) || [];
                    const checkedItems = proj.checkedItems?.[step.id] || [];
                    const applicableItems = items
                        .map((item, index) => ({ item, index }))
                        .filter(({ item, index }) => typeof isItemNotApplicable !== 'function' || !isItemNotApplicable(proj, step.id, index, item));
                    const done = applicableItems.reduce((sum, { item, index }) => {
                        const isCompleted = typeof isItemCompleted === 'function' ? isItemCompleted(proj, step.id, index, item) : false;
                        return sum + (isCompleted ? 1 : 0);
                    }, 0);
                    
                    const total = applicableItems.length;
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    const isComplete = completedStepIds.has(Number(step.id));
                    const isActive = activeStepId === Number(step.id);
                    const hasStartedWorkItem = applicableItems.some(({ item, index }) => {
                        if (typeof getProjectWorkItemRecord !== 'function') return false;
                        const status = getProjectWorkItemRecord(proj, step.id, index, item).status;
                        return status === 'in_progress' || status === 'awaiting_result' || status === 'revision_required' || status === 'completed';
                    });
                    const isStarted = done > 0 || checkedItems.length > 0 || hasStartedWorkItem;
                    
                    const startDate = proj.startDates?.[step.id] || '';
                    const deadline = proj.deadlines?.[step.id] || '';
                    const duration = Number(proj.stepDurations?.[step.id]) || '';
                    const workItemAssignees = applicableItems.map(({ item, index }) => {
                        if (typeof getProjectWorkItemRecord !== 'function') return '';
                        const record = getProjectWorkItemRecord(proj, step.id, index, item);
                        const names = record?.assignees && typeof record.assignees === 'object' && !Array.isArray(record.assignees)
                            ? Object.values(record.assignees)
                            : Array.isArray(record.assigneeNames)
                                ? record.assigneeNames
                                : [record.assigneeName || record.legacyAssigneeLabel || ''];
                        return names;
                    }).flat().filter(Boolean);
                    const assignee = [...new Set(workItemAssignees)].join(', ')
                        || proj.assignees?.[step.id]
                        || proj.assignees?.[String(step.id)]
                        || 'Chưa phân công';
                    let stateLabel = 'Chưa chạy';
                    
                    if (isComplete) {
                        stateLabel = 'Hoàn thành';
                    } else {
                        const today = getLocalToday();
                        if (deadline) {
                            const dlDate = parseDateInput(deadline);
                            if (dlDate) {
                                const timeDiff = dlDate.getTime() - today.getTime();
                                const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));

                                if (daysDiff < 0) {
                                    stateLabel = 'QUÁ HẠN (Trễ)';
                                } else if (daysDiff <= 7) {
                                    stateLabel = 'Cảnh báo (Sắp đến hạn)';
                                } else if (isStarted || isActive) {
                                    stateLabel = 'Đang thực hiện';
                                } else {
                                    stateLabel = 'Chưa chạy';
                                }
                            }
                        } else {
                            if (isActive) {
                                stateLabel = 'Đang thực hiện';
                            } else if (isStarted) {
                                stateLabel = 'Đã khởi động';
                            } else {
                                stateLabel = 'Chưa chạy';
                            }
                        }
                    }
                    
                    // Thu thập các thủ tục chưa hoàn thành trong bước này
                    let pendingDocs = [];
                    if (!isComplete && items.length > 0) {
                        applicableItems.forEach(({ item, index: idx }) => {
                            const isCompleted = typeof isItemCompleted === 'function' ? isItemCompleted(proj, step.id, idx, item) : false;
                            if (!isCompleted) {
                                pendingDocs.push(item.text);
                            }
                        });
                    }
                    const pendingText = pendingDocs.length > 0 ? ` [Chưa hoàn thành: ${pendingDocs.join(', ')}]` : '';
                    const scheduleText = [
                        startDate ? `Ngày bắt đầu: ${formatVietnamDate(startDate)}` : '',
                        duration ? `Số ngày làm việc: ${duration}` : '',
                        deadline ? `Ngày kết thúc: ${formatVietnamDate(deadline)}` : '',
                        `Phụ trách: ${assignee}`
                    ].filter(Boolean).join(' - ');
                    
                    return `+ Bước ${step.id}. ${step.title}: Đạt ${pct}% (Hoàn thành ${done}/${total} hồ sơ) - Trạng thái: ${stateLabel}${scheduleText ? ` - ${scheduleText}` : ''}${pendingText}`;
                }).join('\n');
                
                const activeStepObj = typeof STEPS_DATA !== 'undefined' ? STEPS_DATA.find(s => s.id === activeStepId) : null;
                const activeStepTitle = activeStepId >= 9
                    ? 'Đã hoàn thành toàn bộ thủ tục'
                    : activeStepObj ? activeStepObj.title : `Bước ${activeStepId}`;
                
                return `CHI TIẾT TIẾN ĐỘ DỰ ÁN ${proj.code}:\n- Tên dự án: ${proj.name}\n- Địa phương: ${proj.province || ''}\n- Giai đoạn hiện tại: ${activeStepTitle}\n- Tiến độ cụ thể từng bước:\n${steps}`;
            }).join('\n\n');
            
            return details;
        } catch (error) {
            console.error('Lỗi khi xây dựng ngữ cảnh tiến độ dự án:', error);
            return '';
        }
    }

    function buildInternalTemplatesContext(query = '') {
        if (typeof INTERNAL_TEMPLATE_FILES === 'undefined' || !Array.isArray(INTERNAL_TEMPLATE_FILES)) return '';
        const relevant = rankItems(
            INTERNAL_TEMPLATE_FILES,
            query,
            item => `${item.code} ${item.group} ${item.type} ${item.title} ${item.source} ${item.stage}`,
            12,
            6
        );
        return relevant.map(item => {
            return `- Mã biểu mẫu: ${item.code}; Tiêu đề: ${item.title}; Nhóm: ${item.group}; Loại: ${item.type}; Nguồn: ${item.source}; Giai đoạn: ${item.stage}; Tải về: [Tải ${item.code}](/${item.path})`;
        }).join('\n');
    }

    function toApplicationDateKey(value) {
        const date = parseDateInput(value);
        if (!date) return '';
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    function getApplicationDaysToDeadline(value) {
        const date = parseDateInput(value);
        if (!date) return null;
        return Math.ceil((date.getTime() - getLocalToday().getTime()) / (1000 * 60 * 60 * 24));
    }

    function clipApplicationText(value, maximum = 500) {
        return String(value || '').replace(/\s+/g, ' ').trim().slice(0, maximum);
    }

    function buildApplicationStepSnapshot(project, step, projection, completedStepIds) {
        const items = (typeof STEP_DOCUMENTS !== 'undefined' && STEP_DOCUMENTS[step.id]) || [];
        const applicableItems = items
            .map((item, itemIndex) => ({ item, itemIndex }))
            .filter(({ item, itemIndex }) => (
                typeof isItemNotApplicable !== 'function'
                || !isItemNotApplicable(project, step.id, itemIndex, item)
            ));
        const done = applicableItems.reduce((count, { item, itemIndex }) => (
            count + (typeof isItemCompleted === 'function' && isItemCompleted(project, step.id, itemIndex, item) ? 1 : 0)
        ), 0);
        const assignment = typeof getStepAssignmentSummary === 'function'
            ? getStepAssignmentSummary(project, step.id)
            : { assigned: 0, total: applicableItems.length };
        const deadline = project.deadlines?.[step.id] || '';
        const daysToDeadline = getApplicationDaysToDeadline(deadline);
        const progress = applicableItems.length ? Math.round((done / applicableItems.length) * 100) : 0;
        let status = 'not_started';
        if (completedStepIds.has(Number(step.id)) || (applicableItems.length > 0 && done === applicableItems.length)) {
            status = 'completed';
        } else if (Number.isFinite(daysToDeadline) && daysToDeadline < 0) {
            status = 'overdue';
        } else if (Number.isFinite(daysToDeadline) && daysToDeadline <= 7) {
            status = 'warning';
        } else if (Number(projection.activeStep) === Number(step.id) || progress > 0) {
            status = 'in_progress';
        }

        return {
            id: step.id,
            title: clipApplicationText(
                typeof getTrackerStepTitle === 'function' ? getTrackerStepTitle(step) : step.title,
                240
            ),
            status,
            progress,
            startDate: toApplicationDateKey(project.startDates?.[step.id] || ''),
            deadline: toApplicationDateKey(deadline),
            duration: Number(project.stepDurations?.[step.id] || 0),
            daysToDeadline,
            done,
            total: applicableItems.length,
            assigned: Number(assignment.assigned || 0)
        };
    }

    function buildApplicationProjectSnapshot(project, options = {}) {
        const projection = window.dLegalProjectWorkflowProjection?.getProjectProjection?.(project)
            || (typeof getDerivedProjectWorkflowProjection === 'function'
                ? getDerivedProjectWorkflowProjection(project)
                : {
                    activeStep: Number(project.activeStep) || 1,
                    completedSteps: Array.isArray(project.completedSteps) ? project.completedSteps : [],
                    progress: 0
                });
        const completedStepIds = new Set((projection.completedSteps || []).map(Number));
        const trackerSteps = typeof getTrackerSteps === 'function' ? getTrackerSteps(project) : [];
        const procedureSummary = typeof getProjectProcedureSummary === 'function'
            ? getProjectProcedureSummary(project)
            : { total: 0, done: 0, progress: Number(projection.progress) || 0 };
        const activeStepId = Number(projection.activeStep) || trackerSteps[0]?.id || 1;
        const activeStep = trackerSteps.find(step => Number(step.id) === activeStepId);
        const activeDeadline = project.deadlines?.[activeStepId] || '';
        const progress = Number.isFinite(Number(projection.progress))
            ? Math.round(Number(projection.progress))
            : Number(procedureSummary.progress || 0);
        const trackerStatus = typeof getTrackerProjectStatus === 'function'
            ? getTrackerProjectStatus(project)
            : window.dLegalProjectWorkflowProjection?.getStatus?.(project) || 'on-track';

        return {
            id: String(project.id || project.code || ''),
            code: String(project.code || project.id || ''),
            name: clipApplicationText(project.name, 500),
            province: clipApplicationText(typeof getProjectProvince === 'function' ? getProjectProvince(project) : project.province, 160),
            investor: clipApplicationText(typeof getProjectOwner === 'function' ? getProjectOwner(project) : project.investor || project.owner, 300),
            scale: clipApplicationText(project.scaleDescription || project.scale, 240),
            projectGroup: ({
                'nhom-a': 'Dự án Nhóm A',
                'nhom-b': 'Dự án Nhóm B',
                'nhom-c': 'Dự án Nhóm C'
            })[String(project.scale || '')] || clipApplicationText(project.scale, 120),
            constructionLevel: clipApplicationText(
                typeof getConstructionLevelLabel === 'function'
                    ? getConstructionLevelLabel(project.constructionLevel)
                    : project.constructionLevel,
                120
            ),
            industrialPark: clipApplicationText(project.industrialPark, 240),
            status: progress >= 100 ? 'completed' : trackerStatus,
            progress,
            activeStepId,
            activeStepTitle: activeStep
                ? (typeof getTrackerStepTitle === 'function' ? getTrackerStepTitle(activeStep) : activeStep.title)
                : progress >= 100 ? 'Đã hoàn thành toàn bộ thủ tục' : '',
            activeDeadline: toApplicationDateKey(activeDeadline),
            daysToDeadline: getApplicationDaysToDeadline(activeDeadline),
            assignmentGap: typeof hasProjectAssignmentGap === 'function' ? hasProjectAssignmentGap(project) : false,
            lowProgress: typeof hasLowProjectProgress === 'function' ? hasLowProjectProgress(project) : progress < 25,
            unstarted: typeof hasUnstartedProject === 'function' ? hasUnstartedProject(project) : Number(procedureSummary.done || 0) === 0,
            enabledStepCount: trackerSteps.length,
            completedStepCount: completedStepIds.size,
            procedureTotal: Number(procedureSummary.total || 0),
            procedureDone: Number(procedureSummary.done || 0),
            steps: options.includeSteps === true
                ? trackerSteps.map(step => buildApplicationStepSnapshot(project, step, projection, completedStepIds))
                : []
        };
    }

    function buildApplicationWorkItemSnapshots(projectList, options = {}) {
        const includeComments = options.includeComments === true;
        const includeNotApplicable = options.includeNotApplicable === true;
        const rows = [];
        projectList.forEach(project => {
            const trackerSteps = typeof getTrackerSteps === 'function' ? getTrackerSteps(project) : [];
            trackerSteps.forEach(step => {
                const items = (typeof STEP_DOCUMENTS !== 'undefined' && STEP_DOCUMENTS[step.id]) || [];
                items.forEach((item, itemIndex) => {
                    if (typeof getProjectWorkItemRecord !== 'function') return;
                    const record = getProjectWorkItemRecord(project, step.id, itemIndex, item);
                    if (record?.status === 'not_applicable' && !includeNotApplicable) return;
                    const deadlineMeta = typeof getProjectWorkItemDeadlineMeta === 'function'
                        ? getProjectWorkItemDeadlineMeta(project, step.id, item, record, false)
                        : { deadline: parseDateInput(project.deadlines?.[step.id]) };
                    const completed = typeof isProjectWorkItemCompletionConfirmed === 'function'
                        ? isProjectWorkItemCompletionConfirmed(record, item)
                        : record?.status === 'completed';
                    const deadline = deadlineMeta.deadline || parseDateInput(project.deadlines?.[step.id]);
                    const daysToDeadline = deadline && typeof getWorkingDayDelta === 'function'
                        ? getWorkingDayDelta(project, getLocalToday(), deadline)
                        : getApplicationDaysToDeadline(deadline);
                    const revisionCycle = typeof getProjectWorkItemRevisionCycle === 'function'
                        ? getProjectWorkItemRevisionCycle(record)
                        : null;
                    const latestRevisionNo = typeof getProjectWorkItemLatestRevisionNo === 'function'
                        ? getProjectWorkItemLatestRevisionNo(record)
                        : Number(record?.latestRevision?.revisionNo ?? record?.latestRevision ?? 0);
                    const hasCheckedIn = Number(latestRevisionNo || 0) > 0
                        || ['awaiting_result', 'revision_required'].includes(String(record?.status || ''));
                    const currentResult = typeof getProjectWorkItemCurrentResult === 'function'
                        ? getProjectWorkItemCurrentResult(record)
                        : null;
                    const assigneeNames = (record?.assignees && typeof record.assignees === 'object' && !Array.isArray(record.assignees)
                        ? Object.values(record.assignees)
                        : Array.isArray(record?.assigneeNames)
                            ? record.assigneeNames
                            : [record?.assigneeName || record?.legacyAssigneeLabel || ''])
                        .map(value => String(value || '').trim())
                        .filter(Boolean);
                    const assigneeName = assigneeNames.join(', ');
                    const checklistComment = includeComments && typeof getChecklistComment === 'function'
                        ? getChecklistComment(project, step.id, itemIndex)
                        : null;
                    const commentText = clipApplicationText(checklistComment?.text, 240);
                    if (includeComments && !commentText) return;
                    const effectiveStatus = completed
                        ? 'completed'
                        : String(record?.status || 'not_started');
                    const snapshot = {
                        projectCode: String(project.code || project.id || ''),
                        stepId: Number(step.id),
                        stepTitle: clipApplicationText(
                            typeof getTrackerStepTitle === 'function' ? getTrackerStepTitle(step) : step.title,
                            240
                        ),
                        itemIndex,
                        title: clipApplicationText(item.text, 300),
                        status: effectiveStatus,
                        ...(assigneeName ? { assigneeName: clipApplicationText(assigneeName, 240) } : {}),
                        ...(assigneeNames.length ? { assigneeNames: assigneeNames.map(name => clipApplicationText(name, 120)) } : {}),
                        ...(completed ? { completed: true } : {}),
                        ...(includeComments
                            ? {
                                commentText,
                                ...(checklistComment?.done ? { commentDone: true } : {})
                            }
                            : {
                                ...(Number(latestRevisionNo || 0) > 0 ? { revisionCount: Number(latestRevisionNo) } : {}),
                                ...(item.isAutoFromStep1 ? { linkedFromStepId: 1 } : {}),
                                deadline: toApplicationDateKey(deadline),
                                daysToDeadline,
                                ...(Boolean(!completed && deadline && deadline < getLocalToday()) ? { overdue: true } : {}),
                                ...(hasCheckedIn ? { hasCheckedIn: true } : {}),
                                ...(currentResult
                                    ? {
                                        hasFinalResult: true,
                                        finalResultSubject: clipApplicationText(currentResult.subject, 300)
                                    }
                                    : {}),
                                ...(revisionCycle?.label ? { revisionLabel: clipApplicationText(revisionCycle.label, 80) } : {})
                            })
                    };
                    rows.push({
                        snapshot,
                        assigneeUids: (record?.assignees && typeof record.assignees === 'object' && !Array.isArray(record.assignees)
                            ? Object.keys(record.assignees)
                            : Array.isArray(record?.assigneeUids)
                                ? record.assigneeUids
                                : [record?.assigneeUid])
                            .map(value => String(value || '').trim())
                            .filter(Boolean)
                    });
                });
            });
        });
        return rows;
    }

    async function buildApplicationOrganizationSnapshots() {
        const directory = window.dLegalOrganizationDirectory;
        if (!directory?.getOrganizations) return { rows: [], syncState: 'loading' };
        try {
            if (typeof directory.ensureLoaded === 'function') await directory.ensureLoaded();
            const directorySyncState = typeof directory.getSyncState === 'function'
                ? directory.getSyncState()
                : 'ready';
            if (directorySyncState !== 'ready') {
                return {
                    rows: [],
                    syncState: directorySyncState === 'error' ? 'error' : 'loading'
                };
            }
            const typeLabels = {
                government: 'Cơ quan chính quyền',
                review_consultant: 'Tư vấn thẩm tra',
                design_consultant: 'Tư vấn thiết kế',
                geological_survey_consultant: 'Khảo sát địa chất',
                environment_irc_erc_consultant: 'Tư vấn môi trường/ IRC/ ERC'
            };
            return {
                syncState: 'ready',
                rows: (directory.getOrganizations({ includeArchived: false }) || []).map(organization => ({
                    id: String(organization.id || ''),
                    name: clipApplicationText(organization.name, 500),
                    type: String(typeLabels[organization.type] || organization.type || ''),
                    province: clipApplicationText(organization.province, 160),
                    address: clipApplicationText(organization.address, 500),
                    certificateCode: clipApplicationText(organization.certificateCode, 240),
                    capabilityProfile: clipApplicationText(organization.capabilityProfile, 1200),
                    notes: clipApplicationText(organization.notes, 800),
                    attachmentCount: Array.isArray(organization.attachments) ? organization.attachments.length : 0,
                    attachmentNames: (Array.isArray(organization.attachments) ? organization.attachments : [])
                        .map(file => clipApplicationText(file?.name, 240))
                        .filter(Boolean),
                    contacts: (Array.isArray(organization.contacts) ? organization.contacts : []).slice(0, 10).map(contact => ({
                        name: clipApplicationText(contact?.name, 240),
                        title: clipApplicationText(contact?.title, 160),
                        phone: clipApplicationText(contact?.phone, 80),
                        email: clipApplicationText(contact?.email, 240),
                        isPrimary: Boolean(contact?.isPrimary)
                    })),
                    projectIds: Array.isArray(organization.projectIds) ? organization.projectIds.map(String) : []
                }))
            };
        } catch (error) {
            console.warn('Không thể đồng bộ danh bạ cho trợ lý dữ liệu ứng dụng.', error);
            return { rows: [], syncState: 'error' };
        }
    }

    function switchChatHistoryOwner(uid) {
        const nextUid = String(uid || '').trim();
        if (nextUid === chatHistoryOwnerUid) return;
        if (activeChatRequest) {
            activeChatRequest.controller.abort();
            activeChatRequest = null;
            setSendingState(false);
        }
        chatHistoryOwnerUid = nextUid;
        chatMessages = loadHistory(nextUid);
        renderChatMessages();
    }

    function initializeUserScopedHistory() {
        // Không di chuyển lịch sử dùng chung cũ sang tài khoản hiện tại vì không
        // thể chứng minh lịch sử đó thuộc về người nào trên thiết bị dùng chung.
        try {
            localStorage.removeItem(LEGACY_STORAGE_KEY);
        } catch (error) {
            console.warn('Không thể dọn lịch sử chatbot phiên bản cũ', error);
        }

        const authClient = window.DLegalAuthClient;
        const currentUid = String(authClient?.getCurrentUser?.()?.uid || '');
        switchChatHistoryOwner(currentUid);
        if (typeof authClient?.subscribeAuthState === 'function') {
            unsubscribeChatAuthState?.();
            unsubscribeChatAuthState = authClient.subscribeAuthState(user => {
                switchChatHistoryOwner(user?.uid || '');
            }, () => {
                switchChatHistoryOwner('');
            });
        }
    }

    async function waitForApplicationWorkflowReady(timeoutMs = 3000) {
        if (typeof projectWorkflowState !== 'object' || !projectWorkflowState) return 'legacy';
        const startedAt = Date.now();
        while (Date.now() - startedAt < timeoutMs) {
            const statuses = typeof projects !== 'undefined' && Array.isArray(projects)
                ? projects.map(project => projectWorkflowState.projectStatus.get(String(project.id))?.status || '')
                : [];
            const hasLoadingProject = statuses.some(status => status === 'loading');
            if (!projectWorkflowState.subscriptionPending && !hasLoadingProject) {
                return statuses.some(status => status === 'error') ? 'error' : 'ready';
            }
            await new Promise(resolve => window.setTimeout(resolve, 60));
        }
        return 'loading';
    }

    function getApplicationReferencedProjects(query, projectList) {
        const normalizedQuery = normalizeSearchText(query);
        if (!normalizedQuery) return [];

        const exactCodes = projectList.filter(project => {
            const code = normalizeSearchText(project.code || project.id);
            if (!code) return false;
            const pattern = new RegExp(`(?:^|[^a-z0-9])${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`);
            return pattern.test(normalizedQuery);
        });
        if (exactCodes.length) return exactCodes;

        const provinceMatches = projectList.filter(project => {
            const province = normalizeSearchText(
                typeof getProjectProvince === 'function' ? getProjectProvince(project) : project.province
            );
            return province.length >= 2 && normalizedQuery.includes(province);
        });
        if (provinceMatches.length) return provinceMatches;

        const ignoredNameTokens = new Set([
            'nha', 'may', 'san', 'xuat', 'giai', 'doan', 'du', 'an', 'cong',
            'ty', 'viet', 'nam', 'tinh', 'thanh', 'pho', 'soi', 'vai', 'thun'
        ]);
        const queryTokens = tokenizeSearch(query).filter(token => !ignoredNameTokens.has(token));
        const ranked = projectList.map(project => {
            const nameTokens = tokenizeSearch(project.name).filter(token => !ignoredNameTokens.has(token));
            const score = nameTokens.filter(token => queryTokens.includes(token)).length;
            return { project, score };
        }).filter(entry => entry.score > 0).sort((left, right) => right.score - left.score);
        if (ranked.length && (ranked[0].score >= 2 || ranked.length === 1)) {
            const bestScore = ranked[0].score;
            return ranked.filter(entry => entry.score === bestScore).map(entry => entry.project);
        }

        if (/\b(du an nay|du an hien tai|du an dang mo|du an dang xem)\b/.test(normalizedQuery)) {
            const active = projectList.find(project => String(project.id) === String(currentActiveProjectId));
            return active ? [active] : [];
        }
        return [];
    }

    function getApplicationSnapshotByteLength(snapshot) {
        const serialized = JSON.stringify(snapshot);
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(serialized).length;
        return unescape(encodeURIComponent(serialized)).length;
    }

    function fitApplicationSnapshotToBudget(snapshot, maximumBytes = 380 * 1024) {
        const sharedFitter = window.dLegalAppIntelligence?.fitSnapshotToByteBudget;
        if (typeof sharedFitter === 'function') {
            return sharedFitter(snapshot, maximumBytes);
        }
        const result = snapshot;
        while (getApplicationSnapshotByteLength(result) > maximumBytes) {
            if (result.workItems.length > 50) {
                result.workItems.splice(Math.max(50, result.workItems.length - 50));
                result.workItemsTruncated = true;
                continue;
            }
            if (result.organizations.length > 25) {
                result.organizations.splice(Math.max(25, result.organizations.length - 10));
                result.organizationsTruncated = true;
                continue;
            }
            if (result.projects.length > 10) {
                result.projects.splice(result.projects.length - 1, 1);
                result.projectsTruncated = true;
                continue;
            }
            break;
        }
        return result;
    }

    async function buildApplicationSnapshot(query = '') {
        const intelligence = window.dLegalAppIntelligence;
        if (!intelligence?.classifyQuestion || typeof projects === 'undefined' || !Array.isArray(projects)) return null;
        const intent = intelligence.classifyQuestion(query);
        if (!intent) return null;

        const workflowSyncState = intent === 'organizations'
            ? 'ready'
            : await waitForApplicationWorkflowReady();
        const allProjectRows = projects.filter(project => project && (project.id || project.code));
        const referencedProjectRows = getApplicationReferencedProjects(query, allProjectRows);
        const projectList = intent === 'organizations'
            ? allProjectRows
            : referencedProjectRows.length ? referencedProjectRows : allProjectRows;
        const needsWorkItems = intent.startsWith('work_items')
            || intent.startsWith('my_work')
            || intent.startsWith('my_projects')
            || intent === 'projects_by_assignee';
        const workItemRows = needsWorkItems
            ? buildApplicationWorkItemSnapshots(projectList, {
                includeComments: intent === 'work_items_comments',
                includeNotApplicable: intent === 'work_items_not_applicable'
            })
            : [];
        const currentUid = typeof getProjectWorkflowCurrentUserId === 'function'
            ? getProjectWorkflowCurrentUserId()
            : String(window.dLegalCloudStore?.getCurrentUserId?.() || '');
        const accessUser = typeof projectAccessState === 'object' && projectAccessState
            ? projectAccessState.user
            : null;

        const workItemLimit = intent === 'work_items_comments' ? 400 : 800;
        const annotatedWorkItemRows = workItemRows.map(row => ({
            ...row,
            snapshot: {
                ...row.snapshot,
                ...(currentUid && row.assigneeUids.includes(currentUid) ? { isMine: true } : {})
            }
        }));
        let scopedWorkItemRows = annotatedWorkItemRows;
        if (intent.startsWith('my_work') || intent.startsWith('my_projects')) {
            scopedWorkItemRows = annotatedWorkItemRows.filter(row => row.snapshot.isMine);
        } else {
            const normalizedQuery = normalizeSearchText(query);
            const explicitlyNamedAssignees = new Set(annotatedWorkItemRows
                .flatMap(row => Array.isArray(row.snapshot.assigneeNames)
                    ? row.snapshot.assigneeNames
                    : [row.snapshot.assigneeName])
                .map(name => String(name || '').trim())
                .filter(name => {
                    const normalizedName = normalizeSearchText(name);
                    return normalizedName.length >= 4 && normalizedQuery.includes(normalizedName);
                }));
            if (explicitlyNamedAssignees.size) {
                scopedWorkItemRows = annotatedWorkItemRows.filter(row => (
                    Array.isArray(row.snapshot.assigneeNames)
                        ? row.snapshot.assigneeNames
                        : [row.snapshot.assigneeName]
                ).some(name => explicitlyNamedAssignees.has(name)));
            }
        }
        const limitedWorkItemRows = scopedWorkItemRows.slice(0, workItemLimit);
        const organizationSnapshot = intent === 'organizations'
            ? await buildApplicationOrganizationSnapshots()
            : { rows: [], syncState: 'ready' };
        const organizationRows = organizationSnapshot.rows;
        const syncState = intent === 'organizations'
            ? organizationSnapshot.syncState
            : workflowSyncState;
        return fitApplicationSnapshotToBudget({
            schemaVersion: 1,
            syncState,
            generatedAt: new Date().toISOString(),
            projectRevision: typeof projectsCloudRevision !== 'undefined' ? Number(projectsCloudRevision || 0) : 0,
            activeProjectId: String(typeof currentActiveProjectId !== 'undefined' ? currentActiveProjectId || '' : ''),
            userDisplayName: String(accessUser?.displayName || ''),
            projectTotalAvailable: projectList.length,
            workItemTotalAvailable: scopedWorkItemRows.length,
            organizationTotalAvailable: organizationRows.length,
            projectsTruncated: projectList.length > 120,
            workItemsTruncated: scopedWorkItemRows.length > workItemLimit,
            organizationsTruncated: organizationRows.length > 100,
            projects: projectList.slice(0, 120).map(project => buildApplicationProjectSnapshot(project, {
                includeSteps: intent === 'project_detail'
                    || intent === 'project_readiness'
                    || intent === 'project_readiness_hybrid'
                    || intent === 'projects_readiness'
                    || intent === 'projects_readiness_hybrid'
                    || intent === 'projects_step_status'
                    || intent === 'work_items_linked'
            })),
            workItems: limitedWorkItemRows.map(row => row.snapshot),
            organizations: organizationRows.slice(0, 100)
        });
    }

    async function buildContextPayload(query = '') {
        const application = await buildApplicationSnapshot(query);
        if (application) {
            return {
                page: getCurrentPageLabel(),
                application
            };
        }
        return {
            page: getCurrentPageLabel(),
            project: buildProjectContext(query),
            roadmap: buildRoadmapContext(query),
            application: null
        };
    }

    function getSafeChatLinkUrl(value) {
        try {
            const url = new URL(String(value || '').trim(), window.location.origin);
            if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
            return url.href;
        } catch (error) {
            return '';
        }
    }

    function formatMessageText(text) {
        const links = [];
        const withLinkTokens = String(text || '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, rawUrl) => {
            const url = getSafeChatLinkUrl(rawUrl);
            if (!url) return match;

            const parsedUrl = new URL(url);
            const downloadAttribute = (
                parsedUrl.origin === window.location.origin
                && parsedUrl.pathname.startsWith('/Tai_lieu_phap_ly_du_an/')
            ) ? ' download' : '';
            const token = `@@DLEGAL_CHAT_LINK_${links.length}@@`;
            links.push(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="chat-download-link"${downloadAttribute}><i class="fa-solid fa-download"></i> ${escapeHtml(label)}</a>`);
            return token;
        });

        const safe = escapeHtml(withLinkTokens);
        return safe
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n{2,}/g, '</p><p>')
            .replace(/\n/g, '<br>')
            .replace(/@@DLEGAL_CHAT_LINK_(\d+)@@/g, (match, index) => links[Number(index)] || '');
    }

    function getDisplayedSources(message) {
        const sources = Array.isArray(message?.sources) ? message.sources : [];
        const validation = message?.citationValidation;
        if (!validation?.valid) return sources;

        const citedIds = new Set([
            ...(Array.isArray(validation.citedSourceIds) ? validation.citedSourceIds : []),
            ...sources.filter(source => source?.cited).map(source => source.id)
        ].filter(Boolean));
        return sources.filter(source => citedIds.has(source.id));
    }

    function formatSourceLocator(source) {
        const parts = [
            source.citation || (source.id ? '[' + source.id + ']' : ''),
            source.documentCode || source.documentId || '',
            source.article || '',
            source.clause || '',
            source.appendix || '',
            source.template || '',
            source.chapter || '',
            source.heading || '',
            source.page ? 'trang ' + source.page : '',
            source.sourceType ? String(source.sourceType).toUpperCase() : '',
            source.ocrState || ''
        ].filter(Boolean);
        return [...new Set(parts)].join(' · ');
    }

    function renderCitationValidation(message) {
        const validation = message?.citationValidation;
        if (validation?.status === 'application-data' || message?.sourceStatus === 'application_data') {
            const revision = Number(message?.sourceMetadata?.dataRevision || 0);
            return '<small class="chat-answer-source-type">Dữ liệu phiên hiện tại'
                + (revision > 0 ? ' · Revision ' + revision : '')
                + '</small>';
        }
        if (validation?.status === 'validated' && validation.valid) {
            const citedIds = Array.isArray(validation.citedSourceIds) ? validation.citedSourceIds.join(', ') : '';
            return '<small class="chat-answer-source-type">Căn cứ đã kiểm chứng' + (citedIds ? ': ' + escapeHtml(citedIds) : '') + '</small>';
        }
        if (validation?.status === 'rejected') {
            return '<small class="chat-answer-source-type">Phản hồi không có trích dẫn hợp lệ đã được chặn.</small>';
        }
        if (validation?.status === 'upstream-fallback') {
            return '<small class="chat-answer-source-type">AI chưa tổng hợp được; nguồn dưới đây chỉ để đối chiếu.</small>';
        }
        if (validation?.status === 'unavailable' || message?.sourceStatus === 'not_found') {
            return '<small class="chat-answer-source-type">Chưa có nguồn phù hợp để kiểm chứng.</small>';
        }
        return '';
    }

    function renderMessageSources(message) {
        const validation = message?.citationValidation;
        const sources = getDisplayedSources(message);
        const validationCopy = renderCitationValidation(message);
        if (!sources.length && !validationCopy) return '';

        const title = message?.sourceStatus === 'application_data'
            ? 'Nguồn dữ liệu ứng dụng'
            : validation?.status === 'upstream-fallback'
                ? 'Nguồn truy xuất để đối chiếu'
            : validation?.valid
            ? 'Nguồn đã xác thực'
            : validation?.status === 'rejected'
                ? 'Nguồn truy xuất để kiểm tra'
                : 'Nguồn đã dùng';
        const cards = sources.map(source => {
            const label = escapeHtml(source.label || source.documentTitle || 'Nguồn tham khảo');
            const origin = escapeHtml(source.originLabel || (source.type === 'web' ? 'Nguồn web' : 'Thư viện nội bộ'));
            const locator = formatSourceLocator(source);
            const excerpt = String(source.excerpt || '').trim();
            const href = getSafeChatLinkUrl(source.link || source.path || '');
            const content = '<span class="chat-answer-source-type">' + origin + '</span>'
                + '<span>' + label + '</span>'
                + (locator ? '<small>' + escapeHtml(locator) + '</small>' : '')
                + (excerpt ? '<small class="chat-answer-source-excerpt">' + escapeHtml(excerpt) + '</small>' : '');
            return href
                ? '<a class="chat-answer-source" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + content + '<i class="fa-solid fa-arrow-up-right-from-square"></i></a>'
                : '<div class="chat-answer-source">' + content + '</div>';
        }).join('');

        return '<section class="chat-answer-sources"><strong><i class="fa-solid fa-book-bookmark"></i> '
            + title
            + '</strong>'
            + validationCopy
            + (cards ? '<div>' + cards + '</div>' : '')
            + '</section>';
    }

    function renderMessage(message, index) {
        const roleClass = message.role === 'user' ? 'user-msg' : 'assistant-msg';
        const thinking = message.thinking
            ? `<details class="chat-thinking"><summary><i class="fa-solid fa-brain"></i> Tiến trình suy nghĩ</summary><div>${formatMessageText(message.thinking)}</div></details>`
            : '';
        const sources = renderMessageSources(message);
        const feedback = message.role === 'assistant' && index > 0
            ? `<div class="chat-feedback"><button type="button" onclick="window.dLegalBotFeedback(${index}, 'helpful')">Hữu ích</button><button type="button" onclick="window.dLegalBotFeedback(${index}, 'not_helpful')">Chưa đúng</button></div>`
            : '';
        return `
            <article class="chat-message ${roleClass}" data-chat-index="${index}">
                ${thinking}
                <div class="chat-message-content"><p>${formatMessageText(message.content)}</p></div>
                ${sources}
                ${feedback}
            </article>
        `;
    }

    function renderTypingIndicator() {
        return `
            <article class="chat-message assistant-msg chat-typing-message" aria-live="polite">
                <div class="chat-message-content chat-typing-content">
                    <span class="chat-typing-bot" aria-hidden="true">
                        <span class="chat-typing-face">
                            <span></span>
                            <span></span>
                        </span>
                    </span>
                    <span class="chat-typing-copy">Đang suy nghĩ…</span>
                    <span class="chat-typing-dots" aria-hidden="true">
                        <span></span>
                        <span></span>
                        <span></span>
                    </span>
                </div>
            </article>
        `;
    }

    function renderChatMessages() {
        const holder = getElement('legalChatMessages');
        if (!holder) return;
        holder.innerHTML = `${chatMessages.map(renderMessage).join('')}${isSending ? renderTypingIndicator() : ''}`;
        holder.scrollTop = holder.scrollHeight;
    }

    function setSendingState(nextState) {
        isSending = nextState;
        const button = getElement('legalChatSendBtn');
        const input = getElement('legalChatInput');
        if (button) {
            button.disabled = nextState;
            button.innerHTML = '<i class="fa-solid fa-paper-plane"></i>';
            button.title = nextState ? 'Trợ lý đang soạn trả lời' : 'Gửi câu hỏi';
        }
        if (input) input.disabled = nextState;
        renderChatMessages();
    }

    function appendMessage(message) {
        chatMessages.push(message);
        chatMessages = chatMessages.slice(-MAX_HISTORY);
        persistHistory();
        renderChatMessages();
    }

    async function requestChatCompletion(payload, forceRefresh = false, signal = null) {
        if (!window.DLegalAuthClient?.getIdToken) {
            throw new Error('Dịch vụ xác thực chưa sẵn sàng. Vui lòng thử lại sau giây lát.');
        }

        const idToken = await window.DLegalAuthClient.getIdToken(forceRefresh);
        if (signal?.aborted) {
            const abortError = new Error('Yêu cầu đã dừng do tài khoản đăng nhập thay đổi.');
            abortError.name = 'AbortError';
            throw abortError;
        }
        if (!idToken) {
            throw new Error('Phiên đăng nhập đã hết hạn hoặc không khả dụng. Vui lòng đăng nhập lại.');
        }

        const appCheckToken = await window.DLegalAuthClient?.getAppCheckToken?.(forceRefresh);
        if (signal?.aborted) {
            const abortError = new Error('Yêu cầu đã dừng do tài khoản đăng nhập thay đổi.');
            abortError.name = 'AbortError';
            throw abortError;
        }
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
        };
        if (appCheckToken) headers['X-Firebase-AppCheck'] = appCheckToken;

        return fetch('/api/chat', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers,
            body: JSON.stringify(payload),
            signal
        });
    }

    function isContextualFollowUp(question) {
        const normalized = normalizeSearchText(question);
        return /^(va|vay|the|con|neu vay|truong hop (do|nay)|du an nay|noi dung tren|cau tren|tiep tuc|tai sao vay|no|chi tiet hon|noi ro hon|giai thich them)\b/.test(normalized)
            || /^(can cu (dieu|van ban|quy dinh) nao|dieu nao|van ban nao|tai sao|nguon (o )?dau)\b/.test(normalized)
            || /\b(nhu tren|vua noi|vua neu|truong hop do|van de do|chi tiet hon|noi ro hon|giai thich them|can cu dieu nao)\b/.test(normalized);
    }

    function normalizeSourceStatus(value) {
        const normalized = String(value || '').trim().toLowerCase();
        return TRUSTED_SOURCE_STATUSES.has(normalized) ? normalized : '';
    }

    function normalizeHistoryProof(value) {
        const normalized = String(value || '').trim();
        return normalized.length <= 2048 ? normalized : '';
    }

    function getContextualRoutingQuestion(question) {
        if (!isContextualFollowUp(question)) return question;
        if (normalizeSearchText(question).split(/\s+/).filter(Boolean).length > 6) return question;
        const intelligence = window.dLegalAppIntelligence;
        if (intelligence?.classifyQuestion?.(question)) return question;
        const previousUserMessage = chatMessages
            .slice(0, -1)
            .reverse()
            .find(message => message.role === 'user' && message.content);
        return previousUserMessage
            ? `${previousUserMessage.content}\nCâu hỏi tiếp theo: ${question}`
            : question;
    }

    function buildRequestMessages(question) {
        const currentMessage = { role: 'user', content: question };
        if (!isContextualFollowUp(question)) return [currentMessage];

        const priorMessages = chatMessages
            .slice(0, -1)
            .filter(message => message.role === 'user' || message.role === 'assistant')
            .slice(-4)
            .map(message => {
                const sourceStatus = message.role === 'assistant'
                    ? normalizeSourceStatus(message.sourceStatus)
                    : '';
                return {
                    role: message.role,
                    content: message.content,
                    ...(sourceStatus ? {
                        sourceStatus,
                        historyProof: normalizeHistoryProof(message.historyProof)
                    } : {})
                };
            });
        return [...priorMessages, currentMessage];
    }

    async function sendChatMessage() {
        if (isSending) return;
        const input = getElement('legalChatInput');
        const question = input?.value?.trim();
        if (!question) return;
        const requestOwnerUid = chatHistoryOwnerUid;
        const requestState = {
            ownerUid: requestOwnerUid,
            controller: new AbortController()
        };
        activeChatRequest = requestState;

        input.value = '';
        autoResizeInput(input);
        appendMessage({ role: 'user', content: question });
        setSendingState(true);

        try {
            const routingQuestion = getContextualRoutingQuestion(question);
            const requestPayload = {
                messages: buildRequestMessages(question),
                context: await buildContextPayload(routingQuestion),
                webSearch: Boolean(getElement('legalChatWebSearchToggle')?.checked)
            };
            if (activeChatRequest !== requestState || chatHistoryOwnerUid !== requestOwnerUid) return;
            let response = await requestChatCompletion(requestPayload, false, requestState.controller.signal);
            if (response.status === 401) {
                response = await requestChatCompletion(requestPayload, true, requestState.controller.signal);
            }

            const data = await response.json().catch(() => ({}));
            if (activeChatRequest !== requestState || chatHistoryOwnerUid !== requestOwnerUid) return;
            if (!response.ok) {
                throw new Error(data.error || 'Không thể gửi câu hỏi đến trợ lý AI.');
            }

            appendMessage({
                role: 'assistant',
                content: data.answer || 'Tôi chưa nhận được nội dung trả lời.',
                thinking: data.thinking || '',
                sources: Array.isArray(data.sources) ? data.sources : [],
                sourceStatus: normalizeSourceStatus(data.sourceStatus),
                historyProof: normalizeHistoryProof(data.historyProof),
                sourceMetadata: data.sourceMetadata && typeof data.sourceMetadata === 'object' ? data.sourceMetadata : null,
                citationValidation: data.citationValidation && typeof data.citationValidation === 'object' ? data.citationValidation : null
            });
            const activeProject = typeof projects !== 'undefined' && Array.isArray(projects)
                ? projects.find(project => project.id === currentActiveProjectId)
                : null;
            window.dLegalCloudStore?.writeBotQualityLog?.({
                question,
                projectId: activeProject?.id || '',
                sourceIds: (data.sources || []).map(source => source.id).filter(Boolean),
                evidenceStatus: data.citationValidation?.valid ? 'sufficient' : 'insufficient'
            });
        } catch (error) {
            if (
                error?.name === 'AbortError'
                || activeChatRequest !== requestState
                || chatHistoryOwnerUid !== requestOwnerUid
            ) return;
            appendMessage({
                role: 'assistant',
                content: `Tôi chưa thể kết nối trợ lý AI. ${error.message || 'Vui lòng thử lại sau.'}`,
                thinking: ''
            });
        } finally {
            if (activeChatRequest === requestState) {
                activeChatRequest = null;
                setSendingState(false);
                if (chatHistoryOwnerUid === requestOwnerUid) input?.focus();
            }
        }
    }

    function autoResizeInput(input) {
        if (!input) return;
        input.style.height = 'auto';
        input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    }

    function toggleChatWindow(forceOpen) {
        const windowEl = getElement('legalChatWindow');
        const bubble = getElement('legalChatBubble');
        if (!windowEl) return;
        const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : windowEl.hidden;
        windowEl.hidden = !shouldOpen;
        bubble?.classList.toggle('active', shouldOpen);
        if (shouldOpen) {
            renderChatMessages();
            setTimeout(() => getElement('legalChatInput')?.focus(), 80);
        }
    }

    function clearChatHistory() {
        chatMessages = [welcomeMessage];
        persistHistory();
        renderChatMessages();
    }

    window.dLegalBotFeedback = function dLegalBotFeedback(index, userFeedback) {
        const message = chatMessages[Number(index)];
        const question = chatMessages.slice(0, Number(index)).reverse().find(item => item.role === 'user')?.content || '';
        if (!message || !question) return;
        window.dLegalCloudStore?.writeBotQualityLog?.({
            question,
            sourceIds: (message.sources || []).map(source => source.id).filter(Boolean),
            evidenceStatus: message.citationValidation?.valid ? 'sufficient' : 'insufficient',
            userFeedback
        });
        window.alert('Cảm ơn phản hồi của bạn.');
    };

    function handleChatKeydown(event) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            sendChatMessage();
        }
    }

    function initChatbot() {
        const input = getElement('legalChatInput');
        const bubble = getElement('legalChatBubble');
        initializeUserScopedHistory();
        restoreChatPosition();
        bubble?.addEventListener('pointerdown', handleChatBubblePointerDown);
        bubble?.addEventListener('pointermove', handleChatBubblePointerMove);
        bubble?.addEventListener('pointerup', handleChatBubblePointerUp);
        bubble?.addEventListener('pointercancel', handleChatBubblePointerUp);
        window.addEventListener('resize', restoreChatPosition);
        bubble?.addEventListener('click', () => {
            if (bubble.dataset.dragged === 'true') return;
            toggleChatWindow();
        });
        getElement('legalChatCloseBtn')?.addEventListener('click', () => toggleChatWindow(false));
        getElement('legalChatClearBtn')?.addEventListener('click', clearChatHistory);
        getElement('legalChatSendBtn')?.addEventListener('click', sendChatMessage);
        input?.addEventListener('keydown', handleChatKeydown);
        input?.addEventListener('input', () => autoResizeInput(input));
        renderChatMessages();
    }

    window.legalChatbot = {
        toggle: toggleChatWindow,
        clear: clearChatHistory,
        send: sendChatMessage
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initChatbot);
    } else {
        initChatbot();
    }
})();
