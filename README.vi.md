# dsh-vieneu-tts

[![npm](https://img.shields.io/npm/v/dsh-vieneu-tts)](https://www.npmjs.com/package/dsh-vieneu-tts)

[English](README.md) | Tiếng Việt

Plugin cho [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) để đọc câu trả lời của trợ lý bằng tiếng Việt. Plugin thêm 33 giọng [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) (Bắc, Trung, Nam) vào tính năng **Read aloud** có sẵn của DSH. Giọng nói do server VieNeu tạo ngay trên máy bạn, nên không mất phí theo ký tự và nội dung không gửi lên dịch vụ giọng nói đám mây.

![Chọn giọng VieNeu trên trang Read aloud](docs/read-aloud.png)

## Yêu cầu

- DSH 0.3 hoặc 0.4, dùng giao diện web. Đã thử trên 0.3.0-rc.4 và 0.4.0-alpha.1.
- macOS (Apple silicon hoặc Intel), Linux (x64 hoặc arm64) hoặc Windows (x64), còn trống khoảng 450 MB. Mới chỉ thử trên máy Mac Apple silicon.

## Cài đặt

**1. Bật Read aloud** trong DSH: mở **Plugins**, tìm **Read aloud** ở phần plugin thử nghiệm rồi bật lên. Làm bước này trước bước 2, vì plugin cài sau cùng quyết định dịch vụ giọng nói được dùng.

**2. Cài plugin này.** Trong **Plugins**, bấm **Add plugin**, nhập `dsh-vieneu-tts`, bấm **Install** rồi **Enable now**. Khởi động lại DSH nếu được yêu cầu.

Hoặc cài bằng dòng lệnh, rồi khởi động lại DSH:

```sh
dsh plugin --profile web add dsh-vieneu-tts
```

**3. Tải VieNeu.** Mở **Plugins > VieNeu Vietnamese voices** rồi bấm **Download VieNeu** (khoảng 412 MB). Tải xong, VieNeu tự bật khi có câu trả lời cần đọc và tắt cùng DSH.

Nút này tải [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) 0.2.7 từ GitHub và kiểm tra mã SHA-256 trước khi chạy. Sau đó VieNeu tải model giọng nói từ GitHub và Hugging Face. Tất cả nằm trong `~/.local/share/dsh-vieneu-tts`. Gỡ plugin không xóa thư mục này; hãy tự xóa nếu muốn lấy lại dung lượng.

### Dùng VieNeu có sẵn của bạn

Không cần tải nếu bạn đã có [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) và model `base` của nó:

- Để plugin tự bật, nhập đường dẫn đầy đủ của thư mục chứa chương trình `vieneu` vào ô **VieNeu folder**, ví dụ `~/vieneu`.
- Để tự chạy, để trống ô **VieNeu folder** và giữ lệnh này chạy trong lúc dùng Read aloud:

```sh
./vieneu serve --host 127.0.0.1 --port 8080 --threads 4
```

Nếu đã có server trả lời ở địa chỉ server, plugin luôn dùng server đó.

## Sử dụng

- **Nghe:** bấm nút loa dưới câu trả lời. Bấm lần nữa để dừng.
- **Đổi giọng:** mở **Plugins > Read aloud**, chọn giọng, rồi bấm nút loa bên cạnh để nghe thử.
- **Đổi tốc độ, phong cách đọc, thư mục VieNeu, số luồng CPU hoặc địa chỉ server:** mở **Plugins > VieNeu Vietnamese voices** và chỉnh trong form cài đặt. Thay đổi đã lưu có hiệu lực từ đoạn đọc kế tiếp, không cần khởi động lại DSH. Đổi thư mục, số luồng hoặc địa chỉ sẽ tắt VieNeu do plugin bật, và dừng đoạn đang đọc nếu có.

Trang Read aloud của DSH vẫn ghi là DeepSeek tính phí. Dòng đó nói về giọng của DSH, không áp dụng khi bạn đang chọn giọng VieNeu.

## Cấu hình

Năm mục đầu trong bảng chỉnh được ngay trong DSH như trên. Với các mục còn lại, sửa mục `vieneu-tts` trong `~/.dsh/profiles/web/cordis.patch.yml` (chưa có thì thêm vào), rồi khởi động lại DSH:

```yaml
- id: vieneu-tts
  config:
    maxCharacters: 2000
```

| Mục | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `speed` | `1` | Tốc độ đọc, từ `0.5` đến `2` |
| `style` | `auto` | Phong cách đọc: `auto` (tự động), `tu_nhien` (tự nhiên), `tin_tuc` (tin tức) hoặc `doc_truyen` (đọc truyện) |
| `serverDirectory` | trống | Thư mục chứa chương trình `vieneu` của riêng bạn. Khi để trống, plugin dùng VieNeu đã tải bằng nút, hoặc server bạn tự chạy |
| `threads` | `4` | Số luồng CPU cho VieNeu do plugin bật, từ `1` đến `16` |
| `baseURL` | `http://127.0.0.1:8080` | Địa chỉ server VieNeu. Plugin chỉ tự bật được VieNeu ở địa chỉ `http://127.0.0.1` hoặc `http://localhost` |
| `apiKeyFile` | `~/.local/share/vieneu/api-key` | File chứa key của server; không cần nếu server không đặt key. Ghi đường dẫn đầy đủ, không dùng `~` |
| `voices` | 33 giọng có sẵn | Tên trong menu và mã giọng VieNeu. Danh sách của bạn thay hẳn danh sách có sẵn, mục đầu tiên là giọng mặc định |
| `sampleRate` | `48000` | Tần số âm thanh của model. Model `nano` của VieNeu dùng `24000` và có mã giọng riêng |
| `maxCharacters` | `5000` | Độ dài tối đa của đoạn văn trong một lần gửi |
| `idleTimeoutMs` | `30000` | Thời gian chờ VieNeu khởi động, hoặc chờ âm thanh, trước khi báo lỗi (mili giây) |

Nếu chạy VieNeu với `--api-key` hoặc `VIENEU_API_KEY`, hãy lưu cùng key đó vào file `apiKeyFile`. VieNeu do plugin bật tự nhận key từ file đó.

Nội dung câu trả lời được gửi tới `baseURL`, và chương trình trong `serverDirectory` chạy với quyền của bạn, nên chỉ dùng địa chỉ và thư mục bạn tin tưởng.

## Hiệu năng

VieNeu do plugin bật dùng 4 luồng CPU. Muốn đổi, chỉnh ô **CPU threads** trong phần cài đặt của plugin. Nếu bạn tự chạy VieNeu thì dùng tùy chọn `--threads` của nó; không có tùy chọn này, VieNeu dùng mọi nhân CPU, nhiều hơn mức cần để đọc.

Trên Apple M1 Pro (6 nhân mạnh, 2 nhân tiết kiệm điện), 4 luồng tốn ít CPU hơn 35% so với dùng mọi nhân và chỉ chậm hơn 3%, vẫn nhanh gấp khoảng bốn lần tốc độ đọc. 6 luồng là nhanh nhất trên máy đó. Máy khác sẽ cho kết quả khác.

VieNeu giải phóng model khỏi RAM sau 10 phút không đọc, và nạp lại khi cần.

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
| --- | --- |
| Menu hiện giọng DeepSeek, hoặc log ghi `Read aloud uses "deepseek-tts"` | Read aloud được bật sau khi cài plugin. Gỡ plugin này, cài lại như bước 2, rồi khởi động lại DSH |
| "VieNeu could not be downloaded" | Thông báo có ghi lý do. Bấm **Try again** để tải tiếp phần model còn thiếu. Nếu mạng của bạn cần proxy, đặt `HTTPS_PROXY` trước khi chạy DSH |
| "Speech synthesis is unavailable right now" | Log của DSH, trong terminal đang chạy DSH, ghi rõ lý do; xem các dòng dưới |
| Log ghi `VieNeu did not start` | Có `ENOENT`: thư mục trong ô **VieNeu folder** không chứa chương trình `vieneu`. Có `Address already in use`: chương trình khác đang dùng cổng đó, hãy đổi địa chỉ server, ví dụ `http://127.0.0.1:8090`. Nếu báo thiếu tệp, chạy `./vieneu download` trong thư mục đó |
| Log ghi `VieNeu is not reachable` | Bấm **Download VieNeu** trong phần cài đặt của plugin. Nếu bạn tự chạy VieNeu, kiểm tra server đang chạy và địa chỉ server đúng |
| Log ghi `VieNeu answered HTTP 401` | Server yêu cầu key: lưu key vào file `apiKeyFile` |
| Log ghi `VieNeu speaks at 24000 Hz` | Server đang chạy model `nano`: đặt `sampleRate` và `voices`, hoặc dùng model `base` |

## Phát triển

```sh
node --test
```

Plugin viết bằng JavaScript thuần, không cần build. Test dùng server giả và chương trình `vieneu` giả, không cần DSH hay VieNeu.

## Giấy phép và ghi công

[MIT](LICENSE). Gói này không chứa code, model hay âm thanh của VieNeu; nút tải lấy chúng từ nơi phát hành gốc. Giọng nói đến từ [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) của Pham Nguyen Ngoc Bao và model [VieNeu-TTS-v3-Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo); server là [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) của vuisme. Cả ba là dự án riêng, phát hành theo Apache-2.0. Đây là plugin cộng đồng, không thuộc DeepSeek hay nhóm tác giả VieNeu.
