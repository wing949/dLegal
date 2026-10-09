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
    "summary": "Văn bản cốt lõi quy định chi tiết về lập, thẩm định BCNCKT, thiết kế xây dựng triển khai sau khi dự án được phê duyệt, miễn giấy phép xây dựng và thẩm quyền cấp GPXD.",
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
    "summary": "Hướng dẫn biểu mẫu hồ sơ BCNCKT, hồ sơ thẩm định thiết kế triển khai sau khi dự án được phê duyệt và báo cáo kết quả kiểm tra công tác nghiệm thu công trình."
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
    "issue_date": "22/01/2026",
    "effective_date": "22/01/2026",
    "summary": "Sửa đổi, bổ sung một số nội dung hướng dẫn thi hành Luật Quy hoạch đô thị và nông thôn.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "22/01/2026",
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
    "title": "Nghị định số 105/2025/NĐ-CP quy định chi tiết một số điều và biện pháp thi hành Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ",
    "issue_date": "15/05/2025",
    "effective_date": "01/07/2025",
    "summary": "Quy định danh mục dự án, công trình thuộc diện thẩm duyệt thiết kế về PCCC; trình tự, thủ tục kiểm tra nghiệm thu về PCCC (được sửa đổi, bổ sung bởi Nghị định 347/2026/NĐ-CP).",
    "issuer": "Chính phủ",
    "signer": "Phạm Minh Chính",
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
    "summary": "Quy định hành vi vi phạm, hình thức xử phạt, mức phạt và biện pháp khắc phục hậu quả trong lĩnh vực PCCC và cứu nạn, cứu hộ (được sửa đổi, bổ sung bởi Nghị định 69/2026/NĐ-CP và Nghị định 347/2026/NĐ-CP).",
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
,
  {
    "stt": 42,
    "id": "07/2025/TT-BTNMT",
    "type": "Thông tư",
    "title": "Thông tư 07/2025/TT-BTNMT quy định về phân cấp quản lý môi trường đối với các hoạt động thuộc thẩm quyền",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "15/07/2025",
    "effective_date": "01/09/2025",
    "summary": "Quy định về quản lý và bảo vệ môi trường đối với các hoạt động, cơ sở sản xuất kinh doanh dịch vụ.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Đang cập nhật",
    "published_date": "20/07/2025",
    "gazette_no": "Theo Cổng thông tin Bộ TN&MT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 43,
    "id": "07/2025/TT-BNNMT",
    "type": "Thông tư",
    "title": "Thông tư 07/2025/TT-BNNMT về phân cấp quản lý môi trường và ứng phó biến đổi khí hậu trong ngành nông nghiệp",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "25/07/2025",
    "effective_date": "10/09/2025",
    "summary": "Quy định phân cấp quản lý môi trường và ứng phó biến đổi khí hậu trong ngành nông nghiệp và phát triển nông thôn.",
    "issuer": "Bộ Nông nghiệp và Phát triển nông thôn",
    "signer": "Đang cập nhật",
    "published_date": "30/07/2025",
    "gazette_no": "Theo Cổng thông tin Bộ NN&PTNT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 44,
    "id": "QCVN 01:2021/BXD",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Quy hoạch xây dựng",
    "field": "Đất đai - quy hoạch",
    "basis": "Luật Xây dựng, Luật Quy hoạch đô thị",
    "issue_date": "19/05/2021",
    "effective_date": "05/07/2021",
    "summary": "Quy định các yêu cầu kỹ thuật và quản lý bắt buộc áp dụng trong hoạt động lập, thẩm định, phê duyệt quy hoạch xây dựng.",
    "issuer": "Bộ Xây dựng",
    "signer": "Nguyễn Thanh Nghị",
    "published_date": "20/05/2021",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 45,
    "id": "TCVN 4454:2012",
    "type": "TCVN",
    "title": "Tiêu chuẩn quốc gia về Quy hoạch xây dựng nông thôn - Tiêu chuẩn thiết kế",
    "field": "Đất đai - quy hoạch",
    "basis": "Luật Xây dựng, Luật Quy hoạch",
    "issue_date": "2012",
    "effective_date": "2012",
    "summary": "Quy định các yêu cầu kỹ thuật và chỉ tiêu thiết kế đối với quy hoạch xây dựng các điểm dân cư nông thôn.",
    "issuer": "Bộ Xây dựng",
    "signer": "Theo văn bản gốc",
    "published_date": "2012",
    "gazette_no": "Theo Tổng cục Tiêu chuẩn Đo lường Chất lượng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 46,
    "id": "QCVN 02:2022/BXD",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Số liệu điều kiện tự nhiên dùng trong xây dựng",
    "field": "Hoạt động xây dựng",
    "basis": "Luật Xây dựng",
    "issue_date": "26/09/2022",
    "effective_date": "01/03/2023",
    "summary": "Quy định các số liệu tự nhiên (khí hậu, địa chất, địa chấn...) làm cơ sở cho hoạt động thiết kế và thi công công trình.",
    "issuer": "Bộ Xây dựng",
    "signer": "Nguyễn Thanh Nghị",
    "published_date": "27/09/2022",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 47,
    "id": "QCVN 03:2022/BXD",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Phân cấp công trình phục vụ thiết kế xây dựng",
    "field": "Chất lượng - thi công",
    "basis": "Luật Xây dựng",
    "issue_date": "30/11/2022",
    "effective_date": "01/06/2023",
    "summary": "Quy định nguyên tắc phân cấp công trình xây dựng theo quy mô, mức độ an toàn phục vụ công tác thiết kế, thi công và quản lý.",
    "issuer": "Bộ Xây dựng",
    "signer": "Nguyễn Thanh Nghị",
    "published_date": "01/12/2022",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 48,
    "id": "QCVN 06:2022/BXD",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về An toàn cháy cho nhà và công trình (Bản gốc)",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Xây dựng, Luật Phòng cháy và chữa cháy",
    "issue_date": "30/11/2022",
    "effective_date": "16/01/2023",
    "summary": "Quy định các yêu cầu an toàn cháy bắt buộc đối với nhà và công trình nhằm bảo vệ tính mạng con người và tài sản.",
    "issuer": "Bộ Xây dựng",
    "signer": "Nguyễn Thanh Nghị",
    "published_date": "01/12/2022",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 49,
    "id": "Sửa đổi 1:2023 QCVN 06:2022/BXD",
    "type": "QCVN",
    "title": "Sửa đổi 1:2023 Quy chuẩn kỹ thuật quốc gia về An toàn cháy cho nhà và công trình",
    "field": "Phòng cháy chữa cháy",
    "basis": "QCVN 06:2022/BXD",
    "issue_date": "16/10/2023",
    "effective_date": "01/12/2023",
    "summary": "Sửa đổi, bổ sung một số điều của QCVN 06:2022/BXD nhằm tháo gỡ khó khăn, vướng mắc về PCCC cho các công trình.",
    "issuer": "Bộ Xây dựng",
    "signer": "Nguyễn Thanh Nghị",
    "published_date": "17/10/2023",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 50,
    "id": "QCVN 03:2023/BCA",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Phương tiện phòng cháy và chữa cháy",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy và chữa cháy",
    "issue_date": "30/10/2023",
    "effective_date": "01/04/2024",
    "summary": "Quy định các yêu cầu về mức giới hạn của đặc tính kỹ thuật và quản lý hoạt động kiểm định các phương tiện PCCC.",
    "issuer": "Bộ Công an",
    "signer": "Tô Lâm",
    "published_date": "01/11/2023",
    "gazette_no": "Theo Cổng thông tin Bộ Công an",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 51,
    "id": "QCVN 10:2025/BCA",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Trang bị, bố trí phương tiện PCCC và CNCH cho nhà và công trình",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy và chữa cháy",
    "issue_date": "30/12/2025",
    "effective_date": "30/12/2025",
    "summary": "Quy định về định mức trang bị, bố trí các phương tiện PCCC và cứu nạn cứu hộ cho các loại nhà và công trình.",
    "issuer": "Bộ Công an",
    "signer": "Lương Tam Quang",
    "published_date": "31/12/2025",
    "gazette_no": "Theo Cổng thông tin Bộ Công an",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 52,
    "id": "TCVN 3890:2023",
    "type": "TCVN",
    "title": "Tiêu chuẩn quốc gia về Trang bị, bố trí phương tiện, hệ thống PCCC cho nhà và công trình",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy và chữa cháy",
    "issue_date": "2023",
    "effective_date": "2023",
    "summary": "Quy định các yêu cầu về trang bị, bố trí phương tiện, hệ thống phòng cháy và chữa cháy cho nhà và công trình.",
    "issuer": "Bộ Công an",
    "signer": "Theo văn bản gốc",
    "published_date": "2023",
    "gazette_no": "Theo Tổng cục Tiêu chuẩn Đo lường Chất lượng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 53,
    "id": "TCVN 5738:2021",
    "type": "TCVN",
    "title": "Tiêu chuẩn quốc gia về Hệ thống báo cháy tự động - Yêu cầu kỹ thuật",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy và chữa cháy",
    "issue_date": "2021",
    "effective_date": "2021",
    "summary": "Quy định các yêu cầu kỹ thuật đối với hệ thống báo cháy tự động trang bị cho các nhà và công trình.",
    "issuer": "Bộ Công An",
    "signer": "Theo văn bản gốc",
    "published_date": "2021",
    "gazette_no": "Theo Tổng cục Tiêu chuẩn Đo lường Chất lượng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 54,
    "id": "TCVN 7336:2021",
    "type": "TCVN",
    "title": "Tiêu chuẩn quốc gia về Hệ thống chữa cháy tự động bằng nước, bọt - Yêu cầu thiết kế và lắp đặt",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy và chữa cháy",
    "issue_date": "2021",
    "effective_date": "2021",
    "summary": "Quy định các yêu cầu thiết kế, lắp đặt hệ thống chữa cháy tự động bằng nước, bọt (Sprinkler, Drencher...).",
    "issuer": "Bộ Công An",
    "signer": "Theo văn bản gốc",
    "published_date": "2021",
    "gazette_no": "Theo Tổng cục Tiêu chuẩn Đo lường Chất lượng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 55,
    "id": "TCVN 13456:2022",
    "type": "TCVN",
    "title": "Tiêu chuẩn quốc gia về Phương tiện chiếu sáng sự cố và chỉ dẫn thoát nạn - Yêu cầu thiết kế, lắp đặt",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy và chữa cháy",
    "issue_date": "2022",
    "effective_date": "2022",
    "summary": "Quy định yêu cầu kỹ thuật đối với thiết kế, lắp đặt đèn sự cố và biển chỉ dẫn thoát hiểm.",
    "issuer": "Bộ Công An",
    "signer": "Theo văn bản gốc",
    "published_date": "2022",
    "gazette_no": "Theo Tổng cục Tiêu chuẩn Đo lường Chất lượng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 56,
    "id": "QCVN 05:2023/BTNMT",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Chất lượng không khí xung quanh",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "13/03/2023",
    "effective_date": "12/09/2023",
    "summary": "Quy định giá trị giới hạn các thông số chất lượng không khí xung quanh (bụi, khí độc...) nhằm bảo vệ môi trường khí.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Trần Hồng Hà",
    "published_date": "15/03/2023",
    "gazette_no": "Theo Cổng thông tin Bộ TN&MT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 57,
    "id": "QCVN 08:2023/BTNMT",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Chất lượng nước mặt",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "13/03/2023",
    "effective_date": "12/09/2023",
    "summary": "Quy định giá trị giới hạn các thông số chất lượng nước mặt để bảo vệ và quản lý nguồn nước.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Trần Hồng Hà",
    "published_date": "15/03/2023",
    "gazette_no": "Theo Cổng thông tin Bộ TN&MT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 58,
    "id": "QCVN 09:2023/BTNMT",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Chất lượng nước dưới đất",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "13/03/2023",
    "effective_date": "12/09/2023",
    "summary": "Quy định giá trị giới hạn các thông số chất lượng nguồn nước dưới đất.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Trần Hồng Hà",
    "published_date": "15/03/2023",
    "gazette_no": "Theo Cổng thông tin Bộ TN&MT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 59,
    "id": "QCVN 14:2025/BTNMT",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Nước thải sinh hoạt và nước thải đô thị, khu dân cư tập trung",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "28/02/2025",
    "effective_date": "01/09/2025",
    "summary": "Quy định giá trị giới hạn cho phép của các thông số ô nhiễm trong nước thải sinh hoạt xả ra nguồn tiếp nhận.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Đỗ Đức Duy",
    "published_date": "01/03/2025",
    "gazette_no": "Theo Cổng thông tin Bộ TN&MT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 60,
    "id": "QCVN 40:2025/BTNMT",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Nước thải công nghiệp",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường",
    "issue_date": "28/02/2025",
    "effective_date": "01/09/2025",
    "summary": "Quy định giá trị giới hạn cho phép của các thông số ô nhiễm trong nước thải công nghiệp xả ra nguồn tiếp nhận.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Đỗ Đức Duy",
    "published_date": "01/03/2025",
    "gazette_no": "Theo Cổng thông tin Bộ TN&MT",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 61,
    "id": "QCVN 05A:2020/BCT",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về An toàn hóa chất nguy hiểm",
    "field": "Môi trường",
    "basis": "Luật Hóa chất",
    "issue_date": "21/12/2020",
    "effective_date": "01/07/2021",
    "summary": "Quy định các yêu cầu kỹ thuật an toàn trong sản xuất, kinh doanh, bảo quản và vận chuyển hóa chất nguy hiểm.",
    "issuer": "Bộ Công Thương",
    "signer": "Trần Tuấn Anh",
    "published_date": "22/12/2020",
    "gazette_no": "Theo Cổng thông tin Bộ Công Thương",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 62,
    "id": "Sửa đổi 1:2024 QCVN 05A:2020/BCT",
    "type": "QCVN",
    "title": "Quy chuẩn sửa đổi an toàn hóa chất nguy hiểm (ban hành kèm Thông tư 19/2024/TT-BCT)",
    "field": "Môi trường",
    "basis": "QCVN 05A:2020/BCT",
    "issue_date": "10/10/2024",
    "effective_date": "15/04/2025",
    "summary": "Sửa đổi, bổ sung quy chuẩn an toàn hóa chất về thu gom hóa chất, cửa thoát hiểm, và tiêu chuẩn PCCC trong kho hóa chất.",
    "issuer": "Bộ Công Thương",
    "signer": "Nguyễn Hồng Diên",
    "published_date": "12/10/2024",
    "gazette_no": "Theo Cổng thông tin Bộ Công Thương",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 63,
    "id": "46/2026/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 46/2026/TT-BXD ban hành QCVN 01:2026/BXD Quy chuẩn kỹ thuật quốc gia về Quy hoạch đô thị và nông thôn",
    "field": "Đất đai - quy hoạch",
    "basis": "Luật Quy hoạch đô thị và nông thôn; Luật Tiêu chuẩn và quy chuẩn kỹ thuật",
    "issue_date": "30/06/2026",
    "effective_date": "01/01/2027",
    "summary": "Ban hành QCVN 01:2026/BXD về quy hoạch đô thị và nông thôn; QCVN 01:2021/BXD vẫn áp dụng đến trước ngày 01/01/2027.",
    "issuer": "Bộ Xây dựng",
    "signer": "Đang cập nhật",
    "published_date": "30/06/2026",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Chưa có hiệu lực"
  },
  {
    "stt": 64,
    "id": "QCVN 01:2026/BXD",
    "type": "QCVN",
    "title": "Quy chuẩn kỹ thuật quốc gia về Quy hoạch đô thị và nông thôn",
    "field": "Đất đai - quy hoạch",
    "basis": "Thông tư 46/2026/TT-BXD",
    "issue_date": "30/06/2026",
    "effective_date": "01/01/2027",
    "summary": "Quy định các yêu cầu kỹ thuật quốc gia về quy hoạch đô thị và nông thôn; thay thế QCVN 01:2021/BXD từ ngày 01/01/2027.",
    "issuer": "Bộ Xây dựng",
    "signer": "Đang cập nhật",
    "published_date": "30/06/2026",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Chưa có hiệu lực"
  },
  {
    "stt": 65,
    "id": "71/2024/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định 71/2024/NĐ-CP quy định về giá đất",
    "field": "Đất đai - quy hoạch",
    "basis": "Luật Đất đai 31/2024/QH15",
    "issue_date": "27/06/2024",
    "effective_date": "01/08/2024",
    "summary": "Quy định phương pháp định giá đất; xây dựng, điều chỉnh bảng giá đất; xác định giá đất cụ thể và điều kiện hành nghề tư vấn xác định giá đất.",
    "issuer": "Chính phủ",
    "signer": "Trần Hồng Hà",
    "published_date": "27/06/2024",
    "gazette_no": "Theo Cổng văn bản Chính phủ",
    "status": "Hết hiệu lực một phần"
  },
  {
    "stt": 66,
    "id": "24/2026/TT-BXD",
    "type": "Thông tư",
    "title": "Thông tư 24/2026/TT-BXD sửa đổi, bổ sung một số điều của các Thông tư để phân cấp, cắt giảm, đơn giản hóa thủ tục hành chính trong lĩnh vực đăng kiểm, đường bộ, đường sắt, quy hoạch đô thị và nông thôn thuộc phạm vi quản lý của Bộ Xây dựng",
    "field": "Đất đai - quy hoạch",
    "basis": "Nghị định 33/2025/NĐ-CP; Nghị quyết 24/2026/NQ-CP",
    "issue_date": "20/05/2026",
    "effective_date": "01/06/2026",
    "summary": "Sửa đổi, bổ sung các thủ tục hành chính thuộc phạm vi quản lý của Bộ Xây dựng; riêng Chương VII và Chương VIII có hiệu lực từ ngày 01/07/2026.",
    "issuer": "Bộ Xây dựng",
    "signer": "Nguyễn Xuân Sang",
    "published_date": "20/05/2026",
    "gazette_no": "Theo Cổng thông tin Bộ Xây dựng",
    "status": "Còn hiệu lực"
  },
  {
    "stt": 67,
    "id": "02/2022/TT-BTNMT",
    "type": "Thông tư",
    "title": "Thông tư 02/2022/TT-BTNMT quy định chi tiết thi hành một số điều của Luật Bảo vệ môi trường",
    "field": "Môi trường",
    "basis": "Luật Bảo vệ môi trường 72/2020/QH14; Nghị định 08/2022/NĐ-CP",
    "issue_date": "10/01/2022",
    "effective_date": "10/01/2022",
    "summary": "Quy định chi tiết biểu mẫu, quy trình môi trường, vận hành thử nghiệm công trình xử lý chất thải, quan trắc môi trường và quản lý chất thải.",
    "issuer": "Bộ Tài nguyên và Môi trường",
    "signer": "Võ Tuấn Nhân",
    "published_date": "10/01/2022",
    "gazette_no": "Theo Cổng thông tin Bộ Tài nguyên và Môi trường",
    "status": "Hết hiệu lực một phần"
  },
  {
    "stt": 68,
    "id": "347/2026/NĐ-CP",
    "type": "Nghị định",
    "title": "Nghị định số 347/2026/NĐ-CP sửa đổi, bổ sung một số điều của Nghị định 169/2025/NĐ-CP, Nghị định 105/2025/NĐ-CP, Nghị định 106/2025/NĐ-CP, Nghị định 282/2025/NĐ-CP",
    "field": "Phòng cháy chữa cháy",
    "basis": "Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Luật Dữ liệu 60/2024/QH15; Luật Xử lý vi phạm hành chính",
    "issue_date": "08/09/2026",
    "effective_date": "15/09/2026",
    "summary": "Sửa đổi, bổ sung một số điều của Nghị định 105/2025/NĐ-CP về thẩm định thiết kế PCCC, bãi bỏ kiểm tra nghiệm thu Công an tại Điều 10 (chủ đầu tư tự nghiệm thu và khai báo CSDL PCCC), thay thế Phụ lục III, Mẫu PC11, PC12, bổ sung Mẫu PC24 quản lý phương tiện PCCC; sửa đổi quy định xử phạt vi phạm PCCC tại Nghị định 106/2025/NĐ-CP và dịch vụ dữ liệu tại Nghị định 169/2025/NĐ-CP.",
    "issuer": "Chính phủ",
    "signer": "Phạm Gia Túc",
    "published_date": "08/09/2026",
    "gazette_no": "Theo Cổng thông tin điện tử Chính phủ",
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
    },
    {
      "label": "Bản DOCX có lớp chữ",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/01_Luat_Nghi_dinh_chung/135_2025_QH15_675213.docx"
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
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/207_2026_ND-CP_1.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX dùng để trích xuất",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/03_Chat_luong_thi_cong_bao_tri/207_2026_ND-CP_701883.docx"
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
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/178_2025_ND-CP_QHDTNT_1.pdf",
      "extract": false
    },
    {
      "label": "Phụ lục/tài liệu kèm",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/178_2025_ND-CP_QHDTNT_2.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX dùng để trích xuất",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/178_2025_ND-CP_641752.docx"
    }
  ],
  "19": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/34_2026_ND-CP_Sua_ND178_1.pdf"
    },
    {
      "label": "Bản DOCX có lớp chữ",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/34_2026_ND-CP_690750.docx"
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
    },
    {
      "label": "Bản DOCX có lớp chữ",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/72_2020_QH14_431147.docx"
    }
  ],
  "30": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/08_2022_ND-CP_1.pdf",
      "extract": false
    },
    {
      "label": "Phụ lục",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/08_2022_ND-CP_2.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX dùng để trích xuất",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/08_2022_ND-CP_479457.docx"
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
    },
    {
      "label": "Bản DOCX có lớp chữ",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/48_2026_ND-CP_692989.docx"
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
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/105_2025_ND-CP_1.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX dùng để trích xuất",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/105_2025_ND-CP_657317.docx"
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
,
  "44": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/QCVN_01_2021_BXD.pdf"
    }
  ],
  "45": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/TCVN_4454_2012.pdf"
    }
  ],
  "46": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/QCVN_02_2022_BXD.pdf"
    }
  ],
  "47": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/QCVN_03_2022_BXD.pdf"
    }
  ],
  "48": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/QCVN_06_2022_BXD.pdf"
    }
  ],
  "49": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/01_Xay_dung/QCVN_06_2022_BXD_Sua_doi_1_2023.pdf"
    }
  ],
  "50": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/QCVN_03_2023_BCA.pdf"
    }
  ],
  "51": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/QCVN_10_2025_BCA.pdf"
    }
  ],
  "52": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/TCVN_3890_2023.pdf"
    }
  ],
  "53": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/TCVN_5738_2021.pdf"
    }
  ],
  "54": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/TCVN_7336_2021.pdf"
    }
  ],
  "55": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/TCVN_13456_2022.pdf"
    }
  ],
  "56": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_05_2023_BTNMT.pdf"
    }
  ],
  "57": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_08_2023_BTNMT.pdf"
    }
  ],
  "58": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_09_2023_BTNMT.pdf"
    }
  ],
  "59": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_14_2025_BTNMT.pdf"
    }
  ],
  "60": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_40_2025_BTNMT.pdf"
    }
  ],
  "61": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_05A_2020_BCT.pdf"
    }
  ],
  "62": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/QCVN_05A_2020_BCT_Sua_doi_1_2024.pdf"
    }
  ],
  "63": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/46_2026_TT-BXD_QCVN_01_2026_BXD.pdf"
    }
  ],
  "64": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/46_2026_TT-BXD_QCVN_01_2026_BXD.pdf"
    }
  ],
  "65": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/71_2024_ND-CP_599145.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX dùng để trích xuất",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/71_2024_ND-CP_599145.docx"
    }
  ],
  "66": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/24_2026_TT-BXD_707066.pdf"
    },
    {
      "label": "Bản DOCX có lớp chữ",
      "path": "Tai_lieu_phap_ly_du_an/02_Quy_hoach_dat_dai/24_2026_TT-BXD_707066.docx"
    }
  ],
  "67": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/02_2022_TT-BTNMT_500694.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX dùng để trích xuất",
      "path": "Tai_lieu_phap_ly_du_an/04_Moi_truong/02_2022_TT-BTNMT_500694.docx"
    }
  ],
  "68": [
    {
      "label": "PDF văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/347_2026_ND-CP_724038.pdf",
      "extract": false
    },
    {
      "label": "Bản DOCX văn bản",
      "path": "Tai_lieu_phap_ly_du_an/05_PCCC/347_2026_ND-CP_724038.docx"
    }
  ]
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LEGAL_DOCS, LOCAL_DOC_FILES };
}
