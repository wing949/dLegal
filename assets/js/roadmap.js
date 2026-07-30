// PHÂN HỆ 2: QUY TRÌNH ĐẦU TƯ CHUẨN (TIMELINE ROADMAP LOGIC)
// -------------------------------------------------------------

const ROADMAP_LEGAL_REVIEWED_AT = '16/07/2026';

function renderRoadmap() {
    showRoadmapOverview(false);
    const flowBoard = document.getElementById('roadmapFlowBoard');
    if (flowBoard) {
        flowBoard.innerHTML = renderFlowBoard({
            activeStepId: currentActiveStepId,
            steps: STEPS_DATA,
            title: 'Sơ đồ khối quy trình đầu tư công nghiệp'
        });
    }
    renderRoadmapWorkMatrix();
    updateProgressStats();
}

function getStepOverviewText(step) {
    const context = getSimulationContext();
    const taskCount = collectVisibleLegalTasks(step, context).length;

    const summaries = {
        1: "Rà soát đất đai, thủ tục đầu tư và đăng ký doanh nghiệp theo trường hợp áp dụng.",
        2: "Phê duyệt quy hoạch chi tiết hoặc chấp thuận quy hoạch tổng mặt bằng theo trường hợp áp dụng.",
        3: "Thỏa thuận và đấu nối điện, cấp thoát nước, giao thông, viễn thông.",
        4: "Thẩm định ĐTM, đề nghị cấp Giấy phép môi trường hoặc đăng ký môi trường theo trường hợp áp dụng.",
        5: "Thẩm định thiết kế cơ sở, BCNCKT và phê duyệt dự án.",
        6: "Thẩm định, phê duyệt thiết kế xây dựng triển khai sau thiết kế cơ sở và dự toán (nếu có).",
        7: "Thẩm định thiết kế về PCCC theo đúng thẩm quyền và trường hợp áp dụng.",
        8: "Cấp Giấy phép xây dựng hoặc xác định trường hợp miễn giấy phép.",
        9: "Theo dõi thi công, nghiệm thu, hoàn công và vận hành."
    };

    const focusText = summaries[step.id] || "các thủ tục pháp lý chính của giai đoạn này";
    return `Gồm ${taskCount} đầu việc pháp lý. Trọng tâm: ${focusText}`;
}

function updateRoadmapHero(step = null) {
    const title = document.getElementById('roadmapHeroTitle');
    const description = document.getElementById('roadmapHeroDescription');
    if (!title || !description) return;

    if (step) {
        title.innerText = step.title;
        description.innerText = getStepOverviewText(step);
        return;
    }

    title.innerText = 'Quy trình pháp lý đầu tư dự án xây dựng';
    description.innerText = 'Sơ đồ pháp lý chung cho một dự án đầu tư xây dựng công nghiệp, dùng làm chuẩn tham chiếu cho tiến độ ở mục Pháp lý dự án.';
}

function showRoadmapOverview(shouldScroll = true) {
    const overview = document.getElementById('roadmapOverviewView');
    const stepPage = document.getElementById('roadmapStepPageView');
    document.getElementById('tabRoadmap')?.classList.remove('step-detail-active');
    updateRoadmapHero();
    const flowBoard = document.getElementById('roadmapFlowBoard');
    if (flowBoard) {
        flowBoard.innerHTML = renderFlowBoard({
            activeStepId: null,
            steps: STEPS_DATA,
            title: 'Sơ đồ khối quy trình đầu tư công nghiệp'
        });
    }
    if (overview) overview.classList.remove('hidden');
    if (stepPage) {
        stepPage.classList.add('hidden');
        stepPage.innerHTML = '';
    }
    if (shouldScroll) {
        document.getElementById('tabRoadmap')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function buildRoadmapSubtaskTree(subItems) {
    const roots = [];
    let currentSection = null;
    let currentStep = null;

    (subItems || []).forEach(subItem => {
        const text = String(subItem.task || '').trim();
        const isSectionTitle = /:$/.test(text) || /^(Điều kiện áp dụng|Quy định bắt buộc)$/i.test(text);
        const isProcedureSection = /trình tự|thủ tục/i.test(text);
        const isStepLine = /^(Bước|B)\s*\d+/i.test(text);
        const node = {
            ...subItem,
            isSectionTitle,
            isStepLine,
            children: []
        };

        if (isSectionTitle) {
            node.isProcedureSection = isProcedureSection;
            roots.push(node);
            currentSection = node;
            currentStep = null;
        } else if (isStepLine) {
            if (currentSection && currentSection.isProcedureSection) {
                currentSection.children.push(node);
                currentStep = node;
            } else if (currentSection) {
                currentSection.children.push(node);
                currentStep = node;
            } else {
                roots.push(node);
                currentStep = node;
            }
        } else if (currentSection && currentSection.isProcedureSection && currentStep) {
            currentStep.children.push(node);
        } else if (currentSection) {
            currentSection.children.push(node);
        } else {
            roots.push(node);
        }
    });

    return roots;
}

function renderRoadmapSubtaskTree(nodes, depth = 1) {
    if (!nodes || !nodes.length) return '';
    const rowsHtml = nodes.map(node => {
        const hasChildren = Array.isArray(node.children) && node.children.length > 0;
        const isCollapsibleGroup = node.isSectionTitle && hasChildren;
        const childUnit = node.isProcedureSection || node.children.every(child => child.isStepLine)
            ? 'bước'
            : 'mục';
        const groupTitle = String(node.task || '').replace(/:\s*$/, '');
        const childrenHtml = renderRoadmapSubtaskTree(node.children, depth + 1);

        return `
                        <li class="roadmap-subtask-node${node.isSectionTitle ? ' is-section-title' : ''}${node.isStepLine ? ' is-step-line' : ''}">
                            ${isCollapsibleGroup ? `
                                <button type="button" class="roadmap-subtask-row roadmap-subtask-group-toggle" onclick="toggleRoadmapSubtaskGroup(event)" aria-expanded="true">
                                    <span class="roadmap-subtask-text">${escapeHtml(groupTitle)}</span>
                                    <span class="roadmap-subtask-group-count">${node.children.length} ${childUnit}</span>
                                    <span class="roadmap-subtask-group-chevron" aria-hidden="true"></span>
                                </button>
                            ` : `
                                <div class="roadmap-subtask-row${node.basis ? ' has-basis' : ''}">
                                    <span class="roadmap-subtask-text">${escapeHtml(node.task)}</span>
                                    ${node.basis ? `<span class="roadmap-subtask-basis">${escapeHtml(node.basis)}</span>` : ''}
                                </div>
                            `}
                            ${childrenHtml}
                        </li>
                    `;
    }).join('');

    return `
                <ul class="roadmap-subtask-list roadmap-subtask-depth-${depth}">
                    ${rowsHtml}
                </ul>
            `;
}

function extractMainLegalDocsFromBasis(basis) {
    const text = String(basis || '').replace(/\s+/g, ' ').trim();
    if (!text) return [];

    const candidates = [];
    const addRegexMatches = (regex) => {
        for (const match of text.matchAll(regex)) {
            candidates.push({
                index: match.index ?? text.length,
                value: match[0].replace(/\s+/g, ' ').trim()
            });
        }
    };

    [
        /Luật\s+[A-ZÀ-ỸĐa-zà-ỹđ,\s]+?\s+\d+\/\d{4}\/QH\d+/giu,
        /(?:Nghị định|NĐ)\s*\d+\/\d{4}\/NĐ-CP/gi,
        /(?:Thông tư|TT)\s*\d+\/\d{4}\/TT-[A-ZĐ]+(?:\/[A-ZĐ]+)?/gi,
        /NQ\s*\d+(?:\.\d+)?\/\d{4}\/NQ-CP/gi,
        /QCVN\s*\d+[A-Z]?(?:[:\/]\d{4})?(?:\/[A-ZĐ]+)?/gi
    ].forEach(addRegexMatches);

    const knownLaws = [
        'Luật Xây dựng',
        'Luật Đất đai',
        'Luật BVMT',
        'Luật Bảo vệ môi trường',
        'Luật Quy hoạch đô thị và nông thôn',
        'Luật Đầu tư công',
        'Luật Đầu tư',
        'Luật Doanh nghiệp',
        'Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ'
    ];
    const lowerText = text.toLowerCase();
    knownLaws.forEach(law => {
        const index = lowerText.indexOf(law.toLowerCase());
        const alreadyCapturedWithCode = candidates.some(candidate => (
            candidate.index === index
            && candidate.value.toLowerCase().startsWith(law.toLowerCase())
        ));
        if (index >= 0 && !alreadyCapturedWithCode) candidates.push({ index, value: law });
    });

    const seen = new Set();
    return candidates
        .sort((a, b) => a.index - b.index)
        .map(item => item.value)
        .filter(value => {
            const key = value.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
}

function collectRoadmapBasisTexts(row, rows) {
    const texts = [];
    const childRows = rows.filter(candidate => candidate.parentId === row.id);

    childRows.forEach(child => {
        if (child.basis) texts.push(child.basis);
        (child.subItems || []).forEach(subItem => {
            if (subItem.basis) texts.push(subItem.basis);
        });
        texts.push(...collectRoadmapBasisTexts(child, rows));
    });

    (row.subItems || []).forEach(subItem => {
        if (subItem.basis) texts.push(subItem.basis);
    });

    return texts;
}

function summarizeRoadmapParentBasis(row, rows) {
    if (row.basis) return '';
    const docs = collectRoadmapBasisTexts(row, rows)
        .flatMap(extractMainLegalDocsFromBasis);
    const seen = new Set();
    const uniqueDocs = docs.filter(doc => {
        const key = doc.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    return uniqueDocs.join('; ');
}

function renderRoadmapBasisCell(row) {
    if (row.basis) return renderBasisCell(row.basis);
    if (row.basisSummary) {
        return `<span class="law-basis-cell roadmap-parent-basis">${escapeHtml(row.basisSummary)}</span>`;
    }
    return renderBasisCell('');
}

function assignRoadmapDisplayNumbers(rows) {
    const sourceRows = Array.isArray(rows) ? rows : [];
    const parentMainIndexById = new Map(sourceRows
        .filter(row => row.level === 1)
        .map(row => [row.id, row.mainIndex]));
    const childSequenceByParent = new Map();

    return sourceRows.map(row => {
        let displayIndex = String(row.mainIndex || '');
        if (row.level > 1) {
            const nextChildIndex = (childSequenceByParent.get(row.parentId) || 0) + 1;
            childSequenceByParent.set(row.parentId, nextChildIndex);
            const parentIndex = parentMainIndexById.get(row.parentId);
            displayIndex = parentIndex
                ? `${parentIndex}.${nextChildIndex}`
                : String(nextChildIndex);
        }

        return {
            ...row,
            displayIndex
        };
    });
}

function selectStep(stepId) {
    const step = STEPS_DATA.find(s => s.id === stepId);
    if (!step) return;

    currentActiveStepId = stepId;
    updateRoadmapHero(step);

    // Render flow board with active state
    const flowBoard = document.getElementById('roadmapFlowBoard');
    if (flowBoard) {
        flowBoard.innerHTML = renderFlowBoard({
            activeStepId: step.id,
            steps: STEPS_DATA,
            title: 'Sơ đồ khối quy trình đầu tư công nghiệp'
        });
    }

    const overview = document.getElementById('roadmapOverviewView');
    const stepPage = document.getElementById('roadmapStepPageView');
    if (!stepPage) return;
    if (overview) overview.classList.add('hidden');
    stepPage.classList.remove('hidden');
    document.getElementById('tabRoadmap')?.classList.add('step-detail-active');

    let html = '';

    const context = getSimulationContext();
    const emptyColspan = 3;
    const rawTaskRows = collectVisibleLegalTasks(step, context);
    const taskRows = assignRoadmapDisplayNumbers(rawTaskRows)
        .map(row => ({
            ...row,
            basisSummary: summarizeRoadmapParentBasis(row, rawTaskRows)
        }));
    const stepDisplayTitle = getTrackerStepTitle(step);
    const stepOverviewText = getStepOverviewText(step);
    const taskBody = taskRows.map(row => {
        let indentClass = 'matrix-task-level-1';
        const hasInlineSubItems = Array.isArray(row.subItems) && row.subItems.length > 0;
        let hierarchyControl = row.hasChildren || hasInlineSubItems
            ? `<button type="button" class="roadmap-task-toggle" onclick="toggleRoadmapTaskChildren(event, '${row.id}')" aria-label="Thu gọn đầu việc con của ${escapeHtml(row.task)}" aria-expanded="true" title="Thu gọn/mở rộng đầu việc con"><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>`
            : '<span class="roadmap-task-toggle-spacer" aria-hidden="true"></span>';
        const subItemsHtml = hasInlineSubItems
            ? renderRoadmapSubtaskTree(buildRoadmapSubtaskTree(row.subItems))
            : '';
        if (row.level === 2) {
            indentClass = 'matrix-task-level-2';
        } else if (row.level === 3) {
            indentClass = 'matrix-task-level-3';
        }

        const inlineTreeRow = subItemsHtml
            ? `
                    <tr class="roadmap-inline-tree-row" data-inline-owner="${row.id}">
                        <td class="step-stt-cell roadmap-inline-tree-gutter" aria-hidden="true"></td>
                        <td class="roadmap-inline-tree-cell" colspan="2">${subItemsHtml}</td>
                    </tr>
                `
            : '';

        return `
                    <tr class="matrix-data-row roadmap-task-row" data-row-id="${row.id}" data-parent-id="${row.parentId || ''}" data-level="${row.level}">
                        <td class="step-stt-cell" aria-label="Đầu việc ${escapeHtml(row.displayIndex)}">${escapeHtml(row.displayIndex)}</td>
                        <td class="${indentClass}">
                            <div class="roadmap-task-main">
                                ${hierarchyControl}
                                <span class="roadmap-task-content">${escapeHtml(row.task)}</span>
                            </div>
                        </td>
                        <td>${renderRoadmapBasisCell(row)}</td>
                    </tr>
                    ${inlineTreeRow}
                `;
    }).join('');

    html += `
                <section class="legal-work-matrix roadmap-step-detail-section">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Bước ${step.id}: ${escapeHtml(stepDisplayTitle)}</h4>
                            <span>Đầu việc và căn cứ pháp lý - ${escapeHtml(stepOverviewText)} · Rà soát ngày ${ROADMAP_LEGAL_REVIEWED_AT}</span>
                        </div>
                        <button type="button" class="action-btn-custom" onclick="showRoadmapOverview()">
                            <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Mindmap
                        </button>
                    </div>
                    <div class="legal-matrix-scroll">
                        <table class="legal-matrix-table">
                            <caption class="roadmap-table-caption">Danh sách đầu việc pháp lý và căn cứ pháp lý của Bước ${step.id}: ${escapeHtml(stepDisplayTitle)}</caption>
                            <colgroup>
                                <col class="roadmap-stt-col">
                                <col class="roadmap-task-col">
                                <col class="roadmap-basis-col">
                            </colgroup>
                            <thead>
                                <tr>
                                    <th class="step-stt-cell" scope="col">STT</th>
                                    <th scope="col">Đầu việc pháp lý</th>
                                    <th class="basis-col" scope="col">Căn cứ pháp lý</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${taskBody || `<tr><td colspan="${emptyColspan}" style="color:var(--text-secondary);">Không có đầu việc cụ thể cho bộ lọc hiện tại.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </section>
            `;

    stepPage.innerHTML = html;
    document.getElementById('tabRoadmap')?.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleRoadmapTaskChildren(event, rowId) {
    event.stopPropagation();
    const button = event.currentTarget;
    const table = button.closest('table');
    if (!table) return;

    const rows = Array.from(table.querySelectorAll('tr[data-row-id]'));
    const byId = new Map(rows.map(row => [row.dataset.rowId, row]));
    const isCollapsing = !button.classList.contains('collapsed');
    button.classList.toggle('collapsed', isCollapsing);
    const currentRow = button.closest('tr[data-row-id]');
    const inlineRows = Array.from(table.querySelectorAll('tr[data-inline-owner]'));
    const findInlineTreeRow = ownerId => inlineRows.find(row => row.dataset.inlineOwner === ownerId);
    const currentInlineRow = findInlineTreeRow(rowId);
    if (currentInlineRow) currentInlineRow.hidden = isCollapsing;
    button.setAttribute('aria-expanded', String(!isCollapsing));
    const taskText = currentRow?.querySelector('.roadmap-task-content')?.textContent?.trim() || 'đầu việc';
    button.setAttribute('aria-label', `${isCollapsing ? 'Mở rộng' : 'Thu gọn'} đầu việc con của ${taskText}`);

    const isDescendant = row => {
        let parentId = row.dataset.parentId;
        while (parentId) {
            if (parentId === rowId) return true;
            parentId = byId.get(parentId)?.dataset.parentId || '';
        }
        return false;
    };

    const hasCollapsedAncestor = (row) => {
        let parentId = row.dataset.parentId;
        while (parentId) {
            const parentRow = byId.get(parentId);
            const parentButton = parentRow?.querySelector('.roadmap-task-toggle');
            if (parentButton?.classList.contains('collapsed')) return true;
            parentId = parentRow?.dataset.parentId || '';
        }
        return false;
    };

    rows.forEach(row => {
        if (!isDescendant(row)) return;
        row.hidden = isCollapsing || hasCollapsedAncestor(row);
        const rowToggle = row.querySelector('.roadmap-task-toggle');
        const inlineRow = findInlineTreeRow(row.dataset.rowId);
        if (inlineRow) {
            inlineRow.hidden = row.hidden || Boolean(rowToggle?.classList.contains('collapsed'));
        }
    });
}

function toggleRoadmapSubtaskGroup(event) {
    event.stopPropagation();
    const button = event.currentTarget;
    const node = button.closest('.roadmap-subtask-node');
    if (!node) return;

    const childList = Array.from(node.children)
        .find(child => child.classList?.contains('roadmap-subtask-list'));
    if (!childList) return;

    const isCollapsing = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!isCollapsing));
    childList.hidden = isCollapsing;
}

function updateProgressStats() {
    const context = getSimulationContext();
    let total = 0;
    STEPS_DATA.forEach(step => {
        total += collectVisibleLegalTasks(step, context).length;
    });

    document.getElementById('progressPercent').innerText = '100%';
    document.getElementById('progressChecked').innerText = total;
    document.getElementById('progressTotal').innerText = total;
    document.getElementById('progressBar').style.width = '100%';
}

function applyQuickFilter(filter) {
    currentFilter = filter;
    const filterAll = document.getElementById('filterAll');
    const filterKcn = document.getElementById('filterKcn');
    const filterNonKcn = document.getElementById('filterNonKcn');
    if (filterAll) filterAll.className = 'filter-chip' + (filter === 'all' ? ' active' : '');
    if (filterKcn) filterKcn.className = 'filter-chip' + (filter === 'kcn' ? ' active' : '');
    if (filterNonKcn) filterNonKcn.className = 'filter-chip' + (filter === 'non-kcn' ? ' active' : '');

    const simLocation = document.getElementById('simLocation');
    if (simLocation && filter === 'kcn') {
        simLocation.value = 'kcn';
    } else if (simLocation && filter === 'non-kcn') {
        simLocation.value = 'non-kcn';
    }

    renderRoadmap();
    if (currentActiveStepId) selectStep(currentActiveStepId);
}

function runSimulation() {
    const simLocation = document.getElementById('simLocation');
    const simWastewater = document.getElementById('simWastewater');
    if (!simLocation || !simWastewater) {
        renderRoadmap();
        if (currentActiveStepId) selectStep(currentActiveStepId);
        return;
    }
    const simLoc = simLocation.value;

    if (simLoc === 'non-kcn') {
        simWastewater.value = 'direct';
        simWastewater.disabled = true;
    } else {
        simWastewater.disabled = false;
    }

    renderRoadmap();
    if (currentActiveStepId) {
        selectStep(currentActiveStepId);
    }
}

function handleSearch() {
    renderRoadmap();
}

// -------------------------------------------------------------
