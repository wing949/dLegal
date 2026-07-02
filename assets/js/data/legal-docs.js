// Legal document library data
const LEGAL_DOCS = [
  {
    "stt": 1,
    "id": "143/2025/QH15",
    "type": "Luật",
    "title": "Luật Đầu tư số 143/2025/QH15",
    "field": "Đầu tư/doanh nghiệp",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "11/12/2025",
    "effective_date": "01/03/2026",
    "summary": "Văn bản nền điều chỉnh hoạt động đầu tư, thủ tục chấp thuận chủ trương đầu tư, cấp Giấy chứng nhận đăng ký đầu tư và quản lý dự án đầu tư.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "22/01/2026",
    "gazette_no": "Số 37",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 2,
    "id": "96/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 96/2026/NĐ-CP hướng dẫn thi hành Luật Đầu tư",
    "field": "Đầu tư/doanh nghiệp",
    "basis": "Luật Đầu tư",
    "issue_date": "31/03/2026",
    "effective_date": "31/03/2026",
    "summary": "Quy định chi tiết hồ sơ, trình tự, thủ tục và điều kiện thực hiện hoạt động đầu tư theo Luật Đầu tư.",
    "issuer": "Chính phủ",
    "signer": "Hồ Đức Phớc",
    "published_date": "31/03/2026",
    "gazette_no": "Số 215",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 3,
    "id": "59/2020/QH14",
    "type": "Luật",
    "title": "Luật Doanh nghiệp số 59/2020/QH14",
    "field": "Đầu tư/doanh nghiệp",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "17/06/2020",
    "effective_date": "01/01/2021",
    "summary": "Văn bản nền về thành lập, tổ chức quản lý, tổ chức lại, giải thể và hoạt động của doanh nghiệp.",
    "issuer": "Quốc hội",
    "signer": "Nguyễn Thị Kim Ngân",
    "published_date": "01/07/2020",
    "gazette_no": "Theo Công báo năm 2020",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 4,
    "id": "76/2025/QH15",
    "type": "Luật",
    "title": "Luật số 76/2025/QH15 sửa đổi, bổ sung một số điều của Luật Doanh nghiệp",
    "field": "Đầu tư/doanh nghiệp",
    "basis": "Luật Doanh nghiệp",
    "issue_date": "17/06/2025",
    "effective_date": "01/07/2025",
    "summary": "Sửa đổi, bổ sung một số quy định liên quan đến đăng ký, quản trị và nghĩa vụ của doanh nghiệp.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "21/07/2025",
    "gazette_no": "Số 951 + 952",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 5,
    "id": "168/2025/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 168/2025/NĐ-CP về đăng ký doanh nghiệp",
    "field": "Đầu tư/doanh nghiệp",
    "basis": "Luật Doanh nghiệp",
    "issue_date": "30/06/2025",
    "effective_date": "01/07/2025",
    "summary": "Quy định chi tiết về hồ sơ, trình tự, thủ tục đăng ký doanh nghiệp, đăng ký thay đổi nội dung đăng ký doanh nghiệp.",
    "issuer": "Chính phủ",
    "signer": "Nguyễn Chí Dũng",
    "published_date": "30/06/2025",
    "gazette_no": "Số 885 + 886, 887 + 888",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 6,
    "id": "135/2025/QH15",
    "type": "Luật",
    "title": "Luật Xây dựng số 135/2025/QH15",
    "field": "Xây dựng - Đô thị",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "10/12/2025",
    "effective_date": "01/07/2026",
    "summary": "Văn bản nền điều chỉnh hoạt động đầu tư xây dựng, quản lý dự án, khảo sát, thiết kế, thi công, cấp phép xây dựng và quản lý chất lượng công trình.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "22/01/2026",
    "gazette_no": "Số 37",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 7,
    "id": "209/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 209/2026/NĐ-CP của Chính phủ quy định chi tiết một số điều và biện pháp thi hành Luật Xây dựng về quản lý vật liệu xây dựng",
    "field": "Vật liệu xây dựng",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "15/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định về phát triển vật liệu xây dựng, quản lý chất lượng vật liệu đưa vào công trình và sử dụng vật liệu xây dựng tiết kiệm năng lượng, thân thiện môi trường.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "28/06/2026",
    "gazette_no": "Số 353",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 8,
    "id": "217/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 217/2026/NĐ-CP của Chính phủ quy định chi tiết một số điều của Luật Xây dựng về quản lý hoạt động xây dựng",
    "field": "Hoạt động xây dựng",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "19/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Văn bản cốt lõi quy định chi tiết về lập, thẩm định BCNCKT, thiết kế xây dựng triển khai sau thiết kế cơ sở, miễn giấy phép xây dựng và thẩm quyền cấp GPXD.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "19/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 9,
    "id": "43/2025/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư số 43/2025/TT-BXD của Bộ Xây dựng hướng dẫn một số nội dung về quản lý dự án đầu tư xây dựng",
    "field": "Hoạt động xây dựng",
    "basis": "Nghị định 217/2026/NĐ-CP",
    "issue_date": "25/12/2025",
    "effective_date": "01/02/2026",
    "summary": "Hướng dẫn biểu mẫu hồ sơ BCNCKT, hồ sơ thẩm định thiết kế triển khai sau thiết kế cơ sở và báo cáo kết quả kiểm tra công tác nghiệm thu công trình."
  },
  {
    "stt": 10,
    "id": "207/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 207/2026/NĐ-CP của Chính phủ quy định chi tiết một số điều của Luật Xây dựng về quản lý chất lượng, thi công xây dựng và bảo trì công trình xây dựng",
    "field": "Chất lượng - thi công",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "15/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định về quản lý chất lượng công trình trong khảo sát, thiết kế, thi công; nghiệm thu hoàn thành công trình đưa vào sử dụng; quy trình bảo trì và xử lý sự cố công trình.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "28/06/2026",
    "gazette_no": "Số 351",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 11,
    "id": "32/2026/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 32/2026/TT-BXD hướng dẫn một số nội dung về quản lý chất lượng, thi công xây dựng và bảo trì công trình xây dựng",
    "field": "Chất lượng - thi công",
    "basis": "Nghị định 207/2026/NĐ-CP",
    "issue_date": "22/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Hướng dẫn chi tiết nội dung quản lý chất lượng, thi công xây dựng, nghiệm thu và bảo trì công trình xây dựng.",
    "issuer": "Bộ Xây dựng",
    "signer": "Phạm Minh Hà",
    "published_date": "22/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 12,
    "id": "33/2026/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 33/2026/TT-BXD quy định về đánh giá an toàn công trình trong quá trình khai thác, sử dụng",
    "field": "Chất lượng - thi công",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "25/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định về đánh giá an toàn công trình, kiểm định, theo dõi và xử lý công trình trong quá trình khai thác, sử dụng.",
    "issuer": "Bộ Xây dựng",
    "signer": "Phạm Minh Hà",
    "published_date": "25/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 13,
    "id": "34/2026/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 34/2026/TT-BXD quy định về phân cấp công trình xây dựng phục vụ quản lý hoạt động xây dựng",
    "field": "Chất lượng - thi công",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "25/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định tiêu chí phân cấp công trình xây dựng để áp dụng trong quản lý hoạt động đầu tư xây dựng.",
    "issuer": "Bộ Xây dựng",
    "signer": "Phạm Minh Hà",
    "published_date": "25/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 14,
    "id": "111/2024/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 111/2024/NĐ-CP về hệ thống thông tin, cơ sở dữ liệu quốc gia về hoạt động xây dựng",
    "field": "Năng lực - dữ liệu",
    "basis": "Luật Xây dựng",
    "issue_date": "06/09/2024",
    "effective_date": "01/11/2024",
    "summary": "Quy định về quản lý, vận hành, khai thác hệ thống thông tin và cơ sở dữ liệu quốc gia về hoạt động xây dựng.",
    "issuer": "Chính phủ",
    "signer": "Trần Lưu Quang",
    "published_date": "06/09/2024",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 15,
    "id": "212/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 212/2026/NĐ-CP của Chính phủ quy định về điều kiện năng lực hoạt động xây dựng, Hệ thống thông tin, Cơ sở dữ liệu quốc gia về hoạt động xây dựng",
    "field": "Năng lực - dữ liệu",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "17/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định về cấp chứng chỉ hành nghề, chứng chỉ năng lực hoạt động xây dựng và vận hành hệ thống thông tin quản lý xây dựng.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "17/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 16,
    "id": "31/2024/QH15",
    "type": "Luật",
    "title": "Luật Đất đai số 31/2024/QH15",
    "field": "Đất đai - quy hoạch",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "18/01/2024",
    "effective_date": "01/08/2024",
    "summary": "Văn bản nền về quản lý và sử dụng đất, giao đất, cho thuê đất, chuyển mục đích sử dụng đất, quyền và nghĩa vụ của người sử dụng đất."
  },
  {
    "stt": 17,
    "id": "47/2024/QH15",
    "type": "Luật",
    "title": "Luật Quy hoạch đô thị và nông thôn số 47/2024/QH15",
    "field": "Đất đai - quy hoạch",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "26/11/2024",
    "effective_date": "01/07/2025",
    "summary": "Quy định về hệ thống quy hoạch đô thị và nông thôn, lập, thẩm định, phê duyệt, điều chỉnh và quản lý quy hoạch.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "30/12/2024",
    "gazette_no": "Số 1529 + 1530",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 18,
    "id": "178/2025/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 178/2025/NĐ-CP quy định chi tiết một số điều của Luật Quy hoạch đô thị và nông thôn",
    "field": "Đất đai - quy hoạch",
    "basis": "Luật Quy hoạch đô thị và nông thôn",
    "issue_date": "01/07/2025",
    "effective_date": "01/07/2025",
    "summary": "Quy định chi tiết về lập, thẩm định, phê duyệt nhiệm vụ và đồ án quy hoạch đô thị, nông thôn; quy hoạch tổng mặt bằng và quy hoạch chi tiết.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "01/07/2025",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 19,
    "id": "34/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 34/2026/NĐ-CP sửa đổi, bổ sung một số điều của Nghị định 178/2025/NĐ-CP",
    "field": "Đất đai - quy hoạch",
    "basis": "Nghị định 178/2025/NĐ-CP",
    "issue_date": "19/01/2026",
    "effective_date": "19/01/2026",
    "summary": "Sửa đổi, bổ sung một số nội dung hướng dẫn thi hành Luật Quy hoạch đô thị và nông thôn.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "19/01/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 20,
    "id": "16/2025/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 16/2025/TT-BXD hướng dẫn về hồ sơ, dữ liệu và biểu mẫu quy hoạch đô thị, nông thôn",
    "field": "Đất đai - quy hoạch",
    "basis": "Luật Quy hoạch đô thị và nông thôn",
    "issue_date": "18/12/2025",
    "effective_date": "01/02/2026",
    "summary": "Hướng dẫn yêu cầu hồ sơ giấy, hồ sơ điện tử, dữ liệu GIS và mẫu biểu phục vụ lập, thẩm định, phê duyệt quy hoạch đô thị, nông thôn."
  },
  {
    "stt": 21,
    "id": "193/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định số 193/2026/NĐ-CP Quy định về quyết toán vốn đầu tư dự án",
    "field": "Thanh quyết toán",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "01/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định trình tự, thủ tục lập, thẩm tra, phê duyệt quyết toán vốn đầu tư công dự án hoàn thành; trách nhiệm của các cơ quan liên quan trong thanh quyết toán vốn đầu tư.",
    "issuer": "Chính phủ",
    "signer": "Nguyễn Văn Thắng",
    "published_date": "01/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 22,
    "id": "206/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 206/2026/NĐ-CP của Chính phủ quy định chi tiết về quản lý chi phí đầu tư xây dựng",
    "field": "Quản lý chi phí",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "15/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định về quản lý chi phí đầu tư xây dựng các dự án sử dụng vốn đầu tư công, vốn nhà nước ngoài đầu tư công; lập tổng mức đầu tư, dự toán xây dựng, quản lý định mức và giá xây dựng.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "15/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 23,
    "id": "210/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 210/2026/NĐ-CP của Chính phủ quy định chi tiết và hướng dẫn thi hành một số điều của Luật Xây dựng về hợp đồng xây dựng",
    "field": "Hợp đồng xây dựng",
    "basis": "Luật Xây dựng 135/2025",
    "issue_date": "15/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Quy định nguyên tắc ký kết, thực hiện hợp đồng xây dựng; tạm ứng, thanh toán, điều chỉnh đơn giá và tiến độ hợp đồng xây dựng đối với dự án sử dụng vốn nhà nước.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "28/06/2026",
    "gazette_no": "Số 353",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 24,
    "id": "36/2026/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 36/2026/TT-BXD hướng dẫn phương pháp xác định và quản lý chi phí đầu tư xây dựng",
    "field": "Quản lý chi phí",
    "basis": "Nghị định 206/2026/NĐ-CP",
    "issue_date": "26/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Hướng dẫn phương pháp xác định tổng mức đầu tư, dự toán xây dựng, định mức, giá xây dựng và quản lý chi phí đầu tư xây dựng.",
    "issuer": "Bộ Xây dựng",
    "signer": "Bùi Xuân Dũng",
    "published_date": "26/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 25,
    "id": "58/2024/QH15",
    "type": "Luật",
    "title": "Luật Đầu tư công số 58/2024/QH15",
    "field": "Thanh quyết toán",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "29/11/2024",
    "effective_date": "01/01/2025",
    "summary": "Quy định về quản lý nhà nước đối với đầu tư công, kế hoạch đầu tư công, chương trình, dự án đầu tư công và quyết toán vốn đầu tư công.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "29/12/2024",
    "gazette_no": "Số 1525 + 1526, 1527 + 1528",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 26,
    "id": "73/2026/TT-BTC",
    "type": "Thông tư",
    "title": "Thông tư 73/2026/TT-BTC hướng dẫn về quyết toán vốn đầu tư dự án hoàn thành",
    "field": "Thanh quyết toán",
    "basis": "Nghị định 193/2026/NĐ-CP",
    "issue_date": "25/06/2026",
    "effective_date": "01/07/2026",
    "summary": "Hướng dẫn biểu mẫu, hồ sơ và quy trình quyết toán vốn đầu tư dự án hoàn thành.",
    "issuer": "Bộ Tài chính",
    "signer": "Tạ Anh Tuấn",
    "published_date": "25/06/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 27,
    "id": "85/2025/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 85/2025/NĐ-CP hướng dẫn thi hành Luật Đầu tư công",
    "field": "Thanh quyết toán",
    "basis": "Luật Đầu tư công",
    "issue_date": "08/04/2025",
    "effective_date": "08/04/2025",
    "summary": "Quy định chi tiết thi hành một số nội dung của Luật Đầu tư công về quản lý chương trình, dự án và kế hoạch đầu tư công.",
    "issuer": "Chính phủ",
    "signer": "Hồ Đức Phớc",
    "published_date": "08/04/2025",
    "gazette_no": "Số 667 + 668",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 28,
    "id": "90/2025/QH15",
    "type": "Luật",
    "title": "Luật số 90/2025/QH15 sửa đổi, bổ sung một số điều của các luật về đầu tư, đầu tư công và lĩnh vực liên quan",
    "field": "Thanh quyết toán",
    "basis": "Luật Đầu tư công và các luật liên quan",
    "issue_date": "25/06/2025",
    "effective_date": "01/07/2025",
    "summary": "Sửa đổi, bổ sung một số quy định liên quan đến đầu tư, đầu tư công và quản lý dự án.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "16/07/2025",
    "gazette_no": "Số 907 + 908",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 29,
    "id": "72/2020/QH14",
    "type": "Luật",
    "title": "Luật Bảo vệ môi trường số 72/2020/QH14",
    "field": "Môi trường",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "17/11/2020",
    "effective_date": "01/01/2022",
    "summary": "Văn bản nền về bảo vệ môi trường, đánh giá tác động môi trường, giấy phép môi trường, đăng ký môi trường và quan trắc môi trường."
  },
  {
    "stt": 30,
    "id": "08/2022/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định số 08/2022/NĐ-CP quy định chi tiết một số điều của Luật Bảo vệ môi trường",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020",
    "issue_date": "10/01/2022",
    "effective_date": "10/01/2022",
    "summary": "Nghị định khung quy định chi tiết về phân loại dự án đầu tư theo mức độ nguy cơ ô nhiễm, trình tự cấp giấy phép môi trường và đăng ký môi trường."
  },
  {
    "stt": 31,
    "id": "05/2025/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định số 05/2025/NĐ-CP sửa đổi, bổ sung một số điều của Nghị định số 08/2022/NĐ-CP",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020",
    "issue_date": "06/01/2025",
    "effective_date": "06/01/2025",
    "summary": "Điều chỉnh quy mô, công suất các loại hình sản xuất có nguy cơ ô nhiễm lớn; sửa đổi các chỉ tiêu quan trắc chất thải tự động."
  },
  {
    "stt": 32,
    "id": "48/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định số 48/2026/NĐ-CP sửa đổi, bổ sung một số điều của Nghị định số 08/2022/NĐ-CP được sửa đổi bởi Nghị định số 05/2025/NĐ-CP",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020",
    "issue_date": "29/01/2026",
    "effective_date": "29/01/2026",
    "summary": "Sửa đổi về điều kiện vận hành thử nghiệm các công trình xử lý chất thải; làm rõ hồ sơ cấp đổi, cấp điều chỉnh giấy phép môi trường."
  },
  {
    "stt": 33,
    "id": "09/2026/TT-BNNMT",
    "type": "Thông tư",
    "title": "Thông tư số 09/2026/TT-BNNMT sửa đổi, bổ sung một số điều của Thông tư số 02/2022/TT-BTNMT",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020",
    "issue_date": "29/01/2026",
    "effective_date": "29/01/2026",
    "summary": "Quy định chi tiết tần suất quan trắc nước thải trong quá trình vận hành thử nghiệm và biểu mẫu thông báo tự công bố năng lực dịch vụ quan trắc."
  },
  {
    "stt": 42,
    "id": "07/2025/TT-BTNMT",
    "type": "Thông tư",
    "title": "Thông tư số 07/2025/TT-BTNMT sửa đổi, bổ sung một số điều của Thông tư số 02/2022/TT-BTNMT",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020; Nghị định 08/2022/NĐ-CP; Nghị định 05/2025/NĐ-CP",
    "issue_date": "28/02/2025",
    "effective_date": "28/02/2025",
    "summary": "Sửa đổi, bổ sung biểu mẫu và trình tự cấp, cấp lại, điều chỉnh, thu hồi giấy phép môi trường; cập nhật các mẫu phục vụ vận hành thử nghiệm công trình xử lý chất thải.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Lê Công Thành",
    "published_date": "Theo Công báo điện tử",
    "gazette_no": "Số 485 + 486, 487 + 488, 489 + 490",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 43,
    "id": "07/2025/TT-BNNMT",
    "type": "Thông tư",
    "title": "Thông tư số 07/2025/TT-BNNMT quy định phân cấp, phân định thẩm quyền quản lý nhà nước trong lĩnh vực môi trường và biến đổi khí hậu",
    "field": "Môi trường",
    "basis": "Nghị định 131/2025/NĐ-CP; Nghị định 136/2025/NĐ-CP",
    "issue_date": "16/06/2025",
    "effective_date": "01/07/2025",
    "summary": "Quy định phân cấp, phân định thẩm quyền quản lý nhà nước trong lĩnh vực môi trường và biến đổi khí hậu; sửa đổi một số nội dung của Thông tư 01/2022/TT-BTNMT và Thông tư 02/2022/TT-BTNMT.",
    "issuer": "Bộ Nông nghiệp và Môi trường",
    "signer": "Lê Công Thành",
    "published_date": "Theo Cổng văn bản Chính phủ",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 34,
    "id": "146/2025/QH15",
    "type": "Luật",
    "title": "Luật số 146/2025/QH15 sửa đổi, bổ sung một số điều của Luật Bảo vệ môi trường và các luật liên quan",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020",
    "issue_date": "11/12/2025",
    "effective_date": "01/01/2026",
    "summary": "Sửa đổi, bổ sung một số quy định liên quan đến bảo vệ môi trường và thủ tục môi trường của dự án đầu tư.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "22/01/2026",
    "gazette_no": "Theo Công báo/Cổng văn bản",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 35,
    "id": "49/VBHN-BNNMT",
    "type": "Văn bản hợp nhất",
    "title": "Văn bản hợp nhất 49/VBHN-BNNMT về quy định chi tiết thi hành một số điều của Luật Bảo vệ môi trường",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 2020",
    "issue_date": "17/04/2026",
    "effective_date": "Không áp dụng",
    "summary": "Văn bản hợp nhất các quy định hướng dẫn thi hành Luật Bảo vệ môi trường để thuận tiện tra cứu.",
    "issuer": "Bộ Nông nghiệp và Môi trường",
    "signer": "Đỗ Đức Duy",
    "published_date": "17/04/2026",
    "gazette_no": "Văn bản hợp nhất",
    "status": "Văn bản hợp nhất"
  },
  {
    "stt": 36,
    "id": "66.19/2026/NQ-CP",
    "type": "Nghị quyết",
    "title": "Nghị quyết số 66.19/2026/NQ-CP của Chính phủ về cắt giảm, đơn giản hóa thủ tục hành chính trong lĩnh vực môi trường",
    "field": "Môi trường",
    "basis": "Chương trình cắt giảm rào cản hành chính Chính phủ",
    "issue_date": "18/05/2026",
    "effective_date": "18/05/2026",
    "summary": "Nghị quyết quy định phân quyền, đơn giản hóa thủ tục hành chính trong lĩnh vực môi trường.",
    "issuer": "Chính phủ",
    "signer": "Nguyễn Hòa Bình",
    "published_date": "18/05/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 37,
    "id": "55/2024/QH15",
    "type": "Luật",
    "title": "Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ số 55/2024/QH15",
    "field": "Phòng cháy chữa cháy",
    "basis": "Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam",
    "issue_date": "29/11/2024",
    "effective_date": "01/07/2025",
    "summary": "Văn bản nền về phòng cháy, chữa cháy và cứu nạn, cứu hộ đối với cơ sở, công trình, phương tiện và hoạt động sản xuất kinh doanh.",
    "issuer": "Quốc hội",
    "signer": "Trần Thanh Mẫn",
    "published_date": "30/12/2024",
    "gazette_no": "Số 1535 + 1536",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 38,
    "id": "105/2025/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định số 105/2025/NĐ-CP quy định chi tiết thi hành một số điều của Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ",
    "issue_date": "15/05/2025",
    "effective_date": "01/07/2025",
    "summary": "Quy định danh mục dự án, công trình thuộc diện thẩm duyệt thiết kế về PCCC; trình tự, thủ tục kiểm tra nghiệm thu về PCCC.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "15/05/2025",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 39,
    "id": "106/2025/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 106/2025/NĐ-CP quy định xử phạt vi phạm hành chính trong lĩnh vực phòng cháy, chữa cháy và cứu nạn, cứu hộ",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ",
    "issue_date": "15/05/2025",
    "effective_date": "01/07/2025",
    "summary": "Quy định hành vi vi phạm, hình thức xử phạt, mức phạt và biện pháp khắc phục hậu quả trong lĩnh vực PCCC và cứu nạn, cứu hộ.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "15/05/2025",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 40,
    "id": "69/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 69/2026/NĐ-CP sửa đổi, bổ sung một số điều của Nghị định 106/2025/NĐ-CP",
    "field": "Phòng cháy chữa cháy",
    "basis": "Nghị định 106/2025/NĐ-CP",
    "issue_date": "17/03/2026",
    "effective_date": "01/05/2026",
    "summary": "Sửa đổi, bổ sung quy định xử phạt vi phạm hành chính trong lĩnh vực PCCC và cứu nạn, cứu hộ.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "17/03/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 41,
    "id": "66.18/2026/NQ-CP",
    "type": "Nghị quyết",
    "title": "Nghị quyết 66.18/2026/NQ-CP về cắt giảm, đơn giản hóa thủ tục hành chính trong lĩnh vực phòng cháy, chữa cháy",
    "field": "Cải cách thủ tục",
    "basis": "Chương trình cắt giảm thủ tục hành chính của Chính phủ",
    "issue_date": "18/05/2026",
    "effective_date": "18/05/2026",
    "summary": "Quy định một số giải pháp cắt giảm, đơn giản hóa thủ tục hành chính trong lĩnh vực PCCC, bao gồm các nội dung liên quan nghiệm thu và hậu kiểm.",
    "issuer": "Chính phủ",
    "signer": "Nguyễn Hòa Bình",
    "published_date": "18/05/2026",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Còn hiệu lực"
  }
];

const LOCAL_DOC_FILES = {
  "1": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/00_Dau_tu_doanh_nghiep/143_2025_QH15_Luat_Dau_tu_1.pdf"
    }
  ],
  "2": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/00_Dau_tu_doanh_nghiep/96_2026_ND-CP_Huong_dan_Luat_Dau_tu_1.pdf"
    }
  ],
  "3": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/00_Dau_tu_doanh_nghiep/59_2020_QH14_Luat_Doanh_nghiep_1.pdf"
    },
    {
      "label": "Phụ lục/tài liệu kèm",
      "path": "Tai_lieu_phap_ly_du_an/00_Dau_tu_doanh_nghiep/59_2020_QH14_Luat_Doanh_nghiep_2.pdf"
    }
  ],
  "4": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/00_Dau_tu_doanh_nghiep/76_2025_QH15_Sua_Luat_Doanh_nghiep_1.pdf"
    }
  ],
  "5": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/00_Dau_tu_doanh_nghiep/168_2025_ND-CP_Dang_ky_doanh_nghiep_1.pdf"
    }
  ],
  "6": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/01_Luat_Nghi_dinh_chung/135_2025_QH15_Luat_Xay_dung_1.pdf"
    }
  ],
  "7": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/01_Luat_Nghi_dinh_chung/209_2026_ND-CP_1.pdf"
    }
  ],
  "8": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/02_Quan_ly_hoat_dong_xay_dung/217_2026_ND-CP_1.pdf"
    },
    {
      "label": "Phụ lục PDF",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/02_Quan_ly_hoat_dong_xay_dung/217_2026_ND-CP_2.pdf"
    },
    {
      "label": "Bản DOCX",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/02_Quan_ly_hoat_dong_xay_dung/217_2026_ND-CP_696494.docx"
    }
  ],
  "9": [
    {
      "label": "Bản DOCX",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/02_Quan_ly_hoat_dong_xay_dung/43_2025_TT-BXD_684365.docx"
    }
  ],
  "10": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/207_2026_ND-CP_1.pdf"
    }
  ],
  "11": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/32_2026_TT-BXD_Chat_luong_1.pdf"
    }
  ],
  "12": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/33_2026_TT-BXD_An_toan_cong_trinh_1.pdf"
    }
  ],
  "13": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/34_2026_TT-BXD_Cap_cong_trinh_1.pdf"
    }
  ],
  "14": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/04_Nang_luc_du_lieu/111_2024_ND-CP_CSDL_xay_dung_1.pdf"
    }
  ],
  "15": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/04_Nang_luc_du_lieu/212_2026_ND-CP_1.pdf"
    },
    {
      "label": "Phụ lục",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/04_Nang_luc_du_lieu/212_2026_ND-CP_2.pdf"
    }
  ],
  "16": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/31_2024_QH15_Luat_Dat_dai_1.pdf"
    },
    {
      "label": "Tài liệu kèm 1",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/31_2024_QH15_Luat_Dat_dai_2.pdf"
    },
    {
      "label": "Tài liệu kèm 2",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/31_2024_QH15_Luat_Dat_dai_3.pdf"
    }
  ],
  "17": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/47_2024_QH15_Luat_QHDTNT_1.pdf"
    }
  ],
  "18": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/178_2025_ND-CP_QHDTNT_1.pdf"
    },
    {
      "label": "Phụ lục/tài liệu kèm",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/178_2025_ND-CP_QHDTNT_2.pdf"
    }
  ],
  "19": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/34_2026_ND-CP_Sua_ND178_1.pdf"
    }
  ],
  "20": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/16_2025_TT-BXD_QHDTNT_1.pdf"
    },
    {
      "label": "Phụ lục 1",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/16_2025_TT-BXD_QHDTNT_2.pdf"
    },
    {
      "label": "Phụ lục 2",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/16_2025_TT-BXD_QHDTNT_3.pdf"
    },
    {
      "label": "Bản DOCX local",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/16_2025_TT-BXD_663508_PLII.docx"
    }
  ],
  "21": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/193_2026_ND-CP_1.pdf"
    }
  ],
  "22": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/206_2026_ND-CP_1.pdf"
    }
  ],
  "23": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/210_2026_ND-CP_1.pdf"
    }
  ],
  "24": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_1.pdf"
    },
    {
      "label": "Phụ lục 1",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_2.pdf"
    },
    {
      "label": "Phụ lục 2",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_3.pdf"
    },
    {
      "label": "Phụ lục 3",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_4.pdf"
    },
    {
      "label": "Phụ lục 4",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_5.pdf"
    },
    {
      "label": "Phụ lục 5",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_6.pdf"
    },
    {
      "label": "Phụ lục 6",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_7.pdf"
    },
    {
      "label": "Phụ lục 7",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/36_2026_TT-BXD_Chi_phi_8.pdf"
    }
  ],
  "25": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/58_2024_QH15_Luat_Dau_tu_cong_1.pdf"
    },
    {
      "label": "Tài liệu kèm",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/58_2024_QH15_Luat_Dau_tu_cong_2.pdf"
    }
  ],
  "26": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/73_2026_TT-BTC_Quyet_toan_1.pdf"
    }
  ],
  "27": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/85_2025_ND-CP_Huong_dan_Dau_tu_cong_1.pdf"
    },
    {
      "label": "Phụ lục/tài liệu kèm",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/85_2025_ND-CP_Huong_dan_Dau_tu_cong_2.pdf"
    }
  ],
  "28": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/03_Chi_phi_hop_dong_quyet_toan/90_2025_QH15_Sua_Dau_tu_Dau_tu_cong_1.pdf"
    }
  ],
  "29": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/72_2020_QH14_Luat_BVMT_1.pdf"
    }
  ],
  "30": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/08_2022_ND-CP_1.pdf"
    },
    {
      "label": "Phụ lục",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/08_2022_ND-CP_2.pdf"
    }
  ],
  "31": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/05_2025_ND-CP_1.pdf"
    }
  ],
  "32": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/48_2026_ND-CP_1.pdf"
    }
  ],
  "33": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/09_2026_TT-BNNMT_1.pdf"
    },
    {
      "label": "Phụ lục PDF",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/09_2026_TT-BNNMT_2.pdf"
    },
    {
      "label": "Bản local",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/TT9-2026-TT-BNNMT.pdf"
    },
    {
      "label": "Phụ lục local",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/Phuluc_TT9-2026-TT-BNNMT.pdf"
    }
  ],
  "34": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/146_2025_QH15_Sua_luat_MT_1.pdf"
    }
  ],
  "35": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/49_VBHN_BNNMT_BVMT_1.pdf"
    }
  ],
  "36": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/66_19_2026_NQ-CP_1.pdf"
    },
    {
      "label": "Bản DOCX",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/66_19_2026_NQ-CP_706060.docx"
    }
  ],
  "37": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/55_2024_QH15_Luat_PCCC_CNCH_1.pdf"
    }
  ],
  "38": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/105_2025_ND-CP_1.pdf"
    }
  ],
  "39": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/106_2025_ND-CP_Xu_phat_PCCC_1.pdf"
    }
  ],
  "40": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/69_2026_ND-CP_Sua_ND106_PCCC_1.pdf"
    }
  ],
  "41": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/66_18_2026_NQ-CP_PCCC_1.pdf"
    },
    {
      "label": "Tài liệu kèm 1",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/66_18_2026_NQ-CP_PCCC_2.pdf"
    },
    {
      "label": "Tài liệu kèm 2",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/66_18_2026_NQ-CP_PCCC_3.pdf"
    },
    {
      "label": "Tài liệu kèm 3",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/66_18_2026_NQ-CP_PCCC_4.pdf"
    }
  ],
  "42": [
    {
      "label": "Công báo 485-486",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/07_2025_TT-BTNMT_Congbao_Phan_1.pdf"
    },
    {
      "label": "Công báo 487-488",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/07_2025_TT-BTNMT_Congbao_Phan_2.pdf"
    },
    {
      "label": "Công báo 489-490",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/07_2025_TT-BTNMT_Congbao_Phan_3.pdf"
    }
  ],
  "43": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/07_2025_TT-BNNMT_Phan_cap_moi_truong_BDKH.pdf"
    },
    {
      "label": "Phụ lục",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/07_2025_TT-BNNMT_Phu_luc.pdf"
    }
  ]
};
