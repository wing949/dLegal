// PHÂN HỆ 2: QUY TRÌNH ĐẦU TƯ CHUẨN (TIMELINE ROADMAP LOGIC)
        // -------------------------------------------------------------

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
                1: "Khảo sát đất đai, cấp IRC đầu tư và ERC thành lập doanh nghiệp.",
                2: "Chấp thuận Quy hoạch 1/500 hoặc phê duyệt Quy hoạch tổng mặt bằng.",
                3: "Thỏa thuận và đấu nối điện, cấp thoát nước, giao thông, viễn thông.",
                4: "Thẩm định ĐTM hoặc đăng ký cấp Giấy phép môi trường.",
                5: "Thẩm định thiết kế cơ sở, BCNCKT và phê duyệt dự án.",
                6: "Thẩm định và phê duyệt bản vẽ thi công, dự toán công trình.",
                7: "Thẩm duyệt thiết kế PCCC và cấp giấy chứng nhận.",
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
            return `
                <div class="roadmap-subtask-list roadmap-subtask-depth-${depth}">
                    ${nodes.map(node => `
                        <div class="roadmap-subtask-node${node.isSectionTitle ? ' is-section-title' : ''}${node.isStepLine ? ' is-step-line' : ''}">
                            <div class="roadmap-subtask-row">
                                <span class="roadmap-subtask-text">
                                    ${escapeHtml(node.task)}
                                    ${node.basis ? `<span class="roadmap-subtask-basis">(${escapeHtml(node.basis)})</span>` : ''}
                                </span>
                            </div>
                            ${renderRoadmapSubtaskTree(node.children, depth + 1)}
                        </div>
                    `).join('')}
                </div>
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
                /(?:Nghị định|NĐ)\s*\d+\/\d{4}\/NĐ-CP/gi,
                /(?:Thông tư|TT)\s*\d+\/\d{4}\/TT-[A-ZĐ]+(?:\/[A-ZĐ]+)?/gi,
                /NQ\s*\d+(?:\.\d+)?\/\d{4}\/NQ-CP/gi,
                /QCVN\s*\d+[A-Z]?(?:[:\/]\d{4})?(?:\/[A-ZĐ]+)?/gi
            ].forEach(addRegexMatches);

            const knownLaws = [
                'Luật Xây dựng 2025',
                'Luật Đất đai 2024',
                'Luật BVMT 2020',
                'Luật Bảo vệ môi trường 2020',
                'Luật Quy hoạch đô thị và nông thôn',
                'Luật Đầu tư công',
                'Luật Đầu tư',
                'Luật Doanh nghiệp',
                'Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ'
            ];
            const lowerText = text.toLowerCase();
            knownLaws.forEach(law => {
                const index = lowerText.indexOf(law.toLowerCase());
                if (index >= 0) candidates.push({ index, value: law });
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
            const taskRows = rawTaskRows.map(row => ({
                ...row,
                basisSummary: summarizeRoadmapParentBasis(row, rawTaskRows)
            }));
            const stepDisplayTitle = getTrackerStepTitle(step);
            const stepOverviewText = getStepOverviewText(step);
            const taskBody = taskRows.map(row => {
                let indentClass = 'matrix-task-level-1';
                const hasInlineSubItems = Array.isArray(row.subItems) && row.subItems.length > 0;
                let hierarchyControl = row.hasChildren || hasInlineSubItems
                    ? `<button type="button" class="roadmap-task-toggle" onclick="toggleRoadmapTaskChildren(event, '${row.id}')" title="Thu gọn/mở rộng đầu việc con"><i class="fa-solid fa-chevron-down"></i></button>`
                    : '<span class="roadmap-task-toggle-spacer"></span>';
                const subItemsHtml = hasInlineSubItems
                    ? renderRoadmapSubtaskTree(buildRoadmapSubtaskTree(row.subItems))
                    : '';
                if (row.level === 2) {
                    indentClass = 'matrix-task-level-2';
                } else if (row.level === 3) {
                    indentClass = 'matrix-task-level-3';
                }

                return `
                    <tr class="matrix-data-row" data-row-id="${row.id}" data-parent-id="${row.parentId || ''}" data-level="${row.level}">
                        <td class="step-stt-cell">${row.level === 1 ? row.mainIndex : ''}</td>
                        <td class="${indentClass}">
                            ${hierarchyControl}<span class="roadmap-task-content">${row.level === 1 ? `<strong>${escapeHtml(row.task)}</strong>` : escapeHtml(row.task)}</span>
                            ${subItemsHtml}
                        </td>
                        <td>${renderRoadmapBasisCell(row)}</td>
                    </tr>
                `;
            }).join('');

            html += `
                <section class="legal-work-matrix roadmap-step-detail-section">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Bước ${step.id}: ${escapeHtml(stepDisplayTitle)}</h4>
                            <span>Đầu việc và căn cứ pháp lý - ${escapeHtml(stepOverviewText)}</span>
                        </div>
                        <button class="action-btn-custom" onclick="showRoadmapOverview()">
                            <i class="fa-solid fa-arrow-left"></i> Mindmap
                        </button>
                    </div>
                    <div class="legal-matrix-scroll">
                        <table class="legal-matrix-table">
                            <colgroup>
                                <col style="width:56px;">
                                <col>
                                <col style="width:46%;">
                            </colgroup>
                            <thead>
                                <tr>
                                    <th class="step-stt-cell">STT</th>
                                    <th>Đầu việc pháp lý</th>
                                    <th class="basis-col">Căn cứ pháp lý</th>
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
            const inlineList = currentRow?.querySelector('.roadmap-subtask-list');
            if (inlineList) {
                inlineList.style.display = isCollapsing ? 'none' : '';
            }

            const isDescendant = (candidateId) => {
                return candidateId.startsWith(`${rowId}-child-`) || candidateId.startsWith(`${rowId}-gchild-`);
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
                if (!isDescendant(row.dataset.rowId)) return;
                row.style.display = isCollapsing || hasCollapsedAncestor(row) ? 'none' : '';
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
