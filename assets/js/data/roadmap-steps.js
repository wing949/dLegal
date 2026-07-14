const STEPS_DATA = [
  {
    "id": 1,
    "title": "Chuẩn bị đầu tư",
    "items": [
      {
        "text": "Khảo sát địa điểm, hạ tầng & pháp lý khu đất",
        "law_basis": "",
        "context": "both",
        "children": []
      },
      {
        "text": "Thủ tục đầu tư/doanh nghiệp:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "IRC (chấp thuận đầu tư): BQL KCN/KKT cấp (trong khu) hoặc Sở KH&ĐT cấp (ngoài khu)",
            "law_basis": "",
            "context": "kcn",
            "children": []
          },
          {
            "text": "ERC: Đăng ký thành lập pháp nhân dự án",
            "law_basis": "",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Thủ tục đất đai:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Trong KCN/CCN: Ký HĐ thuê lại đất với CĐT hạ tầng (miễn thủ tục giao/thuê đất từ Nhà nước)",
            "law_basis": "",
            "context": "kcn",
            "children": []
          },
          {
            "text": "Ngoài KCN/CCN: Giao/thuê đất, chuyển mục đích sử dụng đất từ Nhà nước",
            "law_basis": "",
            "context": "non-kcn",
            "children": []
          },
          {
            "text": "Cắt giảm thủ tục đất đai:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Không cung cấp dữ liệu đất đai",
                "law_basis": "Phụ lục VI phần A mục I NQ 66.19/2026/NQ-CP; điểm i khoản 1 Điều 223 Luật Đất đai 2024",
                "context": "both",
                "children": []
              },
              {
                "text": "Không điều kiện dịch vụ xác định giá đất",
                "law_basis": "Phụ lục VI phần A mục II NQ 66.19/2026/NQ-CP; khoản 3 Điều 162 Luật Đất đai 2024",
                "context": "both",
                "children": []
              }
            ]
          }
        ]
      }
    ]
  },
  {
    "id": 2,
    "title": "Quy hoạch làm căn cứ dự án",
    "items": [
      {
        "text": "Quy hoạch 1/500 hoặc Tổng mặt bằng",
        "law_basis": "Nghị định 178/2025/NĐ-CP và Thông tư 16/2025/TT-BXD",
        "context": "both",
        "children": [
          {
            "text": "Dự án < 10 ha (Lập Quy hoạch tổng mặt bằng)",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Điều kiện áp dụng",
                "law_basis": "Khoản 3 Điều 10 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Quy mô đất < 10 ha",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Nằm trong khu quy hoạch phân khu hoặc quy hoạch chung",
                "law_basis": "",
                "context": "kcn",
                "children": []
              },
              {
                "text": "Do CĐT hoặc cơ quan nhà nước lập",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Trình tự thủ tục:",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Bước 1: Lập hồ sơ tổng mặt bằng",
                "law_basis": "Khoản 4 Điều 10 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Xác định không gian, kiến trúc, hạ tầng kỹ thuật",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Vị trí công trình, mục đích sử dụng đất",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Bước 2: Lấy ý kiến cộng đồng dân cư bị ảnh hưởng",
                "law_basis": "Khoản 8 Điều 10 Nghị định 178/2025/NĐ-CP; Điều 37 Luật Quy hoạch đô thị và nông thôn",
                "context": "both",
                "children": []
              },
              {
                "text": "Bước 3: Gửi hồ sơ đề nghị chấp thuận đến CQ thẩm quyền",
                "law_basis": "Khoản 6, 8 Điều 10 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Bước 4: Chấp thuận bằng văn bản trong 15 ngày",
                "law_basis": "Khoản 9 Điều 10 Nghị định 178/2025/NĐ-CP; không cần hội đồng thẩm định",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Dự án >= 10 ha (Lập Quy hoạch chi tiết hoặc Quy hoạch phân khu)",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Quy định bắt buộc:",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Phải lập quy hoạch chi tiết nếu < 200 ha",
                "law_basis": "Điều 9 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Phải lập quy hoạch phân khu nếu >= 200 ha",
                "law_basis": "Khoản 2 Điều 8 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Trình tự 7 bước:",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "B1: Lập & lấy ý kiến nhiệm vụ quy hoạch",
                "law_basis": "Khoản 1, 2 Điều 9 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thuyết minh, bản đồ hiện trạng, mục tiêu quy hoạch",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Lấy ý kiến các bên liên quan, giải trình hoàn thiện",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "B2: Thẩm định nhiệm vụ tại HĐ thẩm định",
                "law_basis": "Điều 13 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "B3: Phê duyệt nhiệm vụ quy hoạch",
                "law_basis": "Điều 13 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "B4: Lập đồ án quy hoạch chi tiết / phân khu",
                "law_basis": "Điều 14 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "B5: Thẩm định đồ án quy hoạch",
                "law_basis": "Điều 15 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "B6: Tiếp thu, giải trình ý kiến thẩm định & hoàn thiện hồ sơ quy hoạch",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "B7: Quyết định phê duyệt đồ án quy hoạch",
                "law_basis": "Điều 16 Nghị định 178/2025/NĐ-CP",
                "context": "both",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "text": "Hồ sơ quy hoạch:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Đóng dấu xác nhận hồ sơ giấy được duyệt",
            "law_basis": "khoản 1 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
            "context": "both",
            "children": []
          },
          {
            "text": "Hồ sơ điện tử lập đồng thời",
            "law_basis": "điểm d khoản 2 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
            "context": "both",
            "children": []
          },
          {
            "text": "Hồ sơ trình thẩm định: Tờ trình, hồ sơ giấy & điện tử",
            "law_basis": "khoản 4 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
            "context": "both",
            "children": []
          },
          {
            "text": "Hồ sơ trình phê duyệt: Có thêm báo cáo thẩm định",
            "law_basis": "khoản 5 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
            "context": "both",
            "children": []
          },
          {
            "text": "Mẫu biểu quy hoạch dùng Phụ lục III TT 43/2025/TT-BXD",
            "law_basis": "",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Cơ sở dữ liệu quy hoạch:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Hồ sơ điện tử gồm HoSoBASIC, HoSoScan, HoSoGIS",
            "law_basis": "Phụ lục II Phần 1 mục 2 TT 16/2025/TT-BXD",
            "context": "both",
            "children": []
          },
          {
            "text": "Dữ liệu GIS định dạng *.gdb, *.gpkg hoặc địa lý phù hợp",
            "law_basis": "Phụ lục II Phần 1 mục 3, 6 TT 16/2025/TT-BXD",
            "context": "both",
            "children": []
          },
          {
            "text": "Các lớp dữ liệu phải có mã hồ sơ & mã thông tin",
            "law_basis": "Phụ lục II Phần 1 mục 6 điểm b TT 16/2025/TT-BXD; NĐ 111/2024/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": 3,
    "title": "Đấu nối hạ tầng",
    "items": [
      {
        "text": "Thỏa thuận và thực hiện đấu nối tiện ích kỹ thuật (điện, cấp/thoát nước, xử lý nước thải, giao thông, viễn thông)",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Trong KCN/CCN: Ký văn bản thỏa thuận đấu nối trực tiếp với CĐT hạ tầng KCN/CCN tại ranh giới lô đất",
            "law_basis": "",
            "context": "kcn",
            "children": []
          },
          {
            "text": "Ngoài KCN/CCN: Làm việc và thỏa thuận trực tiếp với các đơn vị quản lý chuyên ngành cấp tỉnh (EVN, Cấp nước...)",
            "law_basis": "",
            "context": "non-kcn",
            "children": []
          }
        ]
      },
      {
        "text": "Yêu cầu hồ sơ: Phải có thỏa thuận/xác nhận đấu nối trong hồ sơ thẩm định BCNCKT",
        "law_basis": "điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "context": "both",
        "children": []
      }
    ]
  },
  {
    "id": 4,
    "title": "Môi trường",
    "items": [
      {
        "text": "Phân loại thủ tục:",
        "law_basis": "Luật BVMT 2020 & NQ 66.19/2026/NQ-CP",
        "context": "both",
        "children": [
          {
            "text": "ĐTM: Dự án có nguy cơ ô nhiễm lớn hoặc quy mô lớn",
            "law_basis": "",
            "context": "both",
            "children": []
          },
          {
            "text": "GPMT: Dự án có phát sinh chất thải phải xử lý trước khi vận hành",
            "law_basis": "",
            "context": "both",
            "children": []
          },
          {
            "text": "ĐKMT: Dự án không thuộc diện lập ĐTM và GPMT",
            "law_basis": "Phụ lục IX phần A mục VI khoản 2 NQ 66.19/2026/NQ-CP; Điều 49 Luật BVMT 2020",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "ĐTM (Đánh giá tác động môi trường):",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Đối tượng thực hiện:",
            "law_basis": "Phụ lục IX phần A mục VI khoản 1 NQ 66.19/2026/NQ-CP",
            "context": "both",
            "children": [
              {
                "text": "Đất dự án >= 50 ha hoặc biển >= 10 ha",
                "law_basis": "Phụ lục IX phần A mục VI khoản 1 điểm d NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Dự án hạ tầng KCN/CCN dùng chung trạm xử lý nước thải của khu khác",
                "law_basis": "Phụ lục IX phần A mục VI khoản 1 điểm e NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Loại hình sản xuất nguy cơ ô nhiễm công suất lớn chưa có GPMT",
                "law_basis": "Phụ lục IX phần A mục VI khoản 1 điểm g NQ 66.19/2026/NQ-CP; Điều 28 Luật BVMT 2020",
                "context": "both",
                "children": []
              },
              {
                "text": "Nằm trong khu vực nhạy cảm: rừng tự nhiên, khu bảo tồn...",
                "law_basis": "Phụ lục IX phần A mục VI khoản 1 điểm b NQ 66.19/2026/NQ-CP",
                "context": "kcn",
                "children": []
              },
              {
                "text": "Miễn thực hiện ĐTM: Dự án thứ cấp nằm trong KCN/CCN đã có ĐTM/GPMT hạ tầng chung",
                "law_basis": "Phụ lục IX phần A mục VI khoản 1 NQ 66.19/2026/NQ-CP",
                "context": "kcn",
                "children": []
              }
            ]
          },
          {
            "text": "Hồ sơ & Thẩm quyền:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Hồ sơ thẩm định ĐTM không yêu cầu thiết kế cơ sở hệ thống xử lý chất thải",
                "law_basis": "Phụ lục IX phần B mục I khoản 4 NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thẩm quyền: Bộ Nông nghiệp và Môi trường (trung ương) hoặc UBND cấp tỉnh (còn lại)",
                "law_basis": "Phụ lục IX phần B mục I khoản 1, 2 NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thời hạn thẩm định: 30 ngày (Bộ); 20 ngày (UBND tỉnh)",
                "law_basis": "Phụ lục IX phần B mục I khoản 5 NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "text": "GPMT (Giấy phép môi trường):",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Đối tượng thực hiện:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Loại hình nguy cơ ô nhiễm phát sinh nước thải >= 100 m3/ngày hoặc khí thải >= 100.000 m3/giờ",
                "law_basis": "Phụ lục IX phần A mục VII khoản 1 điểm a NQ 66.19/2026/NQ-CP; Điều 39 Luật BVMT 2020",
                "context": "both",
                "children": []
              },
              {
                "text": "Dự án tái chế, xử lý chất thải nguy hại hoặc nhập khẩu phế liệu",
                "law_basis": "Phụ lục IX phần A mục VII khoản 1 điểm b NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Dự án khác phát sinh nước thải >= 150 m3/ngày hoặc khí thải >= 100.000 m3/giờ",
                "law_basis": "Phụ lục IX phần A mục VII khoản 1 điểm c NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Quy định cấp phép:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Đánh giá theo quy mô tổng thể dự án, không tách phân kỳ",
                "law_basis": "Phụ lục IX phần A mục VII khoản 1 NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Cấp phép đồng thời cả nước thải & khí thải",
                "law_basis": "Phụ lục IX phần A mục VII khoản 1 NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thẩm quyền cấp: UBND cấp tỉnh cấp (trừ dự án thuộc Bộ trung ương)",
                "law_basis": "Phụ lục IX phần B mục II khoản 2 NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "text": "ĐKMT (Đăng ký môi trường):",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "UBND cấp tỉnh: Nước thải >= 50 m3/ngày hoặc khí thải >= 20.000 m3/giờ",
            "law_basis": "Phụ lục IX phần A mục VII khoản 3 điểm a NQ 66.19/2026/NQ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "UBND cấp xã: Các trường hợp còn lại",
            "law_basis": "Phụ lục IX phần A mục VII khoản 3 điểm b NQ 66.19/2026/NQ-CP",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": 5,
    "title": "Thẩm định BCNCKT và phê duyệt dự án",
    "items": [
      {
        "text": "Quy hoạch làm căn cứ lập BCNCKT:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Sử dụng Quy hoạch chi tiết hoặc Quy hoạch tổng mặt bằng",
            "law_basis": "điểm i khoản 1 Điều 26 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Phải có quyết định và bản vẽ quy hoạch trong hồ sơ thẩm định",
            "law_basis": "điểm d khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Đánh giá sự phù hợp của thiết kế cơ sở với quy hoạch",
            "law_basis": "khoản 1 Điều 38 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Hồ sơ trình thẩm định BCNCKT:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Tờ trình thẩm định",
            "law_basis": "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP; Mẫu số 01 Phụ lục I",
            "context": "both",
            "children": []
          },
          {
            "text": "Hồ sơ pháp lý, khảo sát, BCNCKT, thiết kế cơ sở",
            "law_basis": "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Báo cáo thẩm tra thiết kế xây dựng",
            "law_basis": "điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP; Mẫu số 02 Phụ lục I",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Thẩm quyền thẩm định BCNCKT:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Cơ quan chuyên môn về xây dựng thẩm định: Dự án công nghiệp quy mô lớn hoặc công trình ảnh hưởng lớn đến an toàn/cộng đồng (công trình cấp II trở lên)",
            "law_basis": "khoản 1 Điều 27 Luật Xây dựng 2025; khoản 1 Điều 32 NĐ 217/2026/NĐ-CP; Phụ lục IV mục II NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Người quyết định đầu tư/Chủ đầu tư tự thẩm định: Dự án không thuộc diện cơ quan chuyên môn xây dựng thẩm định",
            "law_basis": "khoản 1 Điều 27 Luật Xây dựng 2025; khoản 1 Điều 32 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Thẩm quyền cụ thể theo địa bàn & ngành:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Trong KCN/KKT: Ban quản lý KCN/KKT chủ trì thẩm định",
                "law_basis": "khoản 3 Điều 32; khoản 5, 6 Điều 73 NĐ 217/2026/NĐ-CP",
                "context": "kcn",
                "children": []
              },
              {
                "text": "Ngoài KCN/KKT:",
                "law_basis": "",
                "context": "non-kcn",
                "children": []
              },
              {
                "text": "Sở Xây dựng: Thẩm định dự án công nghiệp nhẹ, vật liệu xây dựng",
                "law_basis": "điểm a khoản 5 Điều 73 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Sở Công Thương: Thẩm định dự án cơ khí, năng lượng, hóa chất, dầu khí...",
                "law_basis": "điểm c khoản 5 Điều 73 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Cơ quan chuyên môn người quyết định đầu tư chủ trì các dự án còn lại",
            "law_basis": "khoản 3, 6, 8 Điều 31 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Chủ đầu tư chỉ thẩm định một số nội dung khi được giao",
            "law_basis": "khoản 7 Điều 31 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Nội dung thẩm định chính của cơ quan chuyên môn:",
        "law_basis": "Điều 38 NĐ 217/2026/NĐ-CP",
        "context": "both",
        "children": [
          {
            "text": "Phù hợp quy hoạch chi tiết/tổng mặt bằng",
            "law_basis": "khoản 1 Điều 38 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Đấu nối hạ tầng kỹ thuật bên ngoài",
            "law_basis": "khoản 2 Điều 38; điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Áp dụng tiêu chuẩn, quy chuẩn kỹ thuật bắt buộc",
            "law_basis": "khoản 3 Điều 38 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "An toàn kết cấu xây dựng và tính đầy đủ của hồ sơ",
            "law_basis": "điểm a khoản 4 Điều 38; điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Thiết kế PCCC: Lồng ghép thẩm duyệt PCCC trong thẩm định BCNCKT nếu thuộc Phụ lục III NĐ 105",
            "law_basis": "điểm b khoản 4 Điều 38 NĐ 217/2026/NĐ-CP; khoản 1 Điều 6 NĐ 105/2025/NĐ-CP, sửa đổi bởi khoản 1 Điều 74 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Tổng mức đầu tư/dự toán và hiệu quả đầu tư",
            "law_basis": "khoản 5 Điều 38; điểm d khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Đánh giá mức độ đáp ứng và kết luận chung",
            "law_basis": "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Thời gian & quy trình xử lý:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Tiếp nhận hồ sơ: Yêu cầu bổ sung 1 lần hoặc từ chối trong 5 ngày làm việc",
            "law_basis": "khoản 2, 3 Điều 36 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Tạm dừng thẩm định không quá 1 lần để sửa lỗi",
            "law_basis": "khoản 4 Điều 36 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Quá 20 ngày làm việc không bổ sung thì dừng thẩm định",
            "law_basis": "khoản 5 Điều 36 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Thời gian thẩm định: Nhóm A (20-25 ngày); Nhóm B (16-20 ngày); Nhóm C (12-15 ngày); QTQG (60 ngày)",
            "law_basis": "khoản 1 Điều 37 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Kết quả và phê duyệt dự án:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Thông báo kết quả thẩm định",
            "law_basis": "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP; Mẫu số 03 Phụ lục I",
            "context": "both",
            "children": []
          },
          {
            "text": "Đóng dấu xác nhận bản vẽ thiết kế cơ sở",
            "law_basis": "khoản 8 Điều 36 NĐ 217/2026/NĐ-CP; Mẫu số 14 Phụ lục I",
            "context": "both",
            "children": []
          },
          {
            "text": "Phê duyệt dự án/quyết định đầu tư",
            "law_basis": "khoản 1 Điều 39 NĐ 217/2026/NĐ-CP; Mẫu số 09 hoặc 10 Phụ lục I",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": 6,
    "title": "Thiết kế sau phê duyệt dự án",
    "items": [
      {
        "text": "Thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Chủ đầu tư thẩm định trước khi chọn nhà thầu thi công/EPC",
            "law_basis": "khoản 1 Điều 41 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Nội dung thẩm định thiết kế xây dựng triển khai",
            "law_basis": "điểm c khoản 2 Điều 41 NĐ 217/2026/NĐ-CP; điểm b, c, d khoản 1 Điều 30 Luật Xây dựng 2025",
            "context": "both",
            "children": []
          },
          {
            "text": "Thuê tư vấn thẩm tra làm cơ sở để thẩm định",
            "law_basis": "khoản 3, 4 Điều 41 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Phê duyệt thiết kế:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Quyết định phê duyệt thiết kế bản vẽ",
            "law_basis": "khoản 2 Điều 42 NĐ 217/2026/NĐ-CP; Mẫu số 13 Phụ lục I",
            "context": "both",
            "children": []
          },
          {
            "text": "Đóng dấu, ký trực tiếp xác nhận lên bản vẽ & thuyết minh",
            "law_basis": "khoản 4 Điều 42 NĐ 217/2026/NĐ-CP; Mẫu số 14 Phụ lục I",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Điều chỉnh thiết kế:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Chưa thi công và không làm điều chỉnh dự án: Báo cáo người quyết định đầu tư chấp thuận",
            "law_basis": "khoản 2 Điều 43 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Chủ đầu tư tự thẩm định và phê duyệt thiết kế điều chỉnh",
            "law_basis": "khoản 4 Điều 43 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": 7,
    "title": "Thẩm định PCCC",
    "items": [
      {
        "text": "Xác định đối tượng:",
        "law_basis": "Phụ lục III NĐ 105/2025/NĐ-CP",
        "context": "both",
        "children": [
          {
            "text": "Dự án không thuộc Phụ lục III: Chủ đầu tư tự thẩm định thiết kế hệ thống PCCC",
            "law_basis": "khoản 1 Điều 16 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 2024; khoản 1 Điều 12 Nghị định 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Dự án thuộc Phụ lục III: Cơ quan Công an thẩm định thiết kế hệ thống PCCC",
            "law_basis": "khoản 1 Điều 9 & khoản 1 Điều 6 Nghị định 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Thời điểm thực hiện: Khi lập thiết kế xây dựng triển khai sau khi dự án được phê duyệt, có kết quả trước khi thi công các hạng mục PCCC",
        "law_basis": "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
        "context": "both",
        "children": []
      },
      {
        "text": "Nội dung thẩm định của cơ quan Công an:",
        "law_basis": "khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "context": "both",
        "children": [
          {
            "text": "Hệ thống báo cháy, thiết bị báo cháy độc lập",
            "law_basis": "điểm a khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Hệ thống chữa cháy, bình chữa cháy, phương tiện chữa cháy cơ giới",
            "law_basis": "điểm b khoản 2 Điều 9",
            "context": "both",
            "children": []
          },
          {
            "text": "Chiếu sáng sự cố, chỉ dẫn thoát nạn, loa và hướng dẫn thoát nạn",
            "law_basis": "điểm c khoản 2 Điều 9",
            "context": "both",
            "children": []
          },
          {
            "text": "Phương tiện phá dỡ thô sơ, mặt nạ lọc độc, mặt nạ phòng độc cách ly",
            "law_basis": "điểm d khoản 2 Điều 9",
            "context": "both",
            "children": []
          },
          {
            "text": "Hệ thống điện PCCC, hút khói, tăng áp, thang máy chữa cháy, ngăn cháy",
            "law_basis": "điểm đ khoản 2 Điều 9",
            "context": "both",
            "children": []
          },
          {
            "text": "Thiết kế điều chỉnh/cải tạo: Chỉ xem xét trong phạm vi điều chỉnh, cải tạo",
            "law_basis": "điểm e khoản 2 Điều 9",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Hồ sơ đề nghị thẩm định PCCC:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Văn bản đề nghị thẩm duyệt",
            "law_basis": "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP; Mẫu PC11",
            "context": "both",
            "children": []
          },
          {
            "text": "Giấy tờ đất đai hợp pháp hoặc văn bản chủ trương đầu tư/xây dựng",
            "law_basis": "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Hồ sơ thiết kế kỹ thuật / thi công thể hiện chi tiết PCCC",
            "law_basis": "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Không yêu cầu văn bản thẩm định PCCC nội bộ của chủ đầu tư",
            "law_basis": "khoản 3 Điều 74 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Định dạng hồ sơ giấy hoặc điện tử, có xác nhận của CĐT & đơn vị thiết kế",
            "law_basis": "điểm c khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Kết quả và thời hạn giải quyết:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Dự án quan trọng quốc gia, nhóm A: Tối đa 10 ngày làm việc",
            "law_basis": "điểm a khoản 6 Điều 9 NĐ 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Các công trình còn lại: Tối đa 06 ngày làm việc",
            "law_basis": "điểm a khoản 6 Điều 9 NĐ 105/2025/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Kết quả: Văn bản thẩm định thiết kế PCCC và đóng dấu đạt yêu cầu",
            "law_basis": "điểm c khoản 6 Điều 9; Mẫu PC12 & PC14",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Nghiệm thu PCCC đặc thù (NQ 66.18/2026/NQ-CP):",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Từ 01/07/2026 đến 28/02/2027: Miễn kiểm tra công tác nghiệm thu PCCC của cơ quan Công an",
            "law_basis": "Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP; miễn áp dụng Điều 10 NĐ 105",
            "context": "both",
            "children": []
          },
          {
            "text": "Chủ đầu tư tự nghiệm thu, lập hồ sơ nghiệm thu nội bộ và tự chịu trách nhiệm về an toàn PCCC",
            "law_basis": "",
            "context": "both",
            "children": []
          },
          {
            "text": "Rủi ro hậu kiểm: Cơ quan Công an hậu kiểm đột xuất hoặc kiểm tra sau vận hành",
            "law_basis": "NĐ 106/2025/NĐ-CP; NĐ 69/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": 8,
    "title": "Giấy phép xây dựng",
    "items": [
      {
        "text": "Miễn Giấy phép xây dựng (GPXD):",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Áp dụng khi công trình đã được cơ quan chuyên môn xây dựng thẩm định BCNCKT/BCNCKT điều chỉnh và đã phê duyệt dự án",
            "law_basis": "điểm e khoản 2 Điều 43 Luật Xây dựng 2025",
            "context": "both",
            "children": []
          },
          {
            "text": "Điều kiện đi kèm: Phải có QH chi tiết hoặc QH tổng mặt bằng làm căn cứ lập BCNCKT/BCKTKT",
            "law_basis": "điểm i khoản 1 Điều 26; điểm d khoản 2 Điều 35; khoản 1 Điều 38 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Trách nhiệm: Gửi thông báo khởi công kèm hồ sơ thiết kế đến CQ quản lý (miễn đơn đề nghị cấp GPXD)",
            "law_basis": "điểm b khoản 3 Điều 43 Luật Xây dựng 2025",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Trường hợp phải cấp GPXD:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Điều kiện cấp mới:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Phù hợp mục đích sử dụng đất",
                "law_basis": "khoản 1 Điều 50 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thiết kế xây dựng hợp lệ",
                "law_basis": "khoản 2 Điều 50 NĐ 217/2026/NĐ-CP; Luật Xây dựng 2025",
                "context": "both",
                "children": []
              },
              {
                "text": "Đảm bảo an toàn kết cấu, công trình lân cận, PCCC & môi trường",
                "law_basis": "khoản 3 Điều 50 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Thẩm quyền cấp GPXD:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Trong KCN/KKT/KCX/KCNC: Ban quản lý KCN/KKT cấp cho mọi công trình",
                "law_basis": "khoản 2 Điều 53 NĐ 217/2026/NĐ-CP",
                "context": "kcn",
                "children": []
              },
              {
                "text": "Ngoài KCN/KKT:",
                "law_basis": "",
                "context": "non-kcn",
                "children": []
              },
              {
                "text": "Sở Xây dựng: Cấp cho công trình cấp đặc biệt, cấp I, cấp II",
                "law_basis": "khoản 3 Điều 53 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "UBND cấp xã: Cấp cho công trình cấp III, cấp IV",
                "law_basis": "khoản 1 Điều 53 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Thời hạn giải quyết đối với công trình công nghiệp:",
            "law_basis": "điểm b khoản 1 Điều 54 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": [
              {
                "text": "Cấp mới / di dời: Tối đa 10 ngày làm việc",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Điều chỉnh / sửa chữa: Tối đa 09 ngày làm việc",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Gia hạn / cấp lại: Tối đa 05 ngày làm việc",
                "law_basis": "",
                "context": "both",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "text": "Điều chỉnh GPXD:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Bắt buộc điều chỉnh khi thay đổi vị trí, diện tích xây dựng, số tầng, kết cấu chính",
            "law_basis": "điểm b khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Bắt buộc điều chỉnh khi thay đổi phân khu chức năng sử dụng chính bên trong công trình",
            "law_basis": "điểm c khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Miễn điều chỉnh khi thay đổi nhỏ không thuộc các trường hợp trên",
            "law_basis": "điểm d khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  },
  {
    "id": 9,
    "title": "Thi công, nghiệm thu, vận hành",
    "items": [
      {
        "text": "Khởi công: Đầy đủ mặt bằng, thiết kế duyệt, hợp đồng, GPXD hoặc thông báo khởi công",
        "law_basis": "Điều 48 Luật Xây dựng 2025",
        "context": "both",
        "children": []
      },
      {
        "text": "Quản lý trật tự xây dựng:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Công trình có GPXD: Quản lý theo nội dung GPXD đã cấp",
            "law_basis": "điểm b khoản 1 Điều 67 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Công trình miễn GPXD: Kiểm tra điều kiện miễn GPXD, sự phù hợp với quy hoạch và thiết kế đã thẩm định",
            "law_basis": "điểm c khoản 1 Điều 67 NĐ 217/2026/NĐ-CP; khoản 2 Điều 43 Luật Xây dựng 2025",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Rà soát điều chỉnh trước nghiệm thu:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Điều chỉnh dự án (phải thẩm định BCNCKT điều chỉnh):",
            "law_basis": "khoản 2 Điều 40 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": [
              {
                "text": "Thay đổi chỉ tiêu quy hoạch/thông số sử dụng đất trong khu đất",
                "law_basis": "",
                "context": "kcn",
                "children": []
              },
              {
                "text": "Thay đổi mục tiêu, quy mô đầu tư xây dựng dự án",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Thay đổi giải pháp kiến trúc phân khu chức năng chính, kết cấu chính hoặc sơ đồ hệ thống kỹ thuật chính",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Yêu cầu hồ sơ: Làm rõ lý do, tiến độ thực hiện và tình hình thi công thực tế",
                "law_basis": "khoản 3 Điều 40 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thẩm quyền: Cơ quan chuyên môn chỉ thẩm định phần điều chỉnh; CĐT trình duyệt dự án điều chỉnh",
                "law_basis": "khoản 4 Điều 40 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Điều chỉnh thiết kế (không làm điều chỉnh dự án):",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Trước khi thi công: Báo cáo người quyết định đầu tư chấp thuận",
                "law_basis": "khoản 2 Điều 43 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Chủ đầu tư thẩm định, phê duyệt thiết kế điều chỉnh",
                "law_basis": "khoản 4 Điều 43 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Được điều chỉnh trong quá trình thi công để bảo đảm chất lượng, hiệu quả",
                "law_basis": "khoản 4, 5 Điều 43 NĐ 217/2026/NĐ-CP; điểm b khoản 1, khoản 2 Điều 31 Luật Xây dựng 2025",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Điều chỉnh GPXD / Điều kiện miễn GPXD:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Phải điều chỉnh GPXD trước khi thi công nếu thay đổi kiến trúc ngoài, vị trí, số tầng, kết cấu, chức năng trong",
                "law_basis": "khoản 1, 2 Điều 63 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Nếu miễn GPXD: Phải có kết quả thẩm định BCNCKT điều chỉnh trước khi thi công phần thay đổi",
                "law_basis": "điểm e khoản 2 Điều 43 Luật Xây dựng 2025; Điều 40 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Thủ tục PCCC & Môi trường khi điều chỉnh trước nghiệm thu:",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "PCCC: Thẩm duyệt PCCC cải tạo đối với phần thay đổi; nếu lồng ghép thì cập nhật BCNCKT điều chỉnh",
                "law_basis": "điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP; khoản 1 Điều 6 NĐ 105/2025/NĐ-CP được sửa đổi bởi khoản 1 Điều 74 NĐ 217/2026/NĐ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Môi trường: Lập lại/cập nhật ĐTM nếu tăng công suất/tác động xấu; cấp điều chỉnh GPMT trước khi vận hành phần thay đổi",
                "law_basis": "khoản 4 Điều 37, Điều 44 Luật BVMT 2020; Phụ lục IX phần A mục VII NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              }
            ]
          },
          {
            "text": "Nghiệm thu hoàn thành: Thi công đúng thiết kế, kết quả chạy thử đạt yêu cầu, tuân thủ PCCC & môi trường",
            "law_basis": "khoản 1 Điều 24 NĐ 207/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Nếu không đạt chỉ tiêu chủ yếu: Phải làm rõ trách nhiệm, khắc phục hoặc điều chỉnh hợp lệ trước khi nghiệm thu",
            "law_basis": "khoản 6 Điều 29 NĐ 207/2026/NĐ-CP",
            "context": "both",
            "children": []
          }
        ]
      },
      {
        "text": "Nghiệm thu và vận hành:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Chủ đầu tư lập hồ sơ hoàn thành công trình sau nghiệm thu (lập riêng theo phân kỳ nếu có)",
            "law_basis": "khoản 1, 3 Điều 28 NĐ 207/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Bàn giao hồ sơ: Nhà thầu bàn giao hoàn công, quy trình vận hành/bảo trì cho CĐT",
            "law_basis": "khoản 2, 3, 5 Điều 30 NĐ 207/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "PCCC: Tự nghiệm thu, lưu hồ sơ nội bộ, sẵn sàng hậu kiểm",
            "law_basis": "Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Môi trường (Vận hành thử nghiệm & Quan trắc):",
            "law_basis": "",
            "context": "both",
            "children": [
              {
                "text": "Phải có GPMT trước khi vận hành thử nghiệm hệ thống xử lý chất thải",
                "law_basis": "Phụ lục IX phần A mục VII khoản 4 điểm b NQ 66.19/2026/NQ-CP",
                "context": "both",
                "children": []
              },
              {
                "text": "Thời hạn nộp hồ sơ GPMT trước vận hành thử nghiệm: Được rút ngắn thời hạn nộp trước giúp doanh nghiệp linh hoạt tiến độ",
                "law_basis": "Thông tư 09/2026/TT-BNNMT/BTNMT",
                "context": "both",
                "children": []
              },
              {
                "text": "Tần suất quan trắc nước thải khi vận hành thử nghiệm (nếu thuộc diện quan trắc):",
                "law_basis": "",
                "context": "both",
                "children": []
              },
              {
                "text": "Giai đoạn điều chỉnh (tối thiểu 75 ngày): Tối thiểu 15 ngày/lần, dùng mẫu tổ hợp (03 mẫu đơn) cả đầu vào & đầu ra",
                "law_basis": "Thông tư 09/2026/TT-BNNMT/BTNMT",
                "context": "both",
                "children": []
              },
              {
                "text": "Giai đoạn ổn định (tối thiểu 07 ngày liên tiếp): Quan trắc hằng ngày gồm 01 mẫu đầu vào & 07 mẫu đầu ra",
                "law_basis": "Thông tư 09/2026/TT-BNNMT/BTNMT",
                "context": "both",
                "children": []
              },
              {
                "text": "Dự án trong KCN/CCN: Chỉ thực hiện quan trắc khí thải phát sinh (nếu có); được miễn quan trắc nước thải định kỳ ra môi trường ngoài nếu nước thải được thu gom và xử lý tập trung bởi KCN/CCN; được miễn thực hiện đánh giá hiện trạng môi trường nền nơi thực hiện dự án khi làm GPMT",
                "law_basis": "khoản 2 Điều 97 Nghị định 08/2022/NĐ-CP",
                "context": "kcn",
                "children": []
              },
              {
                "text": "Dự án ngoài KCN/CCN: Thực hiện đầy đủ quan trắc định kỳ cả nước thải và khí thải theo GPMT/ĐKMT đã cấp",
                "law_basis": "Điều 111, 112 Luật BVMT 2020",
                "context": "non-kcn",
                "children": []
              }
            ]
          }
        ]
      },
      {
        "text": "Rà soát điều chỉnh sau vận hành:",
        "law_basis": "",
        "context": "both",
        "children": [
          {
            "text": "Bảo hành: CĐT yêu cầu nhà thầu thực hiện bảo hành, CĐT kiểm tra nghiệm thu",
            "law_basis": "khoản 1, 2, 4 Điều 33 NĐ 207/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Bảo trì: Thực hiện theo quy trình bảo trì, lưu trữ hồ sơ bảo trì",
            "law_basis": "Điều 34, 35, 36, 38 NĐ 207/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Cải tạo làm thay đổi kết cấu, công năng, PCCC, môi trường: Lập thiết kế cải tạo, thẩm duyệt & xin GPXD cải tạo",
            "law_basis": "khoản 3, 4 Điều 50; Điều 51; Điều 61 NĐ 217/2026/NĐ-CP; Điều 43 Luật Xây dựng 2025",
            "context": "both",
            "children": []
          },
          {
            "text": "Mở rộng công suất, nâng quy mô hoặc xây thêm hạng mục: Thực hiện các thủ tục như dự án mới",
            "law_basis": "Điều 28 Luật Xây dựng 2025; Điều 40 NĐ 217/2026/NĐ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "PCCC sau vận hành: Thẩm duyệt thiết kế PCCC cho phạm vi cải tạo/điều chỉnh trước khi thi công",
            "law_basis": "điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP; Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP",
            "context": "both",
            "children": []
          },
          {
            "text": "Môi trường sau vận hành: Cấp điều chỉnh/cấp lại GPMT hoặc đăng ký môi trường trước khi vận hành phần thay đổi",
            "law_basis": "Điều 44 Luật BVMT 2020; Phụ lục IX phần A mục VII NQ 66.19/2026/NQ-CP",
            "context": "both",
            "children": []
          }
        ]
      }
    ]
  }
];
