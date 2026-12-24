# dsh-vieneu-tts

[English](README.md) | Tiếng Việt

Plugin cho [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) để đọc câu trả lời của trợ lý bằng tiếng Việt. Plugin thêm 33 giọng [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) (Bắc, Trung, Nam) vào tính năng **Read aloud** có sẵn của DSH. Giọng nói do server VieNeu tạo ngay trên máy bạn, nên không mất phí theo ký tự và nội dung không gửi lên dịch vụ giọng nói đám mây.

![Chọn giọng VieNeu trên trang Read aloud](docs/read-aloud.png)

## Yêu cầu

- DSH 0.3 hoặc 0.4, dùng giao diện web. Đã thử trên 0.3.0-rc.4 và 0.4.0-alpha.1, máy macOS.
- Server [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) đang chạy. Đã thử với v0.2.7 và model mặc định `base`.

## Cài đặt

**1. Chạy VieNeu.** Tải bản cho hệ điều hành của bạn ở [trang phát hành VieNeu](https://github.com/vuisme/VieNeu-TTS-Rust/releases/latest), giải nén, rồi chạy trong thư mục đó:

```sh
./vieneu download
./vieneu serve --host 127.0.0.1 --port 8080
```

Lệnh đầu tải model giọng nói (khoảng 350–400 MB). Giữ lệnh thứ hai chạy trong lúc dùng Read aloud.

**2. Bật Read aloud** trong DSH: mở **Plugins**, tìm **Read aloud** ở phần plugin thử nghiệm rồi bật lên. Làm bước này trước bước 3, vì plugin cài sau cùng quyết định dịch vụ giọng nói được dùng.

**3. Cài plugin này**, rồi khởi động lại DSH:

```sh
dsh plugin --profile web add dsh-vieneu-tts
```

## Sử dụng

- **Nghe:** bấm nút loa dưới câu trả lời. Bấm lần nữa để dừng.
- **Đổi giọng:** mở **Plugins > Read aloud**, chọn giọng, rồi bấm nút loa bên cạnh để nghe thử.
- **Đổi tốc độ, phong cách đọc hoặc địa chỉ server:** mở **Plugins > VieNeu Vietnamese voices** và chỉnh trong form cài đặt. Thay đổi đã lưu có hiệu lực từ đoạn đọc kế tiếp, không cần khởi động lại.

Trang Read aloud của DSH vẫn ghi là DeepSeek tính phí. Dòng đó nói về giọng của DSH, không áp dụng khi bạn đang chọn giọng VieNeu.

## Cấu hình

Giá trị mặc định khớp với các lệnh ở trên. Tốc độ, phong cách đọc và địa chỉ server chỉnh được ngay trong DSH như trên. Với các mục còn lại, sửa mục `vieneu-tts` trong `~/.dsh/profiles/web/cordis.patch.yml` (chưa có thì thêm vào), rồi khởi động lại DSH:

```yaml
- id: vieneu-tts
  config:
    maxCharacters: 2000
```

| Mục | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `speed` | `1` | Tốc độ đọc, từ `0.5` đến `2` |
| `style` | `auto` | Phong cách đọc: `auto` (tự động), `tu_nhien` (tự nhiên), `tin_tuc` (tin tức) hoặc `doc_truyen` (đọc truyện) |
| `baseURL` | `http://127.0.0.1:8080` | Địa chỉ server VieNeu |
| `apiKeyFile` | `~/.local/share/vieneu/api-key` | File chứa key của server; không cần nếu server không đặt key. Ghi đường dẫn đầy đủ, không dùng `~` |
| `voices` | 33 giọng có sẵn | Tên trong menu và mã giọng VieNeu. Danh sách của bạn thay hẳn danh sách có sẵn, mục đầu tiên là giọng mặc định |
| `sampleRate` | `48000` | Tần số âm thanh của model. Model `nano` của VieNeu dùng `24000` và có mã giọng riêng |
| `maxCharacters` | `5000` | Độ dài tối đa của đoạn văn trong một lần gửi |
| `idleTimeoutMs` | `30000` | Thời gian chờ âm thanh trước khi báo lỗi (mili giây) |

Nếu chạy VieNeu với `--api-key` hoặc `VIENEU_API_KEY`, hãy lưu cùng key đó vào file `apiKeyFile`. Nội dung câu trả lời được gửi tới `baseURL`, nên chỉ đổi sang địa chỉ bạn tin tưởng.

## Hiệu năng

Mặc định VieNeu dùng mọi nhân CPU, nhiều hơn mức cần để đọc. Số luồng được đặt lúc khởi động server nên không nằm trong phần cài đặt của plugin:

```sh
./vieneu serve --host 127.0.0.1 --port 8080 --threads 4
```

Trên Apple M1 Pro (6 nhân mạnh, 2 nhân tiết kiệm điện), 4 luồng tốn ít CPU hơn mặc định 35% và chỉ chậm hơn 3%, vẫn nhanh gấp khoảng bốn lần tốc độ đọc. 6 luồng là nhanh nhất trên máy đó. Máy khác sẽ cho kết quả khác.

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
| --- | --- |
| Menu hiện giọng DeepSeek, hoặc log ghi `Read aloud uses "deepseek-tts"` | Read aloud được bật sau khi cài plugin. Chạy `dsh plugin --profile web remove dsh-vieneu-tts`, cài lại, rồi khởi động lại DSH |
| "Speech synthesis is unavailable right now" | Server VieNeu chưa chạy, hoặc `baseURL` sai |
| Log ghi `VieNeu answered HTTP 401` | Server yêu cầu key: lưu key vào file `apiKeyFile` |
| Log ghi `VieNeu speaks at 24000 Hz` | Server đang chạy model `nano`: đặt `sampleRate` và `voices`, hoặc dùng model `base` |

## Phát triển

```sh
node --test
```

Plugin viết bằng JavaScript thuần, không cần build. Test dùng server giả chạy tại chỗ, không cần DSH hay VieNeu.

## Giấy phép và ghi công

[MIT](LICENSE). Gói này không chứa code, model hay âm thanh của VieNeu. Giọng nói đến từ [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) của Pham Nguyen Ngoc Bao và model [VieNeu-TTS-v3-Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo); server là [VieNeu-TTS-Rust](https://github.com/vuisme/VieNeu-TTS-Rust) của vuisme. Cả ba là dự án riêng, phát hành theo Apache-2.0. Đây là plugin cộng đồng, không thuộc DeepSeek hay nhóm tác giả VieNeu.
