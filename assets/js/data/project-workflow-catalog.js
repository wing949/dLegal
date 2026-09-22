// Canonical project-overview procedures and work items.
// This catalog is shared by the project dashboard and the Owner/Admin template editor.
const DLEGAL_PROJECT_WORKFLOW_STEPS = {
    1: [
        { text: "IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư", key: "irc" },
        { text: "ERC (Giấy chứng nhận đăng ký doanh nghiệp)", key: "erc" },
        { text: "Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)", key: "land_contract" }
    ],
    2: [
        {
            text: "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết hoặc Tổng mặt bằng 1/500",
            key: "submission",
            completionRequirement: "final_result",
            templateRef: "Mẫu số 05, 07 Phụ lục III",
            legalRef: "Thông tư 16/2025/TT-BXD",
            note: "Dự án trong KCN/CCN đã có quy hoạch phân khu thường không phải lập Nhiệm vụ quy hoạch.",
            templateFiles: [
                {
                    label: "Mẫu 05 - Tờ trình thẩm định quy hoạch đô thị và nông thôn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_05_To_trinh_tham_dinh_quy_hoach_DT_NT.docx"
                },
                {
                    label: "Mẫu 07 - Tờ trình phê duyệt quy hoạch đô thị và nông thôn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_07_To_trinh_phe_duyet_quy_hoach_DT_NT.docx"
                }
            ]
        },
        { text: "Bản vẽ Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500", key: "drawings_1_500" },
        { text: "Thuyết minh Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500", key: "explanation_1_500" },
        { text: "Công văn tổ chức lấy ý kiến cộng đồng dân cư hoặc Lấy ý kiến các doanh nghiệp lân cận", key: "consultation_request" },
        {
            text: "Dự thảo quyết định phê duyệt Quy hoạch tổng mặt bằng hoặc quy hoạch chi tiết xây dựng của cơ quan chuyên môn",
            key: "draft_approval",
            templateRef: "Mẫu số 08 Phụ lục III",
            legalRef: "Thông tư 16/2025/TT-BXD",
            templateFiles: [
                {
                    label: "Mẫu 08 - Quyết định phê duyệt quy hoạch đô thị và nông thôn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_08_Quyet_dinh_phe_duyet_quy_hoach_DT_NT.docx"
                }
            ]
        },
        { text: "Quyết định chỉ định đơn vị tư vấn lập quy hoạch", key: "consultant_decision" },
        { text: "Báo cáo tổng hợp lấy ý kiến cộng đồng dân cư trong vùng quy hoạch xây dựng hoặc biên bản lấy ý kiến các DN lân cận", key: "consultation_report" },
        { text: "Chứng chỉ hành nghề chủ trì các bộ môn", key: "certificates" },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Cơ sở dữ liệu GIS (tùy địa phương)", key: "gis_database" }
    ],
    3: [
        {
            text: "Tờ trình phê duyệt bản vẽ đấu nối hoặc văn bản xin chấp thuận đấu nối hạ tầng kỹ thuật",
            key: "infra_submission",
            completionRequirement: "final_result",
            templateRef: "Mẫu HTKT",
            legalRef: "Điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP"
        },
        { text: "Bản vẽ thỏa thuận TMB và đấu nối HTKT", key: "infra_drawings" }
    ],
    4: [
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ bản vẽ Thiết kế cơ sở của dự án", key: "basic_design_drawings" },
        { text: "Các công việc khác thuộc trách nhiệm của Tư vấn độc lập", key: "consultant_tasks" }
    ],
    5: [
        { text: "Giấy Ủy quyền", key: "power_of_attorney" },
        { text: "Hồ sơ khảo sát địa chất", key: "geology_report" },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ pháp lý của đơn vị Tư vấn thiết kế, Tư vấn thẩm tra, Đơn vị khảo sát địa chất,...", key: "partners_legal" },
        {
            text: "Tờ trình thẩm định Báo cáo nghiên cứu khả thi",
            key: "feasibility_submission",
            templateRef: "Mẫu số 01 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 01 - Tờ trình thẩm định BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_01_To_trinh_tham_dinh_BC_nghien_cuu_kha_thi.docx"
                },
                {
                    label: "Mẫu 05 - Văn bản đề nghị thẩm định BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_05_Van_ban_de_nghi_tham_dinh_BCNCKT.docx"
                }
            ]
        },
        { text: "Bản vẽ thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)", key: "basic_design_docs" },
        { text: "Thuyết minh thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)", key: "basic_design_explanation" },
        { text: "Thuyết minh báo cáo nghiên cứu khả thi", key: "feasibility_report" },
        {
            text: "Báo cáo kết quả thẩm tra thiết kế cơ sở",
            key: "basic_design_review_report",
            templateRef: "Mẫu số 02 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 02 - Báo cáo kết quả thẩm tra thiết kế xây dựng trong BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_02_Bao_cao_kq_tham_tra_tk_xay_dung_trong_BCNCKT.docx"
                }
            ]
        },
        { text: "Bản vẽ thiết kế cơ sở đã được thẩm tra", key: "basic_design_reviewed_drawings" },
        { text: "Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận", key: "approval_1_500" },
        { text: "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)", key: "technical_infrastructure_connection_agreement" },
        { text: "Dữ liệu BIM (áp dụng đối với công trình cấp II trở lên)", key: "bim_data" }
    ],
    6: [
        {
            text: "Quyết định phê duyệt dự án đầu tư xây dựng công trình",
            key: "project_approval",
            templateRef: "Mẫu số 09, 10 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 09 - Quyết định phê duyệt dự án BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_09_Quyet_dinh_phe_duyet_du_an_BCNCKT.docx"
                },
                {
                    label: "Mẫu 10 - Quyết định phê duyệt dự án BCKTKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_10_Quyet_dinh_phe_duyet_du_an_BCKTKT.docx"
                }
            ]
        },
        { text: "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra", key: "construction_reviewed_drawings" },
        { text: "Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra", key: "post_approval_design_reviewed_explanation" },
        {
            text: "Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án",
            key: "construction_review_report",
            templateRef: "Mẫu số 11 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 11 - Báo cáo kết quả thẩm tra TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_11_Bao_cao_kq_tham_tra_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        {
            text: "Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
            key: "post_approval_design_appraisal_notice",
            templateRef: "Mẫu số 12 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 12 - Thông báo kết quả thẩm định TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_12_Thong_bao_kq_tham_dinh_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        {
            text: "Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
            key: "drawing_approval",
            templateRef: "Mẫu số 13 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 13 - Quyết định phê duyệt TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_13_Quyet_dinh_phe_duyet_tkxd_sau_phe_duyet.docx"
                }
            ]
        }
    ],
    7: [
        {
            text: "Văn bản đề nghị thẩm định thiết kế về phòng cháy và chữa cháy",
            key: "fire_request",
            templateRef: "Mẫu PC11",
            legalRef: "Nghị định 105/2025/NĐ-CP"
        },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "land_docs", isAutoFromStep1: true },
        { text: "Hồ sơ và kết quả Thẩm định BCNCKT (nếu có)", key: "feasibility_appraisal" },
        { text: "Dự toán tổng mức đầu tư", key: "total_investment_estimate" },
        { text: "Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)", key: "fire_design" },
        { text: "Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).", key: "fire_related_legal_docs" }
    ],
    8: [
        {
            text: "Đơn đề nghị cấp giấy phép xây dựng mới",
            key: "permit_request",
            isConditionalPermit: true,
            templateRef: "Mẫu số 01 Phụ lục II",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 01 - Đơn đề nghị cấp giấy phép xây dựng mới",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_01_Don_de_nghi_cap_giay_phep_xay_dung_moi.docx"
                },
                {
                    label: "Mẫu 02 - Đơn đề nghị điều chỉnh, gia hạn, cấp lại GPXD",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_02_Don_de_nghi_dieu_chinh_gia_han_cap_lai_GPXD.docx"
                }
            ]
        },
        {
            text: "Giấy phép xây dựng mới/điều chỉnh/gia hạn",
            key: "construction_permit_certificate",
            templateRef: "Mẫu số 03 Phụ lục II",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 03 - Giấy phép xây dựng mới, điều chỉnh, gia hạn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_03_Giay_phep_xay_dung_moi_dieu_chinh_gia_han.docx"
                }
            ]
        },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ pháp lý của đơn vị Tư vấn thiết kế, Tư vấn thẩm tra, Đơn vị khảo sát địa chất,...", key: "partners_legal" },
        {
            text: "Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án",
            key: "construction_review_report",
            templateRef: "Mẫu số 11 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 11 - Báo cáo kết quả thẩm tra TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_11_Bao_cao_kq_tham_tra_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        { text: "Thuyết minh thiết kế đã được thẩm tra", key: "construction_design_reviewed_explanation" },
        { text: "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra", key: "construction_reviewed_drawings" },
        {
            text: "Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
            key: "drawing_approval",
            templateRef: "Mẫu số 13 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 13 - Quyết định phê duyệt TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_13_Quyet_dinh_phe_duyet_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        { text: "Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận", key: "approval_1_500" },
        { text: "Quyết định phê duyệt dự án đầu tư xây dựng công trình (kế thừa từ Bước 6)", key: "project_approval", isAutoFromStep6: true },
        { text: "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)", key: "permit_technical_infrastructure_connection_agreement" },
        { text: "Hồ sơ khảo sát địa chất", key: "geology_report" },
        { text: "ĐTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường", key: "env_permit" },
        { text: "Thẩm định thiết kế hệ thống PCCC kèm bản vẽ thẩm định", key: "fire_approval" },
        {
            text: "Thông báo khởi công gửi cơ quan thẩm quyền (gửi trước ngày khởi công tối thiểu 03 ngày làm việc)",
            key: "start_notice",
            templateRef: "Phụ lục V",
            legalRef: "Nghị định 207/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Phụ lục V - Thông báo khởi công xây dựng công trình",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_V/ND_207_2026_PLV_Thong_bao_khoi_cong_xay_dung_cong_trinh.docx"
                }
            ]
        }
    ],
    9: [
        { text: "Hồ sơ quản lý chất lượng công trình", key: "quality_docs" },
        { text: "Hồ sơ hoàn công", key: "as_built_drawings" },
        { text: "Văn bản nghiệm thu về PCCC của Chủ đầu tư (Mẫu PC18 NĐ 105/2025 / NQ 66.18)", key: "fire_acceptance" },
        { text: "Báo cáo kết quả vận hành thử nghiệm công trình xử lý chất thải theo GPMT", key: "env_acceptance" },
        { text: "Báo cáo kết quả kiểm tra công tác nghiệm thu của Cơ quan chuyên môn", key: "inspection_report" },
        { text: "Bàn giao đưa công trình vào vận hành", key: "handover" }
    ]
};

if (typeof window !== 'undefined') {
    window.DLEGAL_PROJECT_WORKFLOW_STEPS = DLEGAL_PROJECT_WORKFLOW_STEPS;
} else if (typeof globalThis !== 'undefined') {
    globalThis.DLEGAL_PROJECT_WORKFLOW_STEPS = DLEGAL_PROJECT_WORKFLOW_STEPS;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { DLEGAL_PROJECT_WORKFLOW_STEPS };
}
