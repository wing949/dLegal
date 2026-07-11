/*
 * Builds the grounded knowledge corpus consumed by /api/chat.
 * Source files remain the legal-library documents; this output only stores
 * searchable text chunks and provenance needed for answer citations.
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
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/[\t ]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function toPublicPath(filePath) {
    return `/${path.relative(PROJECT_ROOT, filePath).split(path.sep).join('/')}`;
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
    const match = cleaned.match(/^(\d+)_(\d{4})_([\w-]+)/);
    if (match) {
        const type = match[3]
            .replace(/_.*$/, '')
            .replace('ND-CP', 'NĐ-CP')
            .replace('NQ-CP', 'NQ-CP')
            .replace('TT-BXD', 'TT-BXD')
            .replace('TT-BNNMT', 'TT-BTNMT')
            .replace('TT-BTNMT', 'TT-BTNMT')
            .replace('TT-BTC', 'TT-BTC');
        return `${match[1]}/${match[2]}/${type}`;
    }
    const standard = cleaned.match(/^(QCVN|TCVN)_(.+)/i);
    if (standard) return `${standard[1].toUpperCase()} ${standard[2].replace(/_/g, ' ')}`;
    return cleaned.replace(/_/g, ' ');
}

function readLegalLibraryMetadata() {
    const sandbox = {};
    vm.createContext(sandbox);
    const source = `${fs.readFileSync(LEGAL_DOCS_PATH, 'utf8')}\n;globalThis.__docs = LEGAL_DOCS; globalThis.__files = LOCAL_DOC_FILES;`;
    vm.runInContext(source, sandbox, { filename: LEGAL_DOCS_PATH });
    return { docs: sandbox.__docs || [], files: sandbox.__files || {} };
}

function readInternalTemplates() {
    const sandbox = {};
    vm.createContext(sandbox);
    const source = `${fs.readFileSync(INTERNAL_TEMPLATES_PATH, 'utf8')}\n;globalThis.__templates = INTERNAL_TEMPLATE_FILES;`;
    vm.runInContext(source, sandbox, { filename: INTERNAL_TEMPLATES_PATH });
    return sandbox.__templates || [];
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
    const match = firstLine.match(/((?:Điều|Khoản|Mục|Chương|PHỤ LỤC)\s+[^\n]{0,120})/i);
    return (match ? match[1] : firstLine).slice(0, 160);
}

async function extractFileText(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.docx') {
        const result = await mammoth.extractRawText({ path: filePath });
        return result.value;
    }
    if (ext === '.xlsx') {
        return extractXlsxText(filePath);
    }
    return fs.readFileSync(filePath, 'utf8');
}

function asArray(value) {
    return Array.isArray(value) ? value : value ? [value] : [];
}

function cellText(cell, sharedStrings) {
    if (!cell) return '';
    const value = cell.v ?? '';
    if (cell['@_t'] === 's') return sharedStrings[Number(value)] || '';
    if (cell['@_t'] === 'inlineStr') return cell.is?.t || '';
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
        const rows = asArray(sheetXml?.worksheet?.sheetData?.row).map(row =>
            asArray(row.c).map(cell => cellText(cell, sharedStrings)).filter(Boolean).join(' | ')
        ).filter(Boolean);
        return `Bảng tính: ${sheet['@_name'] || `Sheet ${sheetIndex + 1}`}\n${rows.join('\n')}`;
    }).join('\n\n');
}

function makeSource(filePath, type, title, status = 'indexed') {
    const stat = fs.statSync(filePath);
    return {
        id: hash(toPublicPath(filePath)),
        path: toPublicPath(filePath),
        type,
        title: title || path.basename(filePath),
        documentId: inferDocumentId(filePath),
        status,
        checksum: hash(fs.readFileSync(filePath)),
        bytes: stat.size
    };
}

async function main() {
    const files = getFiles(LIBRARY_ROOT);
    const { docs, files: localDocFiles } = readLegalLibraryMetadata();
    const templates = readInternalTemplates();
    const templateByPath = new Map(templates.map(template => [
        `/${String(template.path || '').replace(/^\/+/, '')}`,
        template
    ]));
    const docById = new Map(docs.map(doc => [String(doc.id).toLowerCase(), doc]));
    const pdfByDocId = new Map();
    const sources = new Map();

    for (const filePath of files.filter(file => path.extname(file).toLowerCase() === '.pdf')) {
        const source = makeSource(filePath, 'pdf', path.basename(filePath));
        sources.set(source.path, source);
        const key = source.documentId.toLowerCase();
        const matches = pdfByDocId.get(key) || [];
        matches.push(source);
        pdfByDocId.set(key, matches);
    }

    for (const filePath of files.filter(file => SUPPORTED_EXTENSIONS.has(path.extname(file).toLowerCase()))) {
        const publicPath = toPublicPath(filePath);
        const template = templateByPath.get(publicPath);
        const title = template ? `${template.code}: ${template.title}` : path.basename(filePath);
        const source = makeSource(filePath, path.extname(filePath).slice(1).toLowerCase(), title);
        sources.set(source.path, source);
    }

    for (const [stt, linkedFiles] of Object.entries(localDocFiles)) {
        const doc = docs.find(item => String(item.stt) === String(stt));
        for (const linked of linkedFiles || []) {
            const publicPath = `/${String(linked.path || '').replace(/^\/+/, '')}`;
            const absolutePath = path.join(PROJECT_ROOT, publicPath.slice(1));
            if (!fs.existsSync(absolutePath)) continue;
            const source = makeSource(absolutePath, path.extname(absolutePath).slice(1).toLowerCase(), doc?.title || linked.label);
            sources.set(source.path, source);
            if (doc?.id) {
                const key = String(doc.id).toLowerCase();
                const matches = pdfByDocId.get(key) || [];
                matches.push(source);
                pdfByDocId.set(key, matches);
            }
        }
    }

    const chunks = [];
    const extractedPdf = JSON.parse(fs.readFileSync(PDF_EXTRACTS_PATH, 'utf8'));
    const indexedPdfPaths = new Set();
    for (const entry of extractedPdf) {
        const documentId = String(entry.docId || '').trim();
        const mappedSources = pdfByDocId.get(documentId.toLowerCase()) || [];
        const mapped = mappedSources[0];
        const legalDoc = docById.get(documentId.toLowerCase());
        const source = mapped || {
            id: `pdf-extract-${hash(documentId || entry.key)}`,
            path: '',
            type: 'pdf',
            title: legalDoc?.title || entry.title || documentId || 'Văn bản PDF',
            documentId,
            status: 'indexed',
            checksum: hash(entry.content || entry.key || ''),
            bytes: 0
        };
        mappedSources.filter(item => item.type === 'pdf').forEach(item => indexedPdfPaths.add(item.path));
        if (source.path && !sources.has(source.path)) sources.set(source.path, source);
        splitIntoChunks(entry.content).forEach((content, index) => {
            chunks.push({
                id: `pdf-${hash(`${documentId}|${entry.key}|${index}|${content}`)}`,
                sourceId: source.id,
                sourcePath: source.path,
                documentId: source.documentId || documentId,
                documentTitle: source.title,
                sourceType: 'pdf',
                heading: extractHeading(entry.title || entry.key || content, source.title),
                page: entry.page || null,
                content
            });
        });
    }

    for (const source of sources.values()) {
        if (source.type === 'pdf') {
            if (!indexedPdfPaths.has(source.path)) source.status = 'needs_ocr';
            continue;
        }
        if (!SUPPORTED_EXTENSIONS.has(`.${source.type}`)) continue;
        try {
            const content = normalizeText(await extractFileText(path.join(PROJECT_ROOT, source.path.slice(1))));
            if (!content) {
                source.status = 'no_text';
                continue;
            }
            splitIntoChunks(content).forEach((chunk, index) => {
                chunks.push({
                    id: `${source.type}-${hash(`${source.path}|${index}|${chunk}`)}`,
                    sourceId: source.id,
                    sourcePath: source.path,
                    documentId: source.documentId,
                    documentTitle: source.title,
                    sourceType: source.type,
                    heading: extractHeading(chunk, source.title),
                    page: null,
                    content: chunk
                });
            });
        } catch (error) {
            source.status = 'unreadable';
            source.error = error.message;
        }
    }

    const uniqueChunks = [...new Map(chunks.map(chunk => [
        `${chunk.documentId}|${chunk.heading}|${chunk.content}`,
        chunk
    ])).values()];
    const corpus = {
        version: 1,
        generatedAt: new Date().toISOString(),
        stats: {
            sourceCount: sources.size,
            chunkCount: uniqueChunks.length,
            indexedSources: [...sources.values()].filter(source => source.status === 'indexed').length,
            needsOcrSources: [...sources.values()].filter(source => source.status === 'needs_ocr').length
        },
        sources: [...sources.values()].sort((a, b) => a.path.localeCompare(b.path, 'vi')),
        chunks: uniqueChunks
    };

    fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(corpus, null, 2)}\n`, 'utf8');
    console.log(`Knowledge index created: ${corpus.stats.chunkCount} chunks from ${corpus.stats.sourceCount} sources.`);
    console.log(`Needs OCR: ${corpus.stats.needsOcrSources} PDF sources.`);
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
