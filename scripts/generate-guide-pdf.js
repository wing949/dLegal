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

function renderMarkdownTable(lines) {
    if (lines.length < 2) return '';
    const parseCells = row => row.split('|').slice(1, -1).map(c => c.trim());
    const headerCells = parseCells(lines[0]);
    let startIndex = 1;
    if (lines[1].includes('---')) {
        startIndex = 2;
    }
    const rows = [];
    for (let i = startIndex; i < lines.length; i++) {
        if (lines[i].trim().length > 0) {
            rows.push(parseCells(lines[i]));
        }
    }
    let html = '<table class="guide-table">\n<thead>\n<tr>\n';
    headerCells.forEach(h => {
        html += `  <th>${inlineFormat(h)}</th>\n`;
    });
    html += '</tr>\n</thead>\n<tbody>\n';
    rows.forEach(r => {
        html += '<tr>\n';
        r.forEach(cell => {
            html += `  <td>${inlineFormat(cell)}</td>\n`;
        });
        html += '</tr>\n';
    });
    html += '</tbody>\n</table>';
    return html;
}

function sanitizeEmojisForPdf(text) {
    if (!text) return '';
    const iconTip = '<svg class="guide-svg-icon icon-tip" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.87-3.13-7-7-7zm-2 17h4v1h-4v-1zm1-19c2.76 0 5 2.24 5 5 0 1.83-.98 3.42-2.45 4.29l-.55.33V16h-4v-1.38l-.55-.33C7.98 13.42 7 11.83 7 9c0-2.76 2.24-5 5-5z"/></svg>';
    const iconPin = '<svg class="guide-svg-icon icon-pin" viewBox="0 0 24 24"><path d="M16 9V4l1 0c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1l1 0v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>';
    const iconStar = '<svg class="guide-svg-icon icon-star" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>';
    const iconCalendar = '<svg class="guide-svg-icon icon-calendar" viewBox="0 0 24 24"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z"/></svg>';

    return text
        .replace(/💡/g, iconTip)
        .replace(/📌/g, iconPin)
        .replace(/🌟/g, iconStar)
        .replace(/📅/g, iconCalendar)
        .replace(/🟢/g, '<span class="guide-dot dot-green"></span>')
        .replace(/🔵/g, '<span class="guide-dot dot-blue"></span>')
        .replace(/🔴/g, '<span class="guide-dot dot-red"></span>')
        .replace(/🟡/g, '<span class="guide-dot dot-yellow"></span>')
        .replace(/🟣/g, '<span class="guide-dot dot-purple"></span>');
}

function markdownToHtml(md) {
    // Sanitize any emojis that trigger Chromium Type3 font glitches in PDF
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
            out.push(renderMarkdownTable(tableLines));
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
            margin: 14mm 14mm 14mm 14mm;
        }
        *, *::before, *::after {
            box-sizing: border-box;
        }
        body {
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
            font-size: 8.8pt;
            line-height: 1.45;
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
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            margin-bottom: 8px;
            padding-bottom: 8px;
            border-bottom: 1px dashed #cbd5e1;
        }
        .guide-section-block:last-child {
            border-bottom: none;
            margin-bottom: 0;
            padding-bottom: 0;
        }
        h1.guide-h1 {
            font-size: 16pt;
            font-weight: 800;
            color: #1e3a8a;
            border-bottom: 2.5px solid #2f6df6;
            padding-bottom: 6px;
            margin-top: 0;
            margin-bottom: 10px;
            text-transform: uppercase;
            letter-spacing: -0.3px;
            page-break-after: avoid;
        }
        h2.guide-h2 {
            font-size: 11.5pt;
            font-weight: 700;
            color: #1e293b;
            background: #f1f5f9;
            padding: 5px 10px;
            border-left: 4px solid #2f6df6;
            border-radius: 0 5px 5px 0;
            margin-top: 10px;
            margin-bottom: 8px;
            page-break-after: avoid;
        }
        h3.guide-h3 {
            font-size: 10.2pt;
            font-weight: 700;
            color: #1d4ed8;
            margin-top: 5px;
            margin-bottom: 4px;
            page-break-after: avoid;
        }
        h4.guide-h4 {
            font-size: 9.2pt;
            font-weight: 600;
            color: #334155;
            margin-top: 5px;
            margin-bottom: 3px;
            page-break-after: avoid;
        }
        p {
            margin-top: 0;
            margin-bottom: 5px;
            text-align: justify;
        }
        ul, ol {
            margin-top: 2px;
            margin-bottom: 6px;
            padding-left: 18px;
        }
        li {
            margin-bottom: 3px;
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
            font-family: Consolas, 'Courier New', Courier, monospace;
            font-size: 8pt;
            background: #f1f5f9;
            color: #be185d;
            padding: 1px 4px;
            border-radius: 3px;
            border: 1px solid #e2e8f0;
        }
        blockquote {
            margin: 6px 0;
            padding: 6px 10px;
            background: #f8fafc;
            border-left: 3.5px solid #3b82f6;
            border-radius: 0 6px 6px 0;
            color: #334155;
            font-size: 8.5pt;
        }
        blockquote p {
            margin-bottom: 2px;
        }
        blockquote p:last-child {
            margin-bottom: 0;
        }
        hr {
            border: 0;
            border-top: 1px solid #e2e8f0;
            margin: 10px 0;
        }
        a {
            color: #2563eb;
            text-decoration: none;
        }
        a:hover {
            text-decoration: underline;
        }
        .guide-figure {
            margin: 5px 0;
            padding: 3px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 6px;
            text-align: center;
            page-break-inside: avoid;
        }
        .guide-figure img {
            max-width: 95%;
            max-height: 58mm;
            height: auto;
            object-fit: contain;
            border-radius: 5px;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
            display: block;
            margin: 0 auto;
        }
        .guide-figure figcaption {
            font-size: 7.8pt;
            font-weight: 600;
            color: #64748b;
            margin-top: 3px;
            padding-bottom: 1px;
        }
        .guide-tip-box {
            margin: 5px 0;
            padding: 5px 8px;
            background: #eff6ff;
            border-left: 3px solid #2563eb;
            border-radius: 0 5px 5px 0;
            font-size: 8.2pt;
            color: #1e3a8a;
            line-height: 1.4;
        }
        .guide-tip-box strong {
            color: #1d4ed8;
        }
        .guide-table {
            width: 100%;
            border-collapse: collapse;
            margin: 6px 0;
            font-size: 8pt;
        }
        .guide-table th {
            background: #f1f5f9;
            color: #1e293b;
            font-weight: 700;
            text-align: left;
            padding: 4px 6px;
            border: 1px solid #cbd5e1;
        }
        .guide-table td {
            padding: 3.5px 6px;
            border: 1px solid #e2e8f0;
            vertical-align: top;
        }
        .guide-table tr:nth-child(even) td {
            background: #f8fafc;
        }
        .badge {
            display: inline-block;
            padding: 1px 5px;
            border-radius: 3px;
            font-size: 7.2pt;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            margin-right: 3px;
        }
        .badge-blue { background: #dbeafe; color: #1e40af; border: 1px solid #bfdbfe; }
        .badge-green { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
        .badge-amber { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
        .badge-red { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
        .badge-purple { background: #f3e8ff; color: #6b21a8; border: 1px solid #e9d5ff; }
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
                <div style="font-size: 8pt; color: #94a3b8; width: 100%; text-align: right; padding-right: 16mm; font-family: 'Segoe UI', Arial, sans-serif;">
                    <strong>DLegal</strong> &mdash; ${target.title}
                </div>
            `,
            footerTemplate: `
                <div style="font-size: 8.5pt; color: #64748b; width: 100%; text-align: center; font-family: 'Segoe UI', Arial, sans-serif; display: flex; justify-content: space-between; padding-left: 16mm; padding-right: 16mm;">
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
