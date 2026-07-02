const LEGAL_BASIS_EXTRACTS = [
    {
        "key":  "Phụ lục VI phần A mục II NQ 66.19/2026/NQ-CP",
        "docId":  "66.19/2026/NQ-CP",
        "title":  "66.19/2026/NQ-CP - Phụ lục VI phần A mục II NQ 66.19/2026/NQ-CP",
        "content":  "mục II"
    },
    {
        "key":  "Phụ lục II Phần 1 mục 2 TT 16/2025/TT-BXD",
        "docId":  "16/2025/TT-BXD",
        "title":  "16/2025/TT-BXD - Phụ lục II Phần 1 mục 2 TT 16/2025/TT-BXD",
        "content":  "PHỤ LỤC II Quy định chi tiết về cơ sở dữ liệu quy hoạch đô thị và nông thôn (Ban hành kèm theo Thông tư số /2025/TT-BXD ngày /6/2025 của Bộ trưởng Bộ Xây dựng) Phần"
    },
    {
        "key":  "Phụ lục II Phần 1 mục 3, 6 TT 16/2025/TT-BXD",
        "docId":  "16/2025/TT-BXD",
        "title":  "16/2025/TT-BXD - Phụ lục II Phần 1 mục 3, 6 TT 16/2025/TT-BXD",
        "content":  "PHỤ LỤC II Quy định chi tiết về cơ sở dữ liệu quy hoạch đô thị và nông thôn (Ban hành kèm theo Thông tư số /2025/TT-BXD ngày /6/2025 của Bộ trưởng Bộ Xây dựng) Phần"
    },
    {
        "key":  "điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 35 khoản 2 điểm đ",
        "content":  "đ) Các văn bản thỏa thuận, xác nhận về đấu nối hạ tầng kỹ thuật của dự án; văn bản chấp thuận độ cao công trình theo quy định của Chính phủ về quản lý độ cao chướng ngại vật hàng không và các trận địa quản lý, bảo vệ vùng trời tại Việt Nam (trường hợp dự án không thuộc khu vực hoặc đối tượng có yêu cầu lấy ý kiến thống nhất về bề mặt quản lý độ cao công trình tại giai đoạn phê duyệt quy hoạch xây dựng) (nếu có);"
    },
    {
        "key":  "Phụ lục IX phần B mục II khoản 2 NQ 66.19/2026/NQ-CP",
        "docId":  "66.19/2026/NQ-CP",
        "title":  "66.19/2026/NQ-CP - Phụ lục IX phần B mục II khoản 2 NQ 66.19/2026/NQ-CP",
        "content":  "2. Điều khoản chuyển tiếp:"
    },
    {
        "key":  "điểm i khoản 1 Điều 26 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 26 khoản 1 điểm i",
        "content":  "i) Quy hoạch chi tiết hoặc quy hoạch tổng mặt bằng theo pháp luật về quy hoạch đô thị và nông thôn đối với các dự án còn lại."
    },
    {
        "key":  "điểm d khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 35 khoản 2 điểm d",
        "content":  "d) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này ;"
    },
    {
        "key":  "khoản 1 Điều 38 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 1",
        "content":  "1. Hồ sơ trình thẩm định được xem là hợp lệ khi: a) Có đủ các hồ sơ, tài liệu quy định tại khoản 2 Điều này, đúng quy cách, được trình bày với ngôn ngữ chính là tiếng Việt và được cơ quan chuẩn bị dự án kiểm tra, xác nhận; b) Các giấy tờ, tài liệu quy định tại khoản 2 Điều này nộp trực tiếp hoặc qua dịch vụ bưu chính phải có xác nhận của cơ quan chuẩn bị dự án; trường hợp nộp trực tuyến phải được ký chữ ký số theo quy định."
    },
    {
        "key":  "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 35 khoản 2",
        "content":  "2. Hồ sơ trình thẩm định Báo cáo nghiên cứu khả thi gồm: Tờ trình thẩm định theo quy định tại Mẫu số 01 Phụ lục I ban hành kèm theo Nghị định này, hồ sơ Báo cáo nghiên cứu khả thi và các tài liệu, văn bản pháp lý kèm theo, cụ thể: a) Văn bản về chủ trương đầu tư xây dựng dự án hoặc văn bản phê duyệt thông tin dự án hoặc quyết định phê duyệt Đề án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng đối với dự án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng theo quy định của pháp luật về lâm nghiệp; b) Giấy phép đầu tư, Giấy chứng nhận ưu đãi đầu tư, Giấy chứng nhận đầu tư, Giấy chứng nhận đăng ký đầu tư, Quyết định phê duyệt kết quả trúng đấu giá quyền sử dụng đất, trúng đấu thầu dự án có sử dụng đất hoặc văn bản pháp lý khác có giá trị tương đương đối với dự án thuộc trường hợp được chuyển tiếp theo quy định pháp luật về đầu tư không có yêu cầu phải thực hiện chấp thuận chủ trương đầu tư; c) Văn bản phê duyệt phương án thiết kế kiến trúc được lựa chọn theo pháp luật về kiến trúc thông qua thi tuyển và bản vẽ kèm theo (nếu có yêu cầu thi tuyển); d) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này ; đ) Các văn bản thỏa thuận, xác nhận về đấu nối hạ tầng kỹ thuật của dự án; văn bản chấp thuận độ cao công trình theo quy định của Chính phủ về quản lý độ cao chướng ngại vật hàng không và các trận địa quản lý, bảo vệ vùng trời tại Việt Nam (trường hợp dự án không thuộc khu vực hoặc đối tượng có yêu cầu lấy ý kiến thống nhất về bề mặt quản lý độ cao công trình tại giai đoạn phê duyệt quy hoạch xây dựng) (nếu có); e) Các văn bản pháp lý, tài liệu khác có liên quan (nếu có); g) Hồ sơ khảo sát xây dựng được phê duyệt; h) Báo cáo nghiên cứu khả thi (gồm thuyết minh và hồ sơ thiết kế xây dựng được lập tại Báo cáo nghiên cứu khả thi); Báo cáo kết quả thẩm tra thiết kế xây dựng theo Mẫu số 02 Phụ lục I ban hành kèm theo Nghị định này (nếu có); i) Đối với dự án đầu tư xây dựng tuyến đường sắt có yêu cầu chấp thuận danh mục tiêu chuẩn theo quy định của pháp luật về đường sắt, hồ sơ trình thẩm định phải có văn bản chấp thuận danh mục tiêu chuẩn của cơ quan có thẩm quyền; k) Đối với dự án quy định tại điểm a, b và c khoản 1 Điều 17 Luật Xây dựng năm 2025 , ngoài các nội dung quy định nêu trên, hồ sơ trình thẩm định phải có các nội dung sau: tổng mức đầu tư; các thông tin, số liệu có liên quan về giá, định mức, báo giá, kết quả thẩm định giá (nếu có) để xác định tổng mức đầu tư; l) Đối với dự án có vi phạm hành chính về xây dựng đã bị xử phạt và biện pháp khắc phục hậu quả có yêu cầu thực hiện thẩm định, thẩm định điều chỉnh, cấp giấy phép xây dựng hoặc điều chỉnh giấy phép xây dựng, hồ sơ trình thẩm định còn phải có các nội dung: Báo cáo của chủ đầu tư về quá trình thực hiện dự án, tình hình thực tế thi công các công trình xây dựng của dự án đến thời điểm trình thẩm định; biên bản, quyết định xử phạt vi phạm hành chính của cấp có thẩm quyền; Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của phần công trình đã thi công xây dựng; m) Đối với dự án sửa chữa, cải tạo, hồ sơ trình thẩm định còn phải có các nội dung: Hồ sơ khảo sát hiện trạng, Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của công trình (trường hợp nội dung sửa chữa, cải tạo có liên quan)."
    },
    {
        "key":  "Mẫu số 01 Phụ lục I",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Mẫu số 01 Phụ lục I",
        "content":  "Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 35 khoản 2 điểm h",
        "content":  "h) Báo cáo nghiên cứu khả thi (gồm thuyết minh và hồ sơ thiết kế xây dựng được lập tại Báo cáo nghiên cứu khả thi); Báo cáo kết quả thẩm tra thiết kế xây dựng theo Mẫu số 02 Phụ lục I ban hành kèm theo Nghị định này (nếu có);"
    },
    {
        "key":  "Mẫu số 02 Phụ lục I",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Mẫu số 02 Phụ lục I",
        "content":  "Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 1 Điều 32 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 32 khoản 1",
        "content":  "1. Cơ quan, tổ chức, cá nhân tham gia hoạt động xây dựng trên lãnh thổ Việt Nam."
    },
    {
        "key":  "Phụ lục IV mục II NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Phụ lục IV mục II NĐ 217/2026/NĐ-CP",
        "content":  "mục II, III, IV, V, VI, VII Phụ lục này . II. DỰ ÁN ĐẦU TƯ XÂY DỰNG CÔNG TRÌNH CÔNG NGHIỆP Dự án đầu tư xây dựng công trình công nghiệp là dự án được đầu tư xây dựng nhằm phục vụ cho việc khai thác, sản xuất ra các loại nguyên liệu, vật liệu, sản phẩm, năng lượng, gồm:"
    },
    {
        "key":  "khoản 3 Điều 32",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 32 khoản 3",
        "content":  "3. Cơ quan chuyên môn về xây dựng, cơ quan chuyên môn trực thuộc người quyết định đầu tư."
    },
    {
        "key":  "khoản 5, 6 Điều 73 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 73 khoản 5",
        "content":  "5. Khi lập Báo cáo nghiên cứu khả thi hoặc Báo cáo kinh tế - kỹ thuật, cơ quan chuẩn bị dự án được thay đổi một số nội dung so với quy hoạch sử dụng làm căn cứ lập dự án, văn bản phê duyệt hoặc chấp thuận chủ trương đầu tư mà vẫn được coi là phù hợp với quy hoạch, chủ trương đầu tư, cụ thể sau: a) Đối với các công trình không theo tuyến xác định tại quy hoạch đô thị và nông thôn: điều chỉnh về bố cục, hình khối, thông số kỹ thuật công trình khi bảo đảm các chỉ tiêu, thông số trong quy hoạch đô thị và nông thôn được duyệt về chỉ tiêu sử dụng đất, chỉ giới xây dựng, quy định về quản lý không gian và thiết kế đô thị, quy chế quản lý kiến trúc (nếu có), quy chuẩn kỹ thuật về quy hoạch xây dựng; b) Đối với công trình theo tuyến: điều chỉnh ranh giới, diện tích sử dụng đất; điều chỉnh cục bộ hướng tuyến, điểm khống chế để đảm bảo yêu cầu về kỹ thuật khi không làm thay đổi mục tiêu dự án, bảo đảm các yêu cầu nêu tại quy hoạch được cấp có thẩm quyền phê duyệt hoặc phương án tuyến công trình, vị trí công trình, tổng mặt bằng được cơ quan có thẩm quyền chấp thuận; c) Điều chỉnh một số chỉ tiêu, thông số trong văn bản về quyết định hoặc chấp thuận chủ trương đầu tư được duyệt khi không thuộc trường hợp có yêu cầu phải điều chỉnh chủ trương đầu tư theo pháp luật về đầu tư, đầu tư công, đầu tư theo phương thức đối tác công tư. Điều 28. Tách dự án thành phần, phân kỳ đầu tư 1. Theo hình thức đầu tư, việc tách dự án thành phần, dự án thành phần độc lập, dự án bồi thường, hỗ trợ, tái định cư, giải phóng mặt bằng độc lập phải tuân thủ quy định pháp luật về đầu tư công, đầu tư theo phương thức đối tác công tư, pháp luật về đầu tư và các quy định pháp luật có liên quan. 2. Trường hợp tách dự án thành phần, dự án thành phần độc lập, dự án bồi thường, hỗ trợ, tái định cư, giải phóng mặt bằng độc lập tại giai đoạn lập Báo cáo nghiên cứu tiền khả thi hoặc lập đề xuất dự án, các dự án này được xác định tại quyết định hoặc văn bản chấp thuận chủ trương đầu tư hoặc văn bản phê duyệt thông tin dự án của cơ quan có thẩm quyền. 3. Việc tách dự án thành phần, dự án thành phần độc lập trong giai đoạn lập Báo cáo nghiên cứu khả thi, Báo cáo kinh tế - kỹ thuật, quyết định đầu tư do người quyết định đầu tư quyết định, được quy định như sau: a) Việc tách dự án thành phần phải bảo đảm các yêu cầu nêu tại quyết định hoặc chấp thuận chủ trương đầu tư hoặc văn bản phê duyệt thông tin dự án hoặc quy định của pháp luật có liên quan (nếu có); b) Việc tách dự án thành phần phải bảo đảm sự thống nhất, đồng bộ về nội dung, cơ sở tính toán giữa các dự án thành phần, việc kết nối, vận hành của toàn bộ dự án; c) Đối với dự án thành phần độc lập phải đáp ứng yêu cầu về vận hành, khai thác độc lập và được quản lý như dự án độc lập. Quy mô dự án thành phần độc lập không thuộc trường hợp được lập Báo cáo kinh tế - kỹ thuật theo quy định tại khoản 2 Điều 27 Nghị định này . Đối với dự án đầu tư xây dựng khu đô thị, khu nhà ở, khu chức năng, trong các dự án thành phần độc lập phải có một dự án thành phần được lập cho toàn bộ các công trình hạ tầng kỹ thuật dùng chung của dự án và một số công trình xây dựng khác (nếu có). 4. Việc phân kỳ đầu tư được thể hiện trong Báo cáo nghiên cứu khả thi và quyết định đầu tư xây dựng. Việc phân kỳ đầu tư phải phù hợp với thời gian thực hiện dự án và nội dung về phân kỳ đầu tư trong nội dung quyết định hoặc chấp thuận chủ trương đầu tư xây dựng hoặc văn bản phê duyệt thông tin dự án (nếu có). Điều 29. Nội dung Báo cáo nghiên cứu khả thi 1. Thuyết minh của Báo cáo nghiên cứu khả thi dự án đầu tư công gồm các nội dung sau: a) Sự cần thiết, mục tiêu đầu tư xây dựng, quy mô công suất; đánh giá sự phù hợp với chủ trương đầu tư hoặc văn bản phê duyệt thông tin dự án (nếu có); b) Địa điểm xây dựng, diện tích và chức năng sử dụng đất; đánh giá sự phù hợp với quy hoạch sử dụng làm căn cứ lập dự án và quy hoạch có liên quan; c) Phân tích các yếu tố đảm bảo thực hiện dự án về điều kiện tự nhiên, điều kiện kinh tế - kỹ thuật, sử dụng tài nguyên, sử dụng lao động, lựa chọn công nghệ, thiết bị, giải pháp tổ chức quản lý thực hiện dự án, khai thác, sử dụng; d) Phương án phân chia dự án thành phần, dự án thành phần độc lập, phân kỳ đầu tư (nếu có); đ) Đánh giá tác động môi trường và việc bảo vệ môi trường (trường hợp có yêu cầu lập Báo cáo riêng theo pháp luật về bảo vệ môi trường, nội dung thuyết minh chỉ nêu kết quả thực hiện); e) Phương án tổng thể bồi thường, hỗ trợ và tái định cư (nếu có); g) Dự kiến thời gian thực hiện dự án; các mốc thời gian chính thực hiện theo yêu cầu tại chủ trương đầu tư (nếu có); h) Tổng mức đầu tư xây dựng của dự án theo quy định của Chính phủ về quản lý chi phí đầu tư xây dựng; i) Nguồn vốn, khả năng thu hồi vốn (nếu có); phân tích tài chính, rủi ro; chi phí khai thác, sử dụng công trình; khả năng đáp ứng về nguồn vốn cho khai thác, bảo trì công trình; k) Đánh giá hiệu quả kinh tế - xã hội, việc bảo đảm quốc phòng - an ninh của dự án; l) Phương án đào tạo, chuyển giao công nghệ, vận hành khai thác, duy tu bảo trì (nếu có); m) Kiến nghị các cơ chế phối hợp, chính sách ưu đãi, hỗ trợ thực hiện dự án; n) Các nội dung cần thiết khác; o) Đối với trường hợp lập thiết kế FEED hoặc thiết kế kỹ thuật tại Báo cáo nghiên cứu khả thi và lựa chọn nhà thầu ngay sau khi phê duyệt dự án: đề xuất kế hoạch tổng thể lựa chọn nhà thầu, phương án phân chia các gói thầu thi công xây dựng, gói thầu EPC, EC, EP; p) Đối với dự án đầu tư xây dựng tại đô thị phải có nội dung về phát triển đô thị tăng trưởng xanh, đối với dự án đầu tư xây dựng công trình hạ tầng đô thị, dự án đầu tư xây dựng khu đô thị, dự án đầu tư xây dựng nhà ở tại đô thị thì còn phải có nội dung về thích ứng biến đổi khí hậu theo quy định của pháp luật về quản lý, phát triển đô thị. 2. Thuyết minh của Báo cáo nghiên cứu khả thi dự án đầu tư kinh doanh phải thể hiện được các nội dung quy định tại điểm a, b, c, d, đ, e, g và p khoản 1 Điều này và các nội dung theo yêu cầu của người quyết định đầu tư. 3. Ngoài các quy định chung theo khoản 1, khoản 2 Điều này, Báo cáo nghiên cứu khả thi dự án đầu tư xây dựng nhà ở, khu đô thị còn phải thuyết minh rõ các nội dung sau: a) Sự phù hợp về số lượng, diện tích các loại nhà ở với chương trình, kế hoạch phát triển nhà ở theo quy định pháp luật về nhà ở; sự tương thích của số lượng các loại nhà ở với chỉ tiêu dân số theo quy hoạch sử dụng làm căn cứ lập dự án. Trường hợp dự án tại đô thị thì phải có thuyết minh việc triển khai dự án đáp ứng mục tiêu, định hướng phát triển đô thị theo chương trình phát triển đô thị và việc kết nối hệ thống hạ tầng kỹ thuật của dự án với khu vực bên ngoài dự án; b) Kế hoạch xây dựng và hoàn thành các công trình hạ tầng kỹ thuật trước khi khai thác nhà ở (nếu có), công trình hạ tầng xã hội và các công trình khác trong dự án; c) Kế hoạch và danh mục các khu vực hoặc công trình, dịch vụ công ích mà chủ đầu tư phải bàn giao cho Nhà nước quản lý, khai thác, sử dụng hoặc được thực hiện quản lý, khai thác, sử dụng sau khi đã hoàn thành việc đầu tư xây dựng (nếu có yêu cầu); trách nhiệm của chủ đầu tư và các bên liên quan trong việc bàn giao, khai thác, sử dụng. Các nội dung về tiến độ xây dựng và đưa công trình vào hoạt động, trách nhiệm của chủ đầu tư, cơ quan có liên quan trong việc bàn giao công trình xây dựng trong Báo cáo nghiên cứu khả thi phải phù hợp với chủ trương đầu tư (nếu có). 4. Trường hợp lập theo dự án thành phần hoặc theo giai đoạn thực hiện, tại Báo cáo nghiên cứu khả thi phải thuyết minh rõ các nội dung sau: a) Mục tiêu, quy mô, thời gian thực hiện của dự án; b) Mục tiêu, quy mô, thời gian thực hiện dự án thành phần; sự phù hợp của thời gian thực hiện dự án thành phần với thời gian thực hiện của toàn bộ dự án (trường hợp phân chia theo dự án thành phần); c) Phương án phân chia giai đoạn thực hiện đảm bảo thời gian thực hiện của toàn dự án, phù hợp với chủ trương đầu tư được phê duyệt (trường hợp chia giai đoạn thực hiện); d) Việc bảo đảm kết nối, vận hành toàn bộ dự án; đ) Việc bàn giao công trình, dịch vụ công ích quy định tại điểm b khoản 3 Điều này theo dự án thành phần. 5. Trường hợp lập dự án đầu tư xây dựng hạ tầng kỹ thuật theo quy định tại khoản 2 Điều 28 Nghị định này còn phải nêu rõ danh mục, quy mô, thời gian thực hiện của các dự án thành phần còn lại; các giải pháp bảo đảm đồng bộ hạ tầng kỹ thuật và hạ tầng xã hội (nếu có) của toàn bộ dự án."
    },
    {
        "key":  "điểm a khoản 5 Điều 73 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 73 khoản 5 điểm a",
        "content":  "a) Đối với các công trình không theo tuyến xác định tại quy hoạch đô thị và nông thôn: điều chỉnh về bố cục, hình khối, thông số kỹ thuật công trình khi bảo đảm các chỉ tiêu, thông số trong quy hoạch đô thị và nông thôn được duyệt về chỉ tiêu sử dụng đất, chỉ giới xây dựng, quy định về quản lý không gian và thiết kế đô thị, quy chế quản lý kiến trúc (nếu có), quy chuẩn kỹ thuật về quy hoạch xây dựng;"
    },
    {
        "key":  "điểm c khoản 5 Điều 73 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 73 khoản 5 điểm c",
        "content":  "c) Điều chỉnh một số chỉ tiêu, thông số trong văn bản về quyết định hoặc chấp thuận chủ trương đầu tư được duyệt khi không thuộc trường hợp có yêu cầu phải điều chỉnh chủ trương đầu tư theo pháp luật về đầu tư, đầu tư công, đầu tư theo phương thức đối tác công tư. Điều 28. Tách dự án thành phần, phân kỳ đầu tư 1. Theo hình thức đầu tư, việc tách dự án thành phần, dự án thành phần độc lập, dự án bồi thường, hỗ trợ, tái định cư, giải phóng mặt bằng độc lập phải tuân thủ quy định pháp luật về đầu tư công, đầu tư theo phương thức đối tác công tư, pháp luật về đầu tư và các quy định pháp luật có liên quan. 2. Trường hợp tách dự án thành phần, dự án thành phần độc lập, dự án bồi thường, hỗ trợ, tái định cư, giải phóng mặt bằng độc lập tại giai đoạn lập Báo cáo nghiên cứu tiền khả thi hoặc lập đề xuất dự án, các dự án này được xác định tại quyết định hoặc văn bản chấp thuận chủ trương đầu tư hoặc văn bản phê duyệt thông tin dự án của cơ quan có thẩm quyền. 3. Việc tách dự án thành phần, dự án thành phần độc lập trong giai đoạn lập Báo cáo nghiên cứu khả thi, Báo cáo kinh tế - kỹ thuật, quyết định đầu tư do người quyết định đầu tư quyết định, được quy định như sau: a) Việc tách dự án thành phần phải bảo đảm các yêu cầu nêu tại quyết định hoặc chấp thuận chủ trương đầu tư hoặc văn bản phê duyệt thông tin dự án hoặc quy định của pháp luật có liên quan (nếu có); b) Việc tách dự án thành phần phải bảo đảm sự thống nhất, đồng bộ về nội dung, cơ sở tính toán giữa các dự án thành phần, việc kết nối, vận hành của toàn bộ dự án; c) Đối với dự án thành phần độc lập phải đáp ứng yêu cầu về vận hành, khai thác độc lập và được quản lý như dự án độc lập. Quy mô dự án thành phần độc lập không thuộc trường hợp được lập Báo cáo kinh tế - kỹ thuật theo quy định tại khoản 2 Điều 27 Nghị định này . Đối với dự án đầu tư xây dựng khu đô thị, khu nhà ở, khu chức năng, trong các dự án thành phần độc lập phải có một dự án thành phần được lập cho toàn bộ các công trình hạ tầng kỹ thuật dùng chung của dự án và một số công trình xây dựng khác (nếu có). 4. Việc phân kỳ đầu tư được thể hiện trong Báo cáo nghiên cứu khả thi và quyết định đầu tư xây dựng. Việc phân kỳ đầu tư phải phù hợp với thời gian thực hiện dự án và nội dung về phân kỳ đầu tư trong nội dung quyết định hoặc chấp thuận chủ trương đầu tư xây dựng hoặc văn bản phê duyệt thông tin dự án (nếu có). Điều 29. Nội dung Báo cáo nghiên cứu khả thi 1. Thuyết minh của Báo cáo nghiên cứu khả thi dự án đầu tư công gồm các nội dung sau: a) Sự cần thiết, mục tiêu đầu tư xây dựng, quy mô công suất; đánh giá sự phù hợp với chủ trương đầu tư hoặc văn bản phê duyệt thông tin dự án (nếu có); b) Địa điểm xây dựng, diện tích và chức năng sử dụng đất; đánh giá sự phù hợp với quy hoạch sử dụng làm căn cứ lập dự án và quy hoạch có liên quan; c) Phân tích các yếu tố đảm bảo thực hiện dự án về điều kiện tự nhiên, điều kiện kinh tế - kỹ thuật, sử dụng tài nguyên, sử dụng lao động, lựa chọn công nghệ, thiết bị, giải pháp tổ chức quản lý thực hiện dự án, khai thác, sử dụng;"
    },
    {
        "key":  "khoản 3, 6, 8 Điều 31 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 31",
        "content":  "Điều 31 về lập, thẩm định, phê duyệt, điều chỉnh thiết kế xây dựng triển khai sau khi dự án được phê duyệt. 17."
    },
    {
        "key":  "khoản 7 Điều 31 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 31",
        "content":  "Điều 31 về lập, thẩm định, phê duyệt, điều chỉnh thiết kế xây dựng triển khai sau khi dự án được phê duyệt. 17."
    },
    {
        "key":  "Điều 38 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38",
        "content":  "Điều 38 Nghị định này ; đ) Tổng hợp kết quả thẩm định Báo cáo nghiên cứu khả thi, ban hành văn bản Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi sau khi có kết luận của Hội đồng thẩm định, đóng dấu xác nhận trên các bản vẽ thiết kế xây dựng có liên quan theo quy định tại khoản 8 Điều 36 Nghị định này ; e) Thực hiện các nhiệm vụ khác do Chủ tịch Hội đồng giao. 5. Hội đồng thẩm định có các quyền hạn sau: a) Xem xét, quyết định các vấn đề về nội dung, chương trình và kế hoạch công tác của Hội đồng, thường trực Hội đồng và các vấn đề khác có liên quan trong quá trình thẩm định dự án; b) Yêu cầu cơ quan chuẩn bị dự án, tổ chức tư vấn, các cơ quan có liên quan cung cấp các tài liệu liên quan trong quá trình cho ý kiến, thẩm định Báo cáo nghiên cứu khả thi. 6. Hội đồng thẩm định tổ chức thẩm định Báo cáo nghiên cứu khả thi theo hình thức họp Hội đồng thẩm định hoặc cuộc họp thẩm định hoặc lấy ý kiến thẩm định bằng văn bản. 7. Hội đồng thẩm định làm việc theo chế độ tập thể dưới sự điều hành của Chủ tịch Hội đồng. Phiên họp Hội đồng thẩm định được coi là hợp lệ khi có ít nhất 50% số thành viên tham dự (kể cả người được ủy quyền). Các ý kiến kết luận được thống nhất theo nguyên tắc đa số. Trường hợp tỷ lệ biểu quyết là bằng nhau và đạt 50% số thành viên Hội đồng (bao gồm cả số có mặt tại phiên họp và số biểu quyết bằng văn bản gửi đến Hội đồng), vấn đề được thông qua theo ý kiến đã biểu quyết của Chủ tịch Hội đồng. Kết luận cuối cùng thông qua các nội dung thẩm định Báo cáo nghiên cứu khả thi phải được ít nhất 2/3 số thành viên Hội đồng thẩm định thông qua. Ý kiến các thành viên Hội đồng thẩm định được thực hiện bằng cách biểu quyết tại cuộc họp hoặc bằng văn bản gửi đến Hội đồng thẩm định. 8. Hội đồng thẩm định chịu trách nhiệm trước Bộ trưởng, Chủ tịch Ủy ban nhân dân cấp tỉnh về tổ chức thẩm định theo nhiệm vụ được giao; về nội dung ý kiến, kết quả thẩm định, kết luận và kiến nghị của Hội đồng thẩm định theo quy chế hoạt động của Hội đồng thẩm định. 9. Hội đồng thẩm định tự giải thể sau khi cơ quan thường trực hội đồng hoàn thành việc Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của dự án. Điều 35. Hồ sơ trình thẩm định Báo cáo nghiên cứu khả thi tại cơ quan chuyên môn về xây dựng, Hội đồng thẩm định 1. Hồ sơ trình thẩm định được xem là hợp lệ khi: a) Có đủ các hồ sơ, tài liệu quy định tại khoản 2 Điều này, đúng quy cách, được trình bày với ngôn ngữ chính là tiếng Việt và được cơ quan chuẩn bị dự án kiểm tra, xác nhận; b) Các giấy tờ, tài liệu quy định tại khoản 2 Điều này nộp trực tiếp hoặc qua dịch vụ bưu chính phải có xác nhận của cơ quan chuẩn bị dự án; trường hợp nộp trực tuyến phải được ký chữ ký số theo quy định. 2. Hồ sơ trình thẩm định Báo cáo nghiên cứu khả thi gồm: Tờ trình thẩm định theo quy định tại Mẫu số 01 Phụ lục I ban hành kèm theo Nghị định này, hồ sơ Báo cáo nghiên cứu khả thi và các tài liệu, văn bản pháp lý kèm theo, cụ thể: a) Văn bản về chủ trương đầu tư xây dựng dự án hoặc văn bản phê duyệt thông tin dự án hoặc quyết định phê duyệt Đề án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng đối với dự án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng theo quy định của pháp luật về lâm nghiệp; b) Giấy phép đầu tư, Giấy chứng nhận ưu đãi đầu tư, Giấy chứng nhận đầu tư, Giấy chứng nhận đăng ký đầu tư, Quyết định phê duyệt kết quả trúng đấu giá quyền sử dụng đất, trúng đấu thầu dự án có sử dụng đất hoặc văn bản pháp lý khác có giá trị tương đương đối với dự án thuộc trường hợp được chuyển tiếp theo quy định pháp luật về đầu tư không có yêu cầu phải thực hiện chấp thuận chủ trương đầu tư; c) Văn bản phê duyệt phương án thiết kế kiến trúc được lựa chọn theo pháp luật về kiến trúc thông qua thi tuyển và bản vẽ kèm theo (nếu có yêu cầu thi tuyển); d) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này ; đ) Các văn bản thỏa thuận, xác nhận về đấu nối hạ tầng kỹ thuật của dự án; văn bản chấp thuận độ cao công trình theo quy định của Chính phủ về quản lý độ cao chướng ngại vật hàng không và các trận địa quản lý, bảo vệ vùng trời tại Việt Nam (trường hợp dự án không thuộc khu vực hoặc đối tượng có yêu cầu lấy ý kiến thống nhất về bề mặt quản lý độ cao công trình tại giai đoạn phê duyệt quy hoạch xây dựng) (nếu có); e) Các văn bản pháp lý, tài liệu khác có liên quan (nếu có); g) Hồ sơ khảo sát xây dựng được phê duyệt; h) Báo cáo nghiên cứu khả thi (gồm thuyết minh và hồ sơ thiết kế xây dựng được lập tại Báo cáo nghiên cứu khả thi); Báo cáo kết quả thẩm tra thiết kế xây dựng theo Mẫu số 02 Phụ lục I ban hành kèm theo Nghị định này (nếu có); i) Đối với dự án đầu tư xây dựng tuyến đường sắt có yêu cầu chấp thuận danh mục tiêu chuẩn theo quy định của pháp luật về đường sắt, hồ sơ trình thẩm định phải có văn bản chấp thuận danh mục tiêu chuẩn của cơ quan có thẩm quyền; k) Đối với dự án quy định tại điểm a, b và c khoản 1 Điều 17 Luật Xây dựng năm 2025 , ngoài các nội dung quy định nêu trên, hồ sơ trình thẩm định phải có các nội dung sau: tổng mức đầu tư; các thông tin, số liệu có liên quan về giá, định mức, báo giá, kết quả thẩm định giá (nếu có) để xác định tổng mức đầu tư; l) Đối với dự án có vi phạm hành chính về xây dựng đã bị xử phạt và biện pháp khắc phục hậu quả có yêu cầu thực hiện thẩm định, thẩm định điều chỉnh, cấp giấy phép xây dựng hoặc điều chỉnh giấy phép xây dựng, hồ sơ trình thẩm định còn phải có các nội dung: Báo cáo của chủ đầu tư về quá trình thực hiện dự án, tình hình thực tế thi công các công trình xây dựng của dự án đến thời điểm trình thẩm định; biên bản, quyết định xử phạt vi phạm hành chính của cấp có thẩm quyền; Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của phần công trình đã thi công xây dựng; m) Đối với dự án sửa chữa, cải tạo, hồ sơ trình thẩm định còn phải có các nội dung: Hồ sơ khảo sát hiện trạng, Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của công trình (trường hợp nội dung sửa chữa, cải tạo có liên quan). Điều 36. Trình tự thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng, Hội đồng thẩm định 1. Cơ quan chuẩn bị dự án nộp hồ sơ trình thẩm định đến cơ quan chuyên môn về xây dựng, nhận kết quả thực hiện thủ tục theo một trong các hình thức sau: a) Trực tiếp tại Bộ phận Một cửa; b) Thông qua dịch vụ bưu chính; c) Trực tuyến tại cổng dịch vụ công quốc gia. 2. Bộ phận tiếp nhận có trách nhiệm kiểm tra, tiếp nhận hoặc từ chối tiếp nhận hồ sơ theo quy định, văn bản từ chối tiếp nhận phải nêu rõ lý do. Hồ sơ trình thẩm định bị từ chối tiếp nhận trong các trường hợp sau: a) Trình thẩm định không đúng với thẩm quyền của cơ quan chuyên môn về xây dựng hoặc cơ quan chuẩn bị dự án không đúng thẩm quyền theo quy định tại Nghị định này (nội dung xác định theo Tờ trình thẩm định); b) Không thuộc đối tượng hoặc nội dung phải thẩm định tại cơ quan chuyên môn về xây dựng theo quy định; c) Hồ sơ trình thẩm định không hợp lệ theo quy định tại Nghị định này. 3. Trong thời hạn 05 ngày làm việc sau khi tiếp nhận hồ sơ trình thẩm định, cơ quan chuyên môn về xây dựng có trách nhiệm: a) Xem xét, gửi một lần yêu cầu bổ sung thành phần hồ sơ trình thẩm định bằng văn bản đến cơ quan chuẩn bị dự án; b) Có văn bản từ chối tiếp nhận thẩm định trong trường hợp xác định nội dung trong hồ sơ trình thẩm định khác với nội dung nêu tại Tờ trình thẩm định dẫn đến việc từ chối thẩm định quy định tại điểm a và b khoản 2 Điều này. 4. Trong quá trình thẩm định, cơ quan chuyên môn về xây dựng có quyền tạm dừng thẩm định (không quá 01 lần) và có văn bản gửi cơ quan chuẩn bị dự án về các lỗi, sai sót về thông tin, số liệu trong nội dung hồ sơ dẫn đến không thể đưa ra kết luận thẩm định. 5. Trong thời hạn 20 ngày làm việc kể từ ngày nhận được yêu cầu của cơ quan chuyên môn về xây dựng theo quy định tại điểm a khoản 3 và khoản 4 Điều này (không kể thời gian do các lý do bất khả kháng), nếu cơ quan chuẩn bị dự án không thực hiện việc khắc phục, bổ sung hồ sơ theo yêu cầu thì cơ quan chuyên môn về xây dựng dừng việc thẩm định. Cơ quan chuẩn bị dự án nhận lại hồ sơ trình thẩm định theo một trong các hình thức quy định tại khoản 1 Điều này. Trường hợp cơ quan chuẩn bị dự án nộp lại hồ sơ sau khi bổ sung, hoàn thiện theo yêu cầu, thời hạn thẩm định được tính lại từ đầu theo quy định. 6. Đối với dự án thực hiện thẩm định theo hình thức Hội đồng thẩm định, việc thẩm định của Hội đồng thẩm định thực hiện theo quy chế làm việc của Hội đồng thẩm định. 7. Cơ quan thực hiện thẩm định được thuê tổ chức, cá nhân có chuyên môn phù hợp tham gia thẩm định. Chi phí thuê tổ chức, cá nhân tham gia thẩm định được tính trong chi phí chuẩn bị đầu tư và do cơ quan chuẩn bị dự án hoặc chủ đầu tư chi trả. 8. Việc đóng dấu hồ sơ thiết kế xây dựng tại Báo cáo nghiên cứu khả thi và trả kết quả được thực hiện như sau: a) Cơ quan chuyên môn về xây dựng đóng dấu xác nhận các nội dung đã được thẩm định trên các bản vẽ có liên quan của 01 bộ hồ sơ bản vẽ thiết kế xây dựng. Mẫu dấu thẩm định theo quy định tại Mẫu số 14 Phụ lục I ban hành kèm theo Nghị định này. Trường hợp hồ sơ nộp theo hình thức trực tuyến, việc xác nhận được thực hiện bằng chữ ký số theo quy định; b) Đối với hồ sơ trình thẩm định được kết luận đủ điều kiện tổng hợp, trình phê duyệt, cơ quan chuyên môn về xây dựng kiểm tra, đóng dấu xác nhận trên các bản vẽ thiết kế xây dựng có liên quan của 01 bộ hồ sơ bản vẽ thiết kế xây dựng. Cơ quan chuẩn bị dự án nhận kết quả thẩm định gồm thông báo kết quả thẩm định và hồ sơ bản vẽ đã được đóng dấu xác nhận thẩm định; c) Đối với hồ sơ trình thẩm định được kết luận chưa đủ điều kiện hoặc chỉ đủ điều kiện sau khi chỉnh sửa, hoàn thiện hồ sơ thiết kế xây dựng, cơ quan chuẩn bị dự án nhận kết quả thẩm định gồm thông báo kết quả thẩm định và hồ sơ bản vẽ đã trình nộp (không đóng dấu thẩm định); d) Trường hợp hồ sơ trình thẩm định được kết luận chỉ đủ điều kiện sau khi chỉnh sửa, hoàn thiện hồ sơ quy định tại điểm c khoản này, cơ quan chuẩn bị dự án chỉnh sửa, hoàn thiện hồ sơ, nộp văn bản đề nghị đóng dấu kèm hồ sơ thiết kế xây dựng đã chỉnh sửa, hoàn thiện đến bộ phận tiếp nhận theo quy trình thực hiện thủ tục hành chính. Cơ quan chuyên môn về xây dựng kiểm tra, đóng dấu xác nhận bản vẽ đối với trường hợp đáp ứng yêu cầu nêu tại thông báo kết quả thẩm định. 9. Việc lưu trữ hồ sơ sau khi có kết quả thẩm định được quy định như sau: a) Khi kết thúc công tác thẩm định, cơ quan chuyên môn về xây dựng có trách nhiệm lưu trữ, bảo quản một số tài liệu gồm: Tờ trình thẩm định; hồ sơ pháp lý trình thẩm định; các kết luận của tổ chức, cá nhân tham gia thẩm định (nếu có); thông báo kết quả thẩm định; các bản chụp tài liệu đã đóng dấu thẩm định theo quy định tại điểm b khoản này; b) Các bản vẽ đã đóng dấu thẩm định được giao lại cho cơ quan chuẩn bị dự án; cơ quan chuẩn bị dự án có trách nhiệm lưu trữ theo quy định của pháp luật về lưu trữ và đáp ứng kịp thời yêu cầu của cơ quan chuyên môn về xây dựng khi cần xem xét hồ sơ lưu trữ này. Cơ quan chuẩn bị dự án có trách nhiệm nộp bản chụp (định dạng .pdf) bản vẽ thiết kế xây dựng đã đóng dấu thẩm định cho cơ quan chuyên môn về xây dựng trong thời hạn 05 ngày làm việc kể từ ngày nhận được hồ sơ đã đóng dấu thẩm định. 10. Cơ quan chuẩn bị dự án có trách nhiệm nộp phí thẩm định theo quy định khi thực hiện các thủ tục này. Điều 37. Thời gian thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng, Hội đồng thẩm định 1. Thời gian thẩm định Báo cáo nghiên cứu khả thi được tính từ ngày cơ quan thẩm định nhận đủ hồ sơ hợp lệ, cụ thể như sau: a) Không quá 60 ngày đối với dự án quan trọng quốc gia; b) Không quá 25 ngày làm việc đối với dự án nhóm A có công trình cấp I trở lên; không quá 20 ngày làm việc đối với các dự án nhóm A còn lại; c) Không quá 20 ngày làm việc đối với dự án nhóm B có công trình cấp I trở lên; không quá 16 ngày làm việc đối với các dự án nhóm B còn lại; d) Không quá 15 ngày làm việc đối với dự án nhóm C có công trình cấp I trở lên; không quá 12 ngày làm việc đối với các dự án nhóm C còn lại. 2. Trường hợp cần gia hạn thời gian thẩm định thì cơ quan thẩm định phải có văn bản gửi đến người đề nghị thẩm định, nêu rõ về lý do gia hạn, thời gian gia hạn. Cơ quan thẩm định chỉ được gia hạn thẩm định 01 lần, thời gian gia hạn không quá thời gian thẩm định tương ứng được quy định tại khoản 1 Điều này. Điều 38. Nội dung, kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng, Hội đồng thẩm định Cơ quan chuyên môn về xây dựng thẩm định các nội dung quy định tại khoản 4 Điều 27 Luật Xây dựng năm 2025 . Một số nội dung thẩm định được quy định cụ thể như sau: 1. Việc đánh giá sự phù hợp của thiết kế xây dựng tại Báo cáo nghiên cứu khả thi với quy hoạch sử dụng làm căn cứ lập dự án gồm các nội dung sau: a) Đối với dự án hạ tầng kỹ thuật khung: đánh giá sự phù hợp về định hướng, bố trí hệ thống công trình hạ tầng kỹ thuật nêu trong nội dung quy hoạch sử dụng làm căn cứ lập dự án; b) Đối với dự án sử dụng quy hoạch chi tiết đô thị và nông thôn làm căn cứ lập dự án: đánh giá sự phù hợp của thiết kế xây dựng với chức năng sử dụng đất, quy mô dân số (nếu có), diện tích, chỉ tiêu sử dụng đất quy hoạch, các yêu cầu tổ chức không gian, kiến trúc cảnh quan được xác định tại nội dung hồ sơ quy hoạch; c) Đối với dự án sử dụng quy hoạch chi tiết ngành, phương án tuyến công trình, vùng tuyến công trình, vị trí công trình được cơ quan có thẩm quyền chấp thuận làm căn cứ lập dự án: đánh giá sự phù hợp về vị trí, hướng tuyến, vùng tuyến (đối với công trình xây dựng theo tuyến), thông số kỹ thuật chủ yếu của thiết kế xây dựng với các thông tin tại quy hoạch chi tiết ngành hoặc với các thông tin tại phương án tuyến công trình, vùng tuyến công trình, vị trí công trình được cơ quan có thẩm quyền chấp thuận; d) Đối với dự án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng: đánh giá sự phù hợp của thiết kế xây dựng với chỉ tiêu sử dụng mặt bằng xây dựng, vị trí, địa điểm, quy mô, vật liệu, chiều cao, mật độ, tỷ lệ dự kiến và thời gian tồn tại của các công trình, định hướng đấu nối hệ thống hạ tầng kỹ thuật, giao thông tại Đề án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng; phương án quản lý rừng bền vững (nếu có). 2. Kiểm tra danh mục văn bản thỏa thuận hoặc hướng dẫn kết nối với hệ thống hạ tầng kỹ thuật bên ngoài dự án. 3. Việc tuân thủ quy chuẩn kỹ thuật và áp dụng tiêu chuẩn theo quy định của pháp luật của dự án bao gồm: a) Danh mục quy chuẩn kỹ thuật, tiêu chuẩn áp dụng cho dự án; b) Kiểm tra việc tuân thủ của các giải pháp thiết kế tại hồ sơ thiết kế xây dựng so với nội dung tương ứng được quy định tại quy chuẩn kỹ thuật có yêu cầu phải áp dụng. 4. Việc đánh giá các yếu tố bảo đảm an toàn xây dựng, giải pháp thiết kế về phòng cháy và chữa cháy gồm các nội dung sau: a) Kiểm tra tính đầy đủ các nội dung của thiết kế xây dựng quy định tại Điều 20 hoặc Điều 21 hoặc Điều 22 Nghị định này do nhà thầu tư vấn thiết kế đề xuất, nhà thầu tư vấn thẩm tra xác nhận về bảo đảm an toàn xây dựng; b) Kiểm tra tính đầy đủ của hồ sơ thiết kế xây dựng về thực hiện thiết kế phòng cháy và chữa cháy tương ứng với nội dung trong Báo cáo nghiên cứu khả thi theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ; kiểm tra việc đáp ứng các yêu cầu, nội dung tương ứng về phòng cháy và chữa cháy do nhà thầu tư vấn thiết kế đề xuất, nhà thầu tư vấn thẩm tra xác nhận về đảm bảo yêu cầu phòng cháy và chữa cháy theo quy định pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ. 5. Nội dung thẩm định tổng mức đầu tư của dự án đầu tư công, dự án PPP thực hiện theo quy định của Chính phủ về quản lý chi phí đầu tư xây dựng. 6. Kết quả thẩm định phải có đánh giá về mức độ đáp ứng yêu cầu đối với từng nội dung thẩm định và kết luận cho toàn bộ các nội dung thẩm định; các yêu cầu đối với cơ quan chuẩn bị dự án, người quyết định đầu tư, cơ quan có thẩm quyền đối với dự án PPP. Kết quả thẩm định được đồng thời gửi cơ quan quản lý xây dựng ở địa phương để biết và quản lý. Mẫu văn bản thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng thực hiện theo quy định tại Mẫu số 03 Phụ lục I ban hành kèm theo Nghị định này. 7. Trường hợp dự án đã được cơ quan chuyên môn về xây dựng thẩm định Báo cáo nghiên cứu khả thi, chủ đầu tư thực hiện chuyển nhượng một phần hoặc toàn bộ dự án hoặc góp vốn bằng quyền sử dụng đất, tài sản gắn liền với đất hoặc chia tách, sáp nhập, hợp nhất thì tổ chức nhận chuyển nhượng/nhận góp vốn hoặc tổ chức được hình thành sau chia tách, sáp nhập, hợp nhất được kế thừa kết quả thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng mà không phải thực hiện lại thủ tục này; trừ trường hợp điều chỉnh dự án theo quy định tại khoản 2 Điều 40 Nghị định này ."
    },
    {
        "key":  "khoản 2 Điều 38",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 2",
        "content":  "2. Hồ sơ trình thẩm định Báo cáo nghiên cứu khả thi gồm: Tờ trình thẩm định theo quy định tại Mẫu số 01 Phụ lục I ban hành kèm theo Nghị định này, hồ sơ Báo cáo nghiên cứu khả thi và các tài liệu, văn bản pháp lý kèm theo, cụ thể: a) Văn bản về chủ trương đầu tư xây dựng dự án hoặc văn bản phê duyệt thông tin dự án hoặc quyết định phê duyệt Đề án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng đối với dự án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng theo quy định của pháp luật về lâm nghiệp; b) Giấy phép đầu tư, Giấy chứng nhận ưu đãi đầu tư, Giấy chứng nhận đầu tư, Giấy chứng nhận đăng ký đầu tư, Quyết định phê duyệt kết quả trúng đấu giá quyền sử dụng đất, trúng đấu thầu dự án có sử dụng đất hoặc văn bản pháp lý khác có giá trị tương đương đối với dự án thuộc trường hợp được chuyển tiếp theo quy định pháp luật về đầu tư không có yêu cầu phải thực hiện chấp thuận chủ trương đầu tư; c) Văn bản phê duyệt phương án thiết kế kiến trúc được lựa chọn theo pháp luật về kiến trúc thông qua thi tuyển và bản vẽ kèm theo (nếu có yêu cầu thi tuyển); d) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này ; đ) Các văn bản thỏa thuận, xác nhận về đấu nối hạ tầng kỹ thuật của dự án; văn bản chấp thuận độ cao công trình theo quy định của Chính phủ về quản lý độ cao chướng ngại vật hàng không và các trận địa quản lý, bảo vệ vùng trời tại Việt Nam (trường hợp dự án không thuộc khu vực hoặc đối tượng có yêu cầu lấy ý kiến thống nhất về bề mặt quản lý độ cao công trình tại giai đoạn phê duyệt quy hoạch xây dựng) (nếu có); e) Các văn bản pháp lý, tài liệu khác có liên quan (nếu có); g) Hồ sơ khảo sát xây dựng được phê duyệt; h) Báo cáo nghiên cứu khả thi (gồm thuyết minh và hồ sơ thiết kế xây dựng được lập tại Báo cáo nghiên cứu khả thi); Báo cáo kết quả thẩm tra thiết kế xây dựng theo Mẫu số 02 Phụ lục I ban hành kèm theo Nghị định này (nếu có); i) Đối với dự án đầu tư xây dựng tuyến đường sắt có yêu cầu chấp thuận danh mục tiêu chuẩn theo quy định của pháp luật về đường sắt, hồ sơ trình thẩm định phải có văn bản chấp thuận danh mục tiêu chuẩn của cơ quan có thẩm quyền; k) Đối với dự án quy định tại điểm a, b và c khoản 1 Điều 17 Luật Xây dựng năm 2025 , ngoài các nội dung quy định nêu trên, hồ sơ trình thẩm định phải có các nội dung sau: tổng mức đầu tư; các thông tin, số liệu có liên quan về giá, định mức, báo giá, kết quả thẩm định giá (nếu có) để xác định tổng mức đầu tư; l) Đối với dự án có vi phạm hành chính về xây dựng đã bị xử phạt và biện pháp khắc phục hậu quả có yêu cầu thực hiện thẩm định, thẩm định điều chỉnh, cấp giấy phép xây dựng hoặc điều chỉnh giấy phép xây dựng, hồ sơ trình thẩm định còn phải có các nội dung: Báo cáo của chủ đầu tư về quá trình thực hiện dự án, tình hình thực tế thi công các công trình xây dựng của dự án đến thời điểm trình thẩm định; biên bản, quyết định xử phạt vi phạm hành chính của cấp có thẩm quyền; Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của phần công trình đã thi công xây dựng; m) Đối với dự án sửa chữa, cải tạo, hồ sơ trình thẩm định còn phải có các nội dung: Hồ sơ khảo sát hiện trạng, Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của công trình (trường hợp nội dung sửa chữa, cải tạo có liên quan). Điều 36. Trình tự thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng, Hội đồng thẩm định 1. Cơ quan chuẩn bị dự án nộp hồ sơ trình thẩm định đến cơ quan chuyên môn về xây dựng, nhận kết quả thực hiện thủ tục theo một trong các hình thức sau: a) Trực tiếp tại Bộ phận Một cửa; b) Thông qua dịch vụ bưu chính; c) Trực tuyến tại cổng dịch vụ công quốc gia. 2. Bộ phận tiếp nhận có trách nhiệm kiểm tra, tiếp nhận hoặc từ chối tiếp nhận hồ sơ theo quy định, văn bản từ chối tiếp nhận phải nêu rõ lý do. Hồ sơ trình thẩm định bị từ chối tiếp nhận trong các trường hợp sau: a) Trình thẩm định không đúng với thẩm quyền của cơ quan chuyên môn về xây dựng hoặc cơ quan chuẩn bị dự án không đúng thẩm quyền theo quy định tại Nghị định này (nội dung xác định theo Tờ trình thẩm định); b) Không thuộc đối tượng hoặc nội dung phải thẩm định tại cơ quan chuyên môn về xây dựng theo quy định; c) Hồ sơ trình thẩm định không hợp lệ theo quy định tại Nghị định này."
    },
    {
        "key":  "khoản 3 Điều 38 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 3",
        "content":  "3. Trong thời hạn 05 ngày làm việc sau khi tiếp nhận hồ sơ trình thẩm định, cơ quan chuyên môn về xây dựng có trách nhiệm: a) Xem xét, gửi một lần yêu cầu bổ sung thành phần hồ sơ trình thẩm định bằng văn bản đến cơ quan chuẩn bị dự án; b) Có văn bản từ chối tiếp nhận thẩm định trong trường hợp xác định nội dung trong hồ sơ trình thẩm định khác với nội dung nêu tại Tờ trình thẩm định dẫn đến việc từ chối thẩm định quy định tại điểm a và b khoản 2 Điều này."
    },
    {
        "key":  "điểm a khoản 4 Điều 38",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 4",
        "content":  "4. Trong quá trình thẩm định, cơ quan chuyên môn về xây dựng có quyền tạm dừng thẩm định (không quá 01 lần) và có văn bản gửi cơ quan chuẩn bị dự án về các lỗi, sai sót về thông tin, số liệu trong nội dung hồ sơ dẫn đến không thể đưa ra kết luận thẩm định."
    },
    {
        "key":  "điểm b khoản 4 Điều 38 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 4",
        "content":  "4. Trong quá trình thẩm định, cơ quan chuyên môn về xây dựng có quyền tạm dừng thẩm định (không quá 01 lần) và có văn bản gửi cơ quan chuẩn bị dự án về các lỗi, sai sót về thông tin, số liệu trong nội dung hồ sơ dẫn đến không thể đưa ra kết luận thẩm định."
    },
    {
        "key":  "khoản 5 Điều 38",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 5",
        "content":  "5. Hội đồng thẩm định có các quyền hạn sau: a) Xem xét, quyết định các vấn đề về nội dung, chương trình và kế hoạch công tác của Hội đồng, thường trực Hội đồng và các vấn đề khác có liên quan trong quá trình thẩm định dự án; b) Yêu cầu cơ quan chuẩn bị dự án, tổ chức tư vấn, các cơ quan có liên quan cung cấp các tài liệu liên quan trong quá trình cho ý kiến, thẩm định Báo cáo nghiên cứu khả thi."
    },
    {
        "key":  "điểm d khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 41 khoản 2 điểm d",
        "content":  "d) Đối với công trình thuộc dự án đầu tư kinh doanh của doanh nghiệp nhà nước, chủ đầu tư tự quyết định việc thẩm định, xác định giá trị dự toán xây dựng công trình đảm bảo hiệu quả sử dụng vốn đầu tư của doanh nghiệp."
    },
    {
        "key":  "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 38 khoản 6",
        "content":  "6. Hội đồng thẩm định tổ chức thẩm định Báo cáo nghiên cứu khả thi theo hình thức họp Hội đồng thẩm định hoặc cuộc họp thẩm định hoặc lấy ý kiến thẩm định bằng văn bản."
    },
    {
        "key":  "khoản 2, 3 Điều 36 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 36 khoản 2",
        "content":  "2. Hồ sơ trình thẩm định Báo cáo nghiên cứu khả thi gồm: Tờ trình thẩm định theo quy định tại Mẫu số 01 Phụ lục I ban hành kèm theo Nghị định này, hồ sơ Báo cáo nghiên cứu khả thi và các tài liệu, văn bản pháp lý kèm theo, cụ thể: a) Văn bản về chủ trương đầu tư xây dựng dự án hoặc văn bản phê duyệt thông tin dự án hoặc quyết định phê duyệt Đề án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng đối với dự án du lịch sinh thái, nghỉ dưỡng, giải trí trong rừng theo quy định của pháp luật về lâm nghiệp; b) Giấy phép đầu tư, Giấy chứng nhận ưu đãi đầu tư, Giấy chứng nhận đầu tư, Giấy chứng nhận đăng ký đầu tư, Quyết định phê duyệt kết quả trúng đấu giá quyền sử dụng đất, trúng đấu thầu dự án có sử dụng đất hoặc văn bản pháp lý khác có giá trị tương đương đối với dự án thuộc trường hợp được chuyển tiếp theo quy định pháp luật về đầu tư không có yêu cầu phải thực hiện chấp thuận chủ trương đầu tư; c) Văn bản phê duyệt phương án thiết kế kiến trúc được lựa chọn theo pháp luật về kiến trúc thông qua thi tuyển và bản vẽ kèm theo (nếu có yêu cầu thi tuyển); d) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này ; đ) Các văn bản thỏa thuận, xác nhận về đấu nối hạ tầng kỹ thuật của dự án; văn bản chấp thuận độ cao công trình theo quy định của Chính phủ về quản lý độ cao chướng ngại vật hàng không và các trận địa quản lý, bảo vệ vùng trời tại Việt Nam (trường hợp dự án không thuộc khu vực hoặc đối tượng có yêu cầu lấy ý kiến thống nhất về bề mặt quản lý độ cao công trình tại giai đoạn phê duyệt quy hoạch xây dựng) (nếu có); e) Các văn bản pháp lý, tài liệu khác có liên quan (nếu có); g) Hồ sơ khảo sát xây dựng được phê duyệt; h) Báo cáo nghiên cứu khả thi (gồm thuyết minh và hồ sơ thiết kế xây dựng được lập tại Báo cáo nghiên cứu khả thi); Báo cáo kết quả thẩm tra thiết kế xây dựng theo Mẫu số 02 Phụ lục I ban hành kèm theo Nghị định này (nếu có); i) Đối với dự án đầu tư xây dựng tuyến đường sắt có yêu cầu chấp thuận danh mục tiêu chuẩn theo quy định của pháp luật về đường sắt, hồ sơ trình thẩm định phải có văn bản chấp thuận danh mục tiêu chuẩn của cơ quan có thẩm quyền; k) Đối với dự án quy định tại điểm a, b và c khoản 1 Điều 17 Luật Xây dựng năm 2025 , ngoài các nội dung quy định nêu trên, hồ sơ trình thẩm định phải có các nội dung sau: tổng mức đầu tư; các thông tin, số liệu có liên quan về giá, định mức, báo giá, kết quả thẩm định giá (nếu có) để xác định tổng mức đầu tư; l) Đối với dự án có vi phạm hành chính về xây dựng đã bị xử phạt và biện pháp khắc phục hậu quả có yêu cầu thực hiện thẩm định, thẩm định điều chỉnh, cấp giấy phép xây dựng hoặc điều chỉnh giấy phép xây dựng, hồ sơ trình thẩm định còn phải có các nội dung: Báo cáo của chủ đầu tư về quá trình thực hiện dự án, tình hình thực tế thi công các công trình xây dựng của dự án đến thời điểm trình thẩm định; biên bản, quyết định xử phạt vi phạm hành chính của cấp có thẩm quyền; Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của phần công trình đã thi công xây dựng; m) Đối với dự án sửa chữa, cải tạo, hồ sơ trình thẩm định còn phải có các nội dung: Hồ sơ khảo sát hiện trạng, Báo cáo kiểm định của tổ chức kiểm định xây dựng đánh giá về khả năng chịu lực của công trình (trường hợp nội dung sửa chữa, cải tạo có liên quan). Điều 36. Trình tự thẩm định Báo cáo nghiên cứu khả thi của cơ quan chuyên môn về xây dựng, Hội đồng thẩm định 1. Cơ quan chuẩn bị dự án nộp hồ sơ trình thẩm định đến cơ quan chuyên môn về xây dựng, nhận kết quả thực hiện thủ tục theo một trong các hình thức sau: a) Trực tiếp tại Bộ phận Một cửa; b) Thông qua dịch vụ bưu chính; c) Trực tuyến tại cổng dịch vụ công quốc gia. 2. Bộ phận tiếp nhận có trách nhiệm kiểm tra, tiếp nhận hoặc từ chối tiếp nhận hồ sơ theo quy định, văn bản từ chối tiếp nhận phải nêu rõ lý do. Hồ sơ trình thẩm định bị từ chối tiếp nhận trong các trường hợp sau: a) Trình thẩm định không đúng với thẩm quyền của cơ quan chuyên môn về xây dựng hoặc cơ quan chuẩn bị dự án không đúng thẩm quyền theo quy định tại Nghị định này (nội dung xác định theo Tờ trình thẩm định); b) Không thuộc đối tượng hoặc nội dung phải thẩm định tại cơ quan chuyên môn về xây dựng theo quy định; c) Hồ sơ trình thẩm định không hợp lệ theo quy định tại Nghị định này."
    },
    {
        "key":  "khoản 4 Điều 36 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 36 khoản 4",
        "content":  "4. Cơ quan thường trực Hội đồng có các nhiệm vụ sau: a) Xây dựng quy chế hoạt động của Hội đồng trên cơ sở chức năng, nhiệm vụ của cơ quan cử thành viên Hội đồng, trình Chủ tịch Hội đồng quyết định ban hành; b) Giúp Chủ tịch Hội đồng thẩm định tổ chức công việc thẩm định Báo cáo nghiên cứu khả thi và các hoạt động chung của Hội đồng; phối hợp với các cơ quan liên quan, tư vấn thẩm tra để thực hiện các công việc thẩm định Báo cáo nghiên cứu khả thi; c) Tiếp nhận và kiểm tra hồ sơ trình thẩm định Báo cáo nghiên cứu khả thi, gửi hồ sơ đến các thành viên Hội đồng, các cơ quan, đơn vị có liên quan; d) Xây dựng kế hoạch thẩm định, phân công nhiệm vụ cho các thành viên Hội đồng thực hiện thẩm định theo các nội dung quy định tại Điều 38 Nghị định này ; đ) Tổng hợp kết quả thẩm định Báo cáo nghiên cứu khả thi, ban hành văn bản Thông báo kết quả thẩm định Báo cáo nghiên cứu khả thi sau khi có kết luận của Hội đồng thẩm định, đóng dấu xác nhận trên các bản vẽ thiết kế xây dựng có liên quan theo quy định tại khoản 8 Điều 36 Nghị định này ; e) Thực hiện các nhiệm vụ khác do Chủ tịch Hội đồng giao."
    },
    {
        "key":  "khoản 5 Điều 36 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 36 khoản 5",
        "content":  "5. Hội đồng thẩm định có các quyền hạn sau: a) Xem xét, quyết định các vấn đề về nội dung, chương trình và kế hoạch công tác của Hội đồng, thường trực Hội đồng và các vấn đề khác có liên quan trong quá trình thẩm định dự án; b) Yêu cầu cơ quan chuẩn bị dự án, tổ chức tư vấn, các cơ quan có liên quan cung cấp các tài liệu liên quan trong quá trình cho ý kiến, thẩm định Báo cáo nghiên cứu khả thi."
    },
    {
        "key":  "khoản 1 Điều 37 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 37 khoản 1",
        "content":  "1. Thời gian thẩm định Báo cáo nghiên cứu khả thi được tính từ ngày cơ quan thẩm định nhận đủ hồ sơ hợp lệ, cụ thể như sau: a) Không quá 60 ngày đối với dự án quan trọng quốc gia; b) Không quá 25 ngày làm việc đối với dự án nhóm A có công trình cấp I trở lên; không quá 20 ngày làm việc đối với các dự án nhóm A còn lại; c) Không quá 20 ngày làm việc đối với dự án nhóm B có công trình cấp I trở lên; không quá 16 ngày làm việc đối với các dự án nhóm B còn lại; d) Không quá 15 ngày làm việc đối với dự án nhóm C có công trình cấp I trở lên; không quá 12 ngày làm việc đối với các dự án nhóm C còn lại."
    },
    {
        "key":  "Mẫu số 03 Phụ lục I",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Mẫu số 03 Phụ lục I",
        "content":  "Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 8 Điều 36 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 36 khoản 8",
        "content":  "8. Hội đồng thẩm định chịu trách nhiệm trước Bộ trưởng, Chủ tịch Ủy ban nhân dân cấp tỉnh về tổ chức thẩm định theo nhiệm vụ được giao; về nội dung ý kiến, kết quả thẩm định, kết luận và kiến nghị của Hội đồng thẩm định theo quy chế hoạt động của Hội đồng thẩm định."
    },
    {
        "key":  "Mẫu số 14 Phụ lục I",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Mẫu số 14 Phụ lục I",
        "content":  "Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 1 Điều 39 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 39 khoản 1",
        "content":  "1. Việc quyết định đầu tư xây dựng được thể hiện tại quyết định phê duyệt dự án theo Mẫu số 09 , Mẫu số 10 Phụ lục I ban hành kèm theo Nghị định này, gồm các nội dung chủ yếu sau: a) Tên dự án; loại, nhóm dự án; loại, cấp công trình chính; mã định danh dự án; mục tiêu dự án; b) Địa điểm xây dựng; hướng tuyến công trình (đối với công trình xây dựng theo tuyến); diện tích sử dụng đất; c) Người quyết định đầu tư; chủ đầu tư; nhà thầu tư vấn lập dự án, thiết kế xây dựng tại Báo cáo nghiên cứu khả thi; nhà thầu tư vấn thẩm tra (nếu có); d) Quy mô đầu tư xây dựng: quy mô công suất, khả năng phục vụ; một số chỉ tiêu, thông số chính; việc phân chia dự án thành phần, dự án thành phần độc lập (nếu có); danh mục quy chuẩn kỹ thuật, tiêu chuẩn áp dụng (danh mục tiêu chuẩn áp dụng chủ yếu có thể được chấp thuận theo văn bản riêng); đ) Tổng mức đầu tư; giá trị các khoản mục chi phí trong tổng mức đầu tư; nguồn vốn đầu tư và dự kiến bố trí kế hoạch vốn, thời gian thực hiện dự án, thực hiện giai đoạn, phân kỳ đầu tư; hình thức tổ chức quản lý dự án; e) Yêu cầu về nguồn lực, khai thác sử dụng tài nguyên; phương án bồi thường, hỗ trợ, tái định cư (nếu có); g) Kế hoạch tổng thể lựa chọn nhà thầu (nếu có); h) Phương án phân chia gói thầu; dự toán gói thầu EPC, EC, EP (trường hợp có đề xuất phân chia gói thầu); i) Phương án đào tạo, chuyển giao công nghệ (nếu có); k) Các cơ chế phối hợp, chính sách ưu đãi, hỗ trợ thực hiện dự án (nếu có); l) Việc bàn giao công trình xây dựng, dịch vụ công ích (đối với dự án đầu tư xây dựng khu đô thị, khu nhà ở)."
    },
    {
        "key":  "Mẫu số 09 hoặc 10 Phụ lục I",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Mẫu số 09 hoặc 10 Phụ lục I",
        "content":  "Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 1 Điều 41 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 41 khoản 1",
        "content":  "1. Chủ đầu tư thực hiện thẩm định đối với bước thiết kế xây dựng được triển khai ngay trước khi lựa chọn nhà thầu thi công xây dựng, nhà thầu EPC, EC, EP làm cơ sở phê duyệt. Đối với các bước thiết kế còn lại (nếu có), chủ đầu tư quyết định việc kiểm soát thiết kế theo quy định tại hợp đồng xây dựng và quy định của pháp luật có liên quan. Trường hợp pháp luật về đầu tư theo phương thức đối tác công tư có quy định cơ quan có thẩm quyền thực hiện thẩm định thiết kế xây dựng, cơ quan này thực hiện thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt theo các nội dung quy định tại điểm b khoản 2 Điều này."
    },
    {
        "key":  "điểm c khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 41 khoản 2 điểm c",
        "content":  "c) Đối với công trình xây dựng thuộc dự án đầu tư kinh doanh, nội dung thẩm định thực hiện theo quy định tại điểm b, c và d khoản 1 Điều 30 Luật Xây dựng năm 2025 và các nội dung khác theo yêu cầu của người quyết định đầu tư (nếu có);"
    },
    {
        "key":  "khoản 3, 4 Điều 41 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 41 khoản 3",
        "content":  "3. Trong quá trình thẩm định, chủ đầu tư hoặc cơ quan có thẩm quyền theo pháp luật PPP được đề nghị, mời cơ quan có liên quan góp ý kiến, tham gia thẩm định hoặc thuê tổ chức, cá nhân có chuyên môn, kinh nghiệm phù hợp tham gia thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt."
    },
    {
        "key":  "khoản 2 Điều 42 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 42 khoản 2",
        "content":  "2. Mẫu quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt quy định tại Mẫu số 13 Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "Mẫu số 13 Phụ lục I",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Mẫu số 13 Phụ lục I",
        "content":  "Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 4 Điều 42 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 42 khoản 4",
        "content":  "4. Người được giao phê duyệt thiết kế xây dựng đóng dấu, ký xác nhận trực tiếp vào hồ sơ thiết kế xây dựng được phê duyệt (gồm thuyết minh và bản vẽ thiết kế). Mẫu dấu phê duyệt thiết kế xây dựng quy định tại Mẫu số 14 Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 2 Điều 43 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 43 khoản 2",
        "content":  "2. Trường hợp chưa triển khai thi công xây dựng công trình, chủ đầu tư có nhu cầu điều chỉnh thiết kế xây dựng triển khai sau khi dự án được phê duyệt, việc điều chỉnh không dẫn đến trường hợp phải điều chỉnh dự án thì chủ đầu tư báo cáo người quyết định đầu tư xem xét, chấp thuận trước khi thực hiện."
    },
    {
        "key":  "khoản 4 Điều 43 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 43 khoản 4",
        "content":  "4. Chủ đầu tư thực hiện thẩm định và phê duyệt thiết kế xây dựng điều chỉnh đối với thiết kế xây dựng triển khai sau khi dự án được phê duyệt đã được chủ đầu tư thẩm định và phê duyệt. Đối với các bước thiết kế còn lại, chủ đầu tư quyết định việc kiểm soát thiết kế theo quy định tại hợp đồng xây dựng và quy định của pháp luật có liên quan."
    },
    {
        "key":  "khoản 3 Điều 74 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 74 khoản 3",
        "content":  "3. Bãi bỏ cụm từ “văn bản thẩm định thiết kế về phòng cháy và chữa cháy của chủ đầu tư, chủ sở hữu công trình” tại điểm a khoản 4 Điều 9 ."
    },
    {
        "key":  "điểm i khoản 1 Điều 26",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 26 khoản 1 điểm i",
        "content":  "i) Quy hoạch chi tiết hoặc quy hoạch tổng mặt bằng theo pháp luật về quy hoạch đô thị và nông thôn đối với các dự án còn lại."
    },
    {
        "key":  "điểm d khoản 2 Điều 35",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 35 khoản 2 điểm d",
        "content":  "d) Văn bản chấp thuận/quyết định phê duyệt và các bản vẽ quy hoạch có liên quan của quy hoạch sử dụng làm căn cứ lập dự án theo quy định tại Điều 26 Nghị định này ;"
    },
    {
        "key":  "khoản 1 Điều 50 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 50 khoản 1",
        "content":  "1. Phù hợp với mục đích sử dụng đất theo quy định của pháp luật về đất đai được xác định tại giấy tờ hợp pháp về đất đai theo quy định tại Điều 55 Nghị định này ."
    },
    {
        "key":  "khoản 2 Điều 50 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 50 khoản 2",
        "content":  "2. Thiết kế xây dựng tại hồ sơ đề nghị cấp giấy phép xây dựng phải phù hợp với các nội dung theo quy định tại điểm b khoản 1 Điều 44 Luật Xây dựng năm 2025 , cụ thể: a) Công trình thuộc dự án đầu tư xây dựng: phù hợp với một trong các loại quy hoạch tương ứng theo quy định tại khoản 1 Điều 26 Nghị định này ; b) Công trình nhà ở riêng lẻ của hộ gia đình, cá nhân phải phù hợp với một trong các loại quy hoạch tương ứng theo quy định tại điểm g, h và i khoản 1 Điều 26 Nghị định này ; c) Công trình phục vụ trực tiếp sản xuất nông nghiệp phù hợp với quy định của Ủy ban nhân dân cấp tỉnh theo quy định tại khoản 3 Điều 178 Luật Đất đai năm 2024 ."
    },
    {
        "key":  "khoản 3 Điều 50 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 50 khoản 3",
        "content":  "3. Bảo đảm an toàn về kết cấu chịu lực cho công trình, công trình lân cận và yêu cầu về bảo vệ môi trường, phòng cháy và chữa cháy; bảo đảm an toàn hạ tầng kỹ thuật, hành lang bảo vệ công trình thuỷ lợi, đê điều, năng lượng, giao thông, di tích lịch sử - văn hoá, danh lam thắng cảnh, di sản thế giới, cảnh quan văn hóa của di tích, không gian văn hóa liên quan; bảo đảm khoảng cách an toàn đến công trình dễ cháy, nổ, độc hại và công trình quan trọng có liên quan đến quốc phòng, an ninh. Tuân thủ quy định về điều kiện để cấp giấy phép xây dựng theo quy định của pháp luật về di sản văn hoá đối với công trình văn hóa. Công trình xây dựng ảnh hưởng lớn đến an toàn, lợi ích cộng đồng hoặc dự án có công trình có quy mô lớn, kỹ thuật phức tạp phải được thẩm tra thiết kế xây dựng về nội dung an toàn công trình, sự tuân thủ quy chuẩn kỹ thuật, tiêu chuẩn áp dụng và các nội dung khác theo thỏa thuận hợp đồng xây dựng. Công trình thuộc diện thẩm định thiết kế về phòng cháy và chữa cháy theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ phải được thẩm tra thiết kế xây dựng bảo đảm các yêu cầu về thiết kế phòng cháy và chữa cháy theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ."
    },
    {
        "key":  "khoản 2 Điều 53 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 53 khoản 2",
        "content":  "2. Ban quản lý khu công nghiệp, khu chế xuất, khu công nghệ cao, khu kinh tế cấp giấy phép xây dựng cho các công trình được đầu tư xây dựng tại các khu công nghiệp, khu chế xuất, khu công nghệ cao, khu kinh tế trong phạm vi được giao quản lý."
    },
    {
        "key":  "khoản 3 Điều 53 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 53 khoản 3",
        "content":  "3. Sở Xây dựng cấp giấy phép xây dựng cho các công trình trên địa bàn tỉnh không thuộc đối tượng quy định tại khoản 1 và khoản 2 Điều này."
    },
    {
        "key":  "khoản 1 Điều 53 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 53 khoản 1",
        "content":  "1. Ủy ban nhân dân cấp xã cấp giấy phép xây dựng cho công trình cấp III, cấp IV, công trình nhà ở riêng lẻ của hộ gia đình, cá nhân trên địa bàn do mình quản lý (trừ các công trình quy định tại khoản 2 Điều này)."
    },
    {
        "key":  "điểm b khoản 1 Điều 54 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 54 khoản 1 điểm b",
        "content":  "b) Kể từ ngày nhận đủ hồ sơ hợp lệ, thời gian cấp giấy phép xây dựng mới, điều chỉnh, sửa chữa, cải tạo, di dời, có thời hạn của cơ quan có thẩm quyền đối với công trình nhà ở riêng lẻ trong thời hạn 07 ngày làm việc; đối với các công trình còn lại: thời gian cấp giấy phép xây dựng mới, di dời, có thời hạn của cơ quan có thẩm quyền trong thời hạn 10 ngày làm việc, thời gian cấp điều chỉnh, sửa chữa, cải tạo trong thời hạn 09 ngày làm việc. Thời gian gia hạn giấy phép xây dựng hoặc cấp lại giấy phép xây dựng của cơ quan có thẩm quyền trong thời hạn 05 ngày làm việc."
    },
    {
        "key":  "điểm b khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 63 khoản 1 điểm b",
        "content":  "b) Thay đổi một trong các yếu tố về vị trí xây dựng công trình, diện tích xây dựng, số tầng, giải pháp kết cấu chính của công trình;"
    },
    {
        "key":  "điểm c khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 63 khoản 1 điểm c",
        "content":  "c) Điều chỉnh thiết kế bên trong công trình làm thay đổi về phân khu các chức năng sử dụng chính bên trong công trình;"
    },
    {
        "key":  "điểm d khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 63 khoản 1 điểm d",
        "content":  "d) Chủ đầu tư không phải thực hiện điều chỉnh giấy phép xây dựng trong trường hợp điều chỉnh thiết kế xây dựng nhưng không làm thay đổi các nội dung quy định tại điểm a, b, c khoản 1 Điều này."
    },
    {
        "key":  "điểm b khoản 1 Điều 67 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 67 khoản 1",
        "content":  "1. Việc quản lý trật tự xây dựng được thực hiện theo quy định tại Điều 47 Luật Xây dựng năm 2025 ."
    },
    {
        "key":  "điểm c khoản 1 Điều 67 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 67 khoản 1",
        "content":  "1. Việc quản lý trật tự xây dựng được thực hiện theo quy định tại Điều 47 Luật Xây dựng năm 2025 ."
    },
    {
        "key":  "khoản 2 Điều 40 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 40 khoản 2",
        "content":  "2. Việc phê duyệt dự án của cấp có thẩm quyền đối với dự án PPP được thực hiện theo quy định pháp luật về đầu tư theo phương thức đối tác công tư."
    },
    {
        "key":  "khoản 3 Điều 40 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 40 khoản 3",
        "content":  "3. Trường hợp dự án được lập, thẩm định theo dự án thành phần hoặc theo giai đoạn thực hiện, người quyết định đầu tư phê duyệt các nội dung tại khoản 1 Điều này tương ứng với các nội dung của dự án thành phần hoặc giai đoạn thực hiện của dự án. Người quyết định đầu tư phê duyệt toàn bộ các dự án sau khi kết thúc thẩm định toàn bộ các dự án thành phần hoặc giai đoạn thực hiện, trừ trường hợp tách dự án thành phần độc lập."
    },
    {
        "key":  "khoản 4 Điều 40 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 40 khoản 4",
        "content":  "4. Đối với dự án thực hiện lập thiết kế FEED, thiết kế kỹ thuật tại Báo cáo nghiên cứu khả thi, người quyết định đầu tư được giao chủ đầu tư phê duyệt hồ sơ thiết kế FEED, thiết kế kỹ thuật này; mẫu phê duyệt thiết kế xây dựng thực hiện theo Mẫu số 14 Phụ lục I ban hành kèm theo Nghị định này."
    },
    {
        "key":  "khoản 4, 5 Điều 43 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 43 khoản 4",
        "content":  "4. Chủ đầu tư thực hiện thẩm định và phê duyệt thiết kế xây dựng điều chỉnh đối với thiết kế xây dựng triển khai sau khi dự án được phê duyệt đã được chủ đầu tư thẩm định và phê duyệt. Đối với các bước thiết kế còn lại, chủ đầu tư quyết định việc kiểm soát thiết kế theo quy định tại hợp đồng xây dựng và quy định của pháp luật có liên quan."
    },
    {
        "key":  "khoản 1, 2 Điều 63 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 63 khoản 1",
        "content":  "1. Trong quá trình xây dựng, trường hợp có điều chỉnh thiết kế làm thay đổi một trong các nội dung dưới đây thì chủ đầu tư phải đề nghị điều chỉnh giấy phép xây dựng: a) Thay đổi hình thức kiến trúc mặt ngoài của công trình đối với công trình thuộc khu vực có yêu cầu về quản lý kiến trúc; b) Thay đổi một trong các yếu tố về vị trí xây dựng công trình, diện tích xây dựng, số tầng, giải pháp kết cấu chính của công trình; c) Điều chỉnh thiết kế bên trong công trình làm thay đổi về phân khu các chức năng sử dụng chính bên trong công trình; d) Chủ đầu tư không phải thực hiện điều chỉnh giấy phép xây dựng trong trường hợp điều chỉnh thiết kế xây dựng nhưng không làm thay đổi các nội dung quy định tại điểm a, b, c khoản 1 Điều này."
    },
    {
        "key":  "Điều 40 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 40",
        "content":  "Điều 40 Nghị định này . Điều 39. Phê duyệt dự án, quyết định đầu tư xây dựng 1. Việc quyết định đầu tư xây dựng được thể hiện tại quyết định phê duyệt dự án theo Mẫu số 09 , Mẫu số 10 Phụ lục I ban hành kèm theo Nghị định này, gồm các nội dung chủ yếu sau: a) Tên dự án; loại, nhóm dự án; loại, cấp công trình chính; mã định danh dự án; mục tiêu dự án; b) Địa điểm xây dựng; hướng tuyến công trình (đối với công trình xây dựng theo tuyến); diện tích sử dụng đất; c) Người quyết định đầu tư; chủ đầu tư; nhà thầu tư vấn lập dự án, thiết kế xây dựng tại Báo cáo nghiên cứu khả thi; nhà thầu tư vấn thẩm tra (nếu có); d) Quy mô đầu tư xây dựng: quy mô công suất, khả năng phục vụ; một số chỉ tiêu, thông số chính; việc phân chia dự án thành phần, dự án thành phần độc lập (nếu có); danh mục quy chuẩn kỹ thuật, tiêu chuẩn áp dụng (danh mục tiêu chuẩn áp dụng chủ yếu có thể được chấp thuận theo văn bản riêng); đ) Tổng mức đầu tư; giá trị các khoản mục chi phí trong tổng mức đầu tư; nguồn vốn đầu tư và dự kiến bố trí kế hoạch vốn, thời gian thực hiện dự án, thực hiện giai đoạn, phân kỳ đầu tư; hình thức tổ chức quản lý dự án; e) Yêu cầu về nguồn lực, khai thác sử dụng tài nguyên; phương án bồi thường, hỗ trợ, tái định cư (nếu có); g) Kế hoạch tổng thể lựa chọn nhà thầu (nếu có); h) Phương án phân chia gói thầu; dự toán gói thầu EPC, EC, EP (trường hợp có đề xuất phân chia gói thầu); i) Phương án đào tạo, chuyển giao công nghệ (nếu có); k) Các cơ chế phối hợp, chính sách ưu đãi, hỗ trợ thực hiện dự án (nếu có); l) Việc bàn giao công trình xây dựng, dịch vụ công ích (đối với dự án đầu tư xây dựng khu đô thị, khu nhà ở). 2. Việc phê duyệt dự án của cấp có thẩm quyền đối với dự án PPP được thực hiện theo quy định pháp luật về đầu tư theo phương thức đối tác công tư. 3. Trường hợp dự án được lập, thẩm định theo dự án thành phần hoặc theo giai đoạn thực hiện, người quyết định đầu tư phê duyệt các nội dung tại khoản 1 Điều này tương ứng với các nội dung của dự án thành phần hoặc giai đoạn thực hiện của dự án. Người quyết định đầu tư phê duyệt toàn bộ các dự án sau khi kết thúc thẩm định toàn bộ các dự án thành phần hoặc giai đoạn thực hiện, trừ trường hợp tách dự án thành phần độc lập. 4. Đối với dự án thực hiện lập thiết kế FEED, thiết kế kỹ thuật tại Báo cáo nghiên cứu khả thi, người quyết định đầu tư được giao chủ đầu tư phê duyệt hồ sơ thiết kế FEED, thiết kế kỹ thuật này; mẫu phê duyệt thiết kế xây dựng thực hiện theo Mẫu số 14 Phụ lục I ban hành kèm theo Nghị định này. 5. Đối với dự án chỉ cần lập Báo cáo kinh tế - kỹ thuật, khi phê duyệt dự án, người quyết định đầu tư giao chủ đầu tư đóng dấu phê duyệt hồ sơ thiết kế bản vẽ thi công của Báo cáo kinh tế - kỹ thuật. Điều 40. Điều chỉnh dự án đầu tư xây dựng 1. Trong quá trình thực hiện, dự án được điều chỉnh theo quy định tại Điều 28 của Luật Xây dựng năm 2025 . Đối với dự án đầu tư công, dự án PPP còn phải thực hiện theo quy định tại pháp luật về đầu tư công, pháp luật về đầu tư theo phương thức đối tác công tư. 2. Đối với các dự án đầu tư xây dựng thực hiện điều chỉnh theo khoản 1 Điều này, cơ quan chuyên môn về xây dựng chỉ thẩm định Báo cáo nghiên cứu khả thi điều chỉnh trong các trường hợp sau: a) Khi điều chỉnh quy hoạch làm thay đổi các chỉ tiêu, thông số quy hoạch trong phạm vi khu đất thực hiện dự án; b) Khi thay đổi mục tiêu, quy mô đầu tư xây dựng được xác định tại Quyết định phê duyệt dự án; trừ trường hợp chuẩn xác lại số liệu tính toán hoặc cắt giảm hạng mục, công trình xây dựng độc lập đã được người quyết định đầu tư chấp thuận; c) Khi thiết kế xây dựng tại Báo cáo nghiên cứu khả thi có thay đổi về một trong các nội dung: giải pháp kiến trúc liên quan đến các phân khu chức năng sử dụng chính bên trong công trình; giải pháp kết cấu chính; sơ đồ nguyên lý của hệ thống kỹ thuật đối với dự án đầu tư xây dựng hạ tầng kỹ thuật; d) Đối với dự án đầu tư công, dự án PPP, khi điều chỉnh làm tăng tổng mức đầu tư dự án, trừ trường hợp điều chỉnh tổng mức đầu tư do nguyên nhân thay đổi chi phí đền bù, hỗ trợ, tái định cư hoặc do chỉ số giá xây dựng quy định tại điểm đ khoản 2 Điều 28 của Luật Xây dựng năm 2025 . 3. Hồ sơ trình thẩm định cơ quan chuyên môn về xây dựng thẩm định Báo cáo nghiên cứu khả thi điều chỉnh thực hiện theo quy định tại Điều 35 Nghị định này và phải làm rõ các nội dung sau: a) Lý do, mục tiêu điều chỉnh dự án, việc đáp ứng điều kiện điều chỉnh dự án theo pháp luật có liên quan đối với dự án đầu tư xây dựng sử dụng vốn đầu tư công, dự án PPP; b) Báo cáo của chủ đầu tư hoặc cơ quan chuẩn bị dự án về quá trình thực hiện dự án, tình hình thực tế thi công các công trình xây dựng của dự án đến thời điểm đề xuất điều chỉnh. 4. Việc thẩm định Báo cáo nghiên cứu khả thi điều chỉnh của cơ quan chuyên môn về xây dựng được thực hiện đối với các nội dung điều chỉnh theo Tờ trình thẩm định. Việc phê duyệt dự án điều chỉnh thực hiện theo quy định tại Điều 39 Nghị định này đối với nội dung điều chỉnh hoặc toàn bộ dự án do người quyết định đầu tư hoặc cơ quan có thẩm quyền (đối với dự án PPP) xem xét quyết định. 5. Việc điều chỉnh dự án thành phần thực hiện theo khoản 1 Điều này đối với các nội dung tương ứng của dự án thành phần, việc điều chỉnh tổng mức đầu tư của dự án thành phần thực hiện theo quy định của Chính phủ về quản lý chi phí đầu tư xây dựng. 6. Việc điều chỉnh dự án chỉ cần lập Báo cáo kinh tế - kỹ thuật do người quyết định đầu tư xem xét quyết định và được quy định cụ thể như sau: a) Trường hợp điều chỉnh làm tăng tổng mức đầu tư xây dựng vượt quá 10% mức quy định đối với dự án chỉ cần lập Báo cáo kinh tế - kỹ thuật theo quy định tại điểm b, c và đ khoản 2 Điều 27 Nghị định này thì phải lập Báo cáo nghiên cứu khả thi điều chỉnh và việc thẩm định điều chỉnh thực hiện theo quy định tại khoản 2, 3 và 4 Điều này. Trường hợp chỉ điều chỉnh tổng mức đầu tư xây dựng mà không điều chỉnh thiết kế bản vẽ thi công thì được sử dụng thiết kế bản vẽ thi công trong Báo cáo kinh tế - kỹ thuật thay thế cho thiết kế xây dựng tại Báo cáo nghiên cứu khả thi điều chỉnh; b) Trường hợp chỉ điều chỉnh hồ sơ thiết kế bản vẽ thi công, nội dung điều chỉnh không thuộc trường hợp quy định tại điểm a khoản này và khoản 2 Điều này, chủ đầu tư thực hiện thẩm định, phê duyệt các nội dung điều chỉnh và báo cáo kết quả thực hiện với người quyết định đầu tư. Mục 4. QUẢN LÝ THIẾT KẾ XÂY DỰNG TRIỂN KHAI SAU KHI DỰ ÁN ĐƯỢC PHÊ DUYỆT"
    },
    {
        "key":  "khoản 3, 4 Điều 50",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 50 khoản 3",
        "content":  "3. Bảo đảm an toàn về kết cấu chịu lực cho công trình, công trình lân cận và yêu cầu về bảo vệ môi trường, phòng cháy và chữa cháy; bảo đảm an toàn hạ tầng kỹ thuật, hành lang bảo vệ công trình thuỷ lợi, đê điều, năng lượng, giao thông, di tích lịch sử - văn hoá, danh lam thắng cảnh, di sản thế giới, cảnh quan văn hóa của di tích, không gian văn hóa liên quan; bảo đảm khoảng cách an toàn đến công trình dễ cháy, nổ, độc hại và công trình quan trọng có liên quan đến quốc phòng, an ninh. Tuân thủ quy định về điều kiện để cấp giấy phép xây dựng theo quy định của pháp luật về di sản văn hoá đối với công trình văn hóa. Công trình xây dựng ảnh hưởng lớn đến an toàn, lợi ích cộng đồng hoặc dự án có công trình có quy mô lớn, kỹ thuật phức tạp phải được thẩm tra thiết kế xây dựng về nội dung an toàn công trình, sự tuân thủ quy chuẩn kỹ thuật, tiêu chuẩn áp dụng và các nội dung khác theo thỏa thuận hợp đồng xây dựng. Công trình thuộc diện thẩm định thiết kế về phòng cháy và chữa cháy theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ phải được thẩm tra thiết kế xây dựng bảo đảm các yêu cầu về thiết kế phòng cháy và chữa cháy theo quy định của pháp luật về phòng cháy, chữa cháy và cứu nạn, cứu hộ."
    },
    {
        "key":  "Điều 51",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 51",
        "content":  "Điều 51. Điều kiện cấp giấy phép xây dựng sửa chữa, cải tạo, di dời công trình 1. Phù hợp điều kiện để cấp giấy phép xây dựng theo quy định tại các khoản 1, 2, 3 và 4 Điều 50 Nghị định này ; riêng trường hợp sửa chữa, cải tạo giữ nguyên quy mô, chức năng hiện hữu của công trình cần đảm bảo quy định tại các khoản 1, 3 và 4 Điều 50 Nghị định này . 2. Phương án di dời công trình phải bảo đảm các biện pháp an toàn lao động, an toàn đối với công trình được di dời và các công trình lân cận, bảo vệ môi trường và hệ thống hạ tầng kỹ thuật. 3. Hồ sơ đề nghị cấp giấy phép xây dựng sửa chữa, cải tạo, di dời công trình theo quy định tại Điều 61 Nghị định này ."
    },
    {
        "key":  "Điều 61 NĐ 217/2026/NĐ-CP",
        "docId":  "217/2026/ND-CP",
        "title":  "217/2026/ND-CP - Điều 61",
        "content":  "Điều 61 Nghị định này . Điều 52. Điều kiện cấp giấy phép xây dựng có thời hạn 1. Điều kiện chung cấp giấy phép xây dựng có thời hạn gồm: a) Thuộc khu vực có quy hoạch theo pháp luật về quy hoạch đô thị và nông thôn hoặc quy hoạch ngành hoặc quy hoạch chi tiết ngành được cơ quan nhà nước có thẩm quyền phê duyệt, công bố nhưng chưa thực hiện và chưa có quyết định thu hồi đất của cơ quan nhà nước có thẩm quyền; b) Phù hợp với quy mô, thời hạn tồn tại của công trình do Ủy ban nhân dân cấp tỉnh quy định đối với từng khu vực hoặc chấp thuận đối với công trình cụ thể theo yêu cầu quản lý, phát triển và phù hợp với thời hạn quy hoạch; c) Phù hợp với mục đích sử dụng đất được xác định tại giấy tờ hợp pháp về đất đai của chủ đầu tư đề nghị cấp giấy phép xây dựng có thời hạn theo quy định tại Điều 55 Nghị định này ; d) Khi hết thời hạn tồn tại của công trình ghi trong giấy phép xây dựng có thời hạn và cơ quan có thẩm quyền có quyết định thu hồi đất, chủ đầu tư cam kết tự phá dỡ công trình, nếu không tự phá dỡ thì bị cưỡng chế và chịu mọi chi phí cho việc phá dỡ. Trường hợp quá thời hạn này mà quy hoạch chưa thực hiện, chủ đầu tư được tiếp tục sử dụng công trình cho đến khi cơ quan có thẩm quyền có quyết định thu hồi đất. Việc bồi thường, hỗ trợ, tái định cư khi thu hồi đất, phá dỡ công trình thực hiện theo quy định của pháp luật về đất đai. 2. Công trình xây dựng được cấp giấy phép xây dựng có thời hạn phải đáp ứng điều kiện quy định tại khoản 1 Điều này và quy định tại khoản 3, khoản 4 Điều 50 Nghị định này . 3. Đối với công trình xây dựng được cấp giấy phép xây dựng có thời hạn, khi hết thời hạn tồn tại của công trình ghi trong giấy phép xây dựng mà quy hoạch chưa thực hiện thì cơ quan đã cấp giấy phép xây dựng có trách nhiệm thông báo về việc gia hạn thời gian tồn tại của công trình. Trường hợp chủ đầu tư tiếp tục có nhu cầu xây dựng mới hoặc sửa chữa, cải tạo thì thực hiện cấp giấy phép xây dựng có thời hạn. 4. Đối với công trình xây dựng thuộc trường hợp quy định tại khoản 1 Điều này và đã có kế hoạch sử dụng đất cấp xã thì không cấp giấy phép xây dựng có thời hạn cho việc xây dựng mới mà chỉ cấp giấy phép xây dựng có thời hạn để sửa chữa, cải tạo. Trường hợp sau 02 năm liên tục kể từ ngày kế hoạch sử dụng đất cấp xã được phê duyệt, cơ quan có thẩm quyền chưa có quyết định thu hồi đất hoặc chưa cho phép chuyển mục đích sử dụng đất theo kế hoạch sử dụng đất cấp xã đã được công bố mà không điều chỉnh, hủy bỏ hoặc có điều chỉnh, hủy bỏ nhưng không công bố việc điều chỉnh, hủy bỏ kế hoạch sử dụng đất cấp xã thì người sử dụng đất được quyền đề nghị cấp giấy phép xây dựng có thời hạn theo quy định tại khoản 2 và khoản 3 Điều này. Trường hợp cơ quan nhà nước có thẩm quyền có quyết định thu hồi đất khi chưa hết thời hạn tồn tại công trình ghi trong giấy phép xây dựng có thời hạn đã được cấp thì thực hiện việc bồi thường, giải phóng mặt bằng, thu hồi đất theo quy định của pháp luật về đất đai. 5. Ủy ban nhân dân cấp tỉnh ban hành quy định cụ thể về quy mô, chiều cao đối với công trình xây dựng mới và công trình đề nghị cấp giấy phép sửa chữa, cải tạo; thời hạn tồn tại của công trình để làm căn cứ cấp giấy phép xây dựng có thời hạn. 6. Hồ sơ đề nghị cấp giấy phép xây dựng có thời hạn theo quy định tại"
    }
];
