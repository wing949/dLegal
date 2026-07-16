/*
 * Builds the grounded knowledge corpus consumed by /api/chat.
 * The output contains searchable passages and provenance only; source files
 * remain the authoritative legal-library documents.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const mammoth = require('mammoth');
const AdmZip = require('adm-zip');
const { XMLParser } = require('fast-xml-parser');

const PROJECT_ROOT = path.join(__dirname, '..');
const LIBRARY_ROOT = path.join(PROJECT_ROOT, 'Tai_lieu_phap_ly_du_an');
const PDF_EXTRACTS_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-basis-extracts-from-pdf.json');
const LEGAL_DOCS_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-docs.js');
const INTERNAL_TEMPLATES_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'internal-data.js');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'ai-knowledge-index.json');
const SUPPORTED_EXTENSIONS = new Set(['.docx', '.xlsx', '.csv', '.md']);
const MAX_CHUNK_CHARS = 1800;
const CHUNK_OVERLAP_CHARS = 180;

function normalizeText(value) {
    return String(value || '')
        .replace(/^\uFEFF/, '')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/[\t ]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function normalizeLookup(value) {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]/g, '');
}

function toPublicPath(filePath, projectRoot = PROJECT_ROOT) {
    return `/${path.relative(projectRoot, filePath).split(path.sep).join('/')}`;
}

function relativeFilePath(filePath, projectRoot = PROJECT_ROOT) {
    return path.relative(projectRoot, filePath).split(path.sep).join('/');
}

function normalizePublicPath(value) {
    const normalized = String(value || '')
        .trim()
        .replace(/\\/g, '/')
        .replace(/^\/+/, '');
    if (!normalized || /^[a-z]:\//i.test(normalized) || normalized.split('/').includes('..')) return '';
    return `/${normalized}`;
}

function hash(value) {
    return crypto.createHash('sha1').update(value).digest('hex');
}

function getFiles(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const filePath = path.join(dir, entry.name);
        if (entry.isDirectory()) return getFiles(filePath);
        return entry.isFile() && !entry.name.startsWith('~$') ? [filePath] : [];
    });
}

function inferDocumentId(filePath) {
    const base = path.basename(filePath, path.extname(filePath));
    const cleaned = base.replace(/_\d+$/, '');
    const legalCode = cleaned.match(/^(\d+)_(\d{4})_([\w-]+)/);
    if (legalCode) {
        const type = legalCode[3]
            .replace(/_.*$/, '')
            .replace('ND-CP', 'NĐ-CP')
            .replace('NQ-CP', 'NQ-CP')
            .replace('TT-BXD', 'TT-BXD')
            .replace('TT-BTC', 'TT-BTC');
        return `${legalCode[1]}/${legalCode[2]}/${type}`;
    }
    const standard = cleaned.match(/^(QCVN|TCVN)_(.+)/i);
    if (standard) return `${standard[1].toUpperCase()} ${standard[2].replace(/_/g, ' ')}`;
    return cleaned.replace(/_/g, ' ');
}

function evaluateDataFile(filePath, assignmentSource, fallback) {
    if (!fs.existsSync(filePath)) return fallback;
    try {
        const sandbox = {};
        vm.createContext(sandbox);
        const source = `${fs.readFileSync(filePath, 'utf8')}\n${assignmentSource}`;
        vm.runInContext(source, sandbox, { filename: filePath });
        return sandbox.__knowledgeData || fallback;
    } catch (error) {
        return fallback;
    }
}

function readLegalLibraryMetadata(legalDocsPath = LEGAL_DOCS_PATH) {
    const result = evaluateDataFile(
        legalDocsPath,
        ';globalThis.__knowledgeData = { docs: typeof LEGAL_DOCS !== "undefined" ? LEGAL_DOCS : [], files: typeof LOCAL_DOC_FILES !== "undefined" ? LOCAL_DOC_FILES : {} };',
        { docs: [], files: {} }
    );
    return {
        docs: Array.isArray(result.docs) ? result.docs : [],
        files: result.files && typeof result.files === 'object' ? result.files : {}
    };
}

function readInternalTemplates(templatesPath = INTERNAL_TEMPLATES_PATH) {
    const result = evaluateDataFile(
        templatesPath,
        ';globalThis.__knowledgeData = typeof INTERNAL_TEMPLATE_FILES !== "undefined" ? INTERNAL_TEMPLATE_FILES : [];',
        []
    );
    return Array.isArray(result) ? result : [];
}

function asArray(value) {
    return Array.isArray(value) ? value : value ? [value] : [];
}

function splitIntoChunks(text) {
    const normalized = normalizeText(text);
    if (!normalized) return [];

    const semanticBlocks = normalized
        .split(/(?=^(?:Điều|Khoản|Mục|Chương|PHỤ LỤC|Phụ lục|Mẫu số|MẪU SỐ)\s+[^\n]*)/gim)
        .map(block => block.trim())
        .filter(Boolean);
    const blocks = semanticBlocks.flatMap(block => block.split(/\n\n+/).filter(Boolean));
    const chunks = [];
    let current = '';

    for (const block of blocks) {
        const candidate = current ? `${current}\n\n${block}` : block;
        if (candidate.length <= MAX_CHUNK_CHARS) {
            current = candidate;
            continue;
        }
        if (current) chunks.push(current);
        if (block.length <= MAX_CHUNK_CHARS) {
            current = block;
            continue;
        }
        for (let start = 0; start < block.length; start += MAX_CHUNK_CHARS - CHUNK_OVERLAP_CHARS) {
            chunks.push(block.slice(start, start + MAX_CHUNK_CHARS));
        }
        current = '';
    }
    if (current) chunks.push(current);
    return chunks;
}

function extractHeading(text, fallback) {
    const firstLine = normalizeText(text).split('\n')[0] || fallback;
    const match = firstLine.match(/((?:Điều|Khoản|Mục|Chương|PHỤ LỤC|Phụ lục|Mẫu số|MẪU SỐ)\s+[^\n]{0,160})/i);
    return normalizeText(match ? match[1] : firstLine).slice(0, 180) || fallback;
}

function firstMatch(text, expression) {
    const match = String(text || '').match(expression);
    return match ? normalizeText(match[0]).slice(0, 80) : '';
}

function extractStructure(text, heading = '') {
    const content = normalizeText(text);
    const structuralHeading = normalizeText(heading || content.split('\n')[0]);
    const clauseReferences = extractClauseReferences(content);
    const headingClause = firstMatch(structuralHeading, /Khoản\s+\d+[a-z]?/i);
    return {
        article: firstMatch(structuralHeading, /Điều\s+\d+[a-z]?/i),
        clause: headingClause || (clauseReferences.length === 1 ? clauseReferences[0] : ''),
        clauseReferences,
        appendix: firstMatch(structuralHeading, /Phụ\s+lục\s+(?:[IVXLCDM]+|\d+[a-z]?)/i),
        template: firstMatch(structuralHeading, /Mẫu\s+(?:số\s+)?\d+[a-z]?/i),
        chapter: firstMatch(structuralHeading, /Chương\s+(?:[IVXLCDM]+|\d+[a-z]?)/i)
    };
}

function extractClauseReferences(text) {
    const normalized = normalizeText(text);
    if (!normalized) return [];

    const withoutArticleNumbers = normalized.replace(/\bĐiều\s+\d+[a-z]?\.\s*/gi, ' ');
    const explicitClauses = [...normalized.matchAll(/\bKhoản\s+(\d+[a-z]?)/gi)]
        .map(match => `Khoản ${match[1]}`);
    const numberedClauses = [...withoutArticleNumbers.matchAll(/(?:^|\s)(\d{1,3}[a-z]?)\.\s+(?=[A-Za-zÀ-Ỵà-ỵ])/g)]
        .map(match => `Khoản ${match[1]}`);

    return [...new Set([...explicitClauses, ...numberedClauses])];
}

async function extractFileText(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.docx') {
        const result = await mammoth.extractRawText({ path: filePath });
        return result.value;
    }
    if (ext === '.xlsx') return extractXlsxText(filePath);
    return fs.readFileSync(filePath, 'utf8');
}

function cellText(cell, sharedStrings) {
    if (!cell) return '';
    const value = cell.v ?? '';
    if (cell['@_t'] === 's') return sharedStrings[Number(value)] || '';
    if (cell['@_t'] === 'inlineStr') {
        if (typeof cell.is?.t === 'string') return cell.is.t;
        return asArray(cell.is?.r).map(run => run.t || '').join('');
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function extractXlsxText(filePath) {
    const zip = new AdmZip(filePath);
    const parser = new XMLParser({ ignoreAttributes: false, trimValues: true });
    const readXml = entryName => {
        const entry = zip.getEntry(entryName);
        return entry ? parser.parse(entry.getData().toString('utf8')) : null;
    };
    const sharedStrings = asArray(readXml('xl/sharedStrings.xml')?.sst?.si).map(item => {
        if (typeof item.t === 'string') return item.t;
        return asArray(item.r).map(run => run.t || '').join('');
    });
    const workbook = readXml('xl/workbook.xml');
    const relationships = readXml('xl/_rels/workbook.xml.rels')?.Relationships?.Relationship || [];
    const targetByRelationship = new Map(asArray(relationships).map(item => [item['@_Id'], item['@_Target']]));
    const sheets = asArray(workbook?.workbook?.sheets?.sheet);

    return sheets.map((sheet, sheetIndex) => {
        const relationId = sheet['@_r:id'];
        const target = targetByRelationship.get(relationId) || `worksheets/sheet${sheetIndex + 1}.xml`;
        const sheetXml = readXml(`xl/${target.replace(/^\//, '')}`);
        const rows = asArray(sheetXml?.worksheet?.sheetData?.row).map(row => (
            asArray(row.c).map(cell => cellText(cell, sharedStrings)).filter(Boolean).join(' | ')
        )).filter(Boolean);
        return `Bảng tính: ${sheet['@_name'] || `Sheet ${sheetIndex + 1}`}\n${rows.join('\n')}`;
    }).filter(Boolean).join('\n\n');
}

function metadataForDocument(documentId, docsById) {
    if (!documentId) return null;
    return docsById.get(normalizeLookup(documentId)) || null;
}

function sourceTitle(filePath, metadata, template) {
    if (template?.code && template?.title) return `${template.code}: ${template.title}`;
    if (metadata?.title) return metadata.title;
    return path.basename(filePath, path.extname(filePath));
}

function makeSource(filePath, type, options = {}) {
    const projectRoot = options.projectRoot || PROJECT_ROOT;
    const metadata = options.metadata || null;
    const template = options.template || null;
    const stat = fs.statSync(filePath);
    const documentId = template?.code || metadata?.id || inferDocumentId(filePath);
    return {
        id: hash(toPublicPath(filePath, projectRoot)),
        path: toPublicPath(filePath, projectRoot),
        file: relativeFilePath(filePath, projectRoot),
        type,
        title: sourceTitle(filePath, metadata, template),
        documentId,
        documentCode: documentId,
        status: type === 'pdf' ? 'needs_ocr' : 'indexed',
        ocrState: type === 'pdf' ? 'needs_ocr' : 'not_applicable',
        checksum: hash(fs.readFileSync(filePath)),
        bytes: stat.size
    };
}

function makeVirtualPdfSource(entry, metadata) {
    const sourcePath = normalizePublicPath(entry.path || entry.sourcePath || entry.file);
    if (!sourcePath) return null;

    const documentId = String(entry.docId || entry.documentId || entry.code || '').trim()
        || inferDocumentId(sourcePath);
    const title = metadata?.title || entry.title || documentId || 'Văn bản PDF';
    return {
        id: `pdf-extract-${hash(`${documentId}|${entry.key || ''}|${title}`)}`,
        path: sourcePath,
        file: sourcePath.replace(/^\/+/, ''),
        type: 'pdf',
        title,
        documentId,
        documentCode: documentId,
        status: 'indexed',
        ocrState: 'available',
        checksum: hash(String(entry.content || entry.key || '')),
        bytes: 0
    };
}

function makeChunk(source, content, index, extra = {}) {
    const normalizedContent = normalizeText(content);
    const heading = extra.heading || extractHeading(normalizedContent, source.title);
    const structure = extractStructure(normalizedContent, heading);
    const page = Number.isFinite(Number(extra.page)) && Number(extra.page) > 0 ? Number(extra.page) : null;
    return {
        id: `${source.type}-${hash(`${source.id}|${page || ''}|${index}|${normalizedContent}`)}`,
        sourceId: source.id,
        sourcePath: source.path,
        sourceFile: source.file,
        documentId: source.documentId,
        documentCode: source.documentCode || source.documentId,
        documentTitle: source.title,
        sourceType: source.type,
        heading,
        page,
        checksum: source.checksum,
        ocrState: source.ocrState,
        sourceStatus: source.status,
        ...structure,
        content: normalizedContent
    };
}

function normalizeSourceRecord(source) {
    const sourcePath = normalizePublicPath(source?.path);
    const documentId = String(source?.documentId || source?.documentCode || '').trim();
    const documentCode = String(source?.documentCode || documentId).trim();
    const title = String(source?.title || '').trim();
    const type = String(source?.type || '').trim();
    const status = String(source?.status || '').trim();
    const ocrState = String(source?.ocrState || '').trim();
    const checksum = String(source?.checksum || '').trim();
    const bytes = Number(source?.bytes);

    if (!source?.id || !sourcePath || !documentId || !documentCode || !title || !type || !status || !ocrState || !checksum) {
        return null;
    }
    if (!Number.isFinite(bytes) || bytes < 0) return null;

    return {
        ...source,
        path: sourcePath,
        file: sourcePath.slice(1),
        documentId,
        documentCode,
        title,
        type,
        status,
        ocrState,
        checksum,
        bytes
    };
}

function synchronizeChunkSourceMetadata(chunk, source) {
    const content = normalizeText(chunk?.content);
    const id = String(chunk?.id || '').trim();
    if (!id || !content || source.status !== 'indexed' || source.ocrState === 'needs_ocr') return null;

    const clauseReferences = Array.isArray(chunk.clauseReferences)
        ? [...new Set(chunk.clauseReferences.map(value => normalizeText(value)).filter(Boolean))]
        : extractClauseReferences(content);

    return {
        ...chunk,
        id,
        sourceId: source.id,
        sourcePath: source.path,
        sourceFile: source.file,
        documentId: source.documentId,
        documentCode: source.documentCode,
        documentTitle: source.title,
        sourceType: source.type,
        heading: normalizeText(chunk.heading || source.title).slice(0, 180),
        page: Number.isFinite(Number(chunk.page)) && Number(chunk.page) > 0 ? Number(chunk.page) : null,
        checksum: source.checksum,
        ocrState: source.ocrState,
        sourceStatus: source.status,
        clause: normalizeText(chunk.clause || (clauseReferences.length === 1 ? clauseReferences[0] : '')).slice(0, 80),
        clauseReferences,
        content
    };
}

function finalizeKnowledgeCorpus(rawSources, rawChunks) {
    const sourcesById = new Map();
    for (const source of rawSources) {
        const normalizedSource = normalizeSourceRecord(source);
        if (normalizedSource && !sourcesById.has(normalizedSource.id)) {
            sourcesById.set(normalizedSource.id, normalizedSource);
        }
    }

    const chunksByKey = new Map();
    for (const chunk of rawChunks) {
        const source = sourcesById.get(chunk?.sourceId);
        if (!source) continue;

        const normalizedChunk = synchronizeChunkSourceMetadata(chunk, source);
        if (!normalizedChunk) continue;

        const key = `${normalizedChunk.sourceId}|${normalizedChunk.page || ''}|${normalizedChunk.heading}|${normalizedChunk.content}`;
        if (!chunksByKey.has(key)) chunksByKey.set(key, normalizedChunk);
    }

    return {
        sources: [...sourcesById.values()].sort((a, b) => (
            a.path.localeCompare(b.path, 'vi')
        )),
        chunks: [...chunksByKey.values()]
    };
}

function safeReadJson(filePath, fallback = []) {
    if (!fs.existsSync(filePath)) return fallback;
    try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return Array.isArray(parsed) ? parsed : fallback;
    } catch (error) {
        return fallback;
    }
}

function addSourceKey(map, key, source) {
    if (!key) return;
    const normalizedKey = normalizeLookup(key);
    if (!normalizedKey) return;
    const matches = map.get(normalizedKey) || [];
    if (!matches.some(item => item.id === source.id)) matches.push(source);
    map.set(normalizedKey, matches);
}

function buildKnowledgeIndex(options = {}) {
    const projectRoot = options.projectRoot || PROJECT_ROOT;
    const libraryRoot = options.libraryRoot || path.join(projectRoot, 'Tai_lieu_phap_ly_du_an');
    const pdfExtractsPath = options.pdfExtractsPath || path.join(projectRoot, 'assets', 'js', 'data', 'legal-basis-extracts-from-pdf.json');
    const legalDocsPath = options.legalDocsPath || path.join(projectRoot, 'assets', 'js', 'data', 'legal-docs.js');
    const templatesPath = options.templatesPath || path.join(projectRoot, 'assets', 'js', 'internal-data.js');
    const outputPath = options.outputPath || path.join(projectRoot, 'assets', 'js', 'data', 'ai-knowledge-index.json');
    const shouldWrite = options.write !== false;
    const files = getFiles(libraryRoot);
    const { docs, files: localDocFiles } = readLegalLibraryMetadata(legalDocsPath);
    const templates = readInternalTemplates(templatesPath);
    const docsById = new Map(docs.map(doc => [normalizeLookup(doc.id), doc]));
    const templatesByPath = new Map(templates.map(template => [
        `/${String(template.path || '').replace(/^\/+/, '')}`,
        template
    ]));
    const viewOnlyPdfPaths = new Set();
    const documentsWithPreferredTextSource = new Set();

    for (const [stt, linkedFiles] of Object.entries(localDocFiles)) {
        const metadata = docs.find(doc => String(doc.stt) === String(stt)) || null;
        const linked = Array.isArray(linkedFiles) ? linkedFiles : [];
        const hasPreferredTextSource = linked.some(file => (
            file?.extract !== false && /\.docx$/i.test(String(file?.path || ''))
        ));
        const hasViewOnlyPdf = linked.some(file => (
            file?.extract === false && /\.pdf$/i.test(String(file?.path || ''))
        ));

        linked.filter(file => file?.extract === false && /\.pdf$/i.test(String(file?.path || '')))
            .forEach(file => {
                const sourcePath = normalizePublicPath(file.path);
                if (sourcePath) viewOnlyPdfPaths.add(sourcePath);
            });

        if (metadata?.id && hasPreferredTextSource && hasViewOnlyPdf) {
            documentsWithPreferredTextSource.add(normalizeLookup(metadata.id));
        }
    }
    const sources = new Map();
    const sourceFiles = new Map();
    const pdfByKey = new Map();

    function registerSource(filePath, template = null, explicitMetadata = null) {
        if (!filePath || !fs.existsSync(filePath)) return null;
        const extension = path.extname(filePath).toLowerCase();
        const type = extension.slice(1);
        if (extension !== '.pdf' && !SUPPORTED_EXTENSIONS.has(extension)) return null;
        const publicPath = toPublicPath(filePath, projectRoot);
        if (sources.has(publicPath)) return sources.get(publicPath);
        const provisionalId = inferDocumentId(filePath);
        const metadata = explicitMetadata || metadataForDocument(provisionalId, docsById);
        const source = makeSource(filePath, type, { projectRoot, metadata, template });
        const isViewOnlyPdf = type === 'pdf' && viewOnlyPdfPaths.has(publicPath);
        if (isViewOnlyPdf) {
            source.status = 'view_only';
            source.ocrState = 'not_required';
        }
        sources.set(source.path, source);
        sourceFiles.set(source.id, filePath);
        if (type === 'pdf' && !isViewOnlyPdf) {
            addSourceKey(pdfByKey, source.documentId, source);
            addSourceKey(pdfByKey, source.documentCode, source);
        }
        return source;
    }

    for (const filePath of files) {
        const publicPath = toPublicPath(filePath, projectRoot);
        registerSource(filePath, templatesByPath.get(publicPath) || null);
    }

    for (const [stt, linkedFiles] of Object.entries(localDocFiles)) {
        const metadata = docs.find(doc => String(doc.stt) === String(stt)) || null;
        for (const linked of linkedFiles || []) {
            const publicPath = `/${String(linked.path || '').replace(/^\/+/, '')}`;
            const filePath = path.join(projectRoot, publicPath.slice(1));
            registerSource(filePath, templatesByPath.get(publicPath) || null, metadata);
        }
    }

    const chunks = [];
    const indexedPdfIds = new Set();
    const extractedPdf = safeReadJson(pdfExtractsPath);
    for (const entry of extractedPdf) {
        const documentId = String(entry.docId || entry.documentId || entry.code || '').trim();
        if (documentsWithPreferredTextSource.has(normalizeLookup(documentId))) continue;
        const metadata = metadataForDocument(documentId, docsById);
        const mappedSources = pdfByKey.get(normalizeLookup(documentId)) || [];
        let source = mappedSources.find(item => item.type === 'pdf') || null;
        if (!source) {
            source = makeVirtualPdfSource(entry, metadata);
            if (!source) continue;
            sources.set(`virtual:${source.id}`, source);
        }
        const content = normalizeText(entry.content || entry.text || '');
        if (!content) continue;

        source.status = 'indexed';
        source.ocrState = 'available';
        indexedPdfIds.add(source.id);
        const chunksForEntry = splitIntoChunks(content);
        chunksForEntry.forEach((chunk, index) => {
            chunks.push(makeChunk(source, chunk, index, {
                heading: extractHeading(entry.heading || entry.title || entry.key || chunk, source.title),
                page: entry.page
            }));
        });
    }

    const extractionPromises = [...sources.values()].map(async source => {
        if (source.type === 'pdf') {
            if (source.ocrState === 'not_required') return;
            if (!indexedPdfIds.has(source.id)) {
                source.status = 'needs_ocr';
                source.ocrState = 'needs_ocr';
            }
            return;
        }
        const filePath = sourceFiles.get(source.id);
        if (!filePath) return;
        try {
            const content = normalizeText(await extractFileText(filePath));
            if (!content) {
                source.status = 'no_text';
                return;
            }
            splitIntoChunks(content).forEach((chunk, index) => {
                chunks.push(makeChunk(source, chunk, index));
            });
        } catch (error) {
            source.status = 'unreadable';
            source.error = error.message;
        }
    });

    return Promise.all(extractionPromises).then(() => {
        const { sources: sourceList, chunks: uniqueChunks } = finalizeKnowledgeCorpus([...sources.values()], chunks);
        const corpus = {
            version: 2,
            generatedAt: new Date().toISOString(),
            stats: {
                sourceCount: sourceList.length,
                chunkCount: uniqueChunks.length,
                indexedSources: sourceList.filter(source => source.status === 'indexed').length,
                needsOcrSources: sourceList.filter(source => source.status === 'needs_ocr').length,
                legacyPdfExtractCount: extractedPdf.length
            },
            sources: sourceList,
            chunks: uniqueChunks
        };

        if (shouldWrite) {
            fs.mkdirSync(path.dirname(outputPath), { recursive: true });
            fs.writeFileSync(outputPath, `${JSON.stringify(corpus, null, 2)}\n`, 'utf8');
        }
        return corpus;
    });
}

async function main() {
    const outputPath = process.env.AI_KNOWLEDGE_OUTPUT_PATH || OUTPUT_PATH;
    const corpus = await buildKnowledgeIndex({ outputPath, write: true });
    console.log(`Knowledge index created: ${corpus.stats.chunkCount} chunks from ${corpus.stats.sourceCount} sources.`);
    console.log(`Needs OCR: ${corpus.stats.needsOcrSources} PDF sources.`);
    console.log(`Output: ${outputPath}`);
}

if (require.main === module) {
    main().catch(error => {
        console.error(error);
        process.exitCode = 1;
    });
}

module.exports = {
    buildKnowledgeIndex,
    extractXlsxText,
    extractClauseReferences,
    extractStructure,
    finalizeKnowledgeCorpus,
    inferDocumentId,
    normalizeText,
    splitIntoChunks
};
