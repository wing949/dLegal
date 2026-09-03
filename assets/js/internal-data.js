const INTERNAL_TEMPLATE_FILES = [
    // --- PHỤ LỤC I (Nghị định 217/2026/NĐ-CP) - Đủ 17/17 biểu mẫu ---
    {
        code: 'Mẫu 01 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Tờ trình',
        title: 'Tờ trình thẩm định Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_01_To_trinh_tham_dinh_BC_nghien_cuu_kha_thi.docx',
        contentVersion: '758b4ea9a18227815052f4bff253fb3e88859d1fc19b373e2d06581b820295a9'
    },
    {
        code: 'Mẫu 02 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Báo cáo',
        title: 'Báo cáo kết quả thẩm tra thiết kế xây dựng trong Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_02_Bao_cao_kq_tham_tra_tk_xay_dung_trong_BCNCKT.docx',
        contentVersion: 'cf2c9052ddabccd92f20f5c59550fd4b47d44cab90fd43e2e36abff86648ee72'
    },
    {
        code: 'Mẫu 03 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Thông báo',
        title: 'Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_03_Thong_bao_kq_tham_dinh_BCNCKT_CQ_chuyen_mon.docx',
        contentVersion: '53e02d22b4b5390fbe2090ff12e191ad4839d7072e14cc27f262c31d1b110dd3'
    },
    {
        code: 'Mẫu 04 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Văn bản đề nghị',
        title: 'Văn bản đề nghị thẩm định Báo cáo kinh tế - kỹ thuật',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCKTKT',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_04_Van_ban_de_nghi_tham_dinh_BC_kt_ky_thuat.docx',
        contentVersion: '4258784bd05d05c89fb2241103cfd4f2932dd193b87c74b04a79621c4aeef3a0'
    },
    {
        code: 'Mẫu 05 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Văn bản đề nghị',
        title: 'Văn bản đề nghị thẩm định Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_05_Van_ban_de_nghi_tham_dinh_BCNCKT.docx',
        contentVersion: '18d5c0e8ed29f09e5023d743a6399d86b19692f3f011e5227c34f7b710179a72'
    },
    {
        code: 'Mẫu 06 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Thông báo',
        title: 'Thông báo kết quả thẩm định Báo cáo kinh tế - kỹ thuật của cơ quan/đơn vị được giao thẩm định',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCKTKT',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_06_Thong_bao_kq_tham_dinh_BCKTKT_CQ_giao_tham_dinh.docx',
        contentVersion: 'b34da31a7d8e38f7d80784ab0d032801239e55fab06a50785bd97da1137d20bf'
    },
    {
        code: 'Mẫu 07 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Thông báo',
        title: 'Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan/đơn vị được giao thẩm định',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_07_Thong_bao_kq_tham_dinh_BCNCKT_CQ_giao_tham_dinh.docx',
        contentVersion: '50b2194135662416fd68b8ec7d6b3f328d0ce9d516f4859ddb8f51b6c3970532'
    },
    {
        code: 'Mẫu 08 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Thông báo',
        title: 'Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn đồng thời là cơ quan được giao thẩm định',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_08_Thong_bao_kq_tham_dinh_BCNCKT_CQ_dong_thoi.docx',
        contentVersion: '32b36d918f4a2b9e6fe11ff1e38e7e528933d417a480e1e0ee4a27be3ccfacb5'
    },
    {
        code: 'Mẫu 09 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt dự án đầu tư xây dựng công trình theo Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_09_Quyet_dinh_phe_duyet_du_an_BCNCKT.docx',
        contentVersion: '4a5af8531cb1bc99d51aea160c37a7f235d466e38a2f699d0aafe60796330bd8'
    },
    {
        code: 'Mẫu 10 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt dự án đầu tư xây dựng công trình theo Báo cáo kinh tế - kỹ thuật',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCKTKT',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_10_Quyet_dinh_phe_duyet_du_an_BCKTKT.docx',
        contentVersion: '9db24aeec880e4b57f874501a8920b885fcebe31c656cde56429b32dfd4310e1'
    },
    {
        code: 'Mẫu 11 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Báo cáo',
        title: 'Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_11_Bao_cao_kq_tham_tra_tkxd_sau_phe_duyet.docx',
        contentVersion: '32b1d86462244ec0123122b065fbba273c60a12b0747f7e4f81eb5de87af3099'
    },
    {
        code: 'Mẫu 12 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Thông báo',
        title: 'Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_12_Thong_bao_kq_tham_dinh_tkxd_sau_phe_duyet.docx',
        contentVersion: '9ce14552fb5a163fa98270b33e4a5a47e794971a8a1786c5df15f76d8757616b'
    },
    {
        code: 'Mẫu 13 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_13_Quyet_dinh_phe_duyet_tkxd_sau_phe_duyet.docx',
        contentVersion: 'a2c430483e1c67e57bfbb054bc91531738302c0a7f24b5b58ecb3d3ddbc55552'
    },
    {
        code: 'Mẫu 14 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Mẫu dấu',
        title: 'Mẫu dấu thẩm định, thẩm tra, phê duyệt thiết kế xây dựng',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_14_Mau_dau_tham_dinh_tham_tra_phe_duyet_tkxd.docx',
        contentVersion: 'bfb5ffbf6c34631d4874f6dbb94d6406879ad5dd285abdd4321a8850f6c05ebd'
    },
    {
        code: 'Mẫu 15 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Phiếu thông báo',
        title: 'Phiếu thông báo bổ sung, hoàn thiện hồ sơ thẩm định',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_15_Phieu_thong_bao_bo_sung_hoan_thien_ho_so.docx',
        contentVersion: 'e3a73482643e0ef97cc4a7ad126b91a95838c6ec100da69f268e1c27c76decdc'
    },
    {
        code: 'Mẫu 16 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Phiếu thông báo',
        title: 'Phiếu thông báo tạm dừng thẩm định',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_16_Phieu_thong_bao_tam_dung_tham_dinh.docx',
        contentVersion: 'dd5d7d1f51079a6d16fd1be033c5c1dd98ef9e21a5f317721c82954d4e3840ac'
    },
    {
        code: 'Mẫu 17 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định ban hành Lệnh xây dựng công trình khẩn cấp',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_17_Quyet_dinh_ban_hanh_Lenh_xd_khan_cap.docx',
        contentVersion: '442b904456689302c605f83d14f774972937636413c21c066791c5e7807bbb9d'
    },

    // --- PHỤ LỤC II (Nghị định 217/2026/NĐ-CP) - Đủ 6/6 biểu mẫu ---
    {
        code: 'Mẫu 01 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Đơn đề nghị',
        title: 'Đơn đề nghị cấp giấy phép xây dựng mới',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_01_Don_de_nghi_cap_giay_phep_xay_dung_moi.docx',
        contentVersion: 'd040692987b0d93fec4f54bafae3a14177f1360a3d89dc11c25adcc5f46410c6'
    },
    {
        code: 'Mẫu 02 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Đơn đề nghị',
        title: 'Đơn đề nghị điều chỉnh, gia hạn, cấp lại giấy phép xây dựng',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_02_Don_de_nghi_dieu_chinh_gia_han_cap_lai_GPXD.docx',
        contentVersion: '4db64f80b4bbb2d5fca9bd96a1eb4c1687a157bdc27027b09fb4751abff00951'
    },
    {
        code: 'Mẫu 03 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Giấy phép',
        title: 'Giấy phép xây dựng mới, điều chỉnh, gia hạn',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_03_Giay_phep_xay_dung_moi_dieu_chinh_gia_han.docx',
        contentVersion: 'efb8647d4a877020198bb3626ddf3987bdc304ff6df8887215bc6ebba54e3c4c'
    },
    {
        code: 'Mẫu 04 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Giấy phép',
        title: 'Giấy phép sửa chữa, cải tạo, di dời công trình',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_04_Giay_phep_sua_chua_cai_tao_di_doi_cong_trinh.docx',
        contentVersion: 'de7675dc036d967ad143ad7dcf93ae08f290d144b4692bdac44ed74d92a337d4'
    },
    {
        code: 'Mẫu 05 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Giấy phép',
        title: 'Giấy phép xây dựng có thời hạn',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_05_Giay_phep_xay_dung_co_thoi_han.docx',
        contentVersion: 'aeff33a50639dc31fef9de2afc75ee9317c861b1e1c4e7571ef1fac73f69f11b'
    },
    {
        code: 'Mẫu 06 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Mẫu dấu',
        title: 'Mẫu dấu của cơ quan thực hiện cấp giấy phép xây dựng',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_06_Mau_dau_co_quan_cap_giay_phep_xay_dung.docx',
        contentVersion: 'cb775bb1feec7cb8392f56665947be038290ff7102f91ab7bf17327fd74e5c14'
    },

    // --- PHỤ LỤC V (Nghị định 207/2026/NĐ-CP) ---
    {
        code: 'Phụ lục V',
        group: 'Phụ lục V',
        type: 'Thông báo',
        title: 'Thông báo khởi công xây dựng hạng mục công trình, công trình xây dựng',
        source: 'Nghị định 207/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng/ Thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_V/ND_207_2026_PLV_Thong_bao_khoi_cong_xay_dung_cong_trinh.docx',
        contentVersion: 'd948d4ca880cfbabf5abb7cbdce2b93e4f9f7a295d6693561686dea3bef00e4b'
    },

    // --- PHỤ LỤC III (Thông tư 43/2025/TT-BXD) - Đủ 8/8 biểu mẫu ---
    {
        code: 'Mẫu 01 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình thẩm định nhiệm vụ quy hoạch',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_01_To_trinh_tham_dinh_nhiem_vu_quy_hoach.docx',
        contentVersion: 'e10f8e74755b2e395ee53ccd8b9dc4e0e0d9c84c804504468612548e564c2985'
    },
    {
        code: 'Mẫu 02 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Báo cáo',
        title: 'Báo cáo kết quả thẩm định nhiệm vụ quy hoạch',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_02_Bao_cao_kq_tham_dinh_nhiem_vu_quy_hoach.docx',
        contentVersion: '841458e8555e42ecc9037c3491ae95033f4c3b271e805ce972b76ea623eb6d93'
    },
    {
        code: 'Mẫu 03 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình phê duyệt nhiệm vụ quy hoạch',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_03_To_trinh_phe_duyet_nhiem_vu_quy_hoach.docx',
        contentVersion: '1d9319849fad6a2d35a0a2bfd293ac682860e053dd32e759a3d7f367b1bb9e35'
    },
    {
        code: 'Mẫu 04 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt nhiệm vụ quy hoạch',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_04_Quyet_dinh_phe_duyet_nhiem_vu_quy_hoach.docx',
        contentVersion: '8309148c9f968f92145c5565ab74495c2d36d308b4e9b9050cbd0850ef548854'
    },
    {
        code: 'Mẫu 05 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình thẩm định quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_05_To_trinh_tham_dinh_quy_hoach_DT_NT.docx',
        contentVersion: 'b471347ad7c4bd3253f30752eea92c3e07061db8c236a8eaba15fff24ab8664b'
    },
    {
        code: 'Mẫu 06 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Báo cáo',
        title: 'Báo cáo kết quả thẩm định quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_06_Bao_cao_kq_tham_dinh_quy_hoach_DT_NT.docx',
        contentVersion: 'a80b356f1dbb88919d2b4c0c982389e41da2d7f1c7c7d6f14b06a4324b30f853'
    },
    {
        code: 'Mẫu 07 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình phê duyệt quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_07_To_trinh_phe_duyet_quy_hoach_DT_NT.docx',
        contentVersion: '2a3fb156906d6a84ffc269b44761474336ef51e059bbcaa6f40696421510f6db'
    },
    {
        code: 'Mẫu 08 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_08_Quyet_dinh_phe_duyet_quy_hoach_DT_NT.docx',
        contentVersion: 'e980bb1473fba793220e840f96fe9f282f8fd5d88227b2d479112c9ae9fff617'
    },

    // --- BIỂU MẪU NỘI BỘ DAC (Tam ngữ Việt - Anh - Trung) ---
    {
        code: 'Biểu mẫu nội bộ DAC',
        group: 'Nội bộ DAC',
        type: 'Quyết định',
        title: 'Quyết định chỉ định đơn vị lập quy hoạch (Việt - Anh - Trung)',
        source: 'Biểu mẫu nội bộ DAC',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Bieu_mau_noi_bo_DAC/2026_QD_CHI_DINH_DON_VI_LAP_QUY_HOACH_VN_EN_CN.docx',
        contentVersion: '649c87243be31f41aab9eaa0c0d59d093127863196bc424e8b0fcbaa9176185c'
    },
    {
        code: 'Biểu mẫu nội bộ DAC',
        group: 'Nội bộ DAC',
        type: 'Giấy ủy quyền',
        title: 'Giấy ủy quyền thực hiện thủ tục pháp lý dự án (Việt - Anh - Trung)',
        source: 'Biểu mẫu nội bộ DAC',
        stage: 'Quy hoạch tỷ lệ 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Bieu_mau_noi_bo_DAC/2026_BIEUMAU_GIAYUYQUYEN_VN_EN_CN.docx',
        contentVersion: 'ad68cd7bf849ec1cf9cd596c7fab88c46c5965533d650bb53e64a09c69083b84'
    }
];

const INTERNAL_TEMPLATE_STAGE_ORDER = Object.freeze([
    'Quy hoạch tỷ lệ 1/500',
    'Thẩm định BCNCKT và phê duyệt dự án',
    'Thẩm định BCKTKT',
    'Thẩm định thiết kế sau phê duyệt dự án',
    'Giấy phép xây dựng/ Thông báo khởi công'
]);

function getInternalStatutoryGuideLocale(locale = window.DLegalI18n?.getLocale?.()) {
    return String(locale || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

const INTERNAL_STATUTORY_GUIDE_STAGE = 'Pháp lý Chủ đầu tư';
const INTERNAL_STATUTORY_GUIDE_TYPE = 'Workbook cẩm nang pháp lý';
const INTERNAL_STATUTORY_SIGN_SELECTION_KEY = 'dlegal.internal.statutory-guide.signature-procedures.v1';
// Thay đổi khi nội dung Word nguồn được phát hành lại để Office Online không dùng bản xem cũ.
const INTERNAL_STATUTORY_SIGNATURE_DOCUMENT_VERSION = '20260818-03';
const INTERNAL_STATUTORY_SIGN_PROCEDURES = Object.freeze([
    { id: 'CP1', name: 'Giấy tờ pháp lý của Chủ đầu tư' },
    { id: 'CP2', name: 'Quy hoạch tỷ lệ 1/500' },
    { id: 'CP3', name: 'Đấu nối hạ tầng kỹ thuật' },
    { id: 'CP4', name: 'Môi trường' },
    { id: 'CP5', name: 'Thẩm định BCNCKT và phê duyệt dự án' },
    { id: 'CP6', name: 'Thẩm định thiết kế sau phê duyệt dự án' },
    { id: 'CP7', name: 'Thẩm định thiết kế hệ thống PCCC' },
    { id: 'CP8', name: 'Giấy phép xây dựng/ Thông báo khởi công' }
]);

function getInternalStatutoryGuideResourceGroup(locale) {
    return `statutory-guide-${getInternalStatutoryGuideLocale(locale)}`;
}

function isManagedInternalStatutoryGuideResource(resource = {}) {
    return String(resource.scope || '').trim() === 'internal'
        && String(resource.stage || '').trim() === INTERNAL_STATUTORY_GUIDE_STAGE
        && String(resource.type || '').trim() === INTERNAL_STATUTORY_GUIDE_TYPE
        && /^statutory-guide-(?:en|zh)$/.test(String(resource.group || '').trim())
        && Boolean(resource.file?.id && resource.file?.name);
}

function getManagedInternalStatutoryGuideResource(locale) {
    const group = getInternalStatutoryGuideResourceGroup(locale);
    const resources = [
        ...(window.dLegalSharedResources?.get?.('internal') || []),
        ...Object.values(internalDirectoryState.statutoryGuideOverrides || {})
    ];
    return resources
        .filter(resource => isManagedInternalStatutoryGuideResource(resource)
            && String(resource.group || '').trim() === group)
        .sort((left, right) => {
            const revisionDifference = (Number.isSafeInteger(Number(right.revision)) ? Number(right.revision) : 0)
                - (Number.isSafeInteger(Number(left.revision)) ? Number(left.revision) : 0);
            if (revisionDifference !== 0) return revisionDifference;
            return String(right.file?.uploadedAt || '').localeCompare(String(left.file?.uploadedAt || ''));
        })[0] || null;
}

function getInternalStatutoryGuide(locale = getInternalStatutoryGuideLocale()) {
    const guides = typeof PROJECT_STATUTORY_APPROVAL_GUIDES !== 'undefined'
        ? PROJECT_STATUTORY_APPROVAL_GUIDES
        : null;
    const normalizedLocale = getInternalStatutoryGuideLocale(locale);
    return {
        locale: normalizedLocale,
        managedResource: getManagedInternalStatutoryGuideResource(normalizedLocale),
        ...(guides?.workbooks?.[normalizedLocale] || { fileName: '', downloadPath: '', flowchartPath: '', documents: {}, sheets: [] })
    };
}

function getInternalStatutoryGuideText(key, fallback) {
    return window.DLegalI18n?.t?.(key, {}, fallback) || fallback;
}

function getInternalStatutoryGuideEmbedUrl(guide = {}) {
    const baseOrigin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://legal.dacvn.top';
    const publicFileUrl = new URL(String(guide.downloadPath || ''), baseOrigin).toString();
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(publicFileUrl)}`;
}

function getInternalStatutoryDocumentEmbedUrl(document = {}) {
    const documentPath = typeof document === 'string' ? document : document.downloadPath;
    const baseOrigin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://legal.dacvn.top';
    const publicFileUrl = new URL(String(documentPath || ''), baseOrigin).toString();
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(publicFileUrl)}`;
}

function getInternalStatutorySignatureDocumentUrl(locale, selection, options = {}) {
    const allowedIds = new Set(INTERNAL_STATUTORY_SIGN_PROCEDURES.map(procedure => procedure.id));
    const procedureIds = [...new Set((Array.isArray(selection) ? selection : []).map(String))]
        .filter(id => allowedIds.has(id))
        .sort((left, right) => left.localeCompare(right, 'en'));
    const parameters = new URLSearchParams({
        locale: getInternalStatutoryGuideLocale(locale),
        procedures: procedureIds.join(','),
        v: INTERNAL_STATUTORY_SIGNATURE_DOCUMENT_VERSION
    });
    if (options?.download) parameters.set('download', '1');
    return `/api/investor-signature-document?${parameters.toString()}`;
}

function getInternalStatutorySignSelection() {
    const allIds = INTERNAL_STATUTORY_SIGN_PROCEDURES.map(procedure => procedure.id);
    try {
        const stored = JSON.parse(window.localStorage?.getItem(INTERNAL_STATUTORY_SIGN_SELECTION_KEY) || 'null');
        if (!Array.isArray(stored)) return allIds;
        const selected = stored.filter(id => allIds.includes(String(id)));
        return [...new Set(selected)];
    } catch (_error) {
        return allIds;
    }
}

function setInternalStatutorySignSelection(selection) {
    const allIds = new Set(INTERNAL_STATUTORY_SIGN_PROCEDURES.map(procedure => procedure.id));
    const selected = [...new Set((Array.isArray(selection) ? selection : []).map(String))].filter(id => allIds.has(id));
    try {
        window.localStorage?.setItem(INTERNAL_STATUTORY_SIGN_SELECTION_KEY, JSON.stringify(selected));
    } catch (_error) {
        // Private browsing or a blocked storage policy should not prevent filtering in memory.
    }
    return selected;
}

function getInternalStatutoryProcedureText(procedure) {
    return window.DLegalI18n?.t?.(procedure.name, {}, procedure.name) || procedure.name;
}

function canManageInternalStatutoryGuide() {
    const role = String(internalDirectoryState.access.role || '').trim().toLowerCase();
    return ['owner', 'admin'].includes(role)
        && hasInternalIndustrialZonePermission('internal_data.upload');
}

function setInternalStatutoryGuideStatus(message = '', tone = '') {
    const status = document.querySelector('[data-statutory-guide-status]');
    if (!status) return;
    status.textContent = String(message || '');
    status.dataset.tone = tone;
}

async function handleInternalStatutoryGuideClick(event) {
    const action = event.target.closest('[data-statutory-guide-action]');
    if (!action) return;
    const type = action.dataset.statutoryGuideAction;
    const locale = action.dataset.statutoryGuideLocale || getInternalStatutoryGuideLocale();
    if (type === 'open' || type === 'download') {
        const resource = getManagedInternalStatutoryGuideResource(locale);
        if (!resource) return;
        const popup = type === 'open' ? window.open('', '_blank') : null;
        try {
            const url = await window.dLegalCloudStore?.getSharedResourceFileUrl?.(resource);
            if (!url) throw new Error('Không thể tạo liên kết workbook an toàn.');
            if (popup) {
                popup.location.replace(url);
            } else {
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = type === 'download' ? String(resource.file?.name || 'workbook.xlsx') : '';
                anchor.target = '_blank';
                anchor.rel = 'noopener noreferrer';
                document.body.append(anchor);
                anchor.click();
                anchor.remove();
            }
        } catch (error) {
            popup?.close();
            setInternalStatutoryGuideStatus(error?.message || 'Không thể mở workbook.', 'error');
        }
        return;
    }
    if (type !== 'replace' || !canManageInternalStatutoryGuide()) return;
    const fileInput = document.querySelector('[data-statutory-guide-upload]');
    const file = fileInput?.files?.[0];
    if (!file) {
        setInternalStatutoryGuideStatus(getInternalStatutoryGuideText('internal.guide.selectFile', 'Hãy chọn workbook.'), 'error');
        fileInput?.focus();
        return;
    }
    if (!/\.xlsx$/iu.test(String(file.name || '')) || file.size < 1 || file.size > 50 * 1024 * 1024) {
        setInternalStatutoryGuideStatus(getInternalStatutoryGuideText('internal.guide.fileHint', 'Chỉ nhận tệp Excel .xlsx, tối đa 50 MB.'), 'error');
        return;
    }
    const button = action;
    button.disabled = true;
    setInternalStatutoryGuideStatus(getInternalStatutoryGuideText('internal.guide.uploading', 'Đang tải workbook lên…'));
    try {
        const selectedLocale = getInternalStatutoryGuideLocale(document.querySelector('[data-statutory-guide-locale]')?.value || locale);
        const resource = await window.dLegalCloudStore?.uploadSharedResource?.({
            scope: 'internal',
            title: getInternalStatutoryGuideText('internal.guide.title', 'Cẩm nang pháp lý Chủ đầu tư'),
            type: INTERNAL_STATUTORY_GUIDE_TYPE,
            source: 'DLegal',
            stage: INTERNAL_STATUTORY_GUIDE_STAGE,
            group: getInternalStatutoryGuideResourceGroup(selectedLocale),
            file
        });
        if (!resource) throw new Error('Dịch vụ tải workbook chưa sẵn sàng.');
        internalDirectoryState.statutoryGuideOverrides[selectedLocale] = resource;
        renderInternalStatutoryGuide();
        window.dispatchEvent(new CustomEvent('dlegal:shared-resources-updated', { detail: { scope: 'internal' } }));
        setInternalStatutoryGuideStatus(getInternalStatutoryGuideText('internal.guide.uploaded', 'Đã cập nhật workbook.'), 'success');
    } catch (error) {
        setInternalStatutoryGuideStatus(error?.message || 'Không thể thay workbook.', 'error');
    } finally {
        if (button.isConnected) button.disabled = false;
    }
}

function updateInternalStatutoryGuideFileName(input) {
    const fileName = input?.files?.[0]?.name
        || getInternalStatutoryGuideText('internal.guide.noFileChosen', 'Chưa chọn tệp');
    const fileNameLabel = input?.closest('.internal-statutory-guide__file')
        ?.querySelector('[data-statutory-guide-file-name]');
    if (fileNameLabel) fileNameLabel.textContent = fileName;
}

function renderInternalStatutoryGuide() {
    const view = document.getElementById('internalStatutoryGuideView');
    if (!view) return;
    const guide = getInternalStatutoryGuide();
    if (!guide.downloadPath) {
        view.innerHTML = `<div class="internal-directory-empty"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><strong>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.unavailable', 'Chưa thể tải hướng dẫn pháp lý.'))}</strong></div>`;
        return;
    }

    const workbookLanguage = guide.locale === 'zh'
        ? getInternalStatutoryGuideText('internal.guide.vnZh', 'Việt – Trung')
        : getInternalStatutoryGuideText('internal.guide.vnEn', 'Việt – Anh');
    const embedUrl = getInternalStatutoryGuideEmbedUrl(guide);
    const managedResource = guide.managedResource;
    const canManage = canManageInternalStatutoryGuide();
    const displayedFileName = managedResource?.file?.name || guide.fileName;
    const displayedRevision = Number.isSafeInteger(Number(managedResource?.revision))
        ? Number(managedResource.revision)
        : 0;
    const signSelection = getInternalStatutorySignSelection();
    const requestDocument = guide.documents?.request || {};
    const signatureDocument = guide.documents?.signature || {};
    const documentCard = (document, kind, titleKey, fallbackTitle, descriptionKey, fallbackDescription) => {
        const isSignatureDocument = kind === 'signature';
        const documentPath = isSignatureDocument
            ? getInternalStatutorySignatureDocumentUrl(guide.locale, signSelection)
            : String(document.downloadPath || '');
        const documentDownloadPath = isSignatureDocument
            ? getInternalStatutorySignatureDocumentUrl(guide.locale, signSelection, { download: true })
            : documentPath;
        const documentEmbedUrl = getInternalStatutoryDocumentEmbedUrl(documentPath);
        const title = getInternalStatutoryGuideText(titleKey, fallbackTitle);
        const checklistLabel = getInternalStatutoryGuideText('internal.guide.signChecklist', 'Các bước cần Chủ đầu tư ký, đóng dấu');
        if (!documentPath) return `<article class="internal-statutory-guide__document-card"><header><h4>${internalEscapeHtml(title)}</h4><p>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.documentUnavailable', 'Chưa có tệp tài liệu.'))}</p></header></article>`;
        const signatureChecklist = isSignatureDocument
            ? `<details class="internal-statutory-guide__sign-checklist" data-statutory-guide-sign-menu data-statutory-guide-signature-locale="${internalEscapeHtml(guide.locale)}"><summary aria-label="${internalEscapeHtml(checklistLabel)}"><i class="fa-solid fa-list-check" aria-hidden="true"></i><span>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.signMenu', 'Bước cần ký'))}</span><span class="internal-statutory-guide__selected-count" data-statutory-guide-selected-count>${signSelection.length}/${INTERNAL_STATUTORY_SIGN_PROCEDURES.length}</span></summary><div class="internal-statutory-guide__sign-options" role="group" aria-label="${internalEscapeHtml(checklistLabel)}">${INTERNAL_STATUTORY_SIGN_PROCEDURES.map(procedure => `<label><input type="checkbox" data-statutory-guide-sign-procedure="${procedure.id}"${signSelection.includes(procedure.id) ? ' checked' : ''}><span>${internalEscapeHtml(getInternalStatutoryProcedureText(procedure))}</span></label>`).join('')}</div></details>`
            : '';
        const signaturePreview = isSignatureDocument ? ' data-statutory-guide-signature-preview' : '';
        const signatureOpenLink = isSignatureDocument ? ' data-statutory-guide-signature-link="open"' : '';
        const signatureDownloadLink = isSignatureDocument ? ' data-statutory-guide-signature-link="download"' : '';
        return `<article class="internal-statutory-guide__document-card" data-statutory-guide-document="${kind}"><header><div><h4>${internalEscapeHtml(title)}</h4><p>${internalEscapeHtml(getInternalStatutoryGuideText(descriptionKey, fallbackDescription))}</p></div><div class="internal-statutory-guide__document-actions"><a class="internal-directory-btn internal-directory-btn--quiet" href="${internalEscapeHtml(documentEmbedUrl)}" target="_blank" rel="noopener noreferrer"${signatureOpenLink}><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.openDocument', 'Mở tệp'))}</a>${signatureChecklist}<a class="internal-directory-btn internal-directory-btn--primary" href="${internalEscapeHtml(documentDownloadPath)}"${signatureDownloadLink}><i class="fa-solid fa-download" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.downloadDocument', 'Tải tệp'))}</a></div></header><div class="internal-statutory-guide__document-frame"><iframe src="${internalEscapeHtml(documentEmbedUrl)}" title="${internalEscapeHtml(title)}" loading="lazy"${signaturePreview}></iframe><p class="internal-statutory-guide__document-fallback"><a href="${internalEscapeHtml(documentEmbedUrl)}" target="_blank" rel="noopener noreferrer"${signatureOpenLink}>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.documentFallback', 'Nếu bản xem trước không tải, mở tài liệu trong cửa sổ mới.'))}</a></p></div></article>`;
    };
    const workbookActions = managedResource
        ? `<button type="button" class="internal-directory-btn internal-directory-btn--quiet" data-statutory-guide-action="open" data-statutory-guide-locale="${guide.locale}"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.open', 'Mở workbook'))}</button><button type="button" class="internal-directory-btn internal-directory-btn--primary" data-statutory-guide-action="download" data-statutory-guide-locale="${guide.locale}"><i class="fa-solid fa-download" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.download', 'Tải workbook'))}</button>`
        : `<a class="internal-directory-btn internal-directory-btn--quiet" href="${internalEscapeHtml(embedUrl)}" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.open', 'Mở workbook'))}</a><a class="internal-directory-btn internal-directory-btn--primary" href="${encodeURI(guide.downloadPath)}" download><i class="fa-solid fa-download" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.download', 'Tải workbook'))}</a>`;
    const managementControls = canManage
        ? `<div class="internal-statutory-guide__manage-controls" aria-label="${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.manage', 'Quản lý workbook'))}"><label class="internal-statutory-guide__edition"><span class="sr-only">${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.edition', 'Bản ngôn ngữ'))}</span><select data-statutory-guide-locale aria-label="${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.edition', 'Bản ngôn ngữ'))}"><option value="en"${guide.locale === 'en' ? ' selected' : ''}>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.vnEn', 'Việt – Anh'))}</option><option value="zh"${guide.locale === 'zh' ? ' selected' : ''}>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.vnZh', 'Việt – Trung'))}</option></select></label><label class="internal-statutory-guide__file"><span class="sr-only">${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.chooseFile', 'Chọn tệp'))}</span><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-statutory-guide-upload aria-label="${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.chooseFile', 'Chọn tệp'))}"><span class="internal-statutory-guide__file-button" data-statutory-guide-file-button>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.chooseFile', 'Chọn tệp'))}</span><span class="internal-statutory-guide__file-name" data-statutory-guide-file-name>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.noFileChosen', 'Chưa chọn tệp'))}</span></label><button type="button" class="internal-directory-btn internal-directory-btn--primary" data-statutory-guide-action="replace" data-statutory-guide-locale="${guide.locale}"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.replace', 'Thay workbook'))}</button></div>`
        : '';

    view.innerHTML = `
        <section class="internal-statutory-guide" aria-labelledby="internalStatutoryGuideTitle">
            <header class="internal-directory-head internal-statutory-guide__head">
                <div>
                    <h3 id="internalStatutoryGuideTitle">${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.title', 'Cẩm nang pháp lý Chủ đầu tư'))}</h3>
                    <p>${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.description', 'Xem trước đầy đủ các sheet của workbook nguồn; phiên bản hiển thị thay đổi theo ngôn ngữ ứng dụng.'))}</p>
                </div>
                <div class="internal-statutory-guide__actions">
                    ${workbookActions}
                    ${managementControls}
                    ${canManage ? '<p class="internal-statutory-guide__status" data-statutory-guide-status role="status" aria-live="polite"></p>' : ''}
                </div>
            </header>
            <div class="internal-statutory-guide__meta" role="status">
                <span><i class="fa-solid fa-language" aria-hidden="true"></i> ${internalEscapeHtml(workbookLanguage)}</span>
                <span><i class="fa-solid fa-table-list" aria-hidden="true"></i> ${guide.sheets.length} ${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.sheets', 'sheet'))}</span>
                <span><i class="fa-solid fa-file-excel" aria-hidden="true"></i> ${internalEscapeHtml(displayedFileName)}</span>
                <span><i class="fa-solid fa-code-branch" aria-hidden="true"></i> ${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.revision', 'Revision'))} ${displayedRevision}</span>
                ${managedResource ? `<span class="internal-statutory-guide__current"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${internalEscapeHtml(getInternalStatutoryGuideText('internal.guide.current', 'Bản đang áp dụng'))}</span>` : ''}
            </div>
            <div class="internal-statutory-guide__document-grid">
                ${documentCard(requestDocument, 'request', 'internal.guide.requestTitle', 'Đề nghị Chủ đầu tư cung cấp hồ sơ', 'internal.guide.requestDescription', 'Tài liệu mẫu để đề nghị Chủ đầu tư cung cấp hồ sơ.')}
                ${documentCard(signatureDocument, 'signature', 'internal.guide.signatureTitle', 'Chủ đầu tư ký tên, đóng dấu', 'internal.guide.signatureDescription', 'Tài liệu mẫu và danh sách thủ tục cần ký, đóng dấu.')}
            </div>
        </section>
    `;
}

function getUploadedInternalTemplates() {
    const resources = window.dLegalSharedResources?.get?.('internal') || [];
    return resources.filter(resource => !isIndustrialZoneRegulationResource(resource) && !isManagedInternalStatutoryGuideResource(resource)).map(resource => ({
        code: 'Tài liệu nội bộ',
        group: String(resource.group || 'Dùng chung').trim() || 'Dùng chung',
        type: String(resource.type || 'Biểu mẫu nội bộ').trim() || 'Biểu mẫu nội bộ',
        title: String(resource.title || resource.file?.name || 'Tài liệu nội bộ').trim() || 'Tài liệu nội bộ',
        source: String(resource.source || resource.file?.name || 'Tệp tải lên').trim() || 'Tệp tải lên',
        stage: String(resource.stage || 'Tài liệu nội bộ dùng chung').trim() || 'Tài liệu nội bộ dùng chung',
        uploadedResourceId: String(resource.id || '').trim()
    })).filter(template => template.uploadedResourceId);
}

function isIndustrialZoneRegulationResource(resource = {}) {
    return String(resource.scope || '').trim() === 'internal'
        && String(resource.stage || '').trim() === 'KCN/CCN'
        && Boolean(String(resource.group || '').trim());
}

function getIndustrialZoneRegulationResources(zoneId) {
    const id = String(zoneId || '').trim();
    if (!id) return [];
    return (window.dLegalSharedResources?.get?.('internal') || [])
        .filter(resource => isIndustrialZoneRegulationResource(resource)
            && String(resource.group || '').trim() === id)
        .sort((left, right) => String(right.file?.uploadedAt || '').localeCompare(String(left.file?.uploadedAt || '')));
}

function industrialZoneRegulationResources(zoneId) {
    return getIndustrialZoneRegulationResources(zoneId);
}

function getAllInternalTemplates() {
    return [...INTERNAL_TEMPLATE_FILES, ...getUploadedInternalTemplates()];
}

function getFilteredInternalTemplates() {
    const searchValue = document.getElementById('internalSearchInput')?.value.toLowerCase().trim() || '';
    const stageValue = document.getElementById('internalStageFilter')?.value || 'all';
    const groupValue = document.getElementById('internalGroupFilter')?.value || 'all';

    return getAllInternalTemplates().filter(template => {
        if (stageValue !== 'all' && template.stage !== stageValue) return false;
        if (groupValue !== 'all' && template.group !== groupValue) return false;
        if (!searchValue) return true;

        return [
            template.code,
            template.group,
            template.type,
            template.title,
            template.source,
            template.stage
        ].some(value => value.toLowerCase().includes(searchValue));
    });
}

function getInternalTemplateSourceLabel(source) {
    return String(source || '')
        .replace(/^Thông tư(?=\s)/u, 'TT')
        .replace(/^Nghị định(?=\s)/u, 'NĐ');
}

function groupInternalTemplatesByStage(templates) {
    const grouped = new Map();
    templates.forEach(template => {
        const stage = String(template.stage || 'Thủ tục khác').trim() || 'Thủ tục khác';
        if (!grouped.has(stage)) grouped.set(stage, []);
        grouped.get(stage).push(template);
    });

    return [...grouped.entries()].sort(([stageA], [stageB]) => {
        const orderA = INTERNAL_TEMPLATE_STAGE_ORDER.indexOf(stageA);
        const orderB = INTERNAL_TEMPLATE_STAGE_ORDER.indexOf(stageB);
        if (orderA === -1 && orderB === -1) return stageA.localeCompare(stageB, 'vi');
        if (orderA === -1) return 1;
        if (orderB === -1) return -1;
        return orderA - orderB;
    });
}

function openInternalTemplate(index) {
    const template = INTERNAL_TEMPLATE_FILES[index];
    if (!template) return;

    const file = {
        label: template.code,
        path: template.path,
        contentVersion: template.contentVersion
    };

    document.getElementById('viewerDocTitle').innerText = template.code;
    document.getElementById('viewerDocSubtitle').innerText = `${template.title} - ${template.source}`;
    document.getElementById('viewerFileTabs').innerHTML = `
        <button class="viewer-file-tab active">${escapeHtml(template.code)}</button>
    `;
    document.getElementById('viewerFrameWrap').innerHTML = renderViewerFrame(
        { id: template.code, title: template.title },
        file,
        0
    );
    document.getElementById('docViewerModal').style.display = 'flex';
}

function renderInternalTemplates() {
    const grid = document.getElementById('internalTemplateGrid');
    if (!grid) return;

    const templates = getFilteredInternalTemplates();
    const count = document.getElementById('internalTemplateCount');
    if (count) {
        count.innerText = window.DLegalI18n?.t?.('internal.templateCount', { count: templates.length }, `${templates.length} biểu mẫu`) || `${templates.length} biểu mẫu`;
    }

    if (!templates.length) {
        grid.innerHTML = `
            <div class="internal-empty-state">
                ${window.DLegalI18n?.t?.('internal.emptyFiltered', {}, 'Không có biểu mẫu phù hợp với bộ lọc hiện tại.') || 'Không có biểu mẫu phù hợp với bộ lọc hiện tại.'}
            </div>
        `;
        return;
    }

    const procedureEyebrow = window.DLegalI18n?.t?.('internal.procedureEyebrow', {}, 'Thủ tục') || 'Thủ tục';
    const groupedTemplates = groupInternalTemplatesByStage(templates);
    grid.innerHTML = groupedTemplates.map(([stage, stageTemplates], stageIndex) => `
        <section class="internal-procedure-group" aria-labelledby="internalProcedureTitle${stageIndex}">
            <header class="internal-procedure-head">
                <span class="internal-procedure-index" aria-hidden="true">${stageIndex + 1}</span>
                <div>
                    <span class="internal-procedure-eyebrow">${escapeHtml(procedureEyebrow)}</span>
                    <h4 id="internalProcedureTitle${stageIndex}">${escapeHtml(stage)}</h4>
                </div>
                <span class="internal-procedure-count">${window.DLegalI18n?.t?.('internal.templateCount', { count: stageTemplates.length }, `${stageTemplates.length} biểu mẫu`) || `${stageTemplates.length} biểu mẫu`}</span>
            </header>
            <div class="internal-template-grid">
                ${stageTemplates.map(template => {
                    const originalIndex = INTERNAL_TEMPLATE_FILES.indexOf(template);
                    const isUploaded = Boolean(template.uploadedResourceId);
                    const sourceLabel = getInternalTemplateSourceLabel(template.source);
                    const openAction = isUploaded
                        ? `window.dLegalSharedResources?.open?.('internal', '${escapeHtml(template.uploadedResourceId)}')`
                        : `openInternalTemplate(${originalIndex})`;
                    const openLabel = isUploaded ? 'Mở tài liệu' : 'Mở biểu mẫu';
                    const downloadAction = isUploaded
                        ? `<button type="button" class="law-open-btn" onclick="event.stopPropagation(); ${openAction}"><i class="fa-solid fa-download"></i> Tải tệp</button>`
                        : `<a class="law-open-btn" href="${encodeURI(template.path)}" download onclick="event.stopPropagation()"><i class="fa-solid fa-download"></i> Tải file</a>`;
                    return `
                        <article class="internal-template-card">
                            <div class="internal-template-body">
                                <div class="internal-template-meta">
                                    <span title="${escapeHtml(template.type)}">${escapeHtml(template.type)}</span>
                                    <span title="${escapeHtml(template.group)}">${escapeHtml(template.group)}</span>
                                    <span title="${escapeHtml(template.source)}">${escapeHtml(sourceLabel)}</span>
                                </div>
                                <h4>${escapeHtml(template.title)}</h4>
                                <div class="internal-template-actions">
                                    <button type="button" class="law-open-btn" onclick="${openAction}">
                                        <i class="fa-solid fa-up-right-from-square"></i> ${openLabel}
                                    </button>
                                    ${downloadAction}
                                </div>
                            </div>
                        </article>
                    `;
                }).join('')}
            </div>
        </section>
    `).join('');
}

const INTERNAL_ORGANIZATION_TYPES = Object.freeze({
    government: 'Cơ quan chính quyền',
    review_consultant: 'Tư vấn thẩm tra',
    design_consultant: 'Tư vấn thiết kế',
    geological_survey_consultant: 'Khảo sát địa chất',
    environment_irc_erc_consultant: 'Tư vấn môi trường/ IRC/ ERC',
    pccc_consultant: 'Tư vấn PCCC'
});

function getInternalOrganizationProvinceOptions(selectedProvince = '') {
    const currentProvince = String(selectedProvince || '').trim();
    const provinces = typeof VIETNAM_PROVINCES !== 'undefined' && Array.isArray(VIETNAM_PROVINCES)
        ? VIETNAM_PROVINCES
        : [];
    const values = [...new Set([...provinces, ...(currentProvince ? [currentProvince] : [])])];
    return [
        '<option value="">Chọn tỉnh/thành</option>',
        ...values.map(province => (
            `<option value="${internalEscapeHtml(province)}">${internalEscapeHtml(province)}</option>`
        ))
    ].join('');
}

function setInternalOrganizationProvinceOptions(selectedProvince = '') {
    const field = document.getElementById('internalOrganizationProvince');
    if (!field) return;
    field.innerHTML = getInternalOrganizationProvinceOptions(selectedProvince);
    field.value = String(selectedProvince || '').trim();
}

const INTERNAL_ORGANIZATION_STATUSES = Object.freeze({
    active: 'Đang hoạt động',
    archived: 'Đã lưu trữ'
});

const INTERNAL_MAX_CONTACTS = 10;
const INTERNAL_MAX_ORGANIZATION_ATTACHMENTS = 10;

const internalDirectoryState = {
    activeView: 'resources',
    industrialZones: [],
    industrialZonesLoading: false,
    industrialZonesError: '',
    industrialZonesLoaded: false,
    industrialZoneRequestToken: 0,
    industrialZoneEditingId: '',
    industrialZoneFormBusy: false,
    statutoryGuideOverrides: {},
    organizations: [],
    loading: false,
    error: '',
    hasReceivedSnapshot: false,
    subscriptionStarted: false,
    subscriptionGeneration: 0,
    unsubscribe: null,
    access: {
        canRead: false,
        canEdit: false,
        canAdmin: false,
        permissions: [],
        role: ''
    },
    editingOrganizationId: '',
    formContacts: [],
    formAttachments: [],
    formAttachmentFiles: [],
    restoreFocusTo: null,
    formDirty: false,
    formBusy: false,
    drawerGeneration: 0,
    formMutationToken: 0,
    createSavedCallback: null
};

function internalEscapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function normalizeInternalSearch(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim();
}

function normalizeInternalStringArray(value) {
    const source = Array.isArray(value)
        ? value
        : String(value || '').split(',');

    return [...new Set(source
        .map(item => String(item || '').trim())
        .filter(Boolean))];
}

function normalizeInternalContact(contact = {}, index = 0) {
    return {
        id: String(contact.id || `contact-${index + 1}`),
        name: String(contact.name || contact.fullName || '').trim(),
        title: String(contact.title || contact.position || '').trim(),
        phone: String(contact.phone || '').trim(),
        email: String(contact.email || '').trim().toLowerCase(),
        isPrimary: contact.isPrimary === true
    };
}

function normalizeInternalOrganizationAttachment(file = {}, index = 0) {
    return {
        id: String(file.id || `attachment-${index + 1}`),
        name: String(file.name || 'Tệp hồ sơ năng lực').trim(),
        storagePath: String(file.storagePath || '').trim(),
        contentType: String(file.contentType || '').trim(),
        size: Number(file.size || 0) || 0,
        uploadedAt: String(file.uploadedAt || '').trim(),
        uploaderUid: String(file.uploaderUid || '').trim(),
        generation: String(file.generation || '').trim(),
        md5Hash: String(file.md5Hash || '').trim()
    };
}

function getInternalTimestampValue(value) {
    if (!value) return 0;
    if (typeof value.toMillis === 'function') return value.toMillis();
    if (typeof value.toDate === 'function') return value.toDate().getTime();
    if (typeof value === 'number') return value;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function normalizeInternalOrganization(item = {}) {
    const contacts = Array.isArray(item.contacts)
        ? item.contacts.map(normalizeInternalContact)
        : [];
    const archived = item.archived === true || item.status === 'archived';
    if (contacts.length && !contacts.some(contact => contact.isPrimary)) {
        contacts[0].isPrimary = true;
    }

    return {
        ...item,
        id: String(item.id || item.organizationId || ''),
        name: String(item.name || item.organizationName || '').trim(),
        type: Object.prototype.hasOwnProperty.call(INTERNAL_ORGANIZATION_TYPES, item.type)
            ? item.type
            : '',
        status: archived ? 'archived' : 'active',
        archived,
        province: String(item.province || '').trim(),
        address: String(item.address || '').trim(),
        certificateCode: getInternalOrganizationCertificateCode(item),
        capabilityProfile: String(item.capabilityProfile || '').trim(),
        attachments: Array.isArray(item.attachments)
            ? item.attachments.map(normalizeInternalOrganizationAttachment)
            : [],
        projectIds: normalizeInternalStringArray(item.projectIds),
        contacts,
        notes: String(item.notes || '').trim(),
        revision: Number(item.revision ?? item.stateRevision ?? 0) || 0,
        updatedAtValue: getInternalTimestampValue(item.updatedAt || item.modifiedAt || item.createdAt)
    };
}

function getInternalProjects() {
    try {
        if (!Array.isArray(projects)) return [];
        return projects.map(project => ({
            id: String(project.id || ''),
            name: String(project.name || project.title || project.code || project.id || ''),
            code: String(project.code || '')
        })).filter(project => project.id);
    } catch (_) {
        return [];
    }
}

function getInternalProjectLabel(projectId) {
    const project = getInternalProjects().find(item => item.id === String(projectId));
    if (!project) return String(projectId || '');
    return project.code && project.code !== project.name
        ? `${project.code} · ${project.name}`
        : project.name;
}

function createInternalDataShell() {
    const tab = document.getElementById('tabInternal');
    const main = tab?.querySelector('.main-content-panel');
    if (!tab || !main) return null;
    if (tab.dataset.internalDirectoryReady === 'true') return tab;

    const templatePanel = main.querySelector('.internal-template-panel');
    if (!templatePanel) return null;

    const tabList = document.createElement('nav');
    tabList.id = 'internalDataSubtabs';
    tabList.className = 'internal-data-subtabs';
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-label', 'Nội dung dữ liệu nội bộ');
    tabList.innerHTML = `
        <button type="button" class="internal-data-subtab is-active" role="tab"
            id="internalResourcesTab" aria-controls="internalResourcesView" aria-selected="true"
            data-internal-view="resources">
            <i class="fa-solid fa-file-lines" aria-hidden="true"></i>
            <span>Biểu mẫu</span>
        </button>
        <button type="button" class="internal-data-subtab" role="tab"
            id="internalDirectoryTab" aria-controls="internalDirectoryView" aria-selected="false" tabindex="-1"
            data-internal-view="directory">
            <i class="fa-solid fa-address-book" aria-hidden="true"></i>
            <span>Đối tác &amp; cơ quan</span>
        </button>
        <button type="button" class="internal-data-subtab" role="tab"
            id="internalIndustrialZonesTab" aria-controls="internalIndustrialZonesView" aria-selected="false" tabindex="-1"
            data-internal-view="industrial-zones">
            <i class="fa-solid fa-industry" aria-hidden="true"></i>
            <span>Danh mục KCN/CCN</span>
        </button>
        <button type="button" class="internal-data-subtab" role="tab"
            id="internalStatutoryGuideTab" aria-controls="internalStatutoryGuideView" aria-selected="false" tabindex="-1"
            data-internal-view="statutory-guide">
            <i class="fa-solid fa-book-bookmark" aria-hidden="true"></i>
            <span data-i18n="internal.guide.tab">Pháp lý Chủ đầu tư</span>
        </button>
    `;
    main.prepend(tabList);
    window.DLegalI18n?.translateDocument?.(tabList);

    const resourceView = document.createElement('div');
    resourceView.id = 'internalResourcesView';
    resourceView.className = 'internal-data-view';
    resourceView.setAttribute('role', 'tabpanel');
    resourceView.setAttribute('aria-labelledby', 'internalResourcesTab');
    tabList.insertAdjacentElement('afterend', resourceView);
    resourceView.append(templatePanel);

    const directoryView = document.createElement('section');
    directoryView.id = 'internalDirectoryView';
    directoryView.className = 'internal-data-view internal-directory';
    directoryView.setAttribute('role', 'tabpanel');
    directoryView.setAttribute('aria-labelledby', 'internalDirectoryTab');
    directoryView.hidden = true;
    directoryView.innerHTML = `
        <header class="internal-directory-head">
            <div>
                <h3>Danh bạ đối tác, nhà thầu phụ và cơ quan chính quyền</h3>
                <p id="internalDirectorySummary" role="status" aria-live="polite" aria-atomic="true">Đang tải danh bạ...</p>
            </div>
            <div class="internal-directory-toolbar" aria-label="Bộ lọc danh bạ">
                <label class="internal-directory-control internal-directory-control--search">
                    <span class="sr-only">Tìm kiếm danh bạ</span>
                    <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                    <input type="search" id="internalOrganizationSearch"
                        placeholder="Tìm tổ chức, hồ sơ năng lực, liên hệ…" autocomplete="off">
                </label>
                <label class="internal-directory-control">
                    <span class="sr-only">Loại tổ chức</span>
                    <select id="internalOrganizationTypeFilter" aria-label="Lọc theo loại tổ chức">
                        <option value="all">Tất cả loại</option>
                        ${Object.entries(INTERNAL_ORGANIZATION_TYPES).map(([value, label]) => (
                            `<option value="${internalEscapeHtml(value)}">${internalEscapeHtml(label)}</option>`
                        )).join('')}
                    </select>
                </label>
                <label class="internal-directory-control">
                    <span class="sr-only">Dự án liên quan</span>
                    <select id="internalOrganizationProjectFilter" aria-label="Lọc theo dự án">
                        <option value="all">Tất cả dự án</option>
                    </select>
                </label>
                <label class="internal-directory-control">
                    <span class="sr-only">Tỉnh hoặc thành phố</span>
                    <select id="internalOrganizationProvinceFilter" aria-label="Lọc theo tỉnh hoặc thành phố">
                        <option value="all">Tất cả tỉnh/thành</option>
                    </select>
                </label>
                <button type="button" class="internal-directory-btn internal-directory-btn--quiet"
                    id="internalOrganizationResetFilters">Đặt lại</button>
            </div>
            <button type="button" class="internal-directory-btn internal-directory-btn--primary"
                id="internalOrganizationCreateBtn" hidden>
                <i class="fa-solid fa-plus" aria-hidden="true"></i> Thêm tổ chức
            </button>
        </header>

        <div class="internal-directory-notice" id="internalDirectoryNotice" role="status" aria-live="polite" hidden></div>
        <div class="internal-directory-grid" id="internalOrganizationGrid"></div>
    `;
    resourceView.insertAdjacentElement('afterend', directoryView);

    const statutoryGuideView = document.createElement('section');
    statutoryGuideView.id = 'internalStatutoryGuideView';
    statutoryGuideView.className = 'internal-data-view internal-directory';
    statutoryGuideView.setAttribute('role', 'tabpanel');
    statutoryGuideView.setAttribute('aria-labelledby', 'internalStatutoryGuideTab');
    statutoryGuideView.hidden = true;
    directoryView.insertAdjacentElement('afterend', statutoryGuideView);

    const industrialZonesView = document.createElement('section');
    industrialZonesView.id = 'internalIndustrialZonesView';
    industrialZonesView.className = 'internal-data-view internal-industrial-zones';
    industrialZonesView.setAttribute('role', 'tabpanel');
    industrialZonesView.setAttribute('aria-labelledby', 'internalIndustrialZonesTab');
    industrialZonesView.hidden = true;
    industrialZonesView.innerHTML = `
        <header class="internal-directory-head internal-industrial-zones__head">
            <div>
                <h3>Danh mục KCN/CCN</h3>
                <p id="internalIndustrialZonesSummary" role="status" aria-live="polite" aria-atomic="true">Danh mục dùng chung cho các dự án.</p>
            </div>
            <div class="internal-directory-toolbar">
                <label class="internal-directory-control internal-directory-control--search">
                    <span class="sr-only">Tìm KCN/CCN</span>
                    <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                    <input type="search" id="internalIndustrialZoneSearch" placeholder="Tìm tên, tỉnh/thành…" autocomplete="off">
                </label>
                <label class="internal-directory-control">
                    <span class="sr-only">Lọc theo tỉnh/thành</span>
                    <select id="internalIndustrialZoneProvinceFilter" aria-label="Lọc theo tỉnh/thành">
                        <option value="all">Tất cả tỉnh/thành</option>
                    </select>
                </label>
                <button type="button" class="internal-directory-btn internal-directory-btn--quiet" id="internalIndustrialZoneRefreshBtn">
                    <i class="fa-solid fa-rotate" aria-hidden="true"></i> Làm mới
                </button>
                <button type="button" class="internal-directory-btn internal-directory-btn--primary" id="internalIndustrialZoneCreateBtn" hidden>
                    <i class="fa-solid fa-plus" aria-hidden="true"></i> Thêm KCN/CCN
                </button>
            </div>
        </header>
        <div class="internal-directory-notice" id="internalIndustrialZoneNotice" role="status" aria-live="polite" hidden></div>
        <div class="internal-industrial-zones__grid" id="internalIndustrialZoneGrid"></div>
    `;
    statutoryGuideView.insertAdjacentElement('afterend', industrialZonesView);

    createInternalOrganizationDrawer();
    createInternalIndustrialZoneDialog();
    bindInternalDirectoryEvents(tab);
    tab.dataset.internalDirectoryReady = 'true';
    refreshInternalDirectoryAccess();
    return tab;
}

function bindInternalDirectoryEvents(tab) {
    tab.querySelector('#internalStatutoryGuideView')?.addEventListener('click', handleInternalStatutoryGuideClick);
    tab.querySelector('#internalStatutoryGuideView')?.addEventListener('change', event => {
        const input = event.target.closest('[data-statutory-guide-upload]');
        if (input) {
            updateInternalStatutoryGuideFileName(input);
            return;
        }
        const checkbox = event.target.closest('[data-statutory-guide-sign-procedure]');
        if (!checkbox) return;
        const selected = [...event.currentTarget.querySelectorAll('[data-statutory-guide-sign-procedure]:checked')]
            .map(control => control.dataset.statutoryGuideSignProcedure);
        setInternalStatutorySignSelection(selected);
        const selectedCount = event.currentTarget.querySelector('[data-statutory-guide-selected-count]');
        if (selectedCount) selectedCount.textContent = `${selected.length}/${INTERNAL_STATUTORY_SIGN_PROCEDURES.length}`;
        const locale = checkbox.closest('[data-statutory-guide-signature-locale]')?.dataset.statutoryGuideSignatureLocale
            || getInternalStatutoryGuideLocale();
        const documentPath = getInternalStatutorySignatureDocumentUrl(locale, selected);
        const documentDownloadPath = getInternalStatutorySignatureDocumentUrl(locale, selected, { download: true });
        const documentEmbedUrl = getInternalStatutoryDocumentEmbedUrl(documentPath);
        const preview = event.currentTarget.querySelector('[data-statutory-guide-signature-preview]');
        if (preview) preview.src = documentEmbedUrl;
        event.currentTarget.querySelectorAll('[data-statutory-guide-signature-link]').forEach(link => {
            link.href = link.dataset.statutoryGuideSignatureLink === 'download'
                ? documentDownloadPath
                : documentEmbedUrl;
        });
    });

    tab.querySelector('#internalDataSubtabs')?.addEventListener('click', event => {
        const button = event.target.closest('[data-internal-view]');
        if (button) switchInternalDataView(button.dataset.internalView);
    });

    tab.querySelector('#internalDataSubtabs')?.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
        const currentIndex = tabs.indexOf(document.activeElement);
        if (currentIndex < 0) return;
        event.preventDefault();
        let nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : currentIndex;
        if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
        if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
        tabs[nextIndex].focus();
        switchInternalDataView(tabs[nextIndex].dataset.internalView);
    });

    let internalOrgSearchTimer = null;
    const handleOrgSearch = event => {
        if (event && event.isComposing) return;
        clearTimeout(internalOrgSearchTimer);
        internalOrgSearchTimer = setTimeout(() => {
            renderInternalDirectory();
        }, 150);
    };

    const filterIds = [
        'internalOrganizationSearch',
        'internalOrganizationTypeFilter',
        'internalOrganizationProjectFilter',
        'internalOrganizationProvinceFilter'
    ];
    filterIds.forEach(id => {
        const input = document.getElementById(id);
        if (!input) return;
        if (id === 'internalOrganizationSearch') {
            input.addEventListener('input', handleOrgSearch);
            input.addEventListener('compositionend', () => {
                clearTimeout(internalOrgSearchTimer);
                renderInternalDirectory();
            });
        } else {
            input.addEventListener('change', renderInternalDirectory);
        }
    });

    document.getElementById('internalOrganizationResetFilters')?.addEventListener('click', resetInternalDirectoryFilters);
    document.getElementById('internalOrganizationCreateBtn')?.addEventListener('click', () => openInternalOrganizationDrawer());
    document.getElementById('internalOrganizationGrid')?.addEventListener('click', event => {
        const card = event.target.closest('[data-organization-action="open"]');
        if (card) openInternalOrganizationDrawer(card.dataset.organizationId);
    });
    document.getElementById('internalOrganizationGrid')?.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            const card = event.target.closest('[data-organization-action="open"]');
            if (card) {
                event.preventDefault();
                openInternalOrganizationDrawer(card.dataset.organizationId);
            }
        }
    });

    let internalIZSearchTimer = null;
    const handleIZSearch = event => {
        if (event && event.isComposing) return;
        clearTimeout(internalIZSearchTimer);
        internalIZSearchTimer = setTimeout(() => {
            renderInternalIndustrialZones();
        }, 150);
    };

    const izSearchInput = document.getElementById('internalIndustrialZoneSearch');
    if (izSearchInput) {
        izSearchInput.addEventListener('input', handleIZSearch);
        izSearchInput.addEventListener('compositionend', () => {
            clearTimeout(internalIZSearchTimer);
            renderInternalIndustrialZones();
        });
    }
    document.getElementById('internalIndustrialZoneProvinceFilter')?.addEventListener('change', renderInternalIndustrialZones);
    document.getElementById('internalIndustrialZoneRefreshBtn')?.addEventListener('click', () => {
        internalDirectoryState.industrialZonesLoaded = false;
        ensureInternalIndustrialZonesLoaded();
    });
    document.getElementById('internalIndustrialZoneCreateBtn')?.addEventListener('click', () => openInternalIndustrialZoneDialog());
    document.getElementById('internalIndustrialZoneGrid')?.addEventListener('click', handleInternalIndustrialZoneClick);
    document.getElementById('internalIndustrialZoneGrid')?.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            const card = event.target.closest('[data-industrial-zone-action="edit"]');
            if (card && event.target === card) {
                event.preventDefault();
                openInternalIndustrialZoneDialog(card.dataset.zoneId);
            }
        }
    });

    window.addEventListener('dlegal:project-access', event => {
        const detail = event.detail || {};
        applyInternalDirectoryAccess({
            canRead: detail.canRead === true,
            canEdit: detail.canEdit === true,
            canAdmin: detail.canAdmin === true,
            permissions: [...(detail.permissions || [])],
            role: String(detail.role || '')
        });
    });

    window.addEventListener('beforeunload', () => stopInternalOrganizationsSubscription());
}

function hasInternalIndustrialZonePermission(permission) {
    return internalDirectoryState.access.role === 'owner'
        || internalDirectoryState.access.permissions?.includes(permission);
}

function normalizeInternalIndustrialZone(item = {}) {
    return {
        id: String(item.id || '').trim(),
        name: String(item.name || '').trim(),
        province: String(item.province || '').trim(),
        kind: String(item.kind || 'industrial_park').trim(),
        status: String(item.status || 'pending').trim(),
        aliases: Array.isArray(item.aliases) ? item.aliases.map(value => String(value || '').trim()).filter(Boolean) : [],
        sharepointUrl: String(item.sharepointUrl || '').trim(),
        regulationUrl: String(item.regulationUrl || '').trim(),
        planningApprovalUrl: String(item.planningApprovalUrl || '').trim(),
        planningMapUrl: String(item.planningMapUrl || '').trim(),
        detailPlanningUrl: String(item.detailPlanningUrl || '').trim(),
        investmentCertUrl: String(item.investmentCertUrl || '').trim(),
        customDocuments: Array.isArray(item.customDocuments) ? item.customDocuments.map(doc => ({
            id: String(doc.id || '').trim(),
            title: String(doc.title || '').trim(),
            sharepointUrl: String(doc.sharepointUrl || '').trim()
        })).filter(doc => doc.title) : [],
        revision: Number(item.revision || 0) || 0,
        projectCount: Number(item.projectCount || 0) || 0,
        updatedAt: String(item.updatedAt || '').trim()
    };
}

function industrialZoneKindLabel(kind) {
    return kind === 'industrial_cluster' ? 'Cụm công nghiệp (CCN)' : 'Khu công nghiệp (KCN)';
}

function industrialZoneStatusLabel(status) {
    return ({ approved: 'Đã duyệt', pending: 'Chờ duyệt', hidden: 'Đã ẩn' })[status] || status;
}

function formatInternalIndustrialZoneFileSize(bytes) {
    const value = Number(bytes || 0);
    if (!Number.isFinite(value) || value < 1) return '';
    if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
    return `${(value / (1024 * 1024)).toFixed(value >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function getInternalIndustrialZoneSharePointLinks(zone = {}) {
    return [
        { label: 'Quy định quản lý', url: zone.regulationUrl },
        { label: 'Bản đồ 1/2000', url: zone.planningMapUrl },
        ...(Array.isArray(zone.customDocuments) ? zone.customDocuments.map(doc => ({ label: doc.title, url: doc.sharepointUrl })) : []),
        { label: 'Phê duyệt 1/2000', url: zone.planningApprovalUrl },
        { label: 'QH chi tiết 1/500', url: zone.detailPlanningUrl },
        { label: 'Chủ trương/GCN', url: zone.investmentCertUrl },
        { label: 'Thư mục SharePoint', url: zone.sharepointUrl }
    ].filter(link => Boolean(String(link.url || '').trim()));
}

function getInternalIndustrialZoneLinkedProjects(zone = {}) {
    const zoneId = String(zone.id || '').trim();
    if (!zoneId) return [];

    const names = new Set([zone.name, ...(zone.aliases || [])]
        .map(normalizeInternalSearch)
        .filter(Boolean));
    const province = normalizeInternalSearch(zone.province);
    const source = typeof projects !== 'undefined' && Array.isArray(projects)
        ? projects
        : Array.isArray(window.projects) ? window.projects : [];

    return source.filter(project => {
        if (String(project?.industrialZoneId || '').trim() === zoneId) return true;
        if (project?.industrialZoneId) return false;
        const projectZoneName = normalizeInternalSearch(project?.industrialPark);
        if (!projectZoneName || !names.has(projectZoneName)) return false;
        const projectProvince = normalizeInternalSearch(project?.province);
        return !projectProvince || projectProvince === province;
    }).sort((left, right) => String(left.code || left.name || '').localeCompare(
        String(right.code || right.name || ''),
        'vi'
    ));
}

function findInternalIndustrialZoneResource(resourceId) {
    return (window.dLegalSharedResources?.get?.('internal') || [])
        .find(resource => resource.id === String(resourceId || ''));
}

async function openInternalIndustrialZoneResource(resourceId) {
    const resource = findInternalIndustrialZoneResource(resourceId);
    if (!resource) return;
    try {
        const url = await window.dLegalCloudStore.getSharedResourceFileUrl(resource);
        window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
        showInternalIndustrialZoneNotice(error?.message || 'Không thể mở tệp quy định.', 'error');
    }
}

function openInternalIndustrialZoneLinkedProject(projectId) {
    if (!projectId || typeof selectProject !== 'function') return;
    closeInternalIndustrialZoneDialog();
    window.switchTab?.('tracker');
    selectProject(projectId);
}

function renderInternalIndustrialZoneRelatedContent(drawer, zone) {
    const container = drawer?.querySelector('#internalIndustrialZoneRelatedContent');
    if (!container) return;
    if (!zone?.id) {
        container.hidden = true;
        container.innerHTML = '';
        return;
    }

    const linkedProjects = getInternalIndustrialZoneLinkedProjects(zone);
    const sharePointLinks = getInternalIndustrialZoneSharePointLinks(zone);
    const attachments = getIndustrialZoneRegulationResources(zone.id);
    container.hidden = false;
    container.innerHTML = `
        <div class="iz-section-header">
            <h4 class="iz-section-title">Thông tin liên quan</h4>
        </div>
        <section class="iz-related-section" aria-labelledby="internalIndustrialZoneProjectsTitle">
            <div class="iz-related-section__head">
                <h5 class="iz-related-section__title" id="internalIndustrialZoneProjectsTitle">
                    <i class="fa-solid fa-diagram-project" aria-hidden="true"></i>
                    <span>Dự án liên kết</span>
                </h5>
                <span class="iz-related-section__count">${linkedProjects.length}</span>
            </div>
            <div class="iz-related-list">
                ${linkedProjects.length ? linkedProjects.map(project => {
                    const title = String(project.name || project.shortName || project.code || 'Dự án chưa đặt tên').trim();
                    const meta = [project.code, project.province].filter(Boolean).join(' · ');
                    return `<button type="button" class="iz-related-item iz-related-item--button" data-industrial-zone-action="open-project" data-project-id="${internalEscapeHtml(project.id)}" title="Mở dự án ${internalEscapeHtml(title)}">
                        <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
                        <span class="iz-related-item__content"><strong>${internalEscapeHtml(title)}</strong>${meta ? `<small>${internalEscapeHtml(meta)}</small>` : ''}</span>
                        <i class="fa-solid fa-arrow-up-right-from-square iz-related-item__action" aria-hidden="true"></i>
                    </button>`;
                }).join('') : '<p class="iz-related-empty">Chưa có dự án liên kết.</p>'}
            </div>
        </section>
        <section class="iz-related-section" aria-labelledby="internalIndustrialZoneSharePointTitle">
            <div class="iz-related-section__head">
                <h5 class="iz-related-section__title" id="internalIndustrialZoneSharePointTitle">
                    <i class="fa-brands fa-microsoft" aria-hidden="true"></i>
                    <span>Liên kết SharePoint</span>
                </h5>
                <span class="iz-related-section__count">${sharePointLinks.length}</span>
            </div>
            <div class="iz-related-list">
                ${sharePointLinks.length ? sharePointLinks.map(link => `<a class="iz-related-item" href="${internalEscapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" title="Mở liên kết ${internalEscapeHtml(link.label)}">
                    <i class="fa-solid fa-link" aria-hidden="true"></i>
                    <span class="iz-related-item__content"><strong>${internalEscapeHtml(link.label)}</strong><small>${internalEscapeHtml(link.url)}</small></span>
                    <i class="fa-solid fa-arrow-up-right-from-square iz-related-item__action" aria-hidden="true"></i>
                </a>`).join('') : '<p class="iz-related-empty">Chưa có liên kết SharePoint.</p>'}
            </div>
        </section>
        <section class="iz-related-section" aria-labelledby="internalIndustrialZoneAttachmentsTitle">
            <div class="iz-related-section__head">
                <h5 class="iz-related-section__title" id="internalIndustrialZoneAttachmentsTitle">
                    <i class="fa-solid fa-paperclip" aria-hidden="true"></i>
                    <span>Tệp đính kèm</span>
                </h5>
                <span class="iz-related-section__count">${attachments.length}</span>
            </div>
            <div class="iz-related-list">
                ${attachments.length ? attachments.map(resource => {
                    const name = resource.file?.name || resource.title || 'Tệp đính kèm';
                    const meta = [resource.type, formatInternalIndustrialZoneFileSize(resource.file?.size)].filter(Boolean).join(' · ');
                    return `<button type="button" class="iz-related-item iz-related-item--button" data-industrial-zone-action="open-file" data-resource-id="${internalEscapeHtml(resource.id)}" title="Mở tệp ${internalEscapeHtml(name)}">
                        <i class="fa-solid fa-file-lines" aria-hidden="true"></i>
                        <span class="iz-related-item__content"><strong>${internalEscapeHtml(name)}</strong>${meta ? `<small>${internalEscapeHtml(meta)}</small>` : ''}</span>
                        <i class="fa-solid fa-arrow-up-right-from-square iz-related-item__action" aria-hidden="true"></i>
                    </button>`;
                }).join('') : '<p class="iz-related-empty">Chưa có tệp đính kèm.</p>'}
            </div>
        </section>
    `;
}

function getInternalIndustrialZoneChooseFileLabel() {
    const locale = window.DLegalI18n?.getLocale?.() || 'vi';
    if (locale === 'en') return 'Choose file';
    if (locale === 'zh-CN') return '选择文件';
    return 'Chọn tệp';
}

function getInternalIndustrialZoneNoFileLabel() {
    const locale = window.DLegalI18n?.getLocale?.() || 'vi';
    if (locale === 'en') return 'No file chosen';
    if (locale === 'zh-CN') return '未选择文件';
    return 'Chưa chọn tệp';
}

function syncInternalIndustrialZoneCategoryUrlButton(inputId, buttonId) {
    const input = document.getElementById(inputId);
    const btn = document.getElementById(buttonId);
    if (!input || !btn) return;
    const url = String(input.value || '').trim();
    if (url && /^https?:\/\//i.test(url)) {
        btn.href = url;
        btn.hidden = false;
    } else {
        btn.href = '#';
        btn.hidden = true;
    }
}

function syncInternalIndustrialZoneFileControl(input, nameEl) {
    const files = [...(input?.files || [])];
    const chooseLabel = getInternalIndustrialZoneChooseFileLabel();
    const noFileLabel = getInternalIndustrialZoneNoFileLabel();
    const selectionLabel = !files.length
        ? chooseLabel
        : files.length === 1
            ? files[0].name
            : `${files.length} tệp đã chọn`;
    const accessibleSelection = !files.length
        ? noFileLabel
        : files.length === 1
            ? files[0].name
            : `${files.length} tệp: ${files.map(file => file.name).join(', ')}`;
    const control = input?.closest('.iz-file-input-control');
    const visibleLabel = control?.querySelector('[data-iz-choose-file]');

    if (visibleLabel) visibleLabel.textContent = selectionLabel;
    if (nameEl) nameEl.textContent = accessibleSelection;
    if (control) {
        control.classList.toggle('has-selection', files.length > 0);
        control.title = accessibleSelection;
    }
}

let internalCustomDocCounter = 0;

function createInternalIndustrialZoneCustomDocItem(docData = {}) {
    const docId = docData.id || `custom_doc_${Date.now()}_${++internalCustomDocCounter}`;
    const item = document.createElement('div');
    item.className = 'iz-doc-item iz-custom-doc-item';
    item.dataset.customDocId = docId;

    const chooseLabel = getInternalIndustrialZoneChooseFileLabel();
    const noFileLabel = getInternalIndustrialZoneNoFileLabel();
    const safeTitle = internalEscapeHtml(docData.title || '');
    const safeUrl = internalEscapeHtml(docData.sharepointUrl || '');
    const isUrlValid = safeUrl && /^https?:\/\//i.test(safeUrl);

    item.innerHTML = `
        <div class="iz-doc-header">
            <input class="iz-form-input iz-doc-custom-title-input" data-custom-doc-title maxlength="240" required placeholder="Tên hồ sơ (ví dụ: Quy hoạch chi tiết 1/500, GCN đầu tư...)" value="${safeTitle}">
            <button type="button" class="iz-doc-remove-btn" data-custom-doc-remove title="Xóa hồ sơ này" aria-label="Xóa hồ sơ">
                <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
            </button>
        </div>
        <div class="iz-document-controls">
            <div class="iz-url-input-wrap">
                <input class="iz-form-input iz-category-url-input" data-custom-doc-url type="url" maxlength="2000" placeholder="Nhập link SharePoint..." value="${safeUrl}">
                <a class="iz-open-link-btn" data-custom-doc-link-btn href="${isUrlValid ? safeUrl : '#'}" target="_blank" rel="noopener noreferrer" title="Mở link SharePoint trong tab mới" aria-label="Mở link SharePoint trong tab mới" ${isUrlValid ? '' : 'hidden'}>
                    <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                </a>
            </div>
            <label class="iz-file-input-control" title="${noFileLabel}">
                <input class="iz-file-input" id="file_${docId}" data-custom-doc-file type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg,.dxf,.png,.jpg,.jpeg,.zip,.txt" aria-label="${chooseLabel}">
                <span class="iz-file-input-surface" aria-hidden="true">
                    <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
                    <span data-iz-choose-file>${chooseLabel}</span>
                </span>
                <span class="sr-only" data-custom-doc-file-name aria-live="polite">${noFileLabel}</span>
            </label>
        </div>
    `;

    const urlInput = item.querySelector('[data-custom-doc-url]');
    const linkBtn = item.querySelector('[data-custom-doc-link-btn]');
    urlInput?.addEventListener('input', () => {
        const url = String(urlInput.value || '').trim();
        if (url && /^https?:\/\//i.test(url)) {
            linkBtn.href = url;
            linkBtn.hidden = false;
        } else {
            linkBtn.href = '#';
            linkBtn.hidden = true;
        }
    });

    const fileInput = item.querySelector('[data-custom-doc-file]');
    const fileNameEl = item.querySelector('[data-custom-doc-file-name]');
    fileInput?.addEventListener('change', () => syncInternalIndustrialZoneFileControl(fileInput, fileNameEl));

    item.querySelector('[data-custom-doc-remove]')?.addEventListener('click', () => {
        item.remove();
    });

    return item;
}

function createInternalIndustrialZoneDialog() {
    if (document.getElementById('internalIndustrialZoneDrawer')) return;
    const backdrop = document.createElement('button');
    backdrop.type = 'button';
    backdrop.id = 'internalIndustrialZoneBackdrop';
    backdrop.className = 'internal-iz-backdrop';
    backdrop.dataset.state = 'closed';
    backdrop.setAttribute('aria-label', 'Đóng biểu mẫu KCN/CCN');

    const drawer = document.createElement('aside');
    drawer.id = 'internalIndustrialZoneDrawer';
    drawer.className = 'internal-iz-drawer';
    drawer.dataset.state = 'closed';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'internalIndustrialZoneDialogTitle');
    drawer.innerHTML = `
        <header class="internal-iz-drawer__header">
            <h3 id="internalIndustrialZoneDialogTitle">Thêm KCN/CCN</h3>
            <button type="button" class="internal-iz-drawer__close" data-industrial-zone-dialog-close aria-label="Đóng">
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
        </header>
        <div class="internal-iz-drawer__body">
            <form id="internalIndustrialZoneForm" class="internal-iz-drawer__form" novalidate>
                <input type="hidden" id="internalIndustrialZoneId">
                <input type="hidden" id="internalIndustrialZoneRevision" value="0">
                <input type="hidden" id="internalIndustrialZoneKind" value="industrial_park">
                <input type="hidden" id="internalIndustrialZoneStatus" value="approved">
                <input type="hidden" id="internalIndustrialZoneAliases" value="">

                <div class="iz-form-grid">
                    <div class="iz-form-group">
                        <label class="iz-form-label" for="internalIndustrialZoneName">Tên KCN/ CCN <span class="required">*</span></label>
                        <input class="iz-form-input" id="internalIndustrialZoneName" maxlength="240" required placeholder="Ví dụ: KCN VSIP Quảng Ngãi">
                    </div>

                    <div class="iz-form-group">
                        <label class="iz-form-label" for="internalIndustrialZoneProvince">Tỉnh/thành <span class="required">*</span></label>
                        <select class="iz-form-input iz-form-select" id="internalIndustrialZoneProvince" required>
                            <option value="">Chọn tỉnh/thành</option>
                        </select>
                    </div>
                </div>

                <div class="iz-section-header">
                    <h4 class="iz-section-title">Hồ sơ &amp; Tài liệu quy hoạch</h4>
                </div>

                <div class="iz-doc-list" id="internalIndustrialZoneDocList">
                    <!-- 1. Quy định quản lý KCN/CCN -->
                    <div class="iz-doc-item">
                        <div class="iz-doc-header">
                            <label class="iz-doc-title" for="internalIndustrialZoneRegulationUrl">
                                <i class="fa-solid fa-file-shield" aria-hidden="true"></i> Quy định quản lý KCN/CCN
                            </label>
                        </div>
                        <div class="iz-document-controls">
                            <div class="iz-url-input-wrap">
                                <input class="iz-form-input iz-category-url-input" id="internalIndustrialZoneRegulationUrl" type="url" maxlength="2000" placeholder="Nhập link SharePoint...">
                                <a class="iz-open-link-btn" id="internalIndustrialZoneRegulationUrlLink" href="#" target="_blank" rel="noopener noreferrer" title="Mở link SharePoint trong tab mới" aria-label="Mở link SharePoint trong tab mới" hidden>
                                    <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                                </a>
                            </div>
                            <label class="iz-file-input-control" title="Chưa chọn tệp">
                                <input class="iz-file-input" id="internalIndustrialZoneRegulationFiles" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.txt" aria-label="Chọn tệp">
                                <span class="iz-file-input-surface" aria-hidden="true">
                                    <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
                                    <span data-iz-choose-file>Chọn tệp</span>
                                </span>
                                <span class="sr-only" id="internalIndustrialZoneRegulationFilesName" aria-live="polite">Chưa chọn tệp</span>
                            </label>
                        </div>
                    </div>

                    <!-- 2. Bản đồ quy hoạch 1/2000 -->
                    <div class="iz-doc-item">
                        <div class="iz-doc-header">
                            <label class="iz-doc-title" for="internalIndustrialZonePlanningMapUrl">
                                <i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Bản đồ quy hoạch 1/2000
                            </label>
                        </div>
                        <div class="iz-document-controls">
                            <div class="iz-url-input-wrap">
                                <input class="iz-form-input iz-category-url-input" id="internalIndustrialZonePlanningMapUrl" type="url" maxlength="2000" placeholder="Nhập link SharePoint...">
                                <a class="iz-open-link-btn" id="internalIndustrialZonePlanningMapUrlLink" href="#" target="_blank" rel="noopener noreferrer" title="Mở link SharePoint trong tab mới" aria-label="Mở link SharePoint trong tab mới" hidden>
                                    <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                                </a>
                            </div>
                            <label class="iz-file-input-control" title="Chưa chọn tệp">
                                <input class="iz-file-input" id="internalIndustrialZonePlanningMapFiles" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.dwg,.dxf,.png,.jpg,.jpeg,.zip" aria-label="Chọn tệp">
                                <span class="iz-file-input-surface" aria-hidden="true">
                                    <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
                                    <span data-iz-choose-file>Chọn tệp</span>
                                </span>
                                <span class="sr-only" id="internalIndustrialZonePlanningMapFilesName" aria-live="polite">Chưa chọn tệp</span>
                            </label>
                        </div>
                    </div>

                    <!-- Vùng chứa các hồ sơ bổ sung do người dùng thêm -->
                    <div id="internalIndustrialZoneCustomDocsContainer" class="iz-doc-list"></div>
                </div>

                <div class="iz-related-content" id="internalIndustrialZoneRelatedContent" hidden></div>

                <div class="iz-alert" id="internalIndustrialZoneFormError" role="alert" hidden></div>
            </form>
        </div>
        <footer class="internal-iz-drawer__footer">
            <div class="internal-iz-drawer__footer-leading">
                <button type="button" class="btn iz-btn-add-doc" id="internalIndustrialZoneAddDocBtn">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i> Thêm hồ sơ
                </button>
                <button type="button" class="btn iz-btn-lifecycle" id="internalIndustrialZoneLifecycleBtn" hidden></button>
            </div>
            <div class="internal-iz-drawer__footer-actions">
                <button type="button" class="btn iz-btn-secondary" data-industrial-zone-dialog-close>Hủy</button>
                <button type="submit" form="internalIndustrialZoneForm" class="btn iz-btn-primary" id="internalIndustrialZoneSaveBtn">Lưu danh mục</button>
            </div>
        </footer>
    `;

    document.body.append(backdrop, drawer);

    backdrop.addEventListener('click', closeInternalIndustrialZoneDialog);
    drawer.querySelectorAll('[data-industrial-zone-dialog-close]').forEach(btn => {
        btn.addEventListener('click', closeInternalIndustrialZoneDialog);
    });

    const categoryLinkMappings = [
        { inputId: 'internalIndustrialZoneRegulationUrl', buttonId: 'internalIndustrialZoneRegulationUrlLink' },
        { inputId: 'internalIndustrialZonePlanningMapUrl', buttonId: 'internalIndustrialZonePlanningMapUrlLink' }
    ];
    categoryLinkMappings.forEach(({ inputId, buttonId }) => {
        drawer.querySelector(`#${inputId}`)?.addEventListener('input', () => {
            syncInternalIndustrialZoneCategoryUrlButton(inputId, buttonId);
        });
    });

    const fileInputs = [
        { inputId: 'internalIndustrialZoneRegulationFiles', nameId: 'internalIndustrialZoneRegulationFilesName' },
        { inputId: 'internalIndustrialZonePlanningMapFiles', nameId: 'internalIndustrialZonePlanningMapFilesName' }
    ];
    fileInputs.forEach(({ inputId, nameId }) => {
        const input = drawer.querySelector(`#${inputId}`);
        const nameEl = drawer.querySelector(`#${nameId}`);
        input?.addEventListener('change', () => syncInternalIndustrialZoneFileControl(input, nameEl));
    });

    drawer.querySelector('#internalIndustrialZoneAddDocBtn')?.addEventListener('click', () => {
        const container = drawer.querySelector('#internalIndustrialZoneCustomDocsContainer');
        if (!container) return;
        const newDocItem = createInternalIndustrialZoneCustomDocItem();
        container.append(newDocItem);
        newDocItem.querySelector('[data-custom-doc-title]')?.focus();
    });
    drawer.querySelector('#internalIndustrialZoneLifecycleBtn')?.addEventListener('click', toggleInternalIndustrialZoneVisibility);

    drawer.querySelector('#internalIndustrialZoneRelatedContent')?.addEventListener('click', event => {
        const fileButton = event.target.closest('[data-industrial-zone-action="open-file"]');
        if (fileButton) {
            event.preventDefault();
            void openInternalIndustrialZoneResource(fileButton.dataset.resourceId);
            return;
        }
        const projectButton = event.target.closest('[data-industrial-zone-action="open-project"]');
        if (projectButton) {
            event.preventDefault();
            openInternalIndustrialZoneLinkedProject(projectButton.dataset.projectId);
        }
    });

    drawer.querySelector('#internalIndustrialZoneForm')?.addEventListener('submit', saveInternalIndustrialZone);
}

function openInternalIndustrialZoneDialog(zoneId = '') {
    createInternalIndustrialZoneDialog();
    const zone = internalDirectoryState.industrialZones.find(item => item.id === String(zoneId || ''));
    const drawer = document.getElementById('internalIndustrialZoneDrawer');
    const backdrop = document.getElementById('internalIndustrialZoneBackdrop');
    if (!drawer || !hasInternalIndustrialZonePermission('master_data.manage')) return;
    internalDirectoryState.industrialZoneEditingId = zone?.id || '';
    drawer.querySelector('#internalIndustrialZoneDialogTitle').textContent = zone ? 'Chỉnh sửa KCN/CCN' : 'Thêm KCN/CCN';
    drawer.querySelector('#internalIndustrialZoneId').value = zone?.id || '';
    drawer.querySelector('#internalIndustrialZoneRevision').value = String(zone?.revision || 0);
    drawer.querySelector('#internalIndustrialZoneName').value = zone?.name || '';

    const provinceSelect = drawer.querySelector('#internalIndustrialZoneProvince');
    if (provinceSelect) {
        provinceSelect.innerHTML = getInternalOrganizationProvinceOptions(zone?.province || '');
        provinceSelect.value = String(zone?.province || '').trim();
    }

    drawer.querySelector('#internalIndustrialZoneKind').value = zone?.kind || 'industrial_park';
    drawer.querySelector('#internalIndustrialZoneStatus').value = zone?.status || 'approved';
    drawer.querySelector('#internalIndustrialZoneAliases').value = (zone?.aliases || []).join('\n');

    const categoryLinkMappings = [
        { inputId: 'internalIndustrialZoneRegulationUrl', buttonId: 'internalIndustrialZoneRegulationUrlLink', value: zone?.regulationUrl || '' },
        { inputId: 'internalIndustrialZonePlanningMapUrl', buttonId: 'internalIndustrialZonePlanningMapUrlLink', value: zone?.planningMapUrl || '' }
    ];
    categoryLinkMappings.forEach(({ inputId, buttonId, value }) => {
        const input = drawer.querySelector(`#${inputId}`);
        if (input) input.value = value;
        syncInternalIndustrialZoneCategoryUrlButton(inputId, buttonId);
    });

    [
        'internalIndustrialZoneRegulationFiles',
        'internalIndustrialZonePlanningMapFiles'
    ].forEach(id => {
        const input = drawer.querySelector(`#${id}`);
        const nameEl = drawer.querySelector(`#${id}Name`);
        if (input) input.value = '';
        syncInternalIndustrialZoneFileControl(input, nameEl);
    });

    const customDocsContainer = drawer.querySelector('#internalIndustrialZoneCustomDocsContainer');
    if (customDocsContainer) {
        customDocsContainer.innerHTML = '';
        if (Array.isArray(zone?.customDocuments) && zone.customDocuments.length) {
            zone.customDocuments.forEach(doc => {
                customDocsContainer.append(createInternalIndustrialZoneCustomDocItem(doc));
            });
        }
        if (zone?.planningApprovalUrl && !zone.customDocuments?.some(d => d.title === 'Phê duyệt quy hoạch 1/2000')) {
            customDocsContainer.append(createInternalIndustrialZoneCustomDocItem({
                title: 'Phê duyệt quy hoạch 1/2000',
                sharepointUrl: zone.planningApprovalUrl
            }));
        }
        if (zone?.detailPlanningUrl && !zone.customDocuments?.some(d => d.title === 'Quy hoạch chi tiết 1/500')) {
            customDocsContainer.append(createInternalIndustrialZoneCustomDocItem({
                title: 'Quy hoạch chi tiết 1/500',
                sharepointUrl: zone.detailPlanningUrl
            }));
        }
        if (zone?.investmentCertUrl && !zone.customDocuments?.some(d => d.title === 'Chủ trương / Giấy chứng nhận đầu tư')) {
            customDocsContainer.append(createInternalIndustrialZoneCustomDocItem({
                title: 'Chủ trương / Giấy chứng nhận đầu tư',
                sharepointUrl: zone.investmentCertUrl
            }));
        }
    }

    renderInternalIndustrialZoneRelatedContent(drawer, zone);
    configureInternalIndustrialZoneLifecycleButton(zone);

    const error = drawer.querySelector('#internalIndustrialZoneFormError');
    if (error) error.hidden = true;

    drawer.dataset.state = 'open';
    if (backdrop) backdrop.dataset.state = 'open';
    window.setTimeout(() => drawer.querySelector('#internalIndustrialZoneName')?.focus(), 50);
}

function closeInternalIndustrialZoneDialog() {
    const drawer = document.getElementById('internalIndustrialZoneDrawer');
    const backdrop = document.getElementById('internalIndustrialZoneBackdrop');
    if (drawer) drawer.dataset.state = 'closed';
    if (backdrop) backdrop.dataset.state = 'closed';
}

function getInternalLifecycleText(source) {
    return window.DLegalI18n?.translateText?.(source) || source;
}

function configureInternalIndustrialZoneLifecycleButton(zone) {
    const button = document.getElementById('internalIndustrialZoneLifecycleBtn');
    if (!button) return;
    const canManage = hasInternalIndustrialZonePermission('master_data.manage');
    button.hidden = !zone?.id || !canManage;
    if (button.hidden) return;
    const isHidden = zone.status === 'hidden';
    button.classList.toggle('is-restore', isHidden);
    button.disabled = internalDirectoryState.industrialZoneFormBusy;
    button.innerHTML = isHidden
        ? `<i class="fa-solid fa-rotate-left" aria-hidden="true"></i> ${internalEscapeHtml(getInternalLifecycleText('Khôi phục'))}`
        : `<i class="fa-regular fa-eye-slash" aria-hidden="true"></i> ${internalEscapeHtml(getInternalLifecycleText('Ẩn khỏi danh mục'))}`;
}

async function toggleInternalIndustrialZoneVisibility() {
    if (internalDirectoryState.industrialZoneFormBusy
        || !hasInternalIndustrialZonePermission('master_data.manage')) return;
    const zone = internalDirectoryState.industrialZones.find(
        item => item.id === internalDirectoryState.industrialZoneEditingId
    );
    if (!zone) return;
    const nextStatus = zone.status === 'hidden' ? 'approved' : 'hidden';
    if (nextStatus === 'hidden' && !window.confirm(
        getInternalLifecycleText('Ẩn KCN/CCN này khỏi danh mục chọn khi tạo dự án mới? Các dự án đã liên kết vẫn được giữ nguyên.')
    )) return;
    if (typeof window.dLegalCloudStore?.setIndustrialZoneStatus !== 'function') {
        showInternalIndustrialZoneNotice(getInternalLifecycleText('Dịch vụ cập nhật trạng thái KCN/CCN chưa sẵn sàng.'), 'error');
        return;
    }

    internalDirectoryState.industrialZoneFormBusy = true;
    configureInternalIndustrialZoneLifecycleButton(zone);
    try {
        await window.dLegalCloudStore.setIndustrialZoneStatus({
            id: zone.id,
            expectedRevision: zone.revision,
            status: nextStatus
        });
        closeInternalIndustrialZoneDialog();
        internalDirectoryState.industrialZonesLoaded = false;
        await ensureInternalIndustrialZonesLoaded();
        showInternalIndustrialZoneNotice(
            nextStatus === 'hidden'
                ? getInternalLifecycleText('Đã ẩn KCN/CCN khỏi danh mục chọn của dự án mới. Dự án cũ vẫn giữ liên kết.')
                : getInternalLifecycleText('Đã khôi phục KCN/CCN vào danh mục chọn.'),
            'success'
        );
    } catch (error) {
        const formError = document.getElementById('internalIndustrialZoneFormError');
        if (formError) {
            formError.textContent = error?.message || getInternalLifecycleText('Không thể cập nhật trạng thái KCN/CCN.');
            formError.hidden = false;
        }
    } finally {
        internalDirectoryState.industrialZoneFormBusy = false;
        const currentZone = internalDirectoryState.industrialZones.find(item => item.id === zone.id) || zone;
        configureInternalIndustrialZoneLifecycleButton(currentZone);
    }
}

async function saveInternalIndustrialZone(event) {
    event.preventDefault();
    if (internalDirectoryState.industrialZoneFormBusy || !hasInternalIndustrialZonePermission('master_data.manage')) return;
    const drawer = document.getElementById('internalIndustrialZoneDrawer');
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const saveButton = drawer.querySelector('#internalIndustrialZoneSaveBtn');
    const error = drawer.querySelector('#internalIndustrialZoneFormError');
    const aliases = (drawer.querySelector('#internalIndustrialZoneAliases').value || '')
        .split(/\r?\n|,/).map(value => value.trim()).filter(Boolean);

    const customDocs = [];
    const customDocUploads = [];
    const customDocItems = drawer.querySelectorAll('#internalIndustrialZoneCustomDocsContainer .iz-custom-doc-item');
    customDocItems.forEach((item, index) => {
        const title = (item.querySelector('[data-custom-doc-title]')?.value || '').trim();
        const sharepointUrl = (item.querySelector('[data-custom-doc-url]')?.value || '').trim();
        const files = [...(item.querySelector('[data-custom-doc-file]')?.files || [])];
        if (title) {
            const id = item.dataset.customDocId || `doc_${index + 1}`;
            customDocs.push({ id, title, sharepointUrl });
            if (files.length) {
                customDocUploads.push({ title, files });
            }
        }
    });

    const payload = {
        expectedRevision: Number(drawer.querySelector('#internalIndustrialZoneRevision').value || 0),
        name: drawer.querySelector('#internalIndustrialZoneName').value.trim(),
        province: drawer.querySelector('#internalIndustrialZoneProvince').value.trim(),
        kind: drawer.querySelector('#internalIndustrialZoneKind').value || 'industrial_park',
        status: drawer.querySelector('#internalIndustrialZoneStatus').value || 'approved',
        aliases,
        regulationUrl: drawer.querySelector('#internalIndustrialZoneRegulationUrl').value.trim(),
        planningMapUrl: drawer.querySelector('#internalIndustrialZonePlanningMapUrl').value.trim(),
        customDocuments: customDocs
    };
    const id = drawer.querySelector('#internalIndustrialZoneId').value.trim();
    if (id) payload.id = id;
    internalDirectoryState.industrialZoneFormBusy = true;
    saveButton.disabled = true;
    saveButton.textContent = 'Đang lưu…';
    error.hidden = true;
    try {
        const result = await window.dLegalCloudStore.saveIndustrialZone(payload);
        const savedZone = normalizeInternalIndustrialZone(result?.zone || { ...payload, id: result?.zone?.id || id });

        const fileConfigs = [
            { inputId: 'internalIndustrialZoneRegulationFiles', type: 'Quy định quản lý KCN/CCN', prefix: 'Quy định quản lý' },
            { inputId: 'internalIndustrialZonePlanningMapFiles', type: 'Bản đồ quy hoạch 1/2000', prefix: 'Bản đồ QH 1/2000 -' }
        ];

        let totalFiles = 0;
        fileConfigs.forEach(cfg => {
            totalFiles += (drawer.querySelector(`#${cfg.inputId}`)?.files || []).length;
        });
        customDocUploads.forEach(c => {
            totalFiles += c.files.length;
        });

        const uploadErrors = [];
        if (totalFiles > 0 && !hasInternalIndustrialZonePermission('internal_data.upload')) {
            uploadErrors.push('Bạn chưa được cấp quyền tải tệp lên Dữ liệu nội bộ.');
        } else if (totalFiles > 0) {
            for (const cfg of fileConfigs) {
                const files = [...(drawer.querySelector(`#${cfg.inputId}`)?.files || [])];
                for (const file of files) {
                    try {
                        await window.dLegalCloudStore.uploadSharedResource({
                            scope: 'internal',
                            title: `${cfg.prefix} ${savedZone.name}`,
                            type: cfg.type,
                            source: savedZone.name,
                            stage: 'KCN/CCN',
                            group: savedZone.id,
                            file
                        });
                    } catch (uploadError) {
                        uploadErrors.push(`${file.name}: ${uploadError?.message || 'không thể tải lên'}`);
                    }
                }
            }
            for (const customUpload of customDocUploads) {
                for (const file of customUpload.files) {
                    try {
                        await window.dLegalCloudStore.uploadSharedResource({
                            scope: 'internal',
                            title: `${customUpload.title} - ${savedZone.name}`,
                            type: customUpload.title,
                            source: savedZone.name,
                            stage: 'KCN/CCN',
                            group: savedZone.id,
                            file
                        });
                    } catch (uploadError) {
                        uploadErrors.push(`${file.name}: ${uploadError?.message || 'không thể tải lên'}`);
                    }
                }
            }
        }
        closeInternalIndustrialZoneDialog();
        internalDirectoryState.industrialZonesLoaded = false;
        await ensureInternalIndustrialZonesLoaded();
        if (uploadErrors.length) showInternalIndustrialZoneNotice(`Danh mục đã lưu, nhưng một số tệp chưa hoàn tất: ${uploadErrors.join('; ')}`, 'error');
        else showInternalIndustrialZoneNotice('Đã lưu danh mục KCN/CCN thành công.', 'success');
    } catch (saveError) {
        error.textContent = saveError?.message || 'Không thể lưu danh mục KCN/CCN.';
        error.hidden = false;
    } finally {
        internalDirectoryState.industrialZoneFormBusy = false;
        saveButton.disabled = false;
        saveButton.textContent = 'Lưu danh mục';
    }
}

function showInternalIndustrialZoneNotice(message, tone = 'info') {
    const notice = document.getElementById('internalIndustrialZoneNotice');
    if (!notice) return;
    notice.textContent = message;
    notice.hidden = !message;
    notice.dataset.tone = tone;
}

async function ensureInternalIndustrialZonesLoaded() {
    if (internalDirectoryState.industrialZonesLoaded || internalDirectoryState.industrialZonesLoading) return;
    const cloud = window.dLegalCloudStore;
    if (typeof cloud?.listIndustrialZones !== 'function') {
        internalDirectoryState.industrialZonesError = 'Dịch vụ danh mục KCN/CCN chưa sẵn sàng.';
        renderInternalIndustrialZones();
        return;
    }
    const token = ++internalDirectoryState.industrialZoneRequestToken;
    internalDirectoryState.industrialZonesLoading = true;
    internalDirectoryState.industrialZonesError = '';
    renderInternalIndustrialZones();
    try {
        const result = await cloud.listIndustrialZones();
        if (token !== internalDirectoryState.industrialZoneRequestToken) return;
        internalDirectoryState.industrialZones = (Array.isArray(result?.zones) ? result.zones : [])
            .map(normalizeInternalIndustrialZone).filter(zone => zone.id);
        internalDirectoryState.industrialZonesLoaded = true;
    } catch (error) {
        if (token !== internalDirectoryState.industrialZoneRequestToken) return;
        internalDirectoryState.industrialZonesError = error?.message || 'Không thể tải danh mục KCN/CCN.';
    } finally {
        if (token === internalDirectoryState.industrialZoneRequestToken) {
            internalDirectoryState.industrialZonesLoading = false;
            renderInternalIndustrialZones();
        }
    }
}

let lastRenderedIZProvincesKey = '';
function renderInternalIndustrialZoneProvinceFilter(force = false) {
    const select = document.getElementById('internalIndustrialZoneProvinceFilter');
    if (!select) return;
    const currentValue = select.value || 'all';
    const provinces = [...new Set(internalDirectoryState.industrialZones
        .map(zone => String(zone.province || '').trim())
        .filter(Boolean))]
        .sort((left, right) => left.localeCompare(right, 'vi'));
    const provincesKey = provinces.join('||');
    if (!force && lastRenderedIZProvincesKey === provincesKey && select.options.length > 1) {
        return;
    }
    lastRenderedIZProvincesKey = provincesKey;
    select.innerHTML = [
        '<option value="all">Tất cả tỉnh/thành</option>',
        ...provinces.map(province => `<option value="${internalEscapeHtml(province)}">${internalEscapeHtml(province)}</option>`)
    ].join('');
    select.value = provinces.includes(currentValue) ? currentValue : 'all';
}

function getFilteredInternalIndustrialZones() {
    const query = normalizeInternalSearch(document.getElementById('internalIndustrialZoneSearch')?.value || '');
    const province = document.getElementById('internalIndustrialZoneProvinceFilter')?.value || 'all';
    return internalDirectoryState.industrialZones.filter(zone => {
        if (province !== 'all' && zone.province !== province) return false;
        if (!query) return true;
        return normalizeInternalSearch(`${zone.name} ${zone.province} ${zone.kind} ${zone.aliases.join(' ')}`).includes(query);
    });
}

function renderInternalIndustrialZoneCard(zone) {
    const regulations = industrialZoneRegulationResources(zone.id);
    const statusClass = zone.status === 'approved' ? 'is-approved' : zone.status === 'hidden' ? 'is-hidden' : 'is-pending';
    const isCluster = zone.kind === 'industrial_cluster';
    const kindIcon = isCluster ? 'fa-warehouse' : 'fa-industry';
    const kindClass = isCluster ? 'cluster' : 'park';
    const categoryLinks = getInternalIndustrialZoneSharePointLinks(zone);

    return `<article class="internal-industrial-zone-card ${statusClass}"
        data-industrial-zone-action="edit" data-zone-id="${internalEscapeHtml(zone.id)}"
        tabindex="0" role="button" aria-label="Xem chi tiết ${internalEscapeHtml(zone.name)}">
        <div class="internal-industrial-zone-card__head">
            <span class="internal-directory-org-icon internal-directory-org-icon--${kindClass}" aria-hidden="true">
                <i class="fa-solid ${kindIcon}"></i>
            </span>
            <div class="internal-directory-card__title-group">
                <span class="internal-directory-type">${internalEscapeHtml(industrialZoneKindLabel(zone.kind))}</span>
                <h4 title="${internalEscapeHtml(zone.name)}">${internalEscapeHtml(zone.name)}</h4>
            </div>
        </div>

        <div class="internal-directory-card__subinfo">
            <span class="internal-directory-card__subinfo-item" title="Tỉnh/thành">
                <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                <span>${internalEscapeHtml(zone.province || 'Chưa cập nhật')}</span>
            </span>
            <span class="internal-directory-card__vdivider" aria-hidden="true"></span>
            <span class="internal-directory-card__subinfo-item" title="Dự án liên kết">
                <i class="fa-solid fa-diagram-project" aria-hidden="true"></i>
                <span>${zone.projectCount} dự án liên kết</span>
            </span>
            <span class="internal-directory-card__vdivider" aria-hidden="true"></span>
            <span class="internal-directory-card__subinfo-item" title="Phiên bản">
                <i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i>
                <span>Revision ${zone.revision}</span>
            </span>
        </div>

        <div class="internal-industrial-zone-card__row">
            <div class="internal-industrial-zone-card__section">
                <div class="internal-directory-card__section-title">
                    <i class="fa-solid fa-link" aria-hidden="true"></i>
                    <span class="internal-industrial-zone-card__section-label">LK SHAREPOINT (${categoryLinks.length})</span>
                </div>
                ${categoryLinks.length ? `
                <div class="internal-industrial-zone-card__sharepoint-links">
                    ${categoryLinks.map(link => `
                        <a href="${internalEscapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" class="internal-industrial-zone-sharepoint-btn" title="Mở link SharePoint ${internalEscapeHtml(link.label)}" onclick="event.stopPropagation()">
                            <i class="fa-brands fa-microsoft" aria-hidden="true"></i>
                            <span>${internalEscapeHtml(link.label)}</span>
                            <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                        </a>
                    `).join('')}
                </div>` : '<div class="internal-industrial-zone-card__empty-hint">Chưa có liên kết SharePoint.</div>'}
            </div>

            <div class="internal-industrial-zone-card__section">
                <div class="internal-directory-card__section-title">
                    <i class="fa-solid fa-file-shield" aria-hidden="true"></i>
                    <span class="internal-industrial-zone-card__section-label">TỆP ĐÍNH KÈM (${regulations.length})</span>
                </div>
                ${regulations.length ? `
                <div class="internal-industrial-zone-card__files-list">
                    ${regulations.slice(0, 3).map(resource => `<button type="button" class="internal-industrial-zone-file" data-industrial-zone-action="open-file" data-resource-id="${internalEscapeHtml(resource.id)}" onclick="event.stopPropagation()"><span>${resource.type && resource.type !== 'Quy định quản lý KCN/CCN' ? `<span class="internal-industrial-zone-file-type">[${internalEscapeHtml(resource.type)}]</span>` : ''}${internalEscapeHtml(resource.file?.name || resource.title)}</span><small>${formatInternalIndustrialZoneFileSize(resource.file?.size)}</small></button>`).join('')}
                    ${regulations.length > 3 ? `<div class="internal-industrial-zone-card__more-files">+ ${regulations.length - 3} tệp đính kèm khác</div>` : ''}
                </div>` : '<div class="internal-industrial-zone-card__empty-hint">Chưa có tệp đính kèm.</div>'}
            </div>
        </div>

    </article>`;
}

function renderInternalIndustrialZones() {
    const grid = document.getElementById('internalIndustrialZoneGrid');
    const summary = document.getElementById('internalIndustrialZonesSummary');
    if (!grid || !summary) return;
    const createButton = document.getElementById('internalIndustrialZoneCreateBtn');
    if (createButton) createButton.hidden = !hasInternalIndustrialZonePermission('master_data.manage');
    if (internalDirectoryState.industrialZonesLoading) {
        summary.textContent = 'Đang tải danh mục KCN/CCN…';
        grid.innerHTML = '<div class="internal-directory-empty"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><strong>Đang đồng bộ danh mục</strong></div>';
        return;
    }
    if (internalDirectoryState.industrialZonesError) {
        summary.textContent = 'Chưa thể tải danh mục';
        grid.innerHTML = `<div class="internal-directory-empty internal-directory-empty--error"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><strong>${internalEscapeHtml(internalDirectoryState.industrialZonesError)}</strong><button type="button" class="internal-directory-btn internal-directory-btn--secondary" data-industrial-zone-action="retry">Thử lại</button></div>`;
        return;
    }
    renderInternalIndustrialZoneProvinceFilter();
    const filtered = getFilteredInternalIndustrialZones();
    summary.textContent = `${filtered.length}/${internalDirectoryState.industrialZones.length} KCN/CCN · Quy định được quản lý theo từng danh mục`;
    grid.innerHTML = filtered.length
        ? filtered.map(renderInternalIndustrialZoneCard).join('')
        : '<div class="internal-directory-empty"><i class="fa-solid fa-industry" aria-hidden="true"></i><strong>Chưa có danh mục KCN/CCN</strong><span>Thêm danh mục đầu tiên để dùng chung trong các dự án.</span></div>';
}

async function handleInternalIndustrialZoneClick(event) {
    if (event.target.closest('.internal-industrial-zone-sharepoint-btn')) {
        return;
    }
    const fileBtn = event.target.closest('[data-industrial-zone-action="open-file"]');
    if (fileBtn) {
        return openInternalIndustrialZoneResource(fileBtn.dataset.resourceId);
    }
    const retryBtn = event.target.closest('[data-industrial-zone-action="retry"]');
    if (retryBtn) {
        internalDirectoryState.industrialZonesLoaded = false;
        return ensureInternalIndustrialZonesLoaded();
    }
    const card = event.target.closest('[data-industrial-zone-action="edit"]');
    if (card && card.dataset.zoneId) {
        return openInternalIndustrialZoneDialog(card.dataset.zoneId);
    }
}

function switchInternalDataView(view) {
    const normalizedView = ['directory', 'industrial-zones', 'statutory-guide'].includes(view) ? view : 'resources';
    const tab = createInternalDataShell();
    if (!tab) return;
    internalDirectoryState.activeView = normalizedView;

    tab.querySelectorAll('[data-internal-view]').forEach(button => {
        const selected = button.dataset.internalView === normalizedView;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
    });

    const resources = document.getElementById('internalResourcesView');
    const directory = document.getElementById('internalDirectoryView');
    const statutoryGuide = document.getElementById('internalStatutoryGuideView');
    const industrialZones = document.getElementById('internalIndustrialZonesView');
    if (resources) resources.hidden = normalizedView !== 'resources';
    if (directory) directory.hidden = normalizedView !== 'directory';
    if (statutoryGuide) statutoryGuide.hidden = normalizedView !== 'statutory-guide';
    if (industrialZones) industrialZones.hidden = normalizedView !== 'industrial-zones';

    if (normalizedView === 'directory') {
        ensureInternalOrganizationsSubscription();
        renderInternalDirectoryFilters();
        renderInternalDirectory();
    } else if (normalizedView === 'industrial-zones') {
        ensureInternalIndustrialZonesLoaded();
        renderInternalIndustrialZones();
    } else if (normalizedView === 'statutory-guide') {
        renderInternalStatutoryGuide();
    } else {
        renderInternalTemplates();
    }
}

async function refreshInternalDirectoryAccess() {
    try {
        const profile = await window.dLegalCloudStore?.getAccessProfile?.();
        if (profile) {
            applyInternalDirectoryAccess({
                canRead: profile.canRead === true,
                canEdit: profile.canEdit === true,
                canAdmin: profile.canAdmin === true,
                permissions: [...(profile.permissions || [])],
                role: String(profile.role || '')
            });
            return;
        }
    } catch (error) {
        console.warn('Không thể kiểm tra quyền truy cập danh bạ.', error);
    }
    updateInternalDirectoryPermissions();
}

function applyInternalDirectoryAccess(nextAccess) {
    const previousAccess = internalDirectoryState.access;
    internalDirectoryState.access = { ...nextAccess };

    if (!nextAccess.canRead) {
        clearInternalDirectorySession();
        updateInternalDirectoryPermissions();
        return;
    }

    updateInternalDirectoryPermissions();
    const couldMutate = previousAccess.role === 'owner' ||
        previousAccess.permissions?.some(permission => permission.startsWith('organization.'));
    const canMutate = nextAccess.role === 'owner' ||
        nextAccess.permissions?.some(permission => permission.startsWith('organization.'));
    const lostEditPermission = couldMutate && !canMutate;
    if (lostEditPermission) {
        closeInternalOrganizationDrawer({ restoreFocus: false, force: true });
        clearInternalOrganizationDrawerData();
    }
    if (internalDirectoryState.activeView === 'directory' && !internalDirectoryState.subscriptionStarted) {
        ensureInternalOrganizationsSubscription();
    }
    if (internalDirectoryState.activeView === 'industrial-zones' && !internalDirectoryState.industrialZonesLoaded) {
        ensureInternalIndustrialZonesLoaded();
    }
}

function stopInternalOrganizationsSubscription() {
    internalDirectoryState.subscriptionGeneration += 1;
    const unsubscribe = internalDirectoryState.unsubscribe;
    internalDirectoryState.unsubscribe = null;
    internalDirectoryState.subscriptionStarted = false;
    if (typeof unsubscribe === 'function') {
        try {
            unsubscribe();
        } catch (error) {
            console.warn('Không thể dừng đồng bộ danh bạ.', error);
        }
    }
}

function clearInternalDirectorySession() {
    stopInternalOrganizationsSubscription();
    internalDirectoryState.organizations = [];
    internalDirectoryState.loading = false;
    internalDirectoryState.error = '';
    internalDirectoryState.hasReceivedSnapshot = false;
    internalDirectoryState.editingOrganizationId = '';
    internalDirectoryState.formContacts = [];
    internalDirectoryState.formAttachments = [];
    internalDirectoryState.formAttachmentFiles = [];
    internalDirectoryState.createSavedCallback = null;
    internalDirectoryState.formMutationToken += 1;
    internalDirectoryState.industrialZones = [];
    internalDirectoryState.industrialZonesLoaded = false;
    internalDirectoryState.industrialZonesLoading = false;
    internalDirectoryState.industrialZonesError = '';
    internalDirectoryState.industrialZoneRequestToken += 1;
    closeInternalOrganizationDrawer({ restoreFocus: false, force: true });
    clearInternalOrganizationDrawerData();
    renderInternalDirectoryFilters();
    renderInternalDirectory();
}

function syncInternalDirectoryAccessState(accessDetail = null) {
    // getAccessProfile là API bất đồng bộ; gọi nó trong hàm đồng bộ này từng
    // tạo thêm các lượt kiểm tra quyền mà không thể dùng kết quả Promise.
    const profile = accessDetail || window.dLegalProjectSync?.getState?.() || window.dLegalAuthUI?.getState?.() || {};
    if (profile && (profile.role || Array.isArray(profile.permissions))) {
        internalDirectoryState.access = {
            canRead: profile.canRead === true,
            canEdit: profile.canEdit === true,
            canAdmin: profile.canAdmin === true,
            permissions: Array.isArray(profile.permissions) ? [...profile.permissions] : [],
            role: String(profile.role || '')
        };
    }
}

function updateInternalDirectoryPermissions() {
    syncInternalDirectoryAccessState();
    const createButton = document.getElementById('internalOrganizationCreateBtn');
    if (createButton) createButton.hidden = !hasInternalDirectoryPermission('organization.create');
    reconcileInternalOrganizationDrawerPermissions();
    if (internalDirectoryState.activeView === 'directory') renderInternalDirectory();
    if (internalDirectoryState.activeView === 'industrial-zones') renderInternalIndustrialZones();
    if (internalDirectoryState.activeView === 'statutory-guide') renderInternalStatutoryGuide();
}

async function ensureInternalOrganizationsSubscription() {
    if (internalDirectoryState.subscriptionStarted) return;
    internalDirectoryState.subscriptionStarted = true;
    internalDirectoryState.loading = true;
    internalDirectoryState.error = '';
    internalDirectoryState.hasReceivedSnapshot = false;
    const generation = ++internalDirectoryState.subscriptionGeneration;
    renderInternalDirectory();

    const subscribe = window.dLegalCloudStore?.subscribeOrganizations;
    if (typeof subscribe !== 'function') {
        internalDirectoryState.loading = false;
        internalDirectoryState.error = 'Dịch vụ danh bạ chưa sẵn sàng. Vui lòng tải lại trang sau khi đồng bộ hoàn tất.';
        internalDirectoryState.subscriptionStarted = false;
        renderInternalDirectory();
        return;
    }

    try {
        const unsubscribe = await subscribe(items => {
            if (generation !== internalDirectoryState.subscriptionGeneration) return;
            internalDirectoryState.organizations = Array.isArray(items)
                ? items.map(normalizeInternalOrganization).filter(item => item.id)
                : [];
            internalDirectoryState.loading = false;
            internalDirectoryState.error = '';
            internalDirectoryState.hasReceivedSnapshot = true;
            renderInternalDirectoryFilters();
            renderInternalDirectory();
            window.dispatchEvent(new CustomEvent('dlegal:organizations-updated', {
                detail: { organizations: getInternalOrganizationSnapshots() }
            }));
        }, error => {
            if (generation !== internalDirectoryState.subscriptionGeneration) return;
            internalDirectoryState.loading = false;
            internalDirectoryState.error = error?.message || 'Không thể đồng bộ danh bạ.';
            renderInternalDirectory();
        });
        if (generation !== internalDirectoryState.subscriptionGeneration) {
            if (typeof unsubscribe === 'function') unsubscribe();
            return;
        }
        if (typeof unsubscribe === 'function') internalDirectoryState.unsubscribe = unsubscribe;
    } catch (error) {
        if (generation !== internalDirectoryState.subscriptionGeneration) return;
        internalDirectoryState.loading = false;
        internalDirectoryState.error = error?.message || 'Không thể kết nối dữ liệu danh bạ.';
        internalDirectoryState.subscriptionStarted = false;
        renderInternalDirectory();
    }
}

function getInternalOrganizationsSyncState() {
    if (internalDirectoryState.error) return 'error';
    if (internalDirectoryState.loading || !internalDirectoryState.hasReceivedSnapshot) return 'loading';
    return 'ready';
}

async function waitForInternalOrganizationsSync(timeoutMs = 3000) {
    const startedAt = Date.now();
    while (getInternalOrganizationsSyncState() === 'loading' && Date.now() - startedAt < timeoutMs) {
        await new Promise(resolve => window.setTimeout(resolve, 60));
    }
    return getInternalOrganizationsSyncState();
}

function replaceInternalSelectOptions(selectId, values, defaultLabel, labelResolver = value => value) {
    const select = document.getElementById(selectId);
    if (!select) return;
    const previousValue = select.value;
    select.innerHTML = `<option value="all">${internalEscapeHtml(defaultLabel)}</option>${values.map(value => (
        `<option value="${internalEscapeHtml(value)}">${internalEscapeHtml(labelResolver(value))}</option>`
    )).join('')}`;
    select.value = values.includes(previousValue) ? previousValue : 'all';
}

function renderInternalDirectoryFilters() {
    const projectsForFilter = new Map();
    getInternalProjects().forEach(project => projectsForFilter.set(project.id, getInternalProjectLabel(project.id)));
    internalDirectoryState.organizations.forEach(organization => {
        organization.projectIds.forEach(projectId => {
            if (!projectsForFilter.has(projectId)) projectsForFilter.set(projectId, projectId);
        });
    });

    const sortedProjectIds = [...projectsForFilter.keys()].sort((a, b) => (
        projectsForFilter.get(a).localeCompare(projectsForFilter.get(b), 'vi')
    ));
    replaceInternalSelectOptions(
        'internalOrganizationProjectFilter',
        sortedProjectIds,
        'Tất cả dự án',
        value => projectsForFilter.get(value)
    );

    const provinces = [...new Set(internalDirectoryState.organizations.map(item => item.province).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'vi'));
    replaceInternalSelectOptions('internalOrganizationProvinceFilter', provinces, 'Tất cả tỉnh/thành');

}

function getFilteredInternalOrganizations() {
    const search = normalizeInternalSearch(document.getElementById('internalOrganizationSearch')?.value);
    const type = document.getElementById('internalOrganizationTypeFilter')?.value || 'all';
    const projectId = document.getElementById('internalOrganizationProjectFilter')?.value || 'all';
    const province = document.getElementById('internalOrganizationProvinceFilter')?.value || 'all';
    const canViewArchived = hasInternalDirectoryPermission('organization.archive');

    const filtered = internalDirectoryState.organizations.filter(organization => {
        if (organization.archived && !canViewArchived) return false;
        if (type !== 'all' && organization.type !== type) return false;
        if (projectId !== 'all' && !organization.projectIds.includes(projectId)) return false;
        if (province !== 'all' && organization.province !== province) return false;
        if (!search) return true;

        const haystack = [
            organization.name,
            organization.province,
            organization.address,
            organization.capabilityProfile,
            organization.notes,
            INTERNAL_ORGANIZATION_TYPES[organization.type],
            ...organization.projectIds.map(getInternalProjectLabel),
            ...organization.attachments.map(file => file.name),
            ...organization.contacts.flatMap(contact => [contact.name, contact.title, contact.phone, contact.email])
        ].map(normalizeInternalSearch).join(' ');
        return haystack.includes(search);
    });

    filtered.sort((left, right) => {
        return right.updatedAtValue - left.updatedAtValue || left.name.localeCompare(right.name, 'vi');
    });
    return filtered;
}

function parseInternalCapabilities(capabilityProfile) {
    if (!capabilityProfile) return { items: ['Chưa cập nhật'], extraCount: 0 };
    const cleaned = capabilityProfile
        .replace(/(?:Mã\s*(?:chứng\s*chỉ\s*(?:năng\s*lực\s*)?)?HĐXD|HĐXD)[:\s]*[A-Za-z0-9_-]+/gi, '')
        .trim();
    if (!cleaned) return { items: ['Chưa cập nhật'], extraCount: 0 };
    const list = cleaned.split(/[-–;,•\n]+/).map(s => s.trim()).filter(Boolean);
    if (!list.length) return { items: ['Chưa cập nhật'], extraCount: 0 };
    if (list.length > 2) {
        return {
            items: list.slice(0, 2),
            extraCount: list.length - 2
        };
    }
    return { items: list, extraCount: 0 };
}

function getInternalOrganizationCertificateCode(organization = {}) {
    const explicitCode = String(organization?.certificateCode || '').trim();
    if (explicitCode) return explicitCode;
    const capabilityProfile = String(organization?.capabilityProfile || '');
    const match = capabilityProfile.match(/(?:Mã\s*(?:chứng\s*chỉ\s*(?:năng\s*lực\s*)?)?HĐXD|HĐXD)[:\s]*([A-Za-z0-9_-]+)/i);
    return String(match?.[1] || '').trim();
}

function formatInternalHdxdCode(organization) {
    const certificateCode = getInternalOrganizationCertificateCode(organization);
    return certificateCode
        ? `Mã HĐXD: ${certificateCode}`
        : 'Mã HĐXD: Chưa cập nhật';
}

function renderInternalOrganizationCard(organization) {
    const effectiveStatus = organization.archived ? 'archived' : organization.status;
    const knownType = Object.prototype.hasOwnProperty.call(INTERNAL_ORGANIZATION_TYPES, organization.type);
    const typeLabel = knownType ? INTERNAL_ORGANIZATION_TYPES[organization.type] : 'Chưa phân loại';
    const typeClass = knownType ? organization.type : 'unclassified';
    const typeIcon = {
        government: 'fa-landmark',
        review_consultant: 'fa-clipboard-check',
        design_consultant: 'fa-compass-drafting',
        geological_survey_consultant: 'fa-mountain-sun',
        environment_irc_erc_consultant: 'fa-leaf',
        pccc_consultant: 'fa-fire-extinguisher'
    }[organization.type] || 'fa-building';
    const hdxdCode = formatInternalHdxdCode(organization);
    const capData = parseInternalCapabilities(organization.capabilityProfile);
    const primaryContact = organization.contacts.find(c => c.isPrimary) || organization.contacts[0] || {};

    return `
        <article class="internal-directory-card ${organization.archived ? 'is-archived' : ''}"
            data-organization-action="open" data-organization-id="${internalEscapeHtml(organization.id)}"
            tabindex="0" role="button" aria-label="Xem chi tiết ${internalEscapeHtml(organization.name)}">
            <div class="internal-directory-card__head">
                <span class="internal-directory-org-icon internal-directory-org-icon--${internalEscapeHtml(typeClass)}" aria-hidden="true">
                    <i class="fa-solid ${typeIcon}"></i>
                </span>
                <div class="internal-directory-card__title-group">
                    <span class="internal-directory-type">${internalEscapeHtml(typeLabel)}</span>
                    <h4 title="${internalEscapeHtml(organization.name || '')}">${internalEscapeHtml(organization.name || 'Tổ chức chưa đặt tên')}</h4>
                </div>
            </div>

            <div class="internal-directory-card__subinfo">
                <span class="internal-directory-card__subinfo-item" title="Tỉnh/thành">
                    <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                    <span>${internalEscapeHtml(organization.province || 'Chưa cập nhật')}</span>
                </span>
                <span class="internal-directory-card__vdivider" aria-hidden="true"></span>
                <span class="internal-directory-card__subinfo-item" title="Mã chứng chỉ HĐXD">
                    <i class="fa-solid fa-award" aria-hidden="true"></i>
                    <span>${internalEscapeHtml(hdxdCode)}</span>
                </span>
                <span class="internal-directory-card__vdivider" aria-hidden="true"></span>
                <span class="internal-directory-card__subinfo-item" title="Dự án liên kết">
                    <i class="fa-solid fa-diagram-project" aria-hidden="true"></i>
                    <span>${organization.projectIds.length} dự án liên kết</span>
                </span>
            </div>

            <div class="internal-directory-card__capability-section">
                <div class="internal-directory-card__section-title">
                    <i class="fa-solid fa-briefcase" aria-hidden="true"></i>
                    <span>NĂNG LỰC</span>
                </div>
                <div class="internal-directory-card__capability-grid">
                    ${capData.items.map(cap => `
                        <div class="internal-directory-card__cap-item" title="${internalEscapeHtml(cap)}">
                            <i class="fa-regular fa-circle-check" aria-hidden="true"></i>
                            <span>${internalEscapeHtml(cap)}</span>
                        </div>
                    `).join('')}
                    ${capData.extraCount > 0 ? `
                        <div class="internal-directory-card__cap-item internal-directory-card__cap-item--more" title="${capData.extraCount} năng lực khác">
                            <span>+ ${capData.extraCount} năng lực khác</span>
                        </div>
                    ` : ''}
                </div>
            </div>

            <div class="internal-directory-card__metrics-row">
                <div class="internal-directory-card__stats">
                    <div class="internal-directory-card__stat-item" title="Hồ sơ đính kèm">
                        <div class="internal-directory-card__stat-top">
                            <i class="fa-regular fa-file-lines" aria-hidden="true"></i>
                            <span class="internal-directory-card__stat-num">${organization.attachments.length}</span>
                        </div>
                        <span class="internal-directory-card__stat-label">HỒ SƠ</span>
                    </div>
                    <div class="internal-directory-card__stat-item" title="Người liên hệ">
                        <div class="internal-directory-card__stat-top">
                            <i class="fa-regular fa-user" aria-hidden="true"></i>
                            <span class="internal-directory-card__stat-num">${organization.contacts.length}</span>
                        </div>
                        <span class="internal-directory-card__stat-label">LIÊN HỆ</span>
                    </div>
                </div>

                <span class="internal-directory-card__vdivider" aria-hidden="true"></span>

                <div class="internal-directory-card__contact-info">
                    <div class="internal-directory-card__contact-col">
                        <div class="internal-directory-card__contact-item" title="Họ và tên">
                            <i class="fa-regular fa-user" aria-hidden="true"></i>
                            <span class="internal-directory-card__contact-name">${internalEscapeHtml(primaryContact.name || 'Chưa cập nhật')}</span>
                        </div>
                        <div class="internal-directory-card__contact-item" title="Số điện thoại">
                            <i class="fa-solid fa-phone" aria-hidden="true"></i>
                            <span>${internalEscapeHtml(primaryContact.phone || '—')}</span>
                        </div>
                    </div>
                    <div class="internal-directory-card__contact-col">
                        <div class="internal-directory-card__contact-item" title="Chức danh">
                            <i class="fa-solid fa-user-tag" aria-hidden="true"></i>
                            <span>${internalEscapeHtml(primaryContact.title || '—')}</span>
                        </div>
                        <div class="internal-directory-card__contact-item" title="Email">
                            <i class="fa-regular fa-envelope" aria-hidden="true"></i>
                            <span>${internalEscapeHtml(primaryContact.email || '—')}</span>
                        </div>
                    </div>
                </div>
            </div>
        </article>
    `;
}

function renderInternalDirectory() {
    const grid = document.getElementById('internalOrganizationGrid');
    const summary = document.getElementById('internalDirectorySummary');
    if (!grid || !summary) return;

    if (internalDirectoryState.loading) {
        summary.textContent = 'Đang tải danh bạ...';
        grid.innerHTML = `
            <div class="internal-directory-empty">
                <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
                <strong>Đang đồng bộ danh bạ</strong>
                <span>Vui lòng chờ trong giây lát.</span>
            </div>`;
        return;
    }

    if (internalDirectoryState.error) {
        summary.textContent = 'Chưa thể tải danh bạ';
        grid.innerHTML = `
            <div class="internal-directory-empty internal-directory-empty--error">
                <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                <strong>Không thể đồng bộ danh bạ</strong>
                <span>${internalEscapeHtml(internalDirectoryState.error)}</span>
                <button type="button" class="internal-directory-btn internal-directory-btn--secondary"
                    onclick="retryInternalOrganizationsSubscription()">Thử lại</button>
            </div>`;
        return;
    }

    const filtered = getFilteredInternalOrganizations();
    const activeCount = internalDirectoryState.organizations.filter(item => !item.archived && item.status === 'active').length;
    summary.textContent = `${filtered.length}/${internalDirectoryState.organizations.length} tổ chức · ${activeCount} đang hoạt động`;

    if (!filtered.length) {
        grid.innerHTML = `
            <div class="internal-directory-empty">
                <i class="fa-regular fa-address-book" aria-hidden="true"></i>
                <strong>${internalDirectoryState.organizations.length ? 'Không có kết quả phù hợp' : 'Danh bạ đang trống'}</strong>
                <span>${internalDirectoryState.organizations.length
                    ? 'Hãy thay đổi từ khóa hoặc bộ lọc.'
                    : internalDirectoryState.access.canEdit
                        ? 'Thêm tổ chức đầu tiên để dùng chung trong các dự án.'
                        : 'Chưa có tổ chức nào được cập nhật.'}</span>
            </div>`;
        return;
    }
    grid.innerHTML = filtered.map(renderInternalOrganizationCard).join('');
}

function resetInternalDirectoryFilters() {
    [
        'internalOrganizationTypeFilter',
        'internalOrganizationProjectFilter',
        'internalOrganizationProvinceFilter'
    ].forEach(id => {
        const element = document.getElementById(id);
        if (element) element.value = 'all';
    });
    const search = document.getElementById('internalOrganizationSearch');
    if (search) search.value = '';
    renderInternalDirectory();
    search?.focus();
}

function retryInternalOrganizationsSubscription() {
    stopInternalOrganizationsSubscription();
    internalDirectoryState.error = '';
    ensureInternalOrganizationsSubscription();
}

function createInternalOrganizationDrawer() {
    if (document.getElementById('internalOrganizationDrawer')) return;
    const drawer = document.createElement('div');
    drawer.id = 'internalOrganizationDrawer';
    drawer.className = 'internal-directory-drawer';
    drawer.dataset.state = 'closed';
    drawer.setAttribute('aria-hidden', 'true');
    drawer.hidden = true;
    drawer.innerHTML = `
        <button type="button" class="internal-directory-drawer__backdrop" data-drawer-close
            aria-label="Đóng thông tin tổ chức"></button>
        <aside class="internal-directory-drawer__panel" role="dialog" aria-modal="true"
            aria-labelledby="internalOrganizationDrawerTitle">
            <header class="internal-directory-drawer__head">
                <div>
                    <span class="internal-directory-eyebrow" id="internalOrganizationDrawerEyebrow">Danh bạ tổ chức</span>
                    <h3 id="internalOrganizationDrawerTitle">Thêm tổ chức</h3>
                </div>
                <button type="button" class="internal-directory-icon-btn" data-drawer-close aria-label="Đóng">
                    <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
            </header>
            <form id="internalOrganizationForm" class="internal-directory-form">
                <input type="hidden" id="internalOrganizationId">
                <input type="hidden" id="internalOrganizationRevision" value="0">
                <div class="internal-directory-form__body">
                    <div class="internal-directory-form-grid">
                        <label class="internal-directory-field internal-directory-field--organization-name">
                            <span>Tên tổ chức <em>*</em></span>
                            <input type="text" id="internalOrganizationName" maxlength="200" required data-org-editable>
                        </label>
                        <label class="internal-directory-field internal-directory-field--organization-type">
                            <span>Loại tổ chức <em>*</em></span>
                            <select id="internalOrganizationType" required data-org-editable>
                                <option value="" selected disabled>Chọn loại tổ chức</option>
                                ${Object.entries(INTERNAL_ORGANIZATION_TYPES).map(([value, label]) => (
                                    `<option value="${internalEscapeHtml(value)}">${internalEscapeHtml(label)}</option>`
                                )).join('')}
                            </select>
                        </label>
                        <label class="internal-directory-field internal-directory-field--organization-address">
                            <span>Địa chỉ</span>
                            <input type="text" id="internalOrganizationAddress" maxlength="300" data-org-editable>
                        </label>
                        <label class="internal-directory-field internal-directory-field--organization-province">
                            <span>Tỉnh/thành</span>
                            <select id="internalOrganizationProvince" data-org-editable>
                                ${getInternalOrganizationProvinceOptions()}
                            </select>
                        </label>
                        <label class="internal-directory-field internal-directory-field--organization-certificate">
                            <span>Mã chứng chỉ năng lực HĐXD</span>
                            <input type="text" id="internalOrganizationCertificateCode" maxlength="100" placeholder="Ví dụ: 00027412" data-org-editable>
                        </label>
                    </div>

                    <section class="internal-directory-form-section">
                        <div class="internal-directory-form-section__head">
                            <div>
                                <h4>Hồ sơ năng lực</h4>
                                <p>Cập nhật tóm tắt năng lực; có thể đính kèm profile.</p>
                            </div>
                        </div>
                        <label class="internal-directory-field internal-directory-field--wide" style="margin-top: 8px;">
                            <span>Phạm vi hoạt động</span>
                            <textarea id="internalOrganizationCapabilityProfile" class="internal-directory-capability-textarea" rows="4" maxlength="6000"
                                placeholder="Thiết kế, thẩm tra thiết kế xây dựng công trình…" data-org-editable></textarea>
                        </label>
                        <div class="internal-directory-attachment-bar">
                            <div class="internal-directory-attachment-counter">
                                <i class="fa-solid fa-paperclip" aria-hidden="true"></i>
                                <span id="internalOrganizationAttachmentCountText">0 tệp đính kèm</span>
                            </div>
                            <label class="internal-directory-btn internal-directory-btn--outline internal-directory-file-picker-btn" data-org-editable>
                                <i class="fa-solid fa-plus" aria-hidden="true"></i> <span>Thêm tài liệu</span>
                                <input type="file" id="internalOrganizationAttachmentInput" multiple
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.zip,.dwg,.dxf" data-org-editable>
                            </label>
                        </div>
                        <div class="internal-directory-attachment-list" id="internalOrganizationAttachments"></div>
                    </section>

                    <section class="internal-directory-form-section internal-directory-form-section--contacts">
                        <div class="internal-directory-form-section__head">
                            <div>
                                <h4>Người liên hệ</h4>
                                <p>Tối đa ${INTERNAL_MAX_CONTACTS} đầu mối.</p>
                            </div>
                            <button type="button" class="internal-directory-btn internal-directory-btn--outline"
                                id="internalContactAddBtn" data-org-editable>
                                <i class="fa-solid fa-plus" aria-hidden="true"></i> Thêm liên hệ
                            </button>
                        </div>
                        <div id="internalOrganizationContacts"></div>
                    </section>

                    <label class="internal-directory-field internal-directory-field--wide">
                        <span>Ghi chú</span>
                        <textarea id="internalOrganizationNotes" rows="3" maxlength="2000" placeholder="Nhập ghi chú (nếu có)…" data-org-editable></textarea>
                    </label>

                    <div class="internal-directory-project-summary internal-directory-project-summary--compact" aria-label="Dự án đã tham gia">
                        <div class="internal-directory-project-summary__head">
                            <strong>Dự án đã tham gia</strong>
                            <span>Tự động cập nhật khi tổ chức được chọn trong hồ sơ, kết quả hoặc văn bản đầu việc.</span>
                        </div>
                        <div class="internal-directory-project-links" id="internalOrganizationProjectLinks"></div>
                    </div>
                    <div class="internal-directory-form-status" id="internalOrganizationFormStatus"
                        role="status" aria-live="polite"></div>
                </div>
                <footer class="internal-directory-drawer__footer">
                    <button type="button" class="internal-directory-btn internal-directory-btn--danger"
                        id="internalOrganizationLifecycleBtn" hidden></button>
                    <span class="internal-directory-drawer__spacer"></span>
                    <button type="button" class="internal-directory-btn" data-drawer-close>Đóng</button>
                    <button type="submit" class="internal-directory-btn internal-directory-btn--primary"
                        id="internalOrganizationSaveBtn">Lưu tổ chức</button>
                </footer>
            </form>
        </aside>
    `;
    document.body.append(drawer);

    drawer.addEventListener('click', event => {
        if (event.target.closest('[data-drawer-close]')) closeInternalOrganizationDrawer();
        const removeButton = event.target.closest('[data-contact-remove]');
        if (removeButton) removeInternalContactRow(Number(removeButton.dataset.contactRemove));
        const attachmentButton = event.target.closest('[data-organization-attachment-open]');
        if (attachmentButton) {
            openInternalOrganizationAttachment(
                attachmentButton.dataset.organizationId,
                attachmentButton.dataset.attachmentId
            );
        }
    });
    drawer.addEventListener('keydown', trapInternalOrganizationDrawerFocus);
    drawer.addEventListener('change', event => {
        if (event.target.closest('#internalOrganizationForm')) internalDirectoryState.formDirty = true;
        if (event.target.matches('#internalOrganizationAttachmentInput')) addInternalOrganizationAttachmentFiles(event.target.files);
    });
    drawer.addEventListener('input', event => {
        if (event.target.closest('#internalOrganizationForm')) internalDirectoryState.formDirty = true;
    });
    document.getElementById('internalOrganizationForm')?.addEventListener('submit', saveInternalOrganization);
    document.getElementById('internalContactAddBtn')?.addEventListener('click', addInternalContactRow);
    document.getElementById('internalOrganizationLifecycleBtn')?.addEventListener('click', toggleInternalOrganizationArchive);
}

function createInternalContactId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `contact-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function renderInternalOrganizationProjectLinks(projectIds = []) {
    const host = document.getElementById('internalOrganizationProjectLinks');
    if (!host) return;
    const links = normalizeInternalStringArray(projectIds).map(getInternalProjectLabel).filter(Boolean);
    host.innerHTML = links.length
        ? links.map(label => `<span><i class="fa-solid fa-diagram-project" aria-hidden="true"></i>${internalEscapeHtml(label)}</span>`).join('')
        : '<span class="internal-directory-muted">Chưa được chọn trong dự án nào.</span>';
}

function formatInternalOrganizationFileSize(bytes) {
    const value = Number(bytes || 0);
    if (!Number.isFinite(value) || value < 1) return '';
    if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
    return `${(value / (1024 * 1024)).toFixed(value >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function renderInternalOrganizationAttachments() {
    const host = document.getElementById('internalOrganizationAttachments');
    const countText = document.getElementById('internalOrganizationAttachmentCountText');
    const savedFiles = internalDirectoryState.formAttachments;
    const pendingFiles = internalDirectoryState.formAttachmentFiles;
    const totalCount = savedFiles.length + pendingFiles.length;
    if (countText) {
        countText.textContent = `${totalCount} tệp đính kèm`;
    }
    if (!host) return;
    if (!savedFiles.length && !pendingFiles.length) {
        host.innerHTML = '';
        return;
    }
    const organizationId = String(document.getElementById('internalOrganizationId')?.value || '');
    host.innerHTML = [
        ...savedFiles.map(file => `
            <div class="internal-directory-attachment">
                <i class="fa-regular fa-file-lines" aria-hidden="true"></i>
                <span>${internalEscapeHtml(file.name)}</span>
                <small>${internalEscapeHtml(formatInternalOrganizationFileSize(file.size))}</small>
                <button type="button" class="internal-directory-btn internal-directory-btn--quiet"
                    data-organization-attachment-open data-organization-id="${internalEscapeHtml(organizationId)}"
                    data-attachment-id="${internalEscapeHtml(file.id)}">
                    <i class="fa-solid fa-download" aria-hidden="true"></i> Tải
                </button>
            </div>
        `),
        ...pendingFiles.map(file => `
            <div class="internal-directory-attachment is-pending">
                <i class="fa-solid fa-upload" aria-hidden="true"></i>
                <span>${internalEscapeHtml(file.name)}</span>
                <small>${internalEscapeHtml(formatInternalOrganizationFileSize(file.size))} · Sẽ tải khi lưu</small>
            </div>
        `)
    ].join('');
}

function addInternalOrganizationAttachmentFiles(fileList) {
    if (!canEditInternalOrganizationForm()) return;
    const files = [...(fileList || [])];
    if (!files.length) return;
    const nextCount = internalDirectoryState.formAttachments.length
        + internalDirectoryState.formAttachmentFiles.length + files.length;
    if (nextCount > INTERNAL_MAX_ORGANIZATION_ATTACHMENTS) {
        setInternalOrganizationFormStatus(
            `Hồ sơ năng lực chỉ được có tối đa ${INTERNAL_MAX_ORGANIZATION_ATTACHMENTS} tệp.`,
            'error'
        );
        return;
    }
    internalDirectoryState.formAttachmentFiles.push(...files);
    internalDirectoryState.formDirty = true;
    const input = document.getElementById('internalOrganizationAttachmentInput');
    if (input) input.value = '';
    renderInternalOrganizationAttachments();
}

async function openInternalOrganizationAttachment(organizationId, attachmentId) {
    const getUrl = window.dLegalCloudStore?.getOrganizationAttachmentUrl;
    if (typeof getUrl !== 'function') {
        setInternalOrganizationFormStatus('Dịch vụ tải tệp chưa sẵn sàng.', 'error');
        return;
    }
    const downloadWindow = window.open('', '_blank');
    if (downloadWindow) downloadWindow.opener = null;
    setInternalOrganizationFormStatus('Đang chuẩn bị tệp đính kèm...');
    try {
        const result = await getUrl({ organizationId, fileId: attachmentId });
        if (downloadWindow) downloadWindow.location.replace(result.url);
        else window.location.assign(result.url);
        setInternalOrganizationFormStatus('');
    } catch (error) {
        downloadWindow?.close?.();
        setInternalOrganizationFormStatus(error?.message || 'Không thể mở tệp đính kèm.', 'error');
    }
}

function createInternalOrganizationId() {
    const suffix = window.crypto?.randomUUID
        ? window.crypto.randomUUID().replace(/-/g, '')
        : `${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
    return `org_${suffix}`;
}

function readInternalContactRows() {
    const rows = [...document.querySelectorAll('#internalOrganizationContacts [data-contact-row]')];
    return rows.map((row, index) => ({
        id: String(row.dataset.contactId || createInternalContactId()),
        name: String(row.querySelector('[data-contact-field="name"]')?.value || '').trim(),
        title: String(row.querySelector('[data-contact-field="title"]')?.value || '').trim(),
        phone: String(row.querySelector('[data-contact-field="phone"]')?.value || '').trim(),
        email: String(row.querySelector('[data-contact-field="email"]')?.value || '').trim().toLowerCase(),
        isPrimary: row.querySelector('[data-contact-field="primary"]')?.checked === true,
        index
    }));
}

function renderInternalContactRows() {
    const host = document.getElementById('internalOrganizationContacts');
    if (!host) return;
    const addButton = document.getElementById('internalContactAddBtn');
    if (addButton) {
        addButton.disabled = !canEditInternalOrganizationForm()
            || internalDirectoryState.formContacts.length >= INTERNAL_MAX_CONTACTS;
    }
    if (!internalDirectoryState.formContacts.length) {
        host.innerHTML = '<div class="internal-directory-contact-empty">Chưa có người liên hệ.</div>';
        return;
    }
    const editable = canEditInternalOrganizationForm();
    host.innerHTML = `
        <div class="internal-directory-contact-table-scroll">
            <table class="internal-directory-contact-table">
                <thead>
                    <tr>
                        <th style="width: 54px; text-align: center;">CHÍNH</th>
                        <th>HỌ TÊN</th>
                        <th>CHỨC VỤ</th>
                        <th>ĐIỆN THOẠI</th>
                        <th>EMAIL</th>
                        ${editable ? '<th style="width: 50px; text-align: center;">THAO TÁC</th>' : ''}
                    </tr>
                </thead>
                <tbody>
                    ${internalDirectoryState.formContacts.map((contact, index) => `
                        <tr data-contact-row data-contact-index="${index}" data-contact-id="${internalEscapeHtml(contact.id)}">
                            <td style="text-align: center; vertical-align: middle;">
                                <label class="internal-directory-primary-contact-radio" title="Đặt làm liên hệ chính">
                                    <input type="radio" name="internalPrimaryContact" data-contact-field="primary"
                                        ${contact.isPrimary ? 'checked' : ''} ${editable ? '' : 'disabled'}>
                                </label>
                            </td>
                            <td>
                                <input type="text" class="internal-directory-table-input" value="${internalEscapeHtml(contact.name)}" maxlength="120"
                                    placeholder="Họ tên" data-contact-field="name" ${editable ? '' : 'disabled'}>
                            </td>
                            <td>
                                <input type="text" class="internal-directory-table-input" value="${internalEscapeHtml(contact.title)}" maxlength="120"
                                    placeholder="Chức vụ" data-contact-field="title" ${editable ? '' : 'disabled'}>
                            </td>
                            <td>
                                <input type="tel" class="internal-directory-table-input" value="${internalEscapeHtml(contact.phone)}" maxlength="40"
                                    placeholder="Điện thoại" data-contact-field="phone" ${editable ? '' : 'disabled'}>
                            </td>
                            <td>
                                <input type="email" class="internal-directory-table-input" value="${internalEscapeHtml(contact.email)}" maxlength="180"
                                    placeholder="Email" data-contact-field="email" ${editable ? '' : 'disabled'}>
                            </td>
                            ${editable ? `<td style="text-align: center; vertical-align: middle;">
                                <button type="button" class="internal-directory-icon-btn internal-directory-icon-btn--danger internal-directory-contact-remove"
                                    data-contact-remove="${index}" aria-label="Xóa">
                                    <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
                                </button>
                            </td>` : ''}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function addInternalContactRow() {
    if (!canEditInternalOrganizationForm()) return;
    internalDirectoryState.formContacts = readInternalContactRows().map(({ index, ...contact }) => contact);
    if (internalDirectoryState.formContacts.length >= INTERNAL_MAX_CONTACTS) {
        setInternalOrganizationFormStatus(`Chỉ được thêm tối đa ${INTERNAL_MAX_CONTACTS} người liên hệ.`, 'error');
        renderInternalContactRows();
        return;
    }
    internalDirectoryState.formContacts.push({
        id: createInternalContactId(), name: '', title: '', phone: '', email: '',
        isPrimary: internalDirectoryState.formContacts.length === 0
    });
    internalDirectoryState.formDirty = true;
    renderInternalContactRows();
    document.querySelector('#internalOrganizationContacts [data-contact-row]:last-child [data-contact-field="name"]')?.focus();
}

function removeInternalContactRow(index) {
    if (!canEditInternalOrganizationForm()) return;
    internalDirectoryState.formContacts = readInternalContactRows().map(({ index: ignored, ...contact }) => contact);
    internalDirectoryState.formContacts.splice(index, 1);
    internalDirectoryState.formDirty = true;
    if (internalDirectoryState.formContacts.length && !internalDirectoryState.formContacts.some(contact => contact.isPrimary)) {
        internalDirectoryState.formContacts[0].isPrimary = true;
    }
    renderInternalContactRows();
}

function setInternalOrganizationFormValue(id, value) {
    const field = document.getElementById(id);
    if (field) field.value = value ?? '';
}

function hasInternalDirectoryPermission(permission) {
    syncInternalDirectoryAccessState();
    if (typeof window.dLegalCloudStore?.hasPermission === 'function') {
        return window.dLegalCloudStore.hasPermission(permission);
    }
    return internalDirectoryState.access.role === 'owner' ||
        internalDirectoryState.access.permissions?.includes(permission);
}

function canEditInternalOrganizationForm() {
    if (internalDirectoryState.formBusy) return false;
    const organization = internalDirectoryState.organizations.find(
        item => item.id === internalDirectoryState.editingOrganizationId
    );
    const hasPermission = organization
        ? hasInternalDirectoryPermission('organization.update')
        : hasInternalDirectoryPermission('organization.create');
    if (!hasPermission) return false;
    return !organization?.archived;
}

function reconcileInternalOrganizationDrawerPermissions() {
    const drawer = document.getElementById('internalOrganizationDrawer');
    if (!drawer) return;
    const organization = internalDirectoryState.organizations.find(
        item => item.id === internalDirectoryState.editingOrganizationId
    );
    const editable = canEditInternalOrganizationForm();

    drawer.querySelectorAll('[data-org-editable], [data-contact-field], [data-contact-remove]').forEach(field => {
        field.disabled = !editable;
    });
    const saveButton = document.getElementById('internalOrganizationSaveBtn');
    const addContactButton = document.getElementById('internalContactAddBtn');
    configureInternalOrganizationLifecycleButton(organization);
    if (saveButton) {
        saveButton.hidden = !editable && !internalDirectoryState.formBusy;
        saveButton.disabled = internalDirectoryState.formBusy;
    }
    if (addContactButton) {
        addContactButton.hidden = !editable && !internalDirectoryState.formBusy;
        addContactButton.disabled = internalDirectoryState.formBusy;
    }
    drawer.querySelectorAll('[data-drawer-close]').forEach(button => {
        button.disabled = internalDirectoryState.formBusy;
    });
}

function configureInternalOrganizationLifecycleButton(organization) {
    const button = document.getElementById('internalOrganizationLifecycleBtn');
    if (!button) return;
    const canArchive = hasInternalDirectoryPermission('organization.archive');
    button.hidden = !organization?.id || !canArchive;
    if (button.hidden) return;
    button.disabled = internalDirectoryState.formBusy;
    button.classList.toggle('internal-directory-btn--secondary', organization.archived);
    button.classList.toggle('internal-directory-btn--danger', !organization.archived);
    button.innerHTML = organization.archived
        ? `<i class="fa-solid fa-rotate-left" aria-hidden="true"></i> ${internalEscapeHtml(getInternalLifecycleText('Khôi phục'))}`
        : `<i class="fa-solid fa-box-archive" aria-hidden="true"></i> ${internalEscapeHtml(getInternalLifecycleText('Lưu trữ'))}`;
}

async function toggleInternalOrganizationArchive() {
    if (internalDirectoryState.formBusy
        || !hasInternalDirectoryPermission('organization.archive')) return;
    const organization = internalDirectoryState.organizations.find(
        item => item.id === internalDirectoryState.editingOrganizationId
    );
    if (!organization) return;
    const nextArchived = !organization.archived;
    if (nextArchived && !window.confirm(
        getInternalLifecycleText('Lưu trữ tổ chức này? Hồ sơ, tệp, dự án liên quan và lịch sử vẫn được giữ nguyên.')
    )) return;
    if (typeof window.dLegalCloudStore?.archiveOrganization !== 'function') {
        setInternalOrganizationFormStatus(getInternalLifecycleText('Dịch vụ lưu trữ tổ chức chưa sẵn sàng.'), 'error');
        return;
    }

    const operationGeneration = internalDirectoryState.drawerGeneration;
    const operationOrganizationId = organization.id;
    const operationToken = ++internalDirectoryState.formMutationToken;
    setInternalOrganizationFormBusy(true);
    setInternalOrganizationFormStatus(getInternalLifecycleText(
        nextArchived ? 'Đang lưu trữ tổ chức...' : 'Đang khôi phục tổ chức...'
    ));
    try {
        const saved = await window.dLegalCloudStore.archiveOrganization({
            id: organization.id,
            expectedRevision: organization.revision,
            archived: nextArchived,
            reason: nextArchived ? 'Lưu trữ từ Dữ liệu nội bộ.' : 'Khôi phục từ Dữ liệu nội bộ.'
        });
        if (internalDirectoryState.drawerGeneration !== operationGeneration
            || internalDirectoryState.editingOrganizationId !== operationOrganizationId) return;
        const normalized = normalizeInternalOrganization(saved?.organization || saved);
        const index = internalDirectoryState.organizations.findIndex(item => item.id === organization.id);
        if (index >= 0) internalDirectoryState.organizations.splice(index, 1, normalized);
        renderInternalDirectory();
        setInternalOrganizationFormStatus(
            getInternalLifecycleText(
                nextArchived ? 'Đã lưu trữ tổ chức. Dữ liệu liên quan vẫn được giữ nguyên.' : 'Đã khôi phục tổ chức.'
            ),
            'success'
        );
        internalDirectoryState.formDirty = false;
        window.setTimeout(() => {
            if (internalDirectoryState.drawerGeneration === operationGeneration
                && internalDirectoryState.editingOrganizationId === operationOrganizationId
                && !internalDirectoryState.formDirty
                && !internalDirectoryState.formBusy) {
                closeInternalOrganizationDrawer();
            }
        }, 350);
    } catch (error) {
        if (internalDirectoryState.drawerGeneration !== operationGeneration
            || internalDirectoryState.editingOrganizationId !== operationOrganizationId) return;
        const conflict = ['aborted', 'failed-precondition', 'conflict'].includes(String(error?.code || '').toLowerCase());
        setInternalOrganizationFormStatus(
            conflict
                ? getInternalLifecycleText('Dữ liệu vừa được người khác cập nhật. Hãy đóng biểu mẫu, mở lại và thử lại.')
                : error?.message || getInternalLifecycleText('Không thể cập nhật trạng thái tổ chức.'),
            'error'
        );
    } finally {
        if (internalDirectoryState.formMutationToken === operationToken
            && internalDirectoryState.drawerGeneration === operationGeneration
            && internalDirectoryState.editingOrganizationId === operationOrganizationId) {
            setInternalOrganizationFormBusy(false);
        }
    }
}

function setInternalOrganizationFormBusy(isBusy) {
    internalDirectoryState.formBusy = Boolean(isBusy);
    const form = document.getElementById('internalOrganizationForm');
    if (form) {
        if (internalDirectoryState.formBusy) form.setAttribute('aria-busy', 'true');
        else form.removeAttribute('aria-busy');
    }
    reconcileInternalOrganizationDrawerPermissions();
}

function setProjectWorkItemDialogSuspended(suspended) {
    const projectDrawer = document.getElementById('projectWorkItemDrawer');
    if (!projectDrawer) return;
    const projectDialog = projectDrawer.querySelector('.pwi-drawer');
    if (suspended) {
        if (projectDrawer.hidden) return;
        projectDrawer.dataset.internalDirectorySuspended = 'true';
        projectDrawer.setAttribute('aria-hidden', 'true');
        projectDrawer.setAttribute('inert', '');
        projectDialog?.setAttribute('aria-hidden', 'true');
        projectDialog?.setAttribute('aria-modal', 'false');
        return;
    }
    if (projectDrawer.dataset.internalDirectorySuspended !== 'true') return;
    delete projectDrawer.dataset.internalDirectorySuspended;
    if (projectDrawer.hidden) {
        projectDrawer.setAttribute('aria-hidden', 'true');
        projectDialog?.setAttribute('aria-hidden', 'true');
        projectDialog?.setAttribute('aria-modal', 'false');
        return;
    }
    projectDrawer.removeAttribute('inert');
    projectDrawer.setAttribute('aria-hidden', 'false');
    projectDialog?.removeAttribute('aria-hidden');
    projectDialog?.setAttribute('aria-modal', 'true');
}

function openInternalOrganizationDrawer(organizationId = '') {
    createInternalDataShell();
    if (internalDirectoryState.formBusy) return false;
    const organization = internalDirectoryState.organizations.find(item => item.id === String(organizationId));
    if (!organization && !hasInternalDirectoryPermission('organization.create')) return false;

    const drawer = document.getElementById('internalOrganizationDrawer');
    if (!drawer) return false;
    internalDirectoryState.editingOrganizationId = organization?.id || '';
    internalDirectoryState.createSavedCallback = null;
    internalDirectoryState.drawerGeneration += 1;
    internalDirectoryState.restoreFocusTo = document.activeElement;
    internalDirectoryState.formContacts = organization?.contacts?.map(contact => ({ ...contact })) || [];
    internalDirectoryState.formAttachments = organization?.attachments?.map(file => ({ ...file })) || [];
    internalDirectoryState.formAttachmentFiles = [];
    if (!organization && !internalDirectoryState.formContacts.length) {
        internalDirectoryState.formContacts.push({
            id: createInternalContactId(), name: '', title: '', phone: '', email: '', isPrimary: true
        });
    }

    document.getElementById('internalOrganizationDrawerTitle').textContent = organization
        ? organization.name
        : 'Thêm tổ chức';
    document.getElementById('internalOrganizationDrawerEyebrow').textContent = organization
        ? `${INTERNAL_ORGANIZATION_TYPES[organization.type]} · Revision ${organization.revision}`
        : 'Danh bạ dùng chung toàn hệ thống';
    setInternalOrganizationFormValue('internalOrganizationId', organization?.id || '');
    setInternalOrganizationFormValue('internalOrganizationRevision', organization?.revision || 0);
    setInternalOrganizationFormValue('internalOrganizationName', organization?.name || '');
    setInternalOrganizationFormValue('internalOrganizationType', organization?.type || '');
    setInternalOrganizationProvinceOptions(organization?.province || '');
    setInternalOrganizationFormValue('internalOrganizationProvince', organization?.province || '');
    setInternalOrganizationFormValue('internalOrganizationAddress', organization?.address || '');
    setInternalOrganizationFormValue('internalOrganizationCertificateCode', organization?.certificateCode || '');
    setInternalOrganizationFormValue('internalOrganizationCapabilityProfile', organization?.capabilityProfile || '');
    setInternalOrganizationFormValue('internalOrganizationNotes', organization?.notes || '');
    renderInternalOrganizationProjectLinks(organization?.projectIds || []);
    renderInternalOrganizationAttachments();
    renderInternalContactRows();

    reconcileInternalOrganizationDrawerPermissions();
    setInternalOrganizationFormStatus('');
    drawer.hidden = false;
    drawer.dataset.state = 'open';
    drawer.dataset.mode = organization ? (organization.archived ? 'archived-view' : 'edit') : 'create';
    drawer.setAttribute('aria-hidden', 'false');
    setProjectWorkItemDialogSuspended(true);
    document.body.classList.add('internal-directory-drawer-open');
    internalDirectoryState.formDirty = false;
    requestAnimationFrame(() => {
        const nameField = document.getElementById('internalOrganizationName');
        if (nameField && !nameField.disabled) nameField.focus();
        else drawer.querySelector('[data-drawer-close]')?.focus();
    });
    return true;
}

function openInternalOrganizationCreate(prefill = {}) {
    createInternalDataShell();
    if (!hasInternalDirectoryPermission('organization.create')) return false;
    const normalizedPrefill = prefill && typeof prefill === 'object' ? prefill : {};
    if (!openInternalOrganizationDrawer()) return false;
    internalDirectoryState.createSavedCallback = typeof normalizedPrefill.onSaved === 'function'
        ? normalizedPrefill.onSaved
        : null;
    setInternalOrganizationFormValue('internalOrganizationName', normalizedPrefill.name || normalizedPrefill.organizationName || '');
    setInternalOrganizationFormValue(
        'internalOrganizationType',
        Object.prototype.hasOwnProperty.call(INTERNAL_ORGANIZATION_TYPES, normalizedPrefill.type) ? normalizedPrefill.type : ''
    );
    setInternalOrganizationProvinceOptions(normalizedPrefill.province || '');
    setInternalOrganizationFormValue('internalOrganizationProvince', normalizedPrefill.province || '');
    setInternalOrganizationFormValue('internalOrganizationAddress', normalizedPrefill.address || '');
    setInternalOrganizationFormValue('internalOrganizationCertificateCode', normalizedPrefill.certificateCode || '');
    return true;
}

function closeInternalOrganizationDrawer(options = {}) {
    const drawer = document.getElementById('internalOrganizationDrawer');
    if (!drawer || drawer.hidden) return;
    if (options.force !== true && internalDirectoryState.formBusy) return false;
    if (options.force !== true && internalDirectoryState.formDirty
        && !window.confirm('Bạn có thay đổi chưa lưu. Đóng biểu mẫu và bỏ các thay đổi này?')) return false;
    const focusTarget = options.restoreFocus === false
        ? document.querySelector('[data-main-tab="internal"].active')
        : internalDirectoryState.restoreFocusTo;
    drawer.hidden = true;
    drawer.dataset.state = 'closed';
    drawer.dataset.mode = '';
    drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('internal-directory-drawer-open');
    setProjectWorkItemDialogSuspended(false);
    focusTarget?.focus?.();
    internalDirectoryState.restoreFocusTo = null;
    internalDirectoryState.formDirty = false;
    internalDirectoryState.formBusy = false;
    internalDirectoryState.formAttachments = [];
    internalDirectoryState.formAttachmentFiles = [];
    internalDirectoryState.createSavedCallback = null;
    internalDirectoryState.drawerGeneration += 1;
    internalDirectoryState.formMutationToken += 1;
    return true;
}

function clearInternalOrganizationDrawerData() {
    internalDirectoryState.formDirty = false;
    internalDirectoryState.formBusy = false;
    internalDirectoryState.formMutationToken += 1;
    document.getElementById('internalOrganizationForm')?.reset();
    const projectsHost = document.getElementById('internalOrganizationProjectLinks');
    const contactsHost = document.getElementById('internalOrganizationContacts');
    const attachmentsHost = document.getElementById('internalOrganizationAttachments');
    if (projectsHost) projectsHost.innerHTML = '';
    if (contactsHost) contactsHost.innerHTML = '';
    if (attachmentsHost) attachmentsHost.innerHTML = '';

    const contactCount = document.getElementById('internalContactCount');
    if (contactCount) {
        contactCount.textContent = `0/${INTERNAL_MAX_CONTACTS}`;
        contactCount.classList.remove('is-limit');
    }
    setInternalOrganizationFormStatus('');
}

function trapInternalOrganizationDrawerFocus(event) {
    if (event.key === 'Escape') {
        event.preventDefault();
        closeInternalOrganizationDrawer();
        return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...event.currentTarget.querySelectorAll(
        'button:not([hidden]):not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
    )].filter(element => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

function setInternalOrganizationFormStatus(message, tone = '') {
    const status = document.getElementById('internalOrganizationFormStatus');
    if (!status) return;
    status.textContent = message;
    status.className = `internal-directory-form-status${tone ? ` is-${tone}` : ''}`;
}

function collectInternalOrganizationInput() {
    const contacts = readInternalContactRows()
        .map(({ index, ...contact }) => contact)
        .filter(contact => contact.name || contact.title || contact.phone || contact.email);
    if (contacts.length && !contacts.some(contact => contact.isPrimary)) contacts[0].isPrimary = true;
    return {
        id: String(document.getElementById('internalOrganizationId')?.value || ''),
        expectedRevision: Number(document.getElementById('internalOrganizationRevision')?.value || 0),
        name: String(document.getElementById('internalOrganizationName')?.value || '').trim(),
        type: String(document.getElementById('internalOrganizationType')?.value || ''),
        province: String(document.getElementById('internalOrganizationProvince')?.value || '').trim(),
        address: String(document.getElementById('internalOrganizationAddress')?.value || '').trim(),
        certificateCode: String(document.getElementById('internalOrganizationCertificateCode')?.value || '').trim(),
        capabilityProfile: String(document.getElementById('internalOrganizationCapabilityProfile')?.value || '').trim(),
        attachments: internalDirectoryState.formAttachments.map(file => ({ ...file })),
        contacts,
        notes: String(document.getElementById('internalOrganizationNotes')?.value || '').trim()
    };
}

async function uploadPendingInternalOrganizationAttachments(payload) {
    if (!internalDirectoryState.formAttachmentFiles.length) return;
    const upload = window.dLegalCloudStore?.uploadOrganizationAttachment;
    if (typeof upload !== 'function') throw new Error('Dịch vụ tải hồ sơ năng lực chưa sẵn sàng.');
    if (!payload.id) {
        payload.id = createInternalOrganizationId();
        setInternalOrganizationFormValue('internalOrganizationId', payload.id);
    }
    while (internalDirectoryState.formAttachmentFiles.length) {
        const file = internalDirectoryState.formAttachmentFiles[0];
        setInternalOrganizationFormStatus(`Đang tải hồ sơ năng lực: ${file.name}`);
        const descriptor = await upload({ organizationId: payload.id, file });
        internalDirectoryState.formAttachmentFiles.shift();
        internalDirectoryState.formAttachments.push(descriptor);
        payload.attachments = internalDirectoryState.formAttachments.map(item => ({ ...item }));
        renderInternalOrganizationAttachments();
    }
}

async function saveInternalOrganization(event) {
    event.preventDefault();
    if (internalDirectoryState.formBusy || !canEditInternalOrganizationForm()) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const save = window.dLegalCloudStore?.saveOrganization;
    if (typeof save !== 'function') {
        setInternalOrganizationFormStatus('Dịch vụ lưu danh bạ chưa sẵn sàng.', 'error');
        return;
    }

    const rawContacts = readInternalContactRows();
    document.querySelectorAll('#internalOrganizationContacts [data-contact-field="name"][aria-invalid="true"]')
        .forEach(input => input.removeAttribute('aria-invalid'));
    if (rawContacts.length > INTERNAL_MAX_CONTACTS) {
        setInternalOrganizationFormStatus(`Chỉ được lưu tối đa ${INTERNAL_MAX_CONTACTS} người liên hệ.`, 'error');
        return;
    }
    const invalidContact = rawContacts.find(contact => (
        !contact.name && (contact.title || contact.phone || contact.email)
    ));
    if (invalidContact) {
        setInternalOrganizationFormStatus('Mỗi người liên hệ có thông tin phải có họ tên.', 'error');
        const invalidNameInput = document.querySelector(
            `#internalOrganizationContacts [data-contact-index="${invalidContact.index}"] [data-contact-field="name"]`
        );
        invalidNameInput?.setAttribute('aria-invalid', 'true');
        invalidNameInput?.focus();
        return;
    }
    const payload = collectInternalOrganizationInput();
    if (payload.attachments.length + internalDirectoryState.formAttachmentFiles.length > INTERNAL_MAX_ORGANIZATION_ATTACHMENTS) {
        setInternalOrganizationFormStatus(
            `Hồ sơ năng lực chỉ được có tối đa ${INTERNAL_MAX_ORGANIZATION_ATTACHMENTS} tệp.`,
            'error'
        );
        return;
    }
    const operationGeneration = internalDirectoryState.drawerGeneration;
    const operationOrganizationId = internalDirectoryState.editingOrganizationId;
    const operationToken = ++internalDirectoryState.formMutationToken;
    setInternalOrganizationFormBusy(true);
    setInternalOrganizationFormStatus('Đang lưu thay đổi...');
    try {
        await uploadPendingInternalOrganizationAttachments(payload);
        const savedOrganization = await save(payload);
        if (internalDirectoryState.drawerGeneration !== operationGeneration
            || internalDirectoryState.editingOrganizationId !== operationOrganizationId) return;
        const createSavedCallback = operationOrganizationId
            ? null
            : internalDirectoryState.createSavedCallback;
        internalDirectoryState.createSavedCallback = null;
        if (typeof createSavedCallback === 'function') {
            try {
                createSavedCallback(savedOrganization);
            } catch (callbackError) {
                console.warn('Không thể chọn tổ chức vừa tạo trong biểu mẫu đầu việc.', callbackError);
            }
        }
        setInternalOrganizationFormStatus('Đã lưu tổ chức thành công.', 'success');
        internalDirectoryState.formDirty = false;
        window.setTimeout(() => {
            if (internalDirectoryState.drawerGeneration === operationGeneration
                && internalDirectoryState.editingOrganizationId === operationOrganizationId
                && !internalDirectoryState.formDirty
                && !internalDirectoryState.formBusy) {
                closeInternalOrganizationDrawer();
            }
        }, 350);
    } catch (error) {
        if (internalDirectoryState.drawerGeneration !== operationGeneration
            || internalDirectoryState.editingOrganizationId !== operationOrganizationId) return;
        const conflict = ['aborted', 'failed-precondition', 'conflict'].includes(String(error?.code || '').toLowerCase());
        setInternalOrganizationFormStatus(
            conflict
                ? 'Dữ liệu vừa được người khác cập nhật. Hãy đóng biểu mẫu, mở lại và thử lại.'
                : error?.message || 'Không thể lưu tổ chức.',
            'error'
        );
    } finally {
        if (internalDirectoryState.formMutationToken === operationToken
            && internalDirectoryState.drawerGeneration === operationGeneration
            && internalDirectoryState.editingOrganizationId === operationOrganizationId) {
            setInternalOrganizationFormBusy(false);
        }
    }
}

function renderInternalData() {
    const tab = createInternalDataShell();
    if (!tab) {
        renderInternalTemplates();
        return;
    }
    if (internalDirectoryState.activeView === 'directory') {
        renderInternalDirectoryFilters();
        renderInternalDirectory();
    } else if (internalDirectoryState.activeView === 'industrial-zones') {
        renderInternalIndustrialZones();
    } else if (internalDirectoryState.activeView === 'statutory-guide') {
        renderInternalStatutoryGuide();
    } else {
        renderInternalTemplates();
    }
}

function initInternalDataTabs() {
    createInternalDataShell();
    renderInternalData();
}

function getInternalOrganizationSnapshots(options = {}) {
    const includeArchived = options.includeArchived === true;
    return internalDirectoryState.organizations
        .filter(organization => includeArchived || !organization.archived)
        .map(organization => ({
            id: organization.id,
            name: organization.name,
            type: organization.type,
            status: organization.archived ? 'archived' : organization.status,
            province: organization.province,
            address: organization.address,
            certificateCode: organization.certificateCode,
            projectIds: [...organization.projectIds],
            capabilityProfile: organization.capabilityProfile,
            attachments: organization.attachments.map(file => ({ ...file })),
            contacts: organization.contacts.map(contact => ({ ...contact })),
            notes: organization.notes,
            revision: organization.revision
        }));
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        INTERNAL_TEMPLATE_FILES,
        INTERNAL_TEMPLATE_STAGE_ORDER,
        getInternalTemplateSourceLabel,
        groupInternalTemplatesByStage,
        getInternalStatutoryGuideLocale,
        getInternalStatutoryGuideResourceGroup,
        isManagedInternalStatutoryGuideResource,
        getManagedInternalStatutoryGuideResource,
        getInternalStatutoryGuide,
        getInternalStatutoryGuideEmbedUrl,
        getInternalStatutoryDocumentEmbedUrl,
        getInternalStatutorySignatureDocumentUrl,
        getInternalStatutorySignSelection,
        setInternalStatutorySignSelection
    };
} else if (typeof window !== 'undefined') {
    window.addEventListener('dlegal:shared-resources-updated', event => {
        const scope = event?.detail?.scope;
        if (scope && scope !== 'internal') return;
        renderInternalData();
    });

    window.addEventListener('dlegal:project-access', event => {
        syncInternalDirectoryAccessState(event?.detail);
        updateInternalDirectoryPermissions();
    });

    window.dLegalOrganizationDirectory = Object.freeze({
        ensureLoaded: async () => {
            createInternalDataShell();
            await ensureInternalOrganizationsSubscription();
            await waitForInternalOrganizationsSync();
            return getInternalOrganizationSnapshots();
        },
        getSyncState: getInternalOrganizationsSyncState,
        getOrganizations: getInternalOrganizationSnapshots,
        openCreate: openInternalOrganizationCreate,
        isDrawerOpen: () => document.getElementById('internalOrganizationDrawer')?.dataset.state === 'open',
        destroy: () => {
            internalDirectoryState.access = {
                canRead: false, canEdit: false, canAdmin: false, permissions: [], role: ''
            };
            clearInternalDirectorySession();
        }
    });

    window.addEventListener('beforeunload', event => {
        if (!internalDirectoryState.formDirty) return;
        event.preventDefault();
        event.returnValue = '';
    });

    let internalTemplateSearchTimer = null;
    function handleInternalSearchInput(event) {
        if (event && event.isComposing) return;
        clearTimeout(internalTemplateSearchTimer);
        internalTemplateSearchTimer = setTimeout(() => {
            renderInternalData();
        }, 150);
    }

    const internalSearchEl = document.getElementById('internalSearchInput');
    if (internalSearchEl) {
        internalSearchEl.addEventListener('compositionend', () => {
            clearTimeout(internalTemplateSearchTimer);
            renderInternalData();
        });
    }

    window.initInternalDataTabs = initInternalDataTabs;
    window.renderInternalData = renderInternalData;
    window.handleInternalSearchInput = handleInternalSearchInput;
    window.renderInternalDirectory = renderInternalDirectory;
    window.switchInternalDataView = switchInternalDataView;
    window.openInternalOrganizationDrawer = openInternalOrganizationDrawer;
    window.closeInternalOrganizationDrawer = closeInternalOrganizationDrawer;
    window.retryInternalOrganizationsSubscription = retryInternalOrganizationsSubscription;
}
