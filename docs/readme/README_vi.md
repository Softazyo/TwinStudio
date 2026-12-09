<div align="center">

[English](../../README.md) · [العربية](README_ar.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português](README_pt.md) · [Türkçe](README_tr.md) · [Русский](README_ru.md) · [Čeština](README_cs.md) · [Eesti](README_et.md) · [ქართული](README_ka.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [简体中文](README_zh-CN.md) · [繁體中文](README_zh-TW.md) · [ไทย](README_th.md) · **Tiếng Việt**

<img src="../../assets/glass-mark.png" alt="Logo TwinStudio" width="200">

# TwinStudio

### Tự làm trang web, ứng dụng, trò chơi và công cụ mã bằng AI, ngay trên PC của bạn.

**Mô tả bằng lời của bạn. Chọn AI sẽ xây dựng. Giữ lại mọi phiên bản.**

[![Bản phát hành mới nhất](https://img.shields.io/github/v/release/Softazyo/TwinStudio?include_prereleases&style=flat-square&label=release)](https://github.com/Softazyo/TwinStudio/releases)
[![Giấy phép: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue?style=flat-square)](../../LICENSE)
![Windows 10 và 11, 64-bit](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows&logoColor=white)
![18 ngôn ngữ](https://img.shields.io/badge/languages-18-8A2BE2?style=flat-square)

**[Tải bản beta](https://github.com/Softazyo/TwinStudio/releases/latest)** · [Thông tin đầy đủ bằng tiếng Anh](../../README.md)

</div>

> [!NOTE]
> **Bản beta công khai.** TwinStudio đã chạy được, nhưng vẫn còn mới. Có thể còn vài chỗ chưa hoàn thiện, mong bạn báo lại những gì bạn gặp (xem [Phản hồi](../../README.md#feedback), bằng tiếng Anh).

<div align="center">
<img src="../../docs/assets/screenshots/home.png" alt="Trang bắt đầu của TwinStudio: mô tả thứ bạn muốn làm, rồi chọn Trang web, Ứng dụng, Trò chơi gốc hoặc Công cụ mã" width="1100">
</div>

---

TwinStudio là ứng dụng máy tính cho Windows để bạn tự làm trang web, ứng dụng nhỏ, trò chơi và công cụ mã bằng AI. Bạn mô tả điều mình muốn, chọn AI sẽ xây dựng, và TwinStudio biến kết quả thành một dự án mà bạn có thể xem trước, so sánh, thay đổi và lưu thành các phiên bản.

Bạn tự chọn AI:

- một **mô hình cục bộ** trên PC của bạn (bất kỳ máy chủ nào tương thích OpenAI, như llama.cpp, LM Studio hoặc Ollama),
- một **mô hình trong mạng gia đình** của bạn,
- một **AI đám mây** với khóa API của riêng bạn (OpenAI, Anthropic, Gemini, NVIDIA hoặc OpenRouter),
- một **tác tử lập trình**: Claude Code nếu bạn có, hoặc OpenCode mà TwinStudio cài giúp bạn chỉ với một cú nhấp.

## Bạn có thể làm gì

### Trang web và ứng dụng

Mô tả một trang hoặc một ứng dụng nhỏ rồi bấm **Bắt đầu xây dựng**. Mỗi dự án đều ghi lại những gì đã diễn ra, mất bao lâu, AI đã dùng bao nhiêu token và tốn bao nhiêu tiền. **Yêu cầu thay đổi** bằng lời đơn giản: mỗi thay đổi chờ ở dạng bản nháp cho đến khi bạn chọn **Giữ** hoặc **Bỏ**, và bạn có thể dùng lại bất kỳ phiên bản cũ nào.

<div align="center">
<img src="../../docs/assets/screenshots/website-project.png" alt="Một dự án trang web trong TwinStudio: những gì đã diễn ra, kế hoạch, ô yêu cầu thay đổi, thời gian, token và chi phí" width="900">
<br><sub>Trang dự án của một trang web tiệm bánh, do một mô hình cục bộ xây dựng.</sub>
<br><br>
<img src="../../docs/assets/screenshots/website-result.png" alt="Trang web tiệm bánh do TwinStudio xây dựng: phần đầu trang, lời chào và thực đơn bánh mì kèm giá" width="720">
<br><sub>Trang mà nó đã xây dựng.</sub>
</div>

**Nghiên cứu một trang web công khai.** TwinStudio có thể xem một trang công khai theo cách khách truy cập nhìn thấy (ảnh chụp màn hình, màu sắc, phông chữ, bố cục, tiêu đề) và lấy đó làm mục tiêu. Sau đó nó so sánh bản dựng của bạn với bản gốc và cải thiện qua từng vòng. Chế độ Xem lướt chỉ giữ những gì khách truy cập nhìn thấy. Chế độ Đầy đủ giữ thêm HTML và biểu định kiểu của trang, và dành cho trang của chính bạn hoặc trang bạn được phép nghiên cứu.

### Trò chơi: Godot 4, Rust, Unreal Engine 5 và Unity 6

Trò chơi do tác tử lập trình xây dựng là một dự án thật cho engine trò chơi của nó: một dự án Godot 4, mã Rust dùng [macroquad](https://macroquad.rs/), một dự án C++ Unreal Engine 5 hoặc một dự án C# Unity 6. TwinStudio kiểm tra trò chơi, gửi lỗi (nếu có) lại cho tác tử sửa, và cho bạn **Chơi**. Bạn có thể thêm hình ảnh, âm thanh, mô hình 3D và phông chữ của riêng mình để AI sử dụng.

<div align="center">
<img src="../../docs/assets/screenshots/game-project.png" alt="Một dự án trò chơi Godot: các vòng sửa lỗi của tác tử, Godot không tìm thấy lỗi, các tệp của trò chơi và nút Chơi" width="900">
<br><sub>Tác tử tự sửa hai lỗi; sau đó Godot không tìm thấy lỗi nào.</sub>
<br><br>
<img src="../../docs/assets/screenshots/game-play.png" alt="Star Catcher, một trò chơi Godot nhỏ làm bằng TwinStudio: tên lửa bắt sao và né đá" width="640">
<br><sub>Star Catcher đang chạy trong Godot.</sub>
</div>

### Nhìn vào bên trong phần mềm

Khi đã cài bộ công cụ tùy chọn [REA](https://github.com/morluto/rea), **Kiểm tra phần mềm** cho bạn biết một chương trình được tạo nên từ gì: loại tệp, cơ chế bảo vệ, chữ ký, các thư viện nó dùng và engine đã dùng để xây dựng nó. Ở chế độ **Nâng cao**, bàn làm việc liệt kê mọi hàm, hiển thị mã dễ đọc, chuỗi, mục nhập (imports), byte và hàm nào gọi hàm nào, đồng thời cho bạn hỏi một AI cục bộ xem một hàm làm gì.

<div align="center">
<img src="../../docs/assets/screenshots/workbench.png" alt="Bàn làm việc ở chế độ Nâng cao: danh sách các hàm của một chương trình và biểu đồ cho thấy những gì gọi một hàm và hàm đó gọi gì" width="900">
<br><sub>Bàn làm việc cho thấy những gì gọi một hàm trong notepad.exe, và hàm đó gọi gì.</sub>
</div>

### 18 ngôn ngữ

English, العربية, Deutsch, Español, Français, Italiano, Português, Türkçe, Русский, Čeština, Eesti, ქართული, 日本語, 한국어, 简体中文, 繁體中文, ไทย và Tiếng Việt. Tiếng Ả Rập chuyển toàn bộ ứng dụng sang bố cục từ phải sang trái.

<div align="center">
<img src="../../docs/assets/screenshots/arabic.png" alt="TwinStudio bằng tiếng Ả Rập, bố cục từ phải sang trái" width="900">
</div>

## PC của bạn, luật của bạn

- **Ưu tiên cục bộ.** Dự án của bạn ở lại trên PC của bạn. AI đám mây chỉ được dùng khi bạn đồng ý, và TwinStudio cho bạn thấy trước những gì sẽ được gửi đi.
- **Mã do AI tạo được coi là không đáng tin.** Các trang được xem trước trong một cửa sổ bị khóa chặt, không có internet và không truy cập được tệp của bạn. Trò chơi được kiểm tra và chạy trong hộp an toàn (chi tiết trong [An toàn](../../README.md#safety), bằng tiếng Anh).
- **Bạn luôn nắm quyền.** AI có thể hỏi bạn trước khi xây dựng, plugin hỏi trước mỗi lần gọi công cụ, và không có gì được xuất bản hay cài đặt nếu không có bạn.

<div align="center">
<img src="../../docs/assets/screenshots/settings-ai.png" alt="Cài đặt, Trình xây dựng AI: AI cục bộ, trong mạng gia đình và trên đám mây, cùng các tác tử lập trình" width="440">
<img src="../../docs/assets/screenshots/settings-safety.png" alt="Cài đặt, An toàn: câu hỏi của trình xây dựng, Chế độ tự động, giới hạn không bao giờ đổi và gửi lên đám mây" width="440">
</div>

## Cài đặt

TwinStudio cần Windows 10 hoặc 11 (64-bit).

1. Mở trang [Releases](https://github.com/Softazyo/TwinStudio/releases) và tải tệp `TwinStudio-<version>-win-x64.zip` mới nhất.
2. Không bắt buộc nhưng nên làm: kiểm tra dấu vân tay của tệp tải về. Trong PowerShell, chạy `Get-FileHash .\TwinStudio-<version>-win-x64.zip` và so sánh kết quả với mã SHA-256 hiển thị trên trang phát hành.
3. Giải nén vào bất kỳ đâu bạn muốn và chạy `TwinStudio.exe`. Giữ các tệp khác nằm cạnh nó.

**"Windows đã bảo vệ PC của bạn."** Bản beta chưa được ký mã, nên Windows SmartScreen có thể cảnh báo bạn ở lần đầu. Chỉ chọn **Thông tin thêm → Vẫn chạy** nếu bạn đã tải tệp zip từ trang Releases của dự án này và dấu vân tay của nó khớp.

## Câu hỏi thường gặp

**Có miễn phí không?** Có. TwinStudio miễn phí và là mã nguồn mở (GPL-3.0-only). Dùng AI cục bộ không tốn gì; AI đám mây thì nhà cung cấp tính phí vào khóa của chính bạn, và TwinStudio cho bạn thấy chi phí.

**Tôi có cần kết nối internet không?** Không, nếu dùng AI cục bộ. Internet chỉ được dùng cho những gì bạn chọn: AI đám mây, nghiên cứu một trang web, tải xuống từ Cài đặt → Engine, kiểm tra cập nhật và các biểu mẫu phản hồi.

**Tôi nên dùng AI nào?** Mô hình cục bộ miễn phí và riêng tư nếu PC của bạn có card đồ họa tốt. Với trò chơi, một tác tử lập trình như Claude Code hoặc OpenCode làm tốt nhất.

**Nó có sao chép trang web không?** Nó nghiên cứu giao diện của một trang công khai và xây dựng phiên bản của riêng bạn. Chỉ dùng chế độ Đầy đủ cho trang của chính bạn hoặc trang bạn được phép nghiên cứu.

**Chạy bản beta có an toàn không?** Mã do AI tạo chạy trong một cửa sổ bị khóa chặt hoặc trong hộp an toàn, và TwinStudio không bao giờ tự cài đặt bất cứ thứ gì. Không hệ thống an toàn nào là hoàn hảo, vì vậy chỉ xây dựng và chạy những gì bạn thấy yên tâm khi chạy trên PC của mình.

## Thông tin thêm (bằng tiếng Anh)

- [Cập nhật](../../README.md#updates), [Phản hồi](../../README.md#feedback), [Quyền riêng tư](../../README.md#privacy) và [An toàn](../../README.md#safety)
- [Công cụ tùy chọn](../../README.md#optional-tools): Godot, Rust, Unreal Engine 5, Unity 6, REA và các tác tử lập trình
- [Xây dựng từ mã nguồn](../../README.md#build-from-source)
- Vấn đề bảo mật: [SECURITY.md](../../SECURITY.md)

## Giấy phép

Copyright (C) 2026 Turki Al Sudairy. TwinStudio là phần mềm tự do theo Giấy phép Công cộng GNU (GNU General Public License), chỉ phiên bản 3 (GPL-3.0-only). Phần mềm không kèm bất kỳ bảo hành nào. Toàn văn nằm trong [LICENSE](../../LICENSE). Các thành phần của bên thứ ba được liệt kê trong [THIRD-PARTY-NOTICES.md](../../THIRD-PARTY-NOTICES.md).
