'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT_DIR = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT_DIR, 'docs');

const TARGETS = [
    {
        mdPath: path.join(DOCS_DIR, 'ADMIN_GUIDE.md'),
        outputName: 'ADMIN_GUIDE.pdf',
        title: 'Cẩm nang Quản trị Hệ thống DLegal (Admin Guide)'
    },
    {
        mdPath: path.join(DOCS_DIR, 'USER_GUIDE.md'),
        outputName: 'USER_GUIDE.pdf',
        title: 'Cẩm nang Hướng dẫn Sử dụng DLegal (User Guide)'
    },
    {
        mdPath: path.join(DOCS_DIR, 'GUIDE.md'),
        outputName: 'GUIDE.pdf',
        title: 'Cẩm nang Hướng dẫn Sử dụng & Quản trị Toàn diện DLegal'
    }
];

function renderMarkdownTable(lines, isToc = false) {
    if (lines.length < 2) return '';
    const parseCells = row => row.split('|').slice(1, -1).map(c => c.trim());
    const headerCells = parseCells(lines[0]);
    let alignments = [];
    let startIndex = 1;
    if (lines[1].includes('---')) {
        alignments = parseCells(lines[1]).map(c => {
            const hasLeft = c.startsWith(':');
            const hasRight = c.endsWith(':');
            if (hasLeft && hasRight) return 'center';
            if (hasRight) return 'right';
            return 'justify';
        });
        startIndex = 2;
    }
    const rows = [];
    for (let i = startIndex; i < lines.length; i++) {
        if (lines[i].trim().length > 0) {
            rows.push(parseCells(lines[i]));
        }
    }
    const tableClass = isToc ? 'guide-table guide-toc-table' : 'guide-table';
    let html = `<table class="${tableClass}">\n<thead>\n<tr>\n`;
    headerCells.forEach((h, idx) => {
        const align = alignments[idx] === 'center' ? ' style="text-align: center;"' : (alignments[idx] === 'right' ? ' style="text-align: right;"' : '');
        html += `  <th${align}>${inlineFormat(h)}</th>\n`;
    });
    html += '</tr>\n</thead>\n<tbody>\n';
    rows.forEach(r => {
        html += '<tr>\n';
        r.forEach((cell, idx) => {
            const align = alignments[idx] === 'center' ? ' style="text-align: center;"' : (alignments[idx] === 'right' ? ' style="text-align: right;"' : '');
            html += `  <td${align}>${inlineFormat(cell)}</td>\n`;
        });
        html += '</tr>\n';
    });
    html += '</tbody>\n</table>';
    return html;
}

function sanitizeEmojisForPdf(text) {
    if (!text) return '';
    return text.replace(/[💡📌🌟📅🟢🔵🔴🟡🟣]/g, '');
}

function markdownToHtml(md) {
    // Sanitize any emojis that trigger font glitches or visual clutter in PDF
    md = sanitizeEmojisForPdf(md);

    // 1. Process local images to base64
    md = md.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, imgPath) => {
        let fullPath = path.resolve(DOCS_DIR, imgPath);
        if (!fs.existsSync(fullPath)) {
            fullPath = path.resolve(ROOT_DIR, imgPath);
        }
        if (!fs.existsSync(fullPath)) {
            fullPath = path.resolve(DOCS_DIR, path.basename(imgPath));
        }
        if (fs.existsSync(fullPath)) {
            const ext = path.extname(fullPath).toLowerCase().replace('.', '');
            const mime = ext === 'png' ? 'image/png' : ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : 'image/png';
            const base64 = fs.readFileSync(fullPath).toString('base64');
            return `<figure class="guide-figure"><img src="data:${mime};base64,${base64}" alt="${alt}" /><figcaption>${alt}</figcaption></figure>`;
        }
        return `<div class="guide-image-missing"><em>[Hình ảnh: ${alt}]</em></div>`;
    });

    const lines = md.split('\n');
    const out = [];
    let inList = false;
    let inOrderedList = false;
    let inBlockquote = false;
    let tableIndex = 0;

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        // Raw HTML passthrough (tags like <div>, </div>, <table>, </table>, etc.)
        if (/^\s*<(\/?[a-zA-Z0-9]+|!--)/.test(line)) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            if (inBlockquote) { out.push('</blockquote>'); inBlockquote = false; }
            out.push(line);
            continue;
        }

        // Markdown table support
        if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            if (inBlockquote) { out.push('</blockquote>'); inBlockquote = false; }
            const tableLines = [line];
            while (i + 1 < lines.length && lines[i + 1].trim().startsWith('|') && lines[i + 1].trim().endsWith('|')) {
                i++;
                tableLines.push(lines[i]);
            }
            tableIndex++;
            const isToc = (tableIndex === 1);
            out.push(renderMarkdownTable(tableLines, isToc));
            continue;
        }

        // Horizontal rules
        if (/^---+$/.test(line.trim())) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            if (inBlockquote) { out.push('</blockquote>'); inBlockquote = false; }
            out.push('<hr />');
            continue;
        }

        // Blockquotes
        if (line.startsWith('> ')) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            if (!inBlockquote) {
                out.push('<blockquote>');
                inBlockquote = true;
            }
            out.push(`<p>${inlineFormat(line.slice(2))}</p>`);
            continue;
        } else if (inBlockquote && line.trim() === '') {
            out.push('</blockquote>');
            inBlockquote = false;
            continue;
        }

        // Headings
        const h1 = line.match(/^# (.*)/);
        if (h1) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            out.push(`<h1 class="guide-h1">${inlineFormat(h1[1])}</h1>`);
            continue;
        }
        const h2 = line.match(/^## (.*)/);
        if (h2) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            out.push(`<h2 class="guide-h2">${inlineFormat(h2[1])}</h2>`);
            continue;
        }
        const h3 = line.match(/^### (.*)/);
        if (h3) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            out.push(`<h3 class="guide-h3">${inlineFormat(h3[1])}</h3>`);
            continue;
        }
        const h4 = line.match(/^#### (.*)/);
        if (h4) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            out.push(`<h4 class="guide-h4">${inlineFormat(h4[1])}</h4>`);
            continue;
        }

        // Unordered lists
        const ul = line.match(/^(\s*)\* (.*)/);
        if (ul) {
            if (inOrderedList) { out.push('</ol>'); inOrderedList = false; }
            if (!inList) {
                out.push('<ul>');
                inList = true;
            }
            const indent = ul[1].length;
            const style = indent > 0 ? ` style="margin-left: ${indent * 12}px;"` : '';
            out.push(`<li${style}>${inlineFormat(ul[2])}</li>`);
            continue;
        }

        // Ordered lists
        const ol = line.match(/^(\s*)\d+\.\s*(.*)/);
        if (ol) {
            if (inList) { out.push('</ul>'); inList = false; }
            if (!inOrderedList) {
                out.push('<ol>');
                inOrderedList = true;
            }
            const indent = ol[1].length;
            const style = indent > 0 ? ` style="margin-left: ${indent * 12}px;"` : '';
            out.push(`<li${style}>${inlineFormat(ol[2])}</li>`);
            continue;
        }

        // Close lists if non-list line
        if (inList && line.trim() === '') {
            out.push('</ul>');
            inList = false;
        }
        if (inOrderedList && line.trim() === '') {
            out.push('</ol>');
            inOrderedList = false;
        }

        // Images already transformed or raw HTML
        if (line.includes('<figure class="guide-figure">')) {
            out.push(line);
            continue;
        }

        // Plain paragraphs
        if (line.trim().length > 0) {
            out.push(`<p>${inlineFormat(line)}</p>`);
        }
    }

    if (inList) out.push('</ul>');
    if (inOrderedList) out.push('</ol>');
    if (inBlockquote) out.push('</blockquote>');

    return out.join('\n');
}

function inlineFormat(text) {
    return sanitizeEmojisForPdf(text)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
        .replace(/➔/g, '&rarr;')
        .replace(/$\rightarrow$/g, '&rarr;');
}

async function generateAllPdfs() {
    console.log('🚀 Launching Chromium to render PDFs in docs/ directory...');
    const browser = await chromium.launch({ headless: true });

    for (const target of TARGETS) {
        if (!fs.existsSync(target.mdPath)) {
            console.warn(`⚠️ Skipped: File not found ${target.mdPath}`);
            continue;
        }

        console.log(`\n📄 Processing ${path.basename(target.mdPath)} -> docs/${target.outputName}...`);
        const mdContent = fs.readFileSync(target.mdPath, 'utf-8');
        const htmlBody = markdownToHtml(mdContent);

        const fullHtml = `<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <title>${target.title}</title>
    <style>
        @page {
            size: A4;
            margin: 16mm 16mm 16mm 16mm;
        }
        *, *::before, *::after {
            box-sizing: border-box;
        }
        body {
            font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif;
            font-size: 12pt;
            line-height: 1.5;
            color: #1e293b;
            background: #ffffff;
            margin: 0;
            padding: 0;
        }
        .page-break {
            page-break-before: always !important;
            break-before: page !important;
            clear: both;
            height: 0;
            margin: 0;
            padding: 0;
            border: none;
        }
        .guide-section-block {
            margin: 0;
            padding: 0;
            border: none;
        }
        h1.guide-h1 {
            font-size: 18pt;
            font-weight: 700;
            color: #0f172a;
            border-bottom: 2px solid #1e3a8a;
            padding-bottom: 8px;
            margin-top: 0;
            margin-bottom: 12px;
            letter-spacing: -0.2px;
            page-break-after: avoid;
        }
        h2.guide-h2 {
            font-size: 13.5pt;
            font-weight: 700;
            color: #1e3a8a;
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 4px;
            margin-top: 14px;
            margin-bottom: 8px;
            page-break-after: avoid;
        }
        h3.guide-h3 {
            font-size: 12pt;
            font-weight: 700;
            color: #0f172a;
            margin-top: 10px;
            margin-bottom: 5px;
            page-break-after: avoid;
        }
        h4.guide-h4 {
            font-size: 11.5pt;
            font-weight: 700;
            color: #334155;
            margin-top: 8px;
            margin-bottom: 4px;
            page-break-after: avoid;
        }
        p {
            margin-top: 0;
            margin-bottom: 6px;
            text-align: justify;
            text-justify: inter-word;
        }
        ul, ol {
            margin-top: 3px;
            margin-bottom: 6px;
            padding-left: 20px;
        }
        li {
            margin-bottom: 4px;
            line-height: 1.45;
            text-align: justify;
            text-justify: inter-word;
        }
        strong {
            font-weight: 700;
            color: #0f172a;
        }
        em {
            font-style: italic;
            color: #475569;
        }
        code {
            font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif;
            font-size: 0.9em;
            font-weight: 600;
            background: #f1f5f9;
            color: #0f172a;
            padding: 1.5px 5px;
            border-radius: 3px;
            border: 1px solid #cbd5e1;
        }
        blockquote {
            margin: 8px 0;
            padding: 6px 12px;
            background: #f8fafc;
            border-left: 3px solid #1e3a8a;
            border-radius: 0 4px 4px 0;
            color: #334155;
            font-size: 10.5pt;
            text-align: justify;
            text-justify: inter-word;
        }
        blockquote p {
            margin-bottom: 2px;
            text-align: justify;
            text-justify: inter-word;
        }
        blockquote p:last-child {
            margin-bottom: 0;
        }
        hr {
            border: 0;
            border-top: 1px solid #e2e8f0;
            margin: 12px 0;
        }
        a {
            color: #1e3a8a;
            text-decoration: none;
            font-weight: 600;
        }
        a:hover {
            text-decoration: underline;
        }
        .guide-figure {
            margin: 10px 0 14px 0;
            padding: 0;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
            text-align: center;
            page-break-inside: avoid;
            box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
            overflow: hidden;
            width: 100%;
        }
        .guide-figure img {
            width: 100% !important;
            max-width: 100% !important;
            max-height: 82mm !important;
            object-fit: contain !important;
            display: block;
            margin: 0 auto;
        }
        .guide-figure figcaption {
            font-size: 9.5pt;
            font-style: italic;
            color: #64748b;
            padding: 6px 10px;
            background: #f8fafc;
            border-top: 1px solid #e2e8f0;
        }
        .guide-tip-box {
            margin: 8px 0 10px 0;
            padding: 8px 14px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-left: 3px solid #1e3a8a;
            border-radius: 0 4px 4px 0;
            font-size: 11pt;
            color: #334155;
            line-height: 1.5;
            page-break-inside: avoid;
            text-align: justify;
            text-justify: inter-word;
        }
        .guide-tip-box strong {
            color: #0f172a;
        }

        /* Ẩn hoàn toàn badge để giao diện đồng bộ, chuẩn mực, không vụn vặt */
        .badge {
            display: none !important;
        }

        /* Bảng mục lục trang bìa thu gọn để trọn vẹn Trang 1 */
        .guide-cover-box {
            margin-bottom: 6px;
            padding: 8px 12px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 4px;
        }
        .guide-cover-box p {
            margin-bottom: 0;
            line-height: 1.4;
            font-size: 10.5pt;
            text-align: justify;
            text-justify: inter-word;
        }
        .guide-toc-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 8.2pt !important;
            line-height: 1.25 !important;
            margin: 4px 0 6px 0 !important;
            border-top: 1.5px solid #1e3a8a;
            border-bottom: 1.5px solid #1e3a8a;
        }
        .guide-toc-table th {
            padding: 3px 6px !important;
            background: #f8fafc;
            color: #0f172a;
            font-weight: 700;
            border-bottom: 1px solid #cbd5e1;
            text-align: left;
        }
        .guide-toc-table td {
            padding: 2px 6px !important;
            line-height: 1.25 !important;
            border-bottom: 1px solid #f1f5f9;
        }
        .guide-toc-table + .guide-tip-box {
            font-size: 8.5pt;
            padding: 5px 10px;
            margin-top: 5px;
            line-height: 1.35;
        }

        /* Tất cả bảng nội dung: Phong cách Executive Minimalist, ô hàng thoáng đãng, đồng bộ Arial 11pt */
        .guide-table {
            width: 100%;
            border-collapse: collapse;
            margin: 10px 0 14px 0;
            font-size: 11pt;
            border-top: 1.5px solid #1e3a8a;
            border-bottom: 1.5px solid #1e3a8a;
        }
        .guide-table th {
            background: #f8fafc;
            color: #0f172a;
            font-weight: 700;
            text-align: left;
            padding: 8px 12px;
            border-bottom: 1px solid #cbd5e1;
            line-height: 1.45;
        }
        .guide-table td {
            padding: 8px 12px;
            border-bottom: 1px solid #f1f5f9;
            vertical-align: middle;
            line-height: 1.45;
            color: #1e293b;
        }
        .guide-table tr {
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .guide-table tr:nth-child(even) td {
            background: #fcfdfe;
        }
        .guide-svg-icon {
            display: inline-block;
            vertical-align: -1.5px;
            width: 12px;
            height: 12px;
            margin-right: 3px;
        }
        .guide-svg-icon.icon-tip {
            fill: #d97706;
        }
        .guide-svg-icon.icon-pin {
            fill: #2563eb;
        }
        .guide-svg-icon.icon-star {
            fill: #eab308;
        }
        .guide-svg-icon.icon-calendar {
            fill: #475569;
        }
        .guide-dot {
            display: inline-block;
            width: 7.5px;
            height: 7.5px;
            border-radius: 50%;
            margin-right: 3px;
            vertical-align: 0.5px;
        }
        .dot-green { background: #16a34a; }
        .dot-blue { background: #2563eb; }
        .dot-red { background: #dc2626; }
        .dot-yellow { background: #eab308; }
        .dot-purple { background: #9333ea; }
        .guide-cover-box {
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            padding: 8px 12px;
            margin-bottom: 8px;
        }
        .guide-grid-2 {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px 12px;
            margin: 6px 0;
        }
        .guide-grid-item {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            padding: 6px 8px;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        }
        .guide-grid-item h4 {
            margin: 0 0 2px 0;
            font-size: 8.5pt;
            color: #1e40af;
        }
        .guide-grid-item p {
            margin: 0;
            font-size: 7.8pt;
            color: #475569;
            line-height: 1.35;
        }
        .guide-image-missing {
            padding: 8px;
            background: #fef2f2;
            border: 1px dashed #f87171;
            color: #991b1b;
            border-radius: 6px;
            margin: 10px 0;
            text-align: center;
        }
    </style>
</head>
<body>
    ${htmlBody}
</body>
</html>`;

        const context = await browser.newContext();
        const page = await context.newPage();

        await page.setContent(fullHtml, { waitUntil: 'load' });
        await page.waitForTimeout(600);

        const docsPdfPath = path.join(DOCS_DIR, target.outputName);

        await page.pdf({
            path: docsPdfPath,
            format: 'A4',
            margin: {
                top: '20mm',
                bottom: '20mm',
                left: '16mm',
                right: '16mm',
            },
            printBackground: true,
            displayHeaderFooter: true,
            headerTemplate: `
                <div style="font-size: 8pt; color: #94a3b8; width: 100%; text-align: right; padding-right: 16mm; font-family: Arial, sans-serif; font-size: 8.5pt;">
                    <strong>DLegal</strong> &mdash; ${target.title}
                </div>
            `,
            footerTemplate: `
                <div style="font-size: 8.5pt; color: #64748b; width: 100%; text-align: center; font-family: Arial, sans-serif; font-size: 8.5pt; display: flex; justify-content: space-between; padding-left: 16mm; padding-right: 16mm;">
                    <span>https://legal.dinco.app/</span>
                    <span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span>
                </div>
            `,
        });

        await context.close();
        console.log(`✅ Saved in docs/: ${docsPdfPath} (${(fs.statSync(docsPdfPath).size / (1024 * 1024)).toFixed(2)} MB)`);
    }

    await browser.close();
    console.log('\n🎉 All PDF documents rendered inside docs/ successfully!');
}

generateAllPdfs().catch((err) => {
    console.error('❌ Failed to generate PDFs:', err);
    process.exit(1);
});
