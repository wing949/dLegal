// PHÂN HỆ 3: THƯ VIỆN VĂN BẢN PHÁP LÝ (LEGAL LIBRARY LOGIC)
        // -------------------------------------------------------------

        const LIBRARY_MOBILE_PAGE_SIZE = 12;
        let currentLibraryPage = 1;
        let libraryCompactMode = window.matchMedia?.('(max-width: 600px)')?.matches === true;

        function libraryT(key, params, fallback) {
            return window.DLegalI18n?.t?.(key, params || {}, fallback) || fallback;
        }

        function matchesLegalLibraryDocument(doc, searchValue) {
            if (currentLibFieldFilter !== 'all' && doc.field !== currentLibFieldFilter) return false;
            if (currentLibTypeFilter !== 'all' && doc.type !== currentLibTypeFilter) return false;
            if (!searchValue) return true;
            return [doc.id, doc.title, doc.summary, doc.field]
                .some(value => String(value || '').toLocaleLowerCase('vi').includes(searchValue));
        }

        function syncLibraryUrlState() {
            const query = document.getElementById('libSearchInput')?.value || '';
            window.DLegalUiState?.replaceUiState?.({
                libField: currentLibFieldFilter,
                libType: currentLibTypeFilter,
                libQuery: query
            });
        }

        function renderLibraryPagination(pagination, compactMode) {
            const holder = document.getElementById('libraryPagination');
            if (!holder) return;
            holder.hidden = !compactMode || pagination.total <= pagination.pageSize;
            if (holder.hidden) {
                holder.innerHTML = '';
                return;
            }
            const t = (key, params, fallback) => window.DLegalI18n?.t?.(key, params, fallback) || fallback;
            holder.innerHTML = `
                <span class="library-pagination-summary">${t('library.pagination.summary', pagination, `${pagination.start}–${pagination.end} / ${pagination.total} văn bản`)}</span>
                <div class="library-pagination-actions">
                    <button type="button" class="law-open-btn" ${pagination.page <= 1 ? 'disabled' : ''}
                            onclick="setLibraryPage(${pagination.page - 1})" aria-label="${t('library.pagination.previousAria', {}, 'Trang thư viện trước')}">
                        <i class="fa-solid fa-chevron-left" aria-hidden="true"></i><span>${t('library.pagination.previous', {}, 'Trước')}</span>
                    </button>
                    <span aria-live="polite">${t('library.pagination.page', pagination, `Trang ${pagination.page}/${pagination.pageCount}`)}</span>
                    <button type="button" class="law-open-btn" ${pagination.page >= pagination.pageCount ? 'disabled' : ''}
                            onclick="setLibraryPage(${pagination.page + 1})" aria-label="${t('library.pagination.nextAria', {}, 'Trang thư viện tiếp theo')}">
                        <span>${t('library.pagination.next', {}, 'Sau')}</span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
                    </button>
                </div>
            `;
        }

        function setLibraryPage(page) {
            currentLibraryPage = Math.max(1, Number(page) || 1);
            renderLibrary();
            document.getElementById('tabLibrary')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }

        function getLocalDocFiles(doc) {
            if (!doc) return [];
            return LOCAL_DOC_FILES[doc.stt] || [];
        }

        function openLocalDoc(sttId, fileIndex = 0) {
            const doc = LEGAL_DOCS.find(d => d.stt === sttId);
            const files = getLocalDocFiles(doc);
            const targetFile = files[fileIndex];
            if (!targetFile) {
                openDocModal(sttId);
                return;
            }
            openDocViewer(sttId, fileIndex);
        }

        function getFileExtension(path) {
            return (path.split('?')[0].split('#')[0].split('.').pop() || '').toLowerCase();
        }

        function getAbsoluteAssetUrl(path) {
            const safePath = getSafeLocalAssetPath(path);
            return safePath ? new URL(safePath, window.location.origin).href : '';
        }

        function getVersionedAssetUrl(path, contentVersion) {
            const absoluteUrl = getAbsoluteAssetUrl(path);
            const version = String(contentVersion || '').trim().toLowerCase();
            if (!absoluteUrl || !/^[a-f0-9]{64}$/.test(version)) return absoluteUrl;

            const sourceUrl = new URL(absoluteUrl);
            return new URL(`/_document-preview/${version}${sourceUrl.pathname}`, sourceUrl.origin).href;
        }

        function getSafeLocalAssetPath(path) {
            if (typeof path !== 'string') return '';

            const value = path.trim();
            if (!value || /[<>"']/.test(value) || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//') || value.includes('\\')) return '';

            try {
                const resolved = new URL(value, `${window.location.origin}/`);
                if (resolved.origin !== window.location.origin || !resolved.pathname.startsWith('/Tai_lieu_phap_ly_du_an/')) return '';
                return `${resolved.pathname}${resolved.search}${resolved.hash}`;
            } catch (error) {
                return '';
            }
        }

        function openSafeLocalAsset(path) {
            const safePath = getSafeLocalAssetPath(path);
            if (!safePath) return;
            window.open(encodeURI(safePath), '_blank', 'noopener,noreferrer');
        }

        function isOfficeDocument(path) {
            return ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(getFileExtension(path));
        }

        function inferDocIssuer(doc) {
            if (doc.type === 'Luật') return 'Quốc hội';
            if (doc.type === 'Nghị định' || doc.type === 'Nghị quyết') return 'Chính phủ';
            if (doc.id.includes('TT-BXD')) return 'Bộ Xây dựng';
            if (doc.id.includes('TT-BNNMT')) return 'Bộ Nông nghiệp và Môi trường';
            if (doc.id.includes('TT-BTC')) return 'Bộ Tài chính';
            return doc.type === 'Thông tư' ? 'Bộ ban hành thông tư' : 'Theo dữ liệu nguồn';
        }

        function getMobileLibraryTitle(doc) {
            const title = String(doc?.title || '').trim();
            const numberedSuffix = ` số ${String(doc?.id || '').trim()}`;
            return title.endsWith(numberedSuffix)
                ? title.slice(0, -numberedSuffix.length).trim()
                : title;
        }

        function inferDocSigner(doc) {
            if (doc.signer) return doc.signer;
            if (doc.type === 'Luật') {
                if (doc.id.includes('/2020/')) return 'Nguyễn Thị Kim Ngân';
                return 'Trần Thanh Mẫn';
            }
            if (doc.type === 'Nghị định' && doc.id.includes('/2026/')) return 'Theo phân công ký thay Thủ tướng';
            if (doc.type === 'Thông tư') return 'Bộ trưởng/Thứ trưởng cơ quan ban hành';
            return 'Theo văn bản gốc';
        }

        function getDisplayDate(value, fallback) {
            if (value && !String(value).includes('Đang cập nhật')) {
                return value;
            }
            return fallback || 'Theo văn bản gốc';
        }

        function getDocQuickInfo(doc) {
            const issueDate = getDisplayDate(doc.issue_date);
            const effectiveDate = getDisplayDate(doc.effective_date, issueDate);
            return {
                currentTitle: doc.short_title || doc.id,
                fullTitle: doc.title,
                number: doc.id,
                type: doc.type,
                field: doc.field,
                issuer: doc.issuer || inferDocIssuer(doc),
                signer: inferDocSigner(doc),
                issueDate,
                effectiveDate,
                publishedDate: getDisplayDate(doc.published_date, issueDate),
                gazetteNo: doc.gazette_no || 'Theo dữ liệu Công báo/Cổng văn bản',
                status: doc.status || 'Còn hiệu lực',
                note: doc.note || doc.summary || 'Theo văn bản gốc'
            };
        }

        function renderOnlineFileActions(doc) {
            const files = getLocalDocFiles(doc);
            if (!files.length) {
                return '<span class="library-file-empty">Chưa gắn tệp hồ sơ cho văn bản này.</span>';
            }

            return `
                <div class="local-doc-actions">
                    ${files.map((file, index) => `
                        <button class="law-open-btn" onclick="openLocalDoc(${doc.stt}, ${index})">
                            <i class="fa-solid fa-file-arrow-up" aria-hidden="true"></i> ${escapeHtml(file.label)}
                        </button>
                    `).join('')}
                </div>
            `;
        }

        function renderDocInfoTable(doc) {
            const info = getDocQuickInfo(doc);
            const rows = [
                ['Số hiệu', info.number],
                ['Loại văn bản', info.type],
                ['Lĩnh vực, ngành', info.field],
                ['Nơi ban hành', info.issuer],
                ['Người ký', info.signer],
                ['Ngày ban hành', info.issueDate],
                ['Ngày hiệu lực', info.effectiveDate],
                ['Ngày đăng', info.publishedDate],
                ['Số công báo', info.gazetteNo],
                ['Tình trạng', info.status],
                ['Xem văn bản', renderOnlineFileActions(doc)],
                ['Ghi chú', info.note]
            ];

            return `
                <div class="doc-info-table-wrap">
                    <div class="doc-info-caption">Văn bản đang xem</div>
                    <div class="doc-info-current-title">${escapeHtml(info.currentTitle)}</div>
                    <table class="doc-info-table">
                        <tbody>
                            <tr>
                                <th>Tên đầy đủ</th>
                                <td>${escapeHtml(info.fullTitle)}</td>
                            </tr>
                            ${rows.map(([label, value]) => `
                                <tr>
                                    <th>${escapeHtml(label)}</th>
                                    <td>${label === 'Xem văn bản' ? value : escapeHtml(value)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        }

        function renderViewerFrame(doc, file, fileIndex, pageNumber = null) {
            const safePath = getSafeLocalAssetPath(file.path);
            if (!safePath) {
                return '<div class="viewer-fallback"><div class="viewer-fallback-inner"><p>Không thể mở tệp này.</p></div></div>';
            }

            const extension = getFileExtension(safePath);
            const encodedPath = encodeURI(safePath);
            const absoluteUrl = getVersionedAssetUrl(safePath, file.contentVersion);
            const isOnline = /^https?:$/i.test(window.location.protocol);

            if (extension === 'pdf') {
                const pageHash = Number.isInteger(Number(pageNumber)) && Number(pageNumber) > 0
                    ? `#page=${Number(pageNumber)}`
                    : '';
                return `<iframe title="${escapeHtml(file.label)}" src="${encodedPath}${pageHash}"></iframe>`;
            }

            if (extension === 'docx') {
                const headerActions = document.getElementById('viewerHeaderActions');
                if (headerActions) {
                    headerActions.innerHTML = `
                        <a class="viewer-action-btn" href="${escapeHtml(encodedPath)}" download>
                            <i class="fa-solid fa-download" aria-hidden="true"></i> Tải file (.docx)
                        </a>
                        <button class="viewer-action-btn secondary-action" type="button" onclick="window.print()">
                            <i class="fa-solid fa-print" aria-hidden="true"></i> In biểu mẫu
                        </button>
                    `;
                }
            }

            if (isOfficeDocument(file.path) && isOnline && !window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1')) {
                const officeViewerUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`;
                return `<iframe title="${escapeHtml(file.label)}" src="${officeViewerUrl}"></iframe>`;
            }

            if (extension === 'docx') {
                setTimeout(() => loadDocxViewer(encodedPath, file.label), 0);
                return `
                    <div class="docx-viewer-container" id="docxViewerContainer">
                        <div class="docx-viewer-loading">
                            <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
                            <span>Đang tải và hiển thị biểu mẫu...</span>
                        </div>
                    </div>
                `;
            }

            return `
                <div class="viewer-fallback">
                    <div class="viewer-fallback-inner">
                        <h4>Chưa xem trực tiếp được định dạng ${escapeHtml(extension.toUpperCase() || 'FILE')}</h4>
                        <p class="library-viewer-note">PDF và biểu mẫu DOCX có thể xem trực tiếp trong trang. Các định dạng khác vui lòng tải về máy tính.</p>
                        <a class="law-open-btn primary-action" href="${escapeHtml(encodedPath)}" download>
                            <i class="fa-solid fa-download" aria-hidden="true"></i> Tải tệp tin
                        </a>
                    </div>
                </div>
            `;
        }

        async function loadDocxViewer(encodedPath, label) {
            const container = document.getElementById('docxViewerContainer');
            if (!container) return;

            try {
                const response = await fetch(encodedPath);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const arrayBuffer = await response.arrayBuffer();

                const mammothRenderer = window.mammoth || (typeof mammoth !== 'undefined' ? mammoth : null);
                if (!mammothRenderer || typeof mammothRenderer.convertToHtml !== 'function') {
                    throw new Error('Mammoth renderer not loaded');
                }

                const result = await mammothRenderer.convertToHtml({ arrayBuffer });
                const currentContainer = document.getElementById('docxViewerContainer');
                if (!currentContainer) return;

                currentContainer.innerHTML = `
                    <div class="docx-viewer-page">
                        ${result.value || '<p>Biểu mẫu trống.</p>'}
                    </div>
                `;
            } catch (error) {
                console.warn('Cannot render docx in-browser:', error);
                const target = document.getElementById('docxViewerContainer');
                if (target) {
                    target.innerHTML = `
                        <div class="viewer-fallback">
                            <div class="viewer-fallback-inner">
                                <h4>Không thể hiển thị trực tiếp biểu mẫu</h4>
                                <p class="library-viewer-note">Biểu mẫu định dạng DOCX có thể tải về để mở và chỉnh sửa trực tiếp trên Microsoft Word hoặc bộ phần mềm văn phòng của bạn.</p>
                                <a class="law-open-btn primary-action" href="${escapeHtml(encodedPath)}" download>
                                    <i class="fa-solid fa-download" aria-hidden="true"></i> Tải tệp tin (.docx)
                                </a>
                            </div>
                        </div>
                    `;
                }
            }
        }

        function openDocViewer(sttId, fileIndex = 0, pageNumber = null) {
            const doc = LEGAL_DOCS.find(d => d.stt === sttId);
            const files = getLocalDocFiles(doc);
            if (!doc || !files.length) {
                openDocModal(sttId);
                return;
            }

            const safeIndex = Math.min(Math.max(fileIndex, 0), files.length - 1);
            const activeFile = files[safeIndex];
            document.getElementById('viewerDocTitle').innerText = doc.id;
            document.getElementById('viewerDocSubtitle').innerText = `${activeFile.label} - ${doc.title}`;

            document.getElementById('viewerFileTabs').innerHTML = files.map((file, index) => `
                <button class="viewer-file-tab ${index === safeIndex ? 'active' : ''}" onclick="openDocViewer(${sttId}, ${index})">
                    ${escapeHtml(file.label)}
                </button>
            `).join('');

            document.getElementById('viewerFrameWrap').innerHTML = renderViewerFrame(doc, activeFile, safeIndex, pageNumber);
            document.getElementById('docViewerModal').style.display = 'flex';
        }

        function openLegalProvisionSource(docId, sourcePath, pageNumber = null) {
            const normalizedDocId = typeof normalizeLegalDocId === 'function'
                ? normalizeLegalDocId(docId)
                : String(docId || '').toUpperCase().replace(/\s+/g, '');
            const doc = LEGAL_DOCS.find(item => {
                const candidateId = typeof normalizeLegalDocId === 'function'
                    ? normalizeLegalDocId(item.id)
                    : String(item.id || '').toUpperCase().replace(/\s+/g, '');
                return candidateId === normalizedDocId;
            });
            const normalizedPath = String(sourcePath || '').replace(/\\/g, '/');

            if (doc) {
                const fileIndex = getLocalDocFiles(doc).findIndex(file => (
                    String(file?.path || '').replace(/\\/g, '/') === normalizedPath
                ));
                if (fileIndex >= 0) {
                    openDocViewer(doc.stt, fileIndex, pageNumber);
                    return;
                }
            }

            const pageHash = Number.isInteger(Number(pageNumber)) && Number(pageNumber) > 0
                ? `#page=${Number(pageNumber)}`
                : '';
            openSafeLocalAsset(`${normalizedPath}${pageHash}`);
        }

        function closeDocViewer() {
            document.getElementById('docViewerModal').style.display = 'none';
            document.getElementById('viewerFrameWrap').innerHTML = '';
            const headerActions = document.getElementById('viewerHeaderActions');
            if (headerActions) headerActions.innerHTML = '';
        }

        function renderLibraryDocId(docId) {
            const value = String(docId || '');
            const correctionMatch = value.match(/^(Sửa đổi 1:\d{4})\s+(QCVN\s.+)$/);

            if (correctionMatch) {
                return `${escapeHtml(correctionMatch[1])}<br>${escapeHtml(correctionMatch[2])}`;
            }

            return escapeHtml(value);
        }

        function getLibraryTypeLabel(type) {
            return type === 'Văn bản hợp nhất' ? 'VBHN' : type;
        }

        function getUploadedLibraryResources() {
            const resources = window.dLegalSharedResources?.get?.('library');
            return Array.isArray(resources) ? resources : [];
        }

        function getUploadedResourceDate(resource) {
            const source = resource?.file?.uploadedAt || resource?.createdAt;
            const date = source?.toDate?.() || new Date(source || 0);
            return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
        }

        function matchesUploadedLibraryResource(resource, searchValue) {
            const type = String(resource.type || 'Tài liệu nội bộ');
            const field = String(resource.field || 'Nội bộ');
            if (currentLibFieldFilter !== 'all' && currentLibFieldFilter !== field) return false;
            if (currentLibTypeFilter !== 'all' && currentLibTypeFilter !== type) return false;
            if (!searchValue) return true;
            return [resource.documentNumber, resource.title, type, field, resource.basis, resource.source, resource.file?.name]
                .some(value => String(value || '').toLowerCase().includes(searchValue));
        }

        function appendUploadedLibraryResource(tableBody, resource, displayIndex) {
            const type = String(resource.type || 'Tài liệu nội bộ');
            const title = String(resource.title || resource.file?.name || 'Tài liệu nội bộ');
            const documentNumber = String(resource.documentNumber || 'Tài liệu nội bộ');
            const field = String(resource.field || 'Nội bộ');
            const basis = String(resource.basis || resource.source || '—');
            const uploadedDate = getUploadedResourceDate(resource);
            const issueDate = String(resource.issueDate || uploadedDate);
            const effectiveDate = String(resource.effectiveDate || '—');
            const safeResourceId = escapeHtml(resource.id);
            const tr = document.createElement('tr');
            tr.className = 'library-doc-row library-uploaded-doc-row';
            tr.innerHTML = `
                <td>${displayIndex}</td>
                <td><strong>${escapeHtml(documentNumber)}</strong></td>
                <td>${escapeHtml(getLibraryTypeLabel(type))}</td>
                <td><div class="library-table-doc-title">${escapeHtml(title)}</div><span class="library-table-doc-summary">${escapeHtml(resource.file?.name || '')}</span></td>
                <td><span class="library-field-text">${escapeHtml(field)}</span></td>
                <td>${escapeHtml(basis)}</td>
                <td>${escapeHtml(issueDate)}</td>
                <td>${escapeHtml(effectiveDate)}</td>
                <td class="library-table-action-cell">
                    <button class="action-btn-custom library-table-open-button" onclick="event.stopPropagation(); window.dLegalSharedResources?.open?.('library', '${safeResourceId}')">
                        ${libraryT('library.mobile.openFile', {}, 'Mở tệp')} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                    </button>
                </td>
                <td class="library-mobile-card-cell" colspan="9">
                    <article class="library-mobile-doc-card" aria-label="${escapeHtml(title)}">
                        <header class="library-mobile-doc-head">
                            <span class="library-mobile-doc-icon" aria-hidden="true"><i class="fa-regular fa-file-lines" aria-hidden="true"></i></span>
                            <div class="library-mobile-doc-heading">
                                <h3>${escapeHtml(title)}</h3>
                                <p>${escapeHtml(documentNumber)}</p>
                            </div>
                            <span class="library-mobile-doc-index" aria-label="${escapeHtml(libraryT('library.mobile.indexAria', { index: displayIndex }, `Số thứ tự ${displayIndex}`))}">${displayIndex}</span>
                        </header>
                        <p class="library-mobile-doc-summary">${escapeHtml(resource.file?.name || 'Tài liệu nội bộ')}</p>
                        <dl class="library-mobile-doc-meta">
                            <div class="library-mobile-doc-meta-row basis"><dt><i class="fa-solid fa-landmark" aria-hidden="true"></i><span>${libraryT('library.mobile.basis', {}, 'Căn cứ')}</span></dt><dd>${escapeHtml(basis)}</dd></div>
                            <div class="library-mobile-doc-meta-row type"><dt><i class="fa-solid fa-file-contract" aria-hidden="true"></i><span>${libraryT('library.mobile.type', {}, 'Loại văn bản')}</span></dt><dd><span class="library-tag-type-badge">${escapeHtml(getLibraryTypeLabel(type))}</span></dd></div>
                            <div class="library-mobile-doc-meta-row field"><dt><i class="fa-solid fa-layer-group" aria-hidden="true"></i><span>${libraryT('library.mobile.field', {}, 'Lĩnh vực')}</span></dt><dd>${escapeHtml(field)}</dd></div>
                            <div class="library-mobile-doc-meta-row dates"><dt><i class="fa-regular fa-calendar-days" aria-hidden="true"></i></dt><dd>${escapeHtml(libraryT('library.mobile.dates', { issueDate, effectiveDate }, `Ban hành: ${issueDate} | Hiệu lực: ${effectiveDate}`))}</dd></div>
                        </dl>
                        <button type="button" class="library-mobile-doc-open" onclick="event.stopPropagation(); window.dLegalSharedResources?.open?.('library', '${safeResourceId}')"><span>${libraryT('library.mobile.openFile', {}, 'Mở tệp')}</span><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></button>
                    </article>
                </td>
            `;
            tableBody.appendChild(tr);
        }

        function renderLibrary() {
            renderLibraryDropdownFilters();

            const tableBody = document.getElementById('libraryTableBody');
            tableBody.innerHTML = '';

            const searchInput = document.getElementById('libSearchInput');
            if (searchInput && !searchInput.dataset.urlStateApplied) {
                searchInput.value = window.DLegalUiState?.readUiState?.(window.location.search)?.libQuery || '';
                searchInput.dataset.urlStateApplied = 'true';
            }
            const searchVal = searchInput?.value.toLocaleLowerCase('vi').trim() || '';

            const legalEntries = LEGAL_DOCS
                .filter(doc => matchesLegalLibraryDocument(doc, searchVal))
                .map(doc => ({ kind: 'legal', value: doc }));
            const uploadedEntries = getUploadedLibraryResources()
                .filter(resource => matchesUploadedLibraryResource(resource, searchVal))
                .map(resource => ({ kind: 'uploaded', value: resource }));
            const entries = [...legalEntries, ...uploadedEntries]
                .map((entry, index) => ({ ...entry, displayIndex: index + 1 }));
            const compactMode = window.matchMedia?.('(max-width: 600px)')?.matches === true;
            const pageSize = compactMode ? LIBRARY_MOBILE_PAGE_SIZE : Math.max(1, entries.length);
            const pagination = window.DLegalUiState?.paginateItems?.(entries, currentLibraryPage, pageSize) || {
                items: entries,
                page: 1,
                pageSize,
                pageCount: 1,
                total: entries.length,
                start: entries.length ? 1 : 0,
                end: entries.length
            };
            currentLibraryPage = pagination.page;

            pagination.items.filter(entry => entry.kind === 'legal').forEach(entry => {
                const doc = entry.value;
                // Lọc theo lĩnh vực
                if (currentLibFieldFilter !== 'all' && doc.field !== currentLibFieldFilter) {
                    return;
                }

                // Lọc theo loại văn bản
                if (currentLibTypeFilter !== 'all' && doc.type !== currentLibTypeFilter) {
                    return;
                }

                // Lọc theo từ khóa
                if (searchVal) {
                    const matches = doc.id.toLowerCase().includes(searchVal) ||
                                    doc.title.toLowerCase().includes(searchVal) ||
                                    doc.summary.toLowerCase().includes(searchVal) ||
                                    doc.field.toLowerCase().includes(searchVal);
                    if (!matches) return;
                }

                const tr = document.createElement('tr');
                const hasLocalFiles = getLocalDocFiles(doc).length > 0;
                const displayIndex = entry.displayIndex;
                const mobileDisplayTitle = getMobileLibraryTitle(doc);
                tr.className = 'library-doc-row';
                tr.tabIndex = 0;
                tr.setAttribute(
                    'aria-label',
                    libraryT('library.mobile.openDocumentAria', { title: doc.title }, `Mở văn bản ${doc.title}`)
                );
                tr.addEventListener('click', () => openDocModal(doc.stt));
                tr.addEventListener('keydown', event => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    openDocModal(doc.stt);
                });
                tr.innerHTML = `
                    <td>${displayIndex}</td>
                    <td><strong>${renderLibraryDocId(doc.id)}</strong></td>
                    <td>${escapeHtml(getLibraryTypeLabel(doc.type))}</td>
                    <td><div class="library-table-doc-title">${escapeHtml(doc.title)}</div><span class="library-table-doc-summary">${escapeHtml(doc.summary)}</span></td>
                    <td><span class="library-field-text">${escapeHtml(doc.field)}</span></td>
                    <td>${escapeHtml(doc.basis)}</td>
                    <td>${escapeHtml(doc.issue_date)}</td>
                    <td>${escapeHtml(doc.effective_date)}</td>
                    <td class="library-table-action-cell">
                        <button class="action-btn-custom library-table-open-button" onclick="event.stopPropagation(); ${hasLocalFiles ? `openLocalDoc(${doc.stt})` : `openDocModal(${doc.stt})`}">
                            ${libraryT('library.mobile.openDocument', {}, 'Mở văn bản')} <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                        </button>
                    </td>
                    <td class="library-mobile-card-cell" colspan="9">
                        <article class="library-mobile-doc-card" aria-label="${escapeHtml(mobileDisplayTitle)}">
                            <header class="library-mobile-doc-head">
                                <span class="library-mobile-doc-icon" aria-hidden="true">
                                    <i class="fa-regular fa-file-lines" aria-hidden="true"></i>
                                </span>
                                <div class="library-mobile-doc-heading">
                                    <h3>${escapeHtml(mobileDisplayTitle)}</h3>
                                    <p>${renderLibraryDocId(doc.id)}</p>
                                </div>
                                <span class="library-mobile-doc-index" aria-label="${escapeHtml(libraryT('library.mobile.indexAria', { index: displayIndex }, `Số thứ tự ${displayIndex}`))}">${displayIndex}</span>
                            </header>
                            <p class="library-mobile-doc-summary">${escapeHtml(doc.summary)}</p>
                            <dl class="library-mobile-doc-meta">
                                <div class="library-mobile-doc-meta-row basis">
                                    <dt><i class="fa-solid fa-landmark" aria-hidden="true"></i><span>${libraryT('library.mobile.basis', {}, 'Căn cứ')}</span></dt>
                                    <dd>${escapeHtml(doc.basis)}</dd>
                                </div>
                                <div class="library-mobile-doc-meta-row type">
                                    <dt><i class="fa-solid fa-file-contract" aria-hidden="true"></i><span>${libraryT('library.mobile.type', {}, 'Loại văn bản')}</span></dt>
                                    <dd><span class="library-tag-type-badge">${escapeHtml(getLibraryTypeLabel(doc.type))}</span></dd>
                                </div>
                                <div class="library-mobile-doc-meta-row field">
                                    <dt><i class="fa-solid fa-layer-group" aria-hidden="true"></i><span>${libraryT('library.mobile.field', {}, 'Lĩnh vực')}</span></dt>
                                    <dd>${escapeHtml(doc.field)}</dd>
                                </div>
                                <div class="library-mobile-doc-meta-row dates">
                                    <dt><i class="fa-regular fa-calendar-days" aria-hidden="true"></i></dt>
                                    <dd>${escapeHtml(libraryT('library.mobile.dates', { issueDate: doc.issue_date, effectiveDate: doc.effective_date }, `Ban hành: ${doc.issue_date} | Hiệu lực: ${doc.effective_date}`))}</dd>
                                </div>
                            </dl>
                            <button type="button"
                                    class="library-mobile-doc-open"
                                    aria-label="${escapeHtml(libraryT('library.mobile.openDocumentAria', { title: doc.title }, `Mở văn bản ${doc.title}`))}"
                                    onclick="event.stopPropagation(); ${hasLocalFiles ? `openLocalDoc(${doc.stt})` : `openDocModal(${doc.stt})`}">
                                <span>${libraryT('library.mobile.openDocument', {}, 'Mở văn bản')}</span>
                                <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                            </button>
                        </article>
                    </td>
                `;

                tableBody.appendChild(tr);
            });

            pagination.items.filter(entry => entry.kind === 'uploaded').forEach(entry => {
                appendUploadedLibraryResource(tableBody, entry.value, entry.displayIndex);
            });
            renderLibraryPagination(pagination, compactMode);
            syncLibraryUrlState();
        }

        function getLibraryFieldOptions() {
            return [...new Set([
                ...LEGAL_DOCS.map(doc => doc.field),
                ...getUploadedLibraryResources().map(resource => resource.field || 'Nội bộ')
            ].filter(Boolean))];
        }

        function renderLibraryDropdownFilters() {
            const fields = getLibraryFieldOptions();
            if (currentLibFieldFilter !== 'all' && !fields.includes(currentLibFieldFilter)) {
                currentLibFieldFilter = 'all';
            }

            const fieldSelect = document.getElementById('libFieldSelect');
            if (fieldSelect) {
                const currentValue = currentLibFieldFilter;
                fieldSelect.innerHTML = `<option value="all">${libraryT('library.allFields', {}, 'Tất cả lĩnh vực')}</option>` +
                    fields.map(field => `<option value="${escapeHtml(field)}">${escapeHtml(field)}</option>`).join('');
                fieldSelect.value = fields.includes(currentValue) ? currentValue : 'all';
            }

            const typeSelect = document.getElementById('libTypeSelect');
            if (typeSelect) {
                const types = [...new Set([
                    ...LEGAL_DOCS.map(doc => doc.type),
                    ...getUploadedLibraryResources().map(resource => resource.type || 'Tài liệu nội bộ')
                ].filter(Boolean))];
                typeSelect.innerHTML = `<option value="all">${libraryT('library.allTypes', {}, 'Tất cả loại văn bản')}</option>` +
                    types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');
                typeSelect.value = types.includes(currentLibTypeFilter) ? currentLibTypeFilter : 'all';
            }
        }

        function filterLibraryField(fieldVal) {
            currentLibFieldFilter = fieldVal;
            currentLibraryPage = 1;
            renderLibrary();
        }

        function filterLibraryType(typeVal) {
            currentLibTypeFilter = typeVal;
            currentLibraryPage = 1;
            renderLibrary();
        }

        let libSearchDebounceTimer = null;
        function handleLibSearch(event = null) {
            if (event && event.isComposing) return;
            const runSearch = () => {
                currentLibraryPage = 1;
                renderLibrary();
            };
            if (event && (event.type === 'input' || event.type === 'keyup')) {
                clearTimeout(libSearchDebounceTimer);
                libSearchDebounceTimer = setTimeout(runSearch, 150);
            } else {
                clearTimeout(libSearchDebounceTimer);
                runSearch();
            }
        }

        document.getElementById('libSearchInput')?.addEventListener('compositionend', () => {
            clearTimeout(libSearchDebounceTimer);
            currentLibraryPage = 1;
            renderLibrary();
        });

        window.addEventListener('resize', () => {
            const nextCompactMode = window.matchMedia?.('(max-width: 600px)')?.matches === true;
            if (nextCompactMode === libraryCompactMode) return;
            libraryCompactMode = nextCompactMode;
            currentLibraryPage = 1;
            renderLibrary();
        });

        // -------------------------------------------------------------
        // MODAL DOCUMENT READER LOGIC
        // -------------------------------------------------------------

        const LEGAL_BASIS_DETAILS = [
            {
                keys: ['khoản 1 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD'],
                title: 'Thông tư 16/2025/TT-BXD - Điều 2 khoản 1, được sửa đổi bởi Thông tư 43/2025/TT-BXD',
                content: '1. Hồ sơ nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn được phê duyệt hoặc chấp thuận là hồ sơ bằng bản giấy được cơ quan có thẩm quyền đóng dấu xác nhận.'
            },
            {
                keys: ['điểm d khoản 2 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD'],
                title: 'Thông tư 16/2025/TT-BXD - Điều 2 khoản 2 điểm d, được sửa đổi bởi Thông tư 43/2025/TT-BXD',
                content: 'd) Hồ sơ điện tử quy hoạch đô thị và nông thôn phải được xây dựng đồng thời trong quá trình lập, thẩm định, phê duyệt nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn; bảo đảm đáp ứng yêu cầu đối với việc quản lý, khai thác, sử dụng cơ sở dữ liệu quy hoạch đô thị và nông thôn;'
            },
            {
                keys: ['khoản 4 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD'],
                title: 'Thông tư 16/2025/TT-BXD - Điều 2 khoản 4, được sửa đổi bởi Thông tư 43/2025/TT-BXD',
                content: '4. Hồ sơ trình thẩm định a) Tờ trình đề nghị thẩm định nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn; b) Hồ sơ bản giấy thể hiện nội dung và thành phần hồ sơ nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn bảo đảm theo quy định tại Chương II, Chương III của Thông tư này; c) Hồ sơ điện tử theo quy định tại khoản 2 Điều này.'
            },
            {
                keys: ['khoản 5 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD'],
                title: 'Thông tư 16/2025/TT-BXD - Điều 2 khoản 5, được sửa đổi bởi Thông tư 43/2025/TT-BXD',
                content: '5. Hồ sơ trình phê duyệt a) Tờ trình đề nghị phê duyệt nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn; b) Hồ sơ bản giấy thể hiện nội dung và thành phần hồ sơ nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn bảo đảm theo quy định tại Chương II, Chương III của Thông tư này; c) Báo cáo thẩm định nhiệm vụ quy hoạch, quy hoạch đô thị và nông thôn; d) Hồ sơ điện tử theo quy định tại khoản 2 Điều này.'
            },
            {
                keys: ['khoản 1, 3 Điều 28 NĐ 207/2026/NĐ-CP', 'Điều 28 NĐ 207/2026/NĐ-CP'],
                title: 'Nghị định 207/2026/NĐ-CP - Điều 28',
                content: 'Quy định trách nhiệm lập hồ sơ hoàn thành công trình. Chủ đầu tư tổ chức lập, tập hợp hồ sơ hoàn thành công trình sau nghiệm thu; hồ sơ có thể lập riêng theo hạng mục, gói thầu, giai đoạn hoặc phân kỳ nếu dự án được nghiệm thu, bàn giao theo từng phần.'
            },
            {
                keys: ['khoản 2, 3, 5 Điều 30 NĐ 207/2026/NĐ-CP', 'Điều 30 NĐ 207/2026/NĐ-CP'],
                title: 'Nghị định 207/2026/NĐ-CP - Điều 30',
                content: 'Quy định việc bàn giao hồ sơ hoàn thành công trình. Nhà thầu bàn giao hồ sơ hoàn công, tài liệu quản lý chất lượng và quy trình vận hành, bảo trì cho chủ đầu tư; chủ đầu tư kiểm tra, tiếp nhận, quản lý và lưu trữ hồ sơ theo quy định.'
            },
            {
                keys: ['khoản 1, 2, 4 Điều 33 NĐ 207/2026/NĐ-CP', 'Điều 33 NĐ 207/2026/NĐ-CP'],
                title: 'Nghị định 207/2026/NĐ-CP - Điều 33',
                content: 'Quy định bảo hành công trình xây dựng. Chủ đầu tư yêu cầu nhà thầu thực hiện nghĩa vụ bảo hành, theo dõi, kiểm tra và nghiệm thu việc hoàn thành bảo hành trước khi xác nhận kết thúc trách nhiệm bảo hành.'
            },
            {
                keys: ['Điều 34, 35, 36, 38 NĐ 207/2026/NĐ-CP', 'Điều 34 NĐ 207/2026/NĐ-CP', 'Điều 35 NĐ 207/2026/NĐ-CP', 'Điều 36 NĐ 207/2026/NĐ-CP', 'Điều 38 NĐ 207/2026/NĐ-CP'],
                title: 'Nghị định 207/2026/NĐ-CP - Các điều 34, 35, 36, 38',
                content: 'Quy định về bảo trì công trình xây dựng, gồm lập và quản lý quy trình bảo trì, thực hiện kế hoạch bảo trì, kiểm tra, đánh giá an toàn trong quá trình khai thác, và xử lý khi công trình có dấu hiệu mất an toàn hoặc không đáp ứng yêu cầu sử dụng.'
            },
            {
                keys: ['Điều 28 Luật Xây dựng 2025'],
                title: 'Luật Xây dựng 2025 - Điều 28',
                content: 'Quy định nguyên tắc và trường hợp điều chỉnh dự án đầu tư xây dựng khi có thay đổi về mục tiêu, quy mô, địa điểm, giải pháp thiết kế chủ yếu, tổng mức đầu tư, tiến độ hoặc yêu cầu quản lý làm ảnh hưởng đến nội dung dự án đã được phê duyệt.'
            },
            {
                keys: ['Điều 40 NĐ 217/2026/NĐ-CP', 'khoản 2 Điều 40 NĐ 217/2026/NĐ-CP', 'khoản 3 Điều 40 NĐ 217/2026/NĐ-CP', 'khoản 4 Điều 40 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 40',
                content: 'Quy định trình tự, hồ sơ và thẩm quyền thẩm định, phê duyệt điều chỉnh dự án đầu tư xây dựng. Khi điều chỉnh làm thay đổi các nội dung chủ yếu của dự án, chủ đầu tư phải lập hồ sơ điều chỉnh và trình thẩm định, phê duyệt theo thẩm quyền tương ứng.'
            },
            {
                keys: ['khoản 3, 4 Điều 50', 'Điều 51', 'Điều 61 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Các điều 50, 51, 61',
                content: 'Quy định các nội dung liên quan cấp, điều chỉnh và quản lý giấy phép xây dựng trong trường hợp cải tạo, sửa chữa, thay đổi kết cấu, công năng hoặc mở rộng công trình; dự án phải rà soát yêu cầu thẩm định, cấp phép và điều chỉnh giấy phép trước khi thi công phần thay đổi.'
            },
            {
                keys: ['Điều 43 Luật Xây dựng 2025'],
                title: 'Luật Xây dựng 2025 - Điều 43',
                content: 'Quy định yêu cầu về giấy phép xây dựng, điều kiện cấp phép và trách nhiệm thực hiện xây dựng theo giấy phép được cấp, bao gồm trường hợp điều chỉnh giấy phép khi nội dung xây dựng thay đổi so với giấy phép hiện hữu.'
            },
            {
                keys: ['khoản 1 Điều 24 NĐ 207/2026/NĐ-CP'],
                title: 'Nghị định 207/2026/NĐ-CP - Điều 24 khoản 1',
                content: 'Quy định việc kiểm tra công tác nghiệm thu trong quá trình thi công và trước khi đưa công trình vào khai thác, sử dụng đối với công trình thuộc diện cơ quan nhà nước có thẩm quyền kiểm tra.'
            },
            {
                keys: ['khoản 6 Điều 29 NĐ 207/2026/NĐ-CP'],
                title: 'Nghị định 207/2026/NĐ-CP - Điều 29 khoản 6',
                content: 'Quy định điều kiện nghiệm thu hoàn thành hạng mục công trình, công trình xây dựng để đưa vào khai thác, sử dụng sau khi các yêu cầu về chất lượng, an toàn và hồ sơ nghiệm thu đã được đáp ứng.'
            },
            {
                keys: ['Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP'],
                title: 'Nghị quyết 66.18/2026/NQ-CP - Phụ lục I.1 phần C mục 2',
                content: 'Quy định nhóm nội dung cắt giảm, đơn giản hóa thủ tục hành chính liên quan phòng cháy, chữa cháy. Trong quy trình này, căn cứ được dùng để nhận diện các thủ tục PCCC được rút gọn hoặc chuyển sang cơ chế hậu kiểm theo phạm vi phụ lục.'
            },
            {
                keys: ['điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP'],
                title: 'Nghị định 105/2025/NĐ-CP - Điều 9 khoản 2 điểm e',
                content: 'Quy định nội dung thẩm duyệt thiết kế về phòng cháy, chữa cháy đối với trường hợp cải tạo, điều chỉnh hoặc thay đổi công năng, giải pháp PCCC của công trình thuộc diện thẩm duyệt.'
            },
            {
                keys: ['Phụ lục III NĐ 105/2025/NĐ-CP'],
                title: 'Nghị định 105/2025/NĐ-CP - Phụ lục III',
                content: 'Danh mục dự án, công trình thuộc diện thẩm duyệt thiết kế về phòng cháy, chữa cháy. Căn cứ này dùng để xác định dự án có phải nộp hồ sơ thẩm duyệt PCCC tại cơ quan Công an hay không.'
            },
            {
                keys: ['khoản 1 Điều 6 NĐ 105/2025/NĐ-CP'],
                title: 'Nghị định 105/2025/NĐ-CP - Điều 6 khoản 1',
                content: 'Quy định đối tượng thuộc diện thẩm duyệt thiết kế về phòng cháy, chữa cháy; dự án, công trình thuộc danh mục phải được thẩm duyệt trước khi triển khai các bước tiếp theo theo quy định.'
            },
            {
                keys: ['khoản 1 Điều 9 NĐ 105/2025/NĐ-CP'],
                title: 'Nghị định 105/2025/NĐ-CP - Điều 9 khoản 1',
                content: 'Quy định thành phần hồ sơ đề nghị thẩm duyệt thiết kế về phòng cháy, chữa cháy, gồm văn bản đề nghị, hồ sơ thiết kế và các tài liệu pháp lý, kỹ thuật liên quan đến công trình.'
            },
            {
                keys: ['điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP'],
                title: 'Nghị định 105/2025/NĐ-CP - Điều 9 khoản 4 điểm a',
                content: 'Quy định cách thức nộp, tiếp nhận và xử lý hồ sơ thẩm duyệt thiết kế PCCC tại cơ quan có thẩm quyền theo trình tự thủ tục của nghị định.'
            },
            {
                keys: ['khoản 2 Điều 9 NĐ 105/2025/NĐ-CP', 'điểm a khoản 2 Điều 9', 'điểm b khoản 2 Điều 9', 'điểm c khoản 2 Điều 9', 'điểm d khoản 2 Điều 9'],
                title: 'Nghị định 105/2025/NĐ-CP - Điều 9 khoản 2',
                content: 'Quy định nội dung thẩm duyệt thiết kế PCCC, bao gồm giải pháp ngăn cháy, thoát nạn, hệ thống báo cháy, chữa cháy, cấp nước chữa cháy, chống tụ khói, chống sét và các yêu cầu an toàn PCCC khác theo tính chất công trình.'
            },
            {
                keys: ['Phụ lục IX phần A mục VII khoản 4 điểm b NQ 66.19/2026/NQ-CP'],
                title: 'Nghị quyết 66.19/2026/NQ-CP - Phụ lục IX phần A mục VII khoản 4 điểm b',
                content: 'Quy định nội dung cắt giảm, đơn giản hóa thủ tục môi trường liên quan giấy phép môi trường và vận hành thử nghiệm công trình xử lý chất thải, dùng để rà soát điều kiện nộp hồ sơ và rút ngắn bước thủ tục trong quy trình.'
            },
            {
                keys: ['Điều 44 Luật BVMT 2020'],
                title: 'Luật Bảo vệ môi trường 2020 - Điều 44',
                content: 'Quy định về giấy phép môi trường. Dự án thuộc đối tượng phải có giấy phép môi trường phải được cấp giấy phép trước khi vận hành thử nghiệm công trình xử lý chất thải hoặc trước khi vận hành chính thức theo trường hợp pháp luật quy định.'
            },
            {
                keys: ['Điều 111, 112 Luật BVMT 2020', 'Điều 111 Luật BVMT 2020', 'Điều 112 Luật BVMT 2020'],
                title: 'Luật Bảo vệ môi trường 2020 - Các điều 111, 112',
                content: 'Quy định quan trắc môi trường, quan trắc nước thải, khí thải và trách nhiệm thực hiện quan trắc trong quá trình vận hành. Dự án phải thực hiện quan trắc theo giấy phép môi trường, quy chuẩn kỹ thuật và yêu cầu quản lý môi trường.'
            },
            {
                keys: ['khoản 2 Điều 97 Nghị định 08/2022/NĐ-CP'],
                title: 'Nghị định 08/2022/NĐ-CP - Điều 97 khoản 2',
                content: 'Quy định các trường hợp và yêu cầu quan trắc chất thải trong quá trình vận hành, làm căn cứ xác định dự án trong khu công nghiệp có được miễn hoặc giảm một số nội dung quan trắc định kỳ hay không.'
            },
            {
                keys: ['điểm i khoản 1 Điều 26 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 26 khoản 1 điểm i',
                content: 'Quy định thành phần hồ sơ, nội dung thẩm định báo cáo nghiên cứu khả thi, trong đó có yêu cầu về căn cứ quy hoạch, bản vẽ quy hoạch hoặc tổng mặt bằng làm cơ sở xem xét sự phù hợp của dự án.'
            },
            {
                keys: ['điểm d khoản 2 Điều 35 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 35 khoản 2 điểm d',
                content: 'd) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này;'
            },
            {
                keys: ['điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 35 khoản 2 điểm đ',
                content: 'đ) Các văn bản thỏa thuận, xác nhận về đấu nối hạ tầng kỹ thuật của dự án; văn bản chấp thuận độ cao công trình theo quy định của Chính phủ về quản lý độ cao chướng ngại vật hàng không và các trận địa quản lý, bảo vệ vùng trời tại Việt Nam (trường hợp dự án không thuộc khu vực hoặc đối tượng có yêu cầu lấy ý kiến thống nhất về bề mặt quản lý độ cao công trình tại giai đoạn phê duyệt quy hoạch xây dựng) (nếu có);'
            },
            {
                keys: ['khoản 1 Điều 38 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 38 khoản 1',
                content: '1. Việc đánh giá sự phù hợp của thiết kế xây dựng tại Báo cáo nghiên cứu khả thi với quy hoạch sử dụng làm căn cứ lập dự án gồm các nội dung sau: a) Đối với dự án hạ tầng kỹ thuật khung: đánh giá sự phù hợp về định hướng, bố trí hệ thống công trình hạ tầng kỹ thuật nêu trong nội dung quy hoạch sử dụng làm căn cứ lập dự án; b) Đối với dự án sử dụng quy hoạch chi tiết đô thị và nông thôn làm căn cứ lập dự án: đánh giá sự phù hợp của thiết kế xây dựng với chức năng sử dụng đất, quy mô dân số (nếu có), diện tích, chỉ tiêu sử dụng đất quy hoạch, các yêu cầu tổ chức không gian, kiến trúc cảnh quan được xác định tại nội dung hồ sơ quy hoạch; c) Đối với dự án sử dụng quy hoạch chi tiết ngành, phương án tuyến công trình, vùng tuyến công trình, vị trí công trình được cơ quan có thẩm quyền chấp thuận làm căn cứ lập dự án: đánh giá sự phù hợp về vị trí, hướng tuyến, vùng tuyến (đối với công trình xây dựng theo tuyến), thông số kỹ thuật chủ yếu của thiết kế xây dựng với các thông tin tại quy hoạch chi tiết ngành hoặc với các thông tin tại phương án tuyến công trình, vùng tuyến công trình, vị trí công trình được cơ quan có thẩm quyền chấp thuận; d) Đối với dự án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng: đánh giá sự phù hợp của thiết kế xây dựng với chỉ tiêu sử dụng mặt bằng xây dựng, vị trí, địa điểm, quy mô, vật liệu, chiều cao, mật độ, tỷ lệ dự kiến và thời gian tồn tại của các công trình, định hướng đấu nối hệ thống hạ tầng kỹ thuật, giao thông tại Đề án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng; phương án quản lý rừng bền vững (nếu có).'
            },
            {
                keys: ['khoản 2 Điều 38 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 38 khoản 2',
                content: '2. Kiểm tra danh mục văn bản thỏa thuận hoặc hướng dẫn kết nối với hệ thống hạ tầng kỹ thuật bên ngoài dự án.'
            },
            {
                keys: ['khoản 2 Điều 35 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 35 khoản 2',
                content: 'Quy định thành phần hồ sơ trình thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt, gồm tờ trình, hồ sơ pháp lý, hồ sơ khảo sát, thiết kế, thuyết minh, dự toán và các tài liệu liên quan.'
            },
            {
                keys: ['điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 35 khoản 2 điểm h',
                content: 'h) Báo cáo nghiên cứu khả thi (gồm thuyết minh và hồ sơ thiết kế xây dựng được lập tại Báo cáo nghiên cứu khả thi); Báo cáo kết quả thẩm tra thiết kế xây dựng theo Mẫu số 02 Phụ lục I ban hành kèm theo Nghị định này (nếu có);'
            },
            {
                keys: ['khoản 1 Điều 27 Luật Xây dựng 2025', 'khoản 1 Điều 32 NĐ 217/2026/NĐ-CP', 'Phụ lục IV mục II NĐ 217/2026/NĐ-CP'],
                title: 'Luật Xây dựng 2025 và Nghị định 217/2026/NĐ-CP - Thẩm quyền thẩm định',
                content: 'Quy định thẩm quyền thẩm định báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng theo loại, cấp công trình, nguồn vốn và phạm vi quản lý; phụ lục dùng để xác định nhóm công trình thuộc thẩm quyền cụ thể.'
            },
            {
                keys: ['khoản 1 Điều 41 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 41 khoản 1',
                content: 'Quy định trách nhiệm chủ đầu tư tổ chức thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt trước khi phê duyệt và lựa chọn nhà thầu thi công hoặc tổng thầu EPC.'
            },
            {
                keys: ['điểm c khoản 2 Điều 41 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 41 khoản 2 điểm c',
                content: 'Quy định nội dung thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt, trong đó có việc kiểm tra sự phù hợp của giải pháp thiết kế, an toàn công trình và điều kiện triển khai thi công.'
            },
            {
                keys: ['khoản 3, 4 Điều 41 NĐ 217/2026/NĐ-CP'],
                title: 'Nghị định 217/2026/NĐ-CP - Điều 41 khoản 3, 4',
                content: 'Quy định việc thuê tổ chức, cá nhân đủ điều kiện năng lực để thẩm tra thiết kế làm cơ sở thẩm định, phê duyệt thiết kế xây dựng khi pháp luật hoặc người quyết định đầu tư yêu cầu.'
            }
        ];

        function normalizeBasisKey(value) {
            return String(value || '')
                .toLowerCase()
                .normalize('NFC')
                .replace(/\s+/g, ' ')
                .trim();
        }

        function splitBasisRefs(basis) {
            return String(basis || '')
                .split(';')
                .map(item => item.trim())
                .filter(Boolean);
        }

        function getLegalContentStatus(item = {}) {
            const legalReviewed = item.legalReviewed === true || item.verifiedVerbatim === true;
            const extractionValidated = legalReviewed || item.extractionValidated === true;
            const machineReadable = extractionValidated || item.machineReadable === true;
            return {
                legalReviewed,
                extractionValidated,
                machineReadable,
                verifiedVerbatim: legalReviewed
            };
        }

        function inferBasisContext(basis) {
            const text = String(basis || '');
            const patterns = [
                /\bNĐ\s+\d+\/\d+\/NĐ-CP\b/i,
                /\bNghị định\s+\d+\/\d+\/NĐ-CP\b/i,
                /\bNQ\s+\d+(?:\.\d+)?\/\d+\/NQ-CP\b/i,
                /\bTT\s+\d+\/\d+\/TT-[A-ZĐ-]+\b/i,
                /\bThông tư\s+\d+\/\d+\/TT-[A-ZĐ-]+\b/i,
                /\bLuật\s+[^;,.()]+?\s+\d{4}\b/i
            ];

            for (const pattern of patterns) {
                const match = text.match(pattern);
                if (match) return match[0];
            }

            return '';
        }

        function findBasisDetailMatches(value) {
            const normalized = normalizeBasisKey(value);
            if (!normalized) return [];

            const generatedDetails = (typeof LEGAL_BASIS_EXTRACTS !== 'undefined' ? LEGAL_BASIS_EXTRACTS : [])
                .map(item => {
                    const status = getLegalContentStatus(item);
                    return {
                        keys: [item.key],
                        docId: item.docId || '',
                        article: item.article || '',
                        title: item.title,
                        content: item.content,
                        sourcePath: item.sourcePath || '',
                        pageStart: item.pageStart || null,
                        pageEnd: item.pageEnd || null,
                        ...status,
                        contentKind: status.legalReviewed ? 'verbatim' : 'extract',
                        generated: true
                    };
                });

            const manualDetails = LEGAL_BASIS_DETAILS.map(item => ({
                ...item,
                legalReviewed: false,
                extractionValidated: false,
                machineReadable: false,
                verifiedVerbatim: false,
                contentKind: 'summary'
            }));
            const detailSources = [...generatedDetails, ...manualDetails];
            const matched = detailSources
                .map(item => {
                    const matchedKey = item.keys
                        .map(key => normalizeBasisKey(key))
                        .filter(key => normalized.includes(key))
                        .sort((a, b) => b.length - a.length)[0];
                    return matchedKey ? { ...item, matchedKey } : null;
                })
                .filter(Boolean)
                .sort((a, b) => b.matchedKey.length - a.matchedKey.length);

            const preciseMatched = matched.filter(item => !matched.some(other => {
                if (item === other) return false;
                return other.matchedKey.length > item.matchedKey.length && other.matchedKey.includes(item.matchedKey);
            }));

            return preciseMatched.filter((item, index, arr) => {
                const duplicateIndex = arr.findIndex(other => other.matchedKey === item.matchedKey);
                return duplicateIndex === index;
            });
        }

        function getStructuredBasisDetailItems(basis) {
            if (typeof resolveLegalBasisReferences !== 'function') return [];

            const provisionAssetLoaded = typeof LEGAL_PROVISIONS !== 'undefined' && Array.isArray(LEGAL_PROVISIONS);
            const provisions = provisionAssetLoaded
                ? LEGAL_PROVISIONS
                : [];
            const resolved = resolveLegalBasisReferences(basis, LEGAL_DOCS, provisions);

            return resolved.map(reference => {
                const locator = `Điều ${reference.article}${reference.docId ? ` ${reference.docId}` : ''}`;
                if (!provisionAssetLoaded) {
                    return {
                        title: locator,
                        content: 'Kho toàn văn chưa tải. Vui lòng tải lại trang để xem nội dung căn cứ.',
                        requestedBasis: locator,
                        docId: reference.docId,
                        article: reference.article,
                        hasExtract: false,
                        legalReviewed: false,
                        extractionValidated: false,
                        machineReadable: false,
                        verifiedVerbatim: false,
                        contentKind: 'unavailable'
                    };
                }
                if (!reference.provision) {
                    return {
                        title: locator,
                        content: `Chưa có toàn văn Điều ${reference.article}${reference.docId ? ` của văn bản ${reference.docId}` : ''} trong kho provision đã kiểm chứng. Cần bổ sung bản gốc có thể trích xuất hoặc OCR trước khi hiển thị nguyên văn.`,
                        requestedBasis: locator,
                        docId: reference.docId,
                        article: reference.article,
                        hasExtract: false,
                        legalReviewed: false,
                        extractionValidated: false,
                        machineReadable: false,
                        verifiedVerbatim: false,
                        contentKind: 'missing'
                    };
                }

                const status = getLegalContentStatus(reference.provision);
                return {
                    ...reference.provision,
                    requestedBasis: locator,
                    hasExtract: true,
                    ...status,
                    contentKind: status.legalReviewed ? 'verbatim' : 'extract'
                };
            });
        }

        function getLegacyBasisDetailItems(basis, selectedSegments = null) {
            const segments = Array.isArray(selectedSegments) ? selectedSegments : splitBasisRefs(basis);
            const context = inferBasisContext(basis);
            const sourceSegments = Array.isArray(selectedSegments)
                ? segments
                : segments.length ? segments : [basis];
            const items = [];

            sourceSegments.forEach(segment => {
                const lookupValues = [segment];
                if (context && !normalizeBasisKey(segment).includes(normalizeBasisKey(context))) {
                    lookupValues.push(`${segment} ${context}`);
                }

                const detailMatches = lookupValues
                    .flatMap(value => findBasisDetailMatches(value))
                    .filter((item, index, arr) => arr.findIndex(other => other.title === item.title) === index);

                if (detailMatches.length) {
                    detailMatches.forEach(item => {
                        const status = getLegalContentStatus(item);
                        items.push({
                            ...item,
                            requestedBasis: segment,
                            hasExtract: true,
                            ...status,
                            contentKind: status.legalReviewed ? 'verbatim' : (item.contentKind || 'summary')
                        });
                    });
                } else {
                    items.push({
                        title: segment || 'Căn cứ pháp lý',
                        content: 'Căn cứ này chưa có locator Điều/Khoản/Mục đủ rõ hoặc chưa có toàn văn tương ứng trong kho provision đã kiểm chứng.',
                        requestedBasis: segment,
                        hasExtract: false,
                        legalReviewed: false,
                        extractionValidated: false,
                        machineReadable: false,
                        verifiedVerbatim: false,
                        contentKind: 'missing'
                    });
                }
            });

            return items;
        }

        const SUPPLEMENTAL_LOCATOR_PATTERN = /(?:Phụ\s+lục\s+(?:[IVXLCDM]+(?:\.\d+)*(?:[A-Z])?|\d+(?:\.\d+)*(?:[A-Z])?|[A-Z])|Mẫu(?:\s+số)?\s+(?:PC\s*)?[A-Z0-9]+(?:[.-][A-Z0-9]+)*|(?:Mục|Chương|Phần)\s+(?:[IVXLCDM]+(?:\.\d+)*(?:[A-Z])?|\d+(?:\.\d+)*(?:[A-Z])?|[A-Z]))(?![\p{L}\p{N}_])/iu;

        function getSupplementalBasisSegments(basis) {
            const values = splitBasisRefs(basis).flatMap(segment => {
                if (!/Điều\s+\d/iu.test(segment)) return [segment];
                const marker = SUPPLEMENTAL_LOCATOR_PATTERN.exec(segment);
                if (!marker) return [];

                const prefix = segment.slice(0, marker.index);
                const connectors = [...prefix.matchAll(/[,;]|\s+(?:và|hoặc)\s+/giu)];
                const lastConnector = connectors[connectors.length - 1];
                const start = lastConnector
                    ? lastConnector.index + lastConnector[0].length
                    : marker.index;
                const tail = segment
                    .slice(start)
                    .replace(/^\s*các\s+/iu, '')
                    .trim();
                return tail ? [tail] : [];
            });

            return values.filter((value, index, list) => (
                list.findIndex(other => normalizeBasisKey(other) === normalizeBasisKey(value)) === index
            ));
        }

        function getBasisDetailItems(basis) {
            const structuredItems = getStructuredBasisDetailItems(basis);
            if (!structuredItems.length) return getLegacyBasisDetailItems(basis);

            const supplementalSegments = getSupplementalBasisSegments(basis);
            return [
                ...structuredItems,
                ...getLegacyBasisDetailItems(basis, supplementalSegments)
            ];
        }

        function trimLegalSegment(value) {
            return String(value || '')
                .replace(/\s+/g, ' ')
                .replace(/\s+([,.;:])/g, '$1')
                .replace(/[;,\s]+$/g, '')
                .trim();
        }

        function collectLegalMarkers(text, pattern, markerGroupIndex) {
            const markers = [];
            let match;
            pattern.lastIndex = 0;
            while ((match = pattern.exec(text)) !== null) {
                const markerStart = match.index + (match[1] ? match[1].length : 0);
                markers.push({
                    marker: match[markerGroupIndex],
                    start: markerStart,
                    contentStart: match.index + match[0].length
                });
            }
            return markers;
        }

        function renderLegalMarkerList(text, markers, listClass) {
            const preamble = trimLegalSegment(text.slice(0, markers[0].start));
            const items = markers.map((marker, index) => {
                const nextStart = markers[index + 1]?.start || text.length;
                const itemText = trimLegalSegment(text.slice(marker.contentStart, nextStart));
                if (!itemText) return '';
                return `
                    <div class="${listClass} library-provision-list-item">
                        <span class="library-provision-list-marker">${escapeHtml(`${marker.marker})`)}</span>
                        <div class="library-provision-list-copy">${escapeHtml(itemText)}</div>
                    </div>
                `;
            }).join('');

            return `
                ${preamble ? `<p class="library-provision-preamble">${escapeHtml(preamble)}</p>` : ''}
                <div class="library-provision-list${preamble ? ' library-provision-list--after-preamble' : ''}">${items}</div>
            `;
        }

        function formatLegalExtractHtml(content) {
            const text = trimLegalSegment(content);
            if (!text) return '';

            const pointMarkers = collectLegalMarkers(text, /(^|\s)([a-zđ])\)\s+/gi, 2);
            if (pointMarkers.length) {
                return renderLegalMarkerList(text, pointMarkers, 'legal-point-row');
            }

            const numberMarkers = collectLegalMarkers(text, /(^|\s)(\d+)\.\s+(?=[A-ZÀ-ỸĐ])/g, 2);
            if (numberMarkers.length > 1) {
                return renderLegalMarkerList(text, numberMarkers, 'legal-number-row');
            }

            const semicolonParts = text.length > 420
                ? text.split(/;\s+(?=[A-ZÀ-ỸĐ])/).map(trimLegalSegment).filter(Boolean)
                : [];
            if (semicolonParts.length > 1) {
                return semicolonParts.map(part => `
                    <p class="library-provision-paragraph library-provision-paragraph--spaced">${escapeHtml(part)};</p>
                `).join('');
            }

            return `<p class="library-provision-paragraph">${escapeHtml(text)}</p>`;
        }

        function formatVerifiedLegalProvisionHtml(item) {
            const lines = String(item?.content || '')
                .normalize('NFC')
                .replace(/\r/g, '')
                .split('\n')
                .map(line => line.trim())
                .filter(Boolean);
            const title = String(item?.title || '').trim();
            if (lines.length && normalizeBasisKey(lines[0]) === normalizeBasisKey(title)) {
                lines.shift();
            } else if (lines.length && title && lines[0].startsWith(title)) {
                lines[0] = lines[0].slice(title.length).trim();
                if (!lines[0]) lines.shift();
            }

            return `<div class="legal-provision-text">${escapeHtml(lines.join('\n'))}</div>`;
        }

        function getBasisDetailBadge(item) {
            if (item.legalReviewed || item.verifiedVerbatim) return 'Trích dẫn nguyên văn đã rà soát';
            if (item.extractionValidated) return 'Đã kiểm tra trích xuất';
            if (item.machineReadable) return 'Đã trích xuất, chờ rà soát';
            if (item.contentKind === 'unavailable') return 'Kho toàn văn chưa tải';
            if (item.contentKind === 'summary') return 'Tóm tắt nội bộ';
            if (item.contentKind === 'extract') return 'Trích đoạn chưa xác minh toàn văn';
            return 'Chưa đủ dữ liệu nguồn';
        }

        function getBasisSourceLabel(item) {
            if (!item?.sourcePath) return '';
            const pageStart = Number(item.pageStart || 0);
            const pageEnd = Number(item.pageEnd || 0);
            if (pageStart && pageEnd && pageEnd !== pageStart) return `PDF trang ${pageStart}–${pageEnd}`;
            if (pageStart) return `PDF trang ${pageStart}`;
            return 'Tệp văn bản gốc';
        }

        function renderBasisDetailCard(item) {
            const sourceLabel = getBasisSourceLabel(item);
            const isLegalReviewed = item.legalReviewed === true || item.verifiedVerbatim === true;
            const contentHtml = isLegalReviewed
                ? formatVerifiedLegalProvisionHtml(item)
                : formatLegalExtractHtml(item.content);
            const hasPdfPage = /\.pdf$/i.test(String(item.sourcePath || '')) && Number(item.pageStart || 0) > 0;
            const sourceActionLabel = hasPdfPage ? 'Mở đúng trang nguồn' : 'Mở tệp nguồn';
            const sourceActionIcon = hasPdfPage ? 'fa-file-pdf' : 'fa-file-lines';
            const sourceAction = item.sourcePath ? `
                <button
                    type="button"
                    class="law-open-btn legal-provision-source-btn"
                    data-doc-id="${escapeHtml(item.docId || '')}"
                    data-source-path="${escapeHtml(item.sourcePath)}"
                    data-page-number="${escapeHtml(item.pageStart || '')}"
                    onclick="openLegalProvisionSource(this.dataset.docId, this.dataset.sourcePath, Number(this.dataset.pageNumber) || null)"
                >
                    <i class="fa-solid ${sourceActionIcon}" aria-hidden="true"></i> ${sourceActionLabel}
                </button>
            ` : '';

            return `
                <article class="legal-citation-card ${item.hasExtract ? '' : 'is-missing'}">
                    <div class="legal-citation-heading">
                        <h4>${escapeHtml(formatBasisDetailTitle(item.title))}</h4>
                        <span class="legal-citation-badge ${isLegalReviewed ? 'is-verified' : ''}">${escapeHtml(getBasisDetailBadge(item))}</span>
                    </div>
                    ${contentHtml}
                    ${(item.docId || sourceLabel || sourceAction) ? `
                        <div class="legal-citation-source">
                            <span>${escapeHtml([item.docId, sourceLabel].filter(Boolean).join(' · '))}</span>
                            ${sourceAction}
                        </div>
                    ` : ''}
                </article>
            `;
        }

        function findDocsForBasisExact(basis) {
            if (typeof findDocumentMentions === 'function') {
                const docs = findDocumentMentions(basis, LEGAL_DOCS)
                    .map(mention => mention.doc)
                    .filter(Boolean);
                return docs.filter((doc, index, list) => list.findIndex(other => other.stt === doc.stt) === index);
            }

            const normalizedBasis = normalizeBasisKey(basis).replace(/\s+/g, '');
            return LEGAL_DOCS.filter(doc => normalizedBasis.includes(normalizeBasisKey(doc.id).replace(/\s+/g, '')));
        }

        function formatBasisDetailTitle(title) {
            return String(title || '')
                .replace(/,\s*được sửa đổi bởi.+$/i, '')
                .trim();
        }

        function openBasisPopup(encodedBasis) {
            const basis = decodeURIComponent(encodedBasis || '');
            const relatedDocs = findDocsForBasisExact(basis);
            const detailItems = getBasisDetailItems(basis);
            const detailHtml = detailItems.map(renderBasisDetailCard).join('');
            const relatedDocsHtml = relatedDocs.length ? `
                <h4>Văn bản liên quan</h4>
                <div class="legal-related-docs">
                    ${relatedDocs.map(doc => `
                        <div class="legal-related-doc-card">
                            <p><strong>${escapeHtml(doc.id)}</strong> - ${escapeHtml(doc.title)}</p>
                            <p>${escapeHtml(doc.summary)}</p>
                            <div class="legal-related-doc-actions">
                                <button class="law-open-btn" onclick="openLocalDoc(${doc.stt})">
                                    <i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i> Xem hồ sơ online
                                </button>
                                <button class="law-open-btn" onclick="openDocModal(${doc.stt})">
                                    <i class="fa-solid fa-circle-info" aria-hidden="true"></i> Chi tiết văn bản
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            ` : `
                <p class="library-file-empty">Chưa tìm thấy văn bản tương ứng trong thư viện số hóa.</p>
            `;

            document.getElementById('modalDocId').innerText = 'Căn cứ pháp lý';
            document.getElementById('modalDocType').innerText = relatedDocs.length === 1
                ? `${relatedDocs[0].type} — ${relatedDocs[0].id}`
                : relatedDocs.length > 1
                    ? `${relatedDocs.length} văn bản được dẫn chiếu`
                    : 'Trích dẫn căn cứ trong quy trình';

            document.getElementById('modalDocBody').innerHTML = `
                <div class="legal-basis-detail-panel">
                    <h4 class="library-basis-title">Trích dẫn căn cứ</h4>
                    <div class="library-basis-meta">${escapeHtml(basis || 'Chưa gắn căn cứ riêng')}</div>
                    ${detailHtml}
                </div>
                ${relatedDocsHtml}
            `;
            document.getElementById('docModal').style.display = 'flex';
        }

        function openDocModal(sttId) {
            const doc = LEGAL_DOCS.find(d => d.stt === sttId);
            if (!doc) return;

            document.getElementById('modalDocId').innerText = doc.id;
            document.getElementById('modalDocType').innerText = `${doc.type} — Lĩnh vực: ${doc.field}`;

            // We construct a simulated rich document summary using the real guidelines.
            let detailBody = `
                ${renderDocInfoTable(doc)}

                <h4>Tóm tắt nội dung văn bản pháp lý</h4>
                <p class="library-document-summary">${escapeHtml(doc.summary)}</p>
            `;

            document.getElementById('modalDocBody').innerHTML = detailBody;
            document.getElementById('docModal').style.display = 'flex';
        }

        // Mở văn bản theo mã số khi bấm vào trích dẫn căn cứ pháp lý
        function closeDocModal() {
            document.getElementById('docModal').style.display = 'none';
        }

        window.addEventListener('dlegal:shared-resources-updated', event => {
            const scope = event?.detail?.scope;
            if (scope && scope !== 'library') return;
            renderLibrary();
        });

        // Đóng hộp thoại khi bấm ra bên ngoài
        window.onclick = function(event) {
            const modal = document.getElementById('docModal');
            const viewerModal = document.getElementById('docViewerModal');
            if (event.target === modal) {
                closeDocModal();
            }
            if (event.target === viewerModal) {
                closeDocViewer();
            }
        }

        // Khởi động xác thực ngay khi DOM sẵn sàng; không chờ font/ảnh tải xong.
        async function launchApplication() {
            if (typeof initProjectCloudSync === 'function') {
                await initProjectCloudSync();
            } else if (typeof renderAuthorizedProjectWorkspace === 'function') {
                renderAuthorizedProjectWorkspace();
            }
            const initialTab = window.DLegalUiState?.readUiState?.()?.tab || 'tracker';
            if (initialTab !== 'tracker') {
                switchTab(initialTab, { syncHistory: false });
            }
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', launchApplication, { once: true });
        } else {
            launchApplication();
        }
