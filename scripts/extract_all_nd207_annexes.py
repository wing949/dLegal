import docx
import copy
import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

src_path = r'Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/207_2026_ND-CP_701883.docx'
src_doc = docx.Document(src_path)

out_dir = r'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/ND_207_2026_Chat_luong_thi_cong_bao_tri'
os.makedirs(out_dir, exist_ok=True)

body_elements = list(src_doc.element.body)

annex_list = [
    {
        "filename": "ND_207_2026_PLI_Phan_loai_cong_trinh_theo_cong_nang_su_dung.docx",
        "title": "Phụ lục I: Phân loại công trình theo công năng sử dụng",
        "start": 765,
        "end": 868
    },
    {
        "filename": "ND_207_2026_PLIIa_Nhat_ky_thi_cong_xay_dung_cong_trinh.docx",
        "title": "Phụ lục IIa: Nhật ký thi công xây dựng công trình",
        "start": 870,
        "end": 881
    },
    {
        "filename": "ND_207_2026_PLIIb_Ban_ve_hoan_cong_va_Mau_dau_hoan_cong.docx",
        "title": "Phụ lục IIb: Bản vẽ hoàn công và Mẫu dấu hoàn công (Mẫu số 1, Mẫu số 2)",
        "start": 881,
        "end": 897
    },
    {
        "filename": "ND_207_2026_PLIII_Bien_phap_bao_dam_an_toan_thi_cong_xay_dung.docx",
        "title": "Phụ lục III: Biện pháp bảo đảm an toàn trong thi công xây dựng công trình",
        "start": 897,
        "end": 931
    },
    {
        "filename": "ND_207_2026_PLIVa_Bao_cao_dinh_ky_cong_tac_giam_sat_thi_cong.docx",
        "title": "Phụ lục IVa: Báo cáo định kỳ về công tác giám sát thi công xây dựng công trình",
        "start": 931,
        "end": 962
    },
    {
        "filename": "ND_207_2026_PLIVb_Bao_cao_hoan_thanh_cong_tac_giam_sat_thi_cong.docx",
        "title": "Phụ lục IVb: Báo cáo hoàn thành công tác giám sát thi công xây dựng gói thầu/công trình",
        "start": 962,
        "end": 991
    },
    {
        "filename": "ND_207_2026_PLV_Thong_bao_khoi_cong_xay_dung_cong_trinh.docx",
        "title": "Phụ lục V: Thông báo khởi công xây dựng hạng mục công trình, công trình xây dựng",
        "start": 991,
        "end": 1016
    },
    {
        "filename": "ND_207_2026_PLVI_Bao_cao_hoan_thanh_thi_cong_xay_dung_cong_trinh.docx",
        "title": "Phụ lục VI: Báo cáo hoàn thành thi công xây dựng hạng mục công trình, công trình xây dựng",
        "start": 1016,
        "end": 1045
    },
    {
        "filename": "ND_207_2026_PLVII_Danh_muc_ho_so_hoan_thanh_cong_trinh.docx",
        "title": "Phụ lục VII: Danh mục hồ sơ hoàn thành công trình",
        "start": 1045,
        "end": 1090
    },
    {
        "filename": "ND_207_2026_PLVIII_Thong_bao_kq_kiem_tra_nghiem_thu_hoan_thanh.docx",
        "title": "Phụ lục VIII: Thông báo kết quả kiểm tra công tác nghiệm thu hoàn thành hạng mục công trình, công trình xây dựng",
        "start": 1090,
        "end": 1124
    },
    {
        "filename": "ND_207_2026_PLIX_Danh_muc_cong_trinh_quy_mo_lon_ky_thuat_phuc_tap.docx",
        "title": "Phụ lục IX: Danh mục công trình quy mô lớn, kỹ thuật phức tạp",
        "start": 1124,
        "end": 1128
    },
    {
        "filename": "ND_207_2026_PLX_Danh_muc_ho_so_phuc_vu_quan_ly_su_dung_cong_trinh.docx",
        "title": "Phụ lục X: Danh mục hồ sơ phục vụ quản lý, sử dụng công trình xây dựng",
        "start": 1128,
        "end": 1147
    },
    {
        "filename": "ND_207_2026_PLXIa_Bao_cao_keo_dai_thoi_han_su_dung_cong_trinh.docx",
        "title": "Phụ lục XIa: Báo cáo về việc kéo dài thời hạn sử dụng của công trình",
        "start": 1147,
        "end": 1174
    },
    {
        "filename": "ND_207_2026_PLXIb_Thong_bao_y_kien_keo_dai_thoi_han_su_dung_cong_trinh.docx",
        "title": "Phụ lục XIb: Thông báo ý kiến về việc kéo dài thời hạn sử dụng của công trình",
        "start": 1174,
        "end": len(body_elements)
    }
]

print(f"=== TIẾN HÀNH TÁCH {len(annex_list)} BIỂU MẪU / PHỤ LỤC NGHỊ ĐỊNH 207/2026/NĐ-CP ===")

for idx, item in enumerate(annex_list, start=1):
    out_path = os.path.join(out_dir, item["filename"])
    
    # Create target document keeping master styles
    target_doc = docx.Document(src_path)
    for child in list(target_doc.element.body):
        tag = child.tag.split('}')[-1]
        if tag != 'sectPr':
            target_doc.element.body.remove(child)
            
    sectPr = target_doc.element.body.find(docx.oxml.ns.qn('w:sectPr'))
    for elem_idx in range(item["start"], item["end"]):
        elem = body_elements[elem_idx]
        tag = elem.tag.split('}')[-1]
        if tag != 'sectPr':
            cloned = copy.deepcopy(elem)
            if sectPr is not None:
                sectPr.addprevious(cloned)
            else:
                target_doc.element.body.append(cloned)
                
    target_doc.save(out_path)
    file_size_kb = os.path.getsize(out_path) / 1024
    print(f"[{idx:02d}/{len(annex_list):02d}] Đã xuất: {item['filename']} ({file_size_kb:.1f} KB) - {item['title']}")

print("\n=== HOÀN TẤT TRÍCH XUẤT 100% PHỤ LỤC VÀ BIỂU MẪU NĐ 207/2026/NĐ-CP ===")
