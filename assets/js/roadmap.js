// PHÂN HỆ 2: QUY TRÌNH ĐẦU TƯ CHUẨN (TIMELINE ROADMAP LOGIC)
// -------------------------------------------------------------

const ROADMAP_LEGAL_REVIEWED_AT = '16/07/2026';

function roadmapText(key, fallback, params = {}) {
    return window.DLegalI18n?.t?.(key, params, fallback) || fallback;
}

function roadmapStaticText(value) {
    const source = String(value || '');
    return window.DLegalI18n?.translateText?.(source) || source;
}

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

    const focusText = roadmapText(
        `roadmap.stepOverview.${Number(step?.id)}`,
        roadmapText('roadmap.stepOverview.fallback', 'các thủ tục pháp lý chính của giai đoạn này')
    );
    return roadmapText('roadmap.stepOverview', 'Gồm {count} đầu việc pháp lý. Trọng tâm: {focus}', {
        count: taskCount,
        focus: focusText
    });
}

function updateRoadmapHero(step = null) {
    const title = document.getElementById('roadmapHeroTitle');
    const description = document.getElementById('roadmapHeroDescription');
    if (!title || !description) return;

    if (step) {
        title.innerText = roadmapStaticText(step.title);
        description.innerText = getStepOverviewText(step);
        return;
    }

    title.innerText = roadmapText('roadmap.hero.defaultTitle', 'Quy trình pháp lý đầu tư dự án xây dựng');
    description.innerText = roadmapText('roadmap.hero.defaultDescription', 'Sơ đồ pháp lý chung cho một dự án đầu tư xây dựng công nghiệp, dùng làm chuẩn tham chiếu cho tiến độ ở mục Pháp lý dự án.');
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

function appendRoadmapSubtaskRows(targetRows, nodes, parentRow, path = []) {
    (nodes || []).forEach((node, nodeIndex) => {
        const nodePath = [...path, nodeIndex + 1];
        const nodeId = `${parentRow.id}-sub-${nodePath.join('-')}`;
        const children = Array.isArray(node.children) ? node.children : [];
        const row = {
            id: nodeId,
            parentId: parentRow.id,
            stepId: parentRow.stepId,
            stepTitle: parentRow.stepTitle,
            level: parentRow.level + 1,
            mainIndex: '',
            task: node.task,
            basis: node.basis || '',
            hasChildren: children.length > 0,
            isSectionTitle: Boolean(node.isSectionTitle),
            isProcedureSection: Boolean(node.isProcedureSection),
            isStepLine: Boolean(node.isStepLine)
        };

        targetRows.push(row);
        appendRoadmapSubtaskRows(targetRows, children, row, nodePath);
    });
}

function expandRoadmapTaskRows(rows) {
    const expandedRows = [];

    (rows || []).forEach(sourceRow => {
        const { subItems = [], ...baseRow } = sourceRow;
        const subtaskTree = buildRoadmapSubtaskTree(subItems);
        const row = {
            ...baseRow,
            hasChildren: Boolean(baseRow.hasChildren || subtaskTree.length)
        };

        expandedRows.push(row);
        appendRoadmapSubtaskRows(expandedRows, subtaskTree, row);
    });

    return expandedRows;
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
        return `<span class="law-basis-cell roadmap-parent-basis">${escapeHtml(roadmapStaticText(row.basisSummary))}</span>`;
    }
    return renderBasisCell('');
}

function formatRoadmapRomanNumeral(value) {
    let remaining = Math.max(0, Number.parseInt(value, 10) || 0);
    const symbols = [
        [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
        [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
        [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];
    let result = '';

    symbols.forEach(([amount, symbol]) => {
        while (remaining >= amount) {
            result += symbol;
            remaining -= amount;
        }
    });

    return result;
}

function assignRoadmapDisplayNumbers(rows) {
    const sourceRows = Array.isArray(rows) ? rows : [];
    const childSequenceByParent = new Map();
    const arabicPathById = new Map();
    let rootSequence = 0;

    return sourceRows.map(row => {
        let displayIndex = '';

        if (!row.parentId) {
            rootSequence += 1;
            displayIndex = formatRoadmapRomanNumeral(rootSequence);
            arabicPathById.set(row.id, '');
        } else {
            const nextChildIndex = (childSequenceByParent.get(row.parentId) || 0) + 1;
            childSequenceByParent.set(row.parentId, nextChildIndex);
            const parentPath = arabicPathById.get(row.parentId) || '';
            const displayPath = parentPath
                ? `${parentPath}.${nextChildIndex}`
                : String(nextChildIndex);
            displayIndex = displayPath;
            arabicPathById.set(row.id, displayPath);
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
    const expandedTaskRows = expandRoadmapTaskRows(rawTaskRows);
    const taskRows = assignRoadmapDisplayNumbers(expandedTaskRows)
        .map(row => ({
            ...row,
            basisSummary: summarizeRoadmapParentBasis(row, expandedTaskRows)
        }));
    const stepDisplayTitle = getTrackerStepTitle(step);
    const stepOverviewText = getStepOverviewText(step);
    const taskBody = taskRows.map(row => {
        const hierarchyControl = row.hasChildren
            ? `<button type="button" class="roadmap-task-toggle" onclick="toggleRoadmapTaskChildren(event, '${row.id}')" aria-label="${escapeHtml(roadmapText('roadmap.collapseChildAria', 'Thu gọn đầu việc con của {task}', { task: row.task }))}" aria-expanded="true" title="${escapeHtml(roadmapText('roadmap.collapseChildTitle', 'Thu gọn/mở rộng đầu việc con'))}"><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>`
            : '<span class="roadmap-task-toggle-spacer" aria-hidden="true"></span>';
        const groupClass = row.hasChildren && row.level > 1 ? ' is-group-row' : '';

        return `
                    <tr class="matrix-data-row roadmap-task-row${groupClass}" data-row-id="${row.id}" data-parent-id="${row.parentId || ''}" data-level="${row.level}" data-has-children="${row.hasChildren ? 'true' : 'false'}">
                        <td class="step-stt-cell" aria-label="${escapeHtml(roadmapText('roadmap.taskNumberAria', 'Đầu việc {number}', { number: row.displayIndex }))}">${escapeHtml(row.displayIndex)}</td>
                        <td class="roadmap-task-cell">
                            <div class="roadmap-task-main">
                                <span class="roadmap-task-content">${escapeHtml(roadmapStaticText(row.task))}</span>
                                ${hierarchyControl}
                            </div>
                        </td>
                        <td>${renderRoadmapBasisCell(row)}</td>
                    </tr>
                `;
    }).join('');

    html += `
                <section class="legal-work-matrix roadmap-step-detail-section">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>${escapeHtml(roadmapText('roadmap.detailTitle', 'Bước {step}: {title}', { step: step.id, title: stepDisplayTitle }))}</h4>
                            <span>${escapeHtml(roadmapText('roadmap.detailSummary', 'Đầu việc và căn cứ pháp lý - {summary} · Rà soát ngày {date}', { summary: stepOverviewText, date: ROADMAP_LEGAL_REVIEWED_AT }))}</span>
                        </div>
                        <button type="button" class="action-btn-custom" onclick="showRoadmapOverview()">
                            <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Mindmap
                        </button>
                    </div>
                    <div class="legal-matrix-scroll roadmap-step-table-surface">
                        <table class="legal-matrix-table">
                            <caption class="roadmap-table-caption">${escapeHtml(roadmapText('roadmap.tableCaption', 'Danh sách đầu việc pháp lý và căn cứ pháp lý của Bước {step}: {title}', { step: step.id, title: stepDisplayTitle }))}</caption>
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
                                ${taskBody || `<tr><td colspan="${emptyColspan}" class="roadmap-table-empty">${escapeHtml(roadmapText('roadmap.noSpecificTasks', 'Không có đầu việc cụ thể cho bộ lọc hiện tại.'))}</td></tr>`}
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
    button.setAttribute('aria-expanded', String(!isCollapsing));
    const taskText = currentRow?.querySelector('.roadmap-task-content')?.textContent?.trim() || roadmapText('roadmap.workItemFallback', 'đầu việc');
    button.setAttribute('aria-label', roadmapText(
        isCollapsing ? 'roadmap.expandChildAria' : 'roadmap.collapseChildAria',
        isCollapsing ? 'Mở rộng đầu việc con của {task}' : 'Thu gọn đầu việc con của {task}',
        { task: taskText }
    ));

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
    });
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

// -------------------------------------------------------------
