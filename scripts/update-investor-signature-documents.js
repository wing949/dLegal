/*
 * One-off, idempotent content correction for the investor-signature templates.
 *
 * The source DOCX files remain the editable source of truth. This script only
 * replaces the statutory-signature table, preserving its existing Word table
 * geometry and styles. Run the statutory-guide builder afterwards to publish
 * the matching copies under assets/downloads.
 */
const fs = require('node:fs');
const path = require('node:path');
const AdmZip = require('adm-zip');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIRECTORY = path.join(
    ROOT,
    'Tai_lieu_phap_ly_du_an',
    '00_Bao_cao_tong_hop_phap_ly'
);
const OUTPUT_DIRECTORY = path.join(ROOT, 'assets', 'downloads');

const DOCUMENTS = Object.freeze([
    {
        locale: 'en',
        fileName: 'FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_EN.docx',
        procedureData: {
            CP1: {
                stage: ['Giấy tờ pháp lý của Chủ đầu tư', '(Investor legal documents)'],
                dossiers: [
                    ['Hồ sơ pháp nhân của CĐT, giấy tờ người đại diện và văn bản ủy quyền (nếu ký qua người được ủy quyền)', 'Investor legal-entity documents, authorized representative identity and power of attorney (if signed by an authorized person)'],
                    ['Hồ sơ đề nghị cấp/điều chỉnh IRC và tài liệu dự án, năng lực tài chính theo yêu cầu áp dụng', 'IRC issuance/amendment dossier, project documents and financial-capacity evidence as applicable'],
                    ['Hồ sơ đăng ký ERC/thay đổi đăng ký doanh nghiệp (nếu áp dụng)', 'ERC registration / enterprise-registration change dossier (if applicable)'],
                    ['Hợp đồng thuê đất/thuê lại đất hoặc thỏa thuận thuê hạ tầng, bàn giao mặt bằng (nếu áp dụng)', 'Land lease/sublease contract or infrastructure-lease agreement and site handover record (if applicable)']
                ],
                legal: [
                    ['Theo pháp luật đầu tư, doanh nghiệp, đất đai và yêu cầu cơ quan tiếp nhận', 'Investment, enterprise and land law, plus receiving-authority requirements']
                ],
                quantity: [['Theo thành phần hồ sơ áp dụng', '(As required)']]
            },
            CP3: {
                stage: ['Đấu nối hạ tầng', '(Infrastructure connection)'],
                dossiers: [
                    ['Văn bản đề nghị thỏa thuận/đấu nối hạ tầng kỹ thuật', 'Infrastructure connection request'],
                    ['Bản vẽ tổng mặt bằng; vị trí/điểm đấu nối và nhu cầu sử dụng', 'Site plan, connection points and utility demand']
                ],
                legal: [
                    ['Theo quy định của BQL KCN/CCN và đơn vị quản lý/vận hành hạ tầng', 'Industrial-park operator requirements']
                ],
                quantity: [['Theo yêu cầu từng đơn vị', '(As required)']]
            },
            CP6: {
                stage: ['Thiết kế sau phê duyệt dự án', '(Post-approval design)'],
                dossiers: [
                    ['Tờ trình đề nghị thẩm định thiết kế xây dựng triển khai sau thiết kế cơ sở (nếu thuộc diện thẩm định)', 'Submission for appraisal of detailed construction design (if appraisal is required)'],
                    ['Quyết định của CĐT phê duyệt thiết kế xây dựng triển khai sau thiết kế cơ sở/TKBVTC (khi thuộc thẩm quyền CĐT)', 'Investor approval of detailed construction design / construction drawing design (when within the investor’s authority)'],
                    ['Thuyết minh, bản vẽ thiết kế đã ký, đóng dấu và văn bản kết quả thẩm định (nếu có)', 'Signed and sealed design description, drawings and appraisal result (if any)']
                ],
                legal: [
                    ['Theo pháp luật xây dựng và hồ sơ dự án được phê duyệt', 'Construction law and the approved project dossier']
                ],
                quantity: [['Theo thành phần hồ sơ áp dụng', '(As required)']]
            },
            CP8Permit: {
                stage: ['Giấy phép XD (nếu áp dụng)', '(Construction permit, if applicable)'],
                dossiers: [
                    ['Đơn đề nghị cấp GPXD và hồ sơ pháp lý dự án/quyền sử dụng đất (chỉ khi thuộc diện xin GPXD)', 'Construction permit application and project/land-use documents (only where a permit is required)'],
                    ['Bản vẽ thiết kế và tài liệu chuyên ngành theo loại công trình, gồm kết quả PCCC khi có yêu cầu', 'Design drawings and sectoral documents for the work type, including fire-safety results where required'],
                    ['Hồ sơ điện tử hoặc bản giấy theo yêu cầu của cơ quan cấp phép', 'Electronic or paper dossier as required by the permitting authority']
                ],
                legal: [
                    ['Cơ quan cấp GPXD có thẩm quyền; BQL KCN chỉ khi được phân cấp/ủy quyền', 'Competent permitting authority; industrial-park management board only when delegated']
                ],
                quantity: [['Theo thành phần và hình thức tiếp nhận', '(As required)']]
            },
            CP8Commencement: {
                stage: ['Khởi công XD (nếu áp dụng)', '(Commencement, if applicable)'],
                dossiers: [
                    ['Thông báo khởi công sau khi đã có GPXD hoặc đủ điều kiện được miễn GPXD', 'Commencement notice after obtaining a permit or satisfying permit-exemption conditions'],
                    ['Hồ sơ thiết kế và tài liệu kèm theo khi cơ quan có thẩm quyền yêu cầu', 'Design dossier and supporting documents when requested by the competent authority']
                ],
                legal: [
                    ['Theo quy định và phân cấp của cơ quan quản lý xây dựng tại địa phương', 'Local construction authority requirements and delegation']
                ],
                quantity: [['Theo hình thức tiếp nhận thông báo', '(As required)']]
            }
        }
    },
    {
        locale: 'zh',
        fileName: 'FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_CN.docx',
        procedureData: {
            CP1: {
                stage: ['Giấy tờ pháp lý của Chủ đầu tư', '(投资方法律文件)'],
                dossiers: [
                    ['Hồ sơ pháp nhân của CĐT, giấy tờ người đại diện và văn bản ủy quyền (nếu ký qua người được ủy quyền)', '业主法人文件、法定代表人证件及授权书（如由被授权人签署）'],
                    ['Hồ sơ đề nghị cấp/điều chỉnh IRC và tài liệu dự án, năng lực tài chính theo yêu cầu áp dụng', 'IRC 申请/调整材料、项目文件及适用的资金能力证明'],
                    ['Hồ sơ đăng ký ERC/thay đổi đăng ký doanh nghiệp (nếu áp dụng)', 'ERC 登记/企业登记变更材料（如适用）'],
                    ['Hợp đồng thuê đất/thuê lại đất hoặc thỏa thuận thuê hạ tầng, bàn giao mặt bằng (nếu áp dụng)', '土地租赁/转租合同或基础设施租赁协议及场地移交记录（如适用）']
                ],
                legal: [
                    ['Theo pháp luật đầu tư, doanh nghiệp, đất đai và yêu cầu cơ quan tiếp nhận', '依据投资、企业和土地法律及受理机关要求']
                ],
                quantity: [['Theo thành phần hồ sơ áp dụng', '(按适用材料要求)']]
            },
            CP3: {
                stage: ['Đấu nối hạ tầng', '(基础设施接驳)'],
                dossiers: [
                    ['Văn bản đề nghị thỏa thuận/đấu nối hạ tầng kỹ thuật', '基础设施接驳/接入申请文件'],
                    ['Bản vẽ tổng mặt bằng; vị trí/điểm đấu nối và nhu cầu sử dụng', '总平面图、接驳点及基础设施使用需求']
                ],
                legal: [
                    ['Theo quy định của BQL KCN/CCN và đơn vị quản lý/vận hành hạ tầng', '按园区运营商要求']
                ],
                quantity: [['Theo yêu cầu từng đơn vị', '(按各单位要求)']]
            },
            CP6: {
                stage: ['Thiết kế sau phê duyệt dự án', '(项目批准后的设计)'],
                dossiers: [
                    ['Tờ trình đề nghị thẩm định thiết kế xây dựng triển khai sau thiết kế cơ sở (nếu thuộc diện thẩm định)', '施工图设计审查申请文件（如适用）'],
                    ['Quyết định của CĐT phê duyệt thiết kế xây dựng triển khai sau thiết kế cơ sở/TKBVTC (khi thuộc thẩm quyền CĐT)', '业主批准施工图设计文件的决定（如属业主权限）'],
                    ['Thuyết minh, bản vẽ thiết kế đã ký, đóng dấu và văn bản kết quả thẩm định (nếu có)', '已签字盖章的设计说明、图纸及审查结果文件（如有）']
                ],
                legal: [
                    ['Theo pháp luật xây dựng và hồ sơ dự án được phê duyệt', '依据建设法律及已批准的项目文件']
                ],
                quantity: [['Theo thành phần hồ sơ áp dụng', '(按适用材料要求)']]
            },
            CP8Permit: {
                stage: ['Giấy phép XD (nếu áp dụng)', '(施工许可证，如适用)'],
                dossiers: [
                    ['Đơn đề nghị cấp GPXD và hồ sơ pháp lý dự án/quyền sử dụng đất (chỉ khi thuộc diện xin GPXD)', '施工许可证申请及项目/土地使用权文件（仅在须申请许可证时）'],
                    ['Bản vẽ thiết kế và tài liệu chuyên ngành theo loại công trình, gồm kết quả PCCC khi có yêu cầu', '按工程类型提供设计图纸及专业文件，包括需要时的消防结果文件'],
                    ['Hồ sơ điện tử hoặc bản giấy theo yêu cầu của cơ quan cấp phép', '按审批机关要求提供电子或纸质文件']
                ],
                legal: [
                    ['Cơ quan cấp GPXD có thẩm quyền; BQL KCN chỉ khi được phân cấp/ủy quyền', '有权审批机关；园区管委会仅在获授权时受理']
                ],
                quantity: [['Theo thành phần và hình thức tiếp nhận', '(按受理要求)']]
            },
            CP8Commencement: {
                stage: ['Khởi công XD (nếu áp dụng)', '(开工，如适用)'],
                dossiers: [
                    ['Thông báo khởi công sau khi đã có GPXD hoặc đủ điều kiện được miễn GPXD', '取得施工许可证或符合免证条件后提交开工通知'],
                    ['Hồ sơ thiết kế và tài liệu kèm theo khi cơ quan có thẩm quyền yêu cầu', '主管机关要求时提交设计文件及相关材料']
                ],
                legal: [
                    ['Theo quy định và phân cấp của cơ quan quản lý xây dựng tại địa phương', '按当地建设主管部门的规定及授权']
                ],
                quantity: [['Theo hình thức tiếp nhận thông báo', '(按通知受理方式)']]
            }
        }
    }
]);

function normalizeText(value) {
    return String(value || '')
        .replace(/<[^>]+>/gu, ' ')
        .replace(/&amp;/giu, '&')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/gu, '')
        .replace(/đ/giu, 'd')
        .replace(/\s+/gu, ' ')
        .trim()
        .toLowerCase();
}

function escapeXml(value) {
    return String(value || '')
        .replace(/&/gu, '&amp;')
        .replace(/</gu, '&lt;')
        .replace(/>/gu, '&gt;');
}

function getSignatureTableMatch(documentXml) {
    const tables = [...documentXml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/gu)];
    return tables.find(match => /danh muc ho so|ky\s*&\s*dong dau/iu.test(normalizeText(match[0])));
}

function getTableRows(tableXml) {
    return [...tableXml.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/gu)].map(match => match[0]);
}

function getCellMatches(rowXml) {
    return [...rowXml.matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/gu)];
}

function paragraphTemplate(cellXml, index) {
    const paragraphs = [...cellXml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/gu)].map(match => match[0]);
    const paragraph = paragraphs[Math.min(index, Math.max(paragraphs.length - 1, 0))] || '';
    return {
        pOpen: paragraph.match(/^<w:p\b[^>]*>/u)?.[0] || '<w:p>',
        pPr: paragraph.match(/<w:pPr>[\s\S]*?<\/w:pPr>/u)?.[0] || '',
        rPr: paragraph.match(/<w:rPr>[\s\S]*?<\/w:rPr>/u)?.[0] || ''
    };
}

function replaceCellText(cellXml, lines) {
    const tcOpen = cellXml.match(/^<w:tc\b[^>]*>/u)?.[0] || '<w:tc>';
    const tcPr = cellXml.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/u)?.[0] || '';
    const safeLines = Array.isArray(lines) ? lines : [];
    const paragraphs = safeLines.map((line, index) => {
        const template = paragraphTemplate(cellXml, index);
        return `${template.pOpen}${template.pPr}<w:r>${template.rPr}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`;
    });
    return `${tcOpen}${tcPr}${paragraphs.join('')}</w:tc>`;
}

function replaceRowCells(rowXml, values) {
    const cells = getCellMatches(rowXml);
    if (cells.length !== 4) throw new Error('Cấu trúc bảng hồ sơ ký, đóng dấu không còn 4 cột.');
    let cursor = 0;
    return cells.map((match, index) => {
        const next = `${rowXml.slice(cursor, match.index)}${replaceCellText(match[0], values[index] || [])}`;
        cursor = match.index + match[0].length;
        return next;
    }).join('') + rowXml.slice(cursor);
}

function createProcedureRows(firstRowTemplate, continuationRowTemplate, procedure) {
    const rows = [replaceRowCells(firstRowTemplate, [
        procedure.stage,
        procedure.dossiers[0],
        procedure.legal,
        procedure.quantity
    ])];
    procedure.dossiers.slice(1).forEach(dossier => {
        rows.push(replaceRowCells(continuationRowTemplate, [[], dossier, [], []]));
    });
    return rows;
}

function updateDocumentXml(documentXml, procedureData) {
    const tableMatch = getSignatureTableMatch(documentXml);
    if (!tableMatch) throw new Error('Không tìm thấy bảng hồ sơ CĐT ký, đóng dấu.');
    const rows = getTableRows(tableMatch[0]);
    if (rows.length < 26) throw new Error('Bảng hồ sơ CĐT ký, đóng dấu không đủ cấu trúc nguồn dự kiến.');

    const updatedRows = [
        rows[0],
        rows[1], rows[2], rows[3],
        ...createProcedureRows(rows[4], rows[5], procedureData.CP3),
        rows[4], rows[5],
        rows[6], rows[7], rows[8],
        rows[9], rows[10],
        ...createProcedureRows(rows[14], rows[15], procedureData.CP6),
        ...createProcedureRows(rows[11], rows[12], procedureData.CP8Permit),
        ...createProcedureRows(rows[17], rows[18], procedureData.CP8Commencement),
        rows[20], rows[21], rows[22],
        rows[23], rows[24], rows[25]
    ];
    const firstRow = rows[0];
    const lastRow = rows.at(-1);
    const rewrittenTable = `${tableMatch[0].slice(0, tableMatch[0].indexOf(firstRow))}${updatedRows.join('')}${tableMatch[0].slice(tableMatch[0].lastIndexOf(lastRow) + lastRow.length)}`;
    return `${documentXml.slice(0, tableMatch.index)}${rewrittenTable}${documentXml.slice(tableMatch.index + tableMatch[0].length)}`;
}

function insertCp1Rows(documentXml, procedureData) {
    const tableMatch = getSignatureTableMatch(documentXml);
    if (!tableMatch) throw new Error('Không tìm thấy bảng hồ sơ CĐT ký, đóng dấu.');
    const rows = getTableRows(tableMatch[0]);
    const cp2Index = rows.findIndex(row => normalizeText(row).includes('quy hoach 1/500'));
    if (cp2Index < 0 || !rows[cp2Index + 1]) {
        throw new Error('Không tìm thấy cấu trúc dòng CP2 để chèn hồ sơ pháp lý CĐT.');
    }
    const cp1Rows = createProcedureRows(rows[cp2Index], rows[cp2Index + 1], procedureData.CP1).join('');
    const rewrittenTable = tableMatch[0].replace(rows[cp2Index], `${cp1Rows}${rows[cp2Index]}`);
    return `${documentXml.slice(0, tableMatch.index)}${rewrittenTable}${documentXml.slice(tableMatch.index + tableMatch[0].length)}`;
}

function mutateDocument(filePath, procedureData) {
    const source = fs.readFileSync(filePath);
    const zip = new AdmZip(source);
    const documentXml = zip.readAsText('word/document.xml');
    let updatedDocumentXml = documentXml;
    if (!updatedDocumentXml.includes('Đấu nối hạ tầng')) {
        updatedDocumentXml = updateDocumentXml(updatedDocumentXml, procedureData);
    }
    if (!updatedDocumentXml.includes('Giấy tờ pháp lý của Chủ đầu tư')) {
        updatedDocumentXml = insertCp1Rows(updatedDocumentXml, procedureData);
    }
    updatedDocumentXml = updatedDocumentXml.replace(/including fire-safety results where required\)/gu, 'including fire-safety results where required');
    zip.updateFile('word/document.xml', Buffer.from(updatedDocumentXml, 'utf8'));
    zip.writeZip(filePath);
}

function getDocumentText(filePath) {
    const zip = new AdmZip(fs.readFileSync(filePath));
    return zip.readAsText('word/document.xml')
        .replace(/<[^>]+>/gu, ' ')
        .replace(/&amp;/gu, '&')
        .replace(/\s+/gu, ' ');
}

function assertContains(text, expected) {
    if (!text.includes(expected)) throw new Error(`Thiếu nội dung bắt buộc trong biểu mẫu: ${expected}`);
}

function verifyDocument(filePath) {
    const text = getDocumentText(filePath);
    [
        'Giấy tờ pháp lý của Chủ đầu tư',
        'Hồ sơ đề nghị cấp/điều chỉnh IRC',
        'Hợp đồng thuê đất/thuê lại đất',
        'Đấu nối hạ tầng',
        'đấu nối hạ tầng kỹ thuật',
        'Thiết kế sau phê duyệt dự án',
        'Tờ trình đề nghị thẩm định thiết kế',
        'chỉ khi thuộc diện xin GPXD',
        'Thông báo khởi công sau khi đã có GPXD'
    ].forEach(expected => assertContains(text, expected));
    ['Hợp đồng Tư vấn QLDA', 'Hợp đồng Tổng thầu thi công xây dựng'].forEach(unexpected => {
        if (text.includes(unexpected)) throw new Error(`Còn nội dung không thuộc checklist pháp lý: ${unexpected}`);
    });
}

function main() {
    const checkOnly = process.argv.includes('--check');
    DOCUMENTS.forEach(document => {
        const sourcePath = path.join(SOURCE_DIRECTORY, document.fileName);
        const outputPath = path.join(OUTPUT_DIRECTORY, document.fileName);
        if (!fs.existsSync(sourcePath)) throw new Error(`Thiếu tệp nguồn: ${sourcePath}`);
        if (!checkOnly) mutateDocument(sourcePath, document.procedureData);
        verifyDocument(sourcePath);
        if (checkOnly) {
            if (!fs.existsSync(outputPath) || !fs.readFileSync(outputPath).equals(fs.readFileSync(sourcePath))) {
                throw new Error(`Tệp phát hành chưa khớp nguồn: ${document.fileName}`);
            }
        }
    });
    console.log(checkOnly ? 'PASS investor signature documents are current' : 'UPDATED investor signature source documents');
}

main();
