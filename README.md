# chatapp-ui

SPA **Vite + React** giao tiếp **REST** với **chat-service** (`chatapp-conversation`). Mọi request gửi **`x-internal-token`** và **`x-user-id`** (UUID lưu `localStorage`, chỉnh trong Cài đặt). TanStack Query, React Router, Tailwind CSS 4.

## Cấu trúc

```text
chatapp-ui/
├── src/
│   ├── main.tsx              # QueryClient, UserProvider, BrowserRouter
│   ├── App.tsx               # routes `/`, `/c/:id`
│   ├── components/           # AppShell, ConversationList, MessageThread, Composer, UserSettings, …
│   ├── context/UserContext.tsx
│   └── lib/                  # api.ts, types, queryKeys, avatarMeta, …
├── index.html
├── vite.config.ts
└── .env.example
```

Luồng: đọc **`VITE_CHAT_SERVICE_URL`** và **`VITE_INTERNAL_TOKEN`**; heartbeat **presence** (`POST /presence`) khi có cấu hình; thread **poll** tin khi tab đang hiện; danh sách hội thoại refetch định kỳ.

## Kiến trúc (dev)

```mermaid
graph LR
  B[Trình duyệt] --> V[Vite dev / static]
  V --> CS[chat-service REST]
```

Production build là file tĩnh trong `dist/` — có thể phục vụ bởi CDN/nginx; CORS trên chat-service phải cho phép origin của UI.

## Routing (SPA)

| Path | Mô tả |
|------|--------|
| `/` | Danh sách hội thoại + tạo mới |
| `/c/:id` | Thread tin nhắn |

## Gọi chat-service

Tiền tố URL: `VITE_CHAT_SERVICE_URL` (không dấu `/` cuối). Header: `x-internal-token`, `x-user-id`.

| Method | Path (tương đối) | Ghi chú |
|--------|-------------------|---------|
| GET | `/conversations` | Danh sách |
| POST | `/conversations` | Tạo hội thoại |
| GET | `/conversations/:id` | Chi tiết |
| GET | `/conversations/:id/messages` | Tin, có `receiptStatus` |
| POST | `/conversations/:id/messages` | Gửi tin |
| POST | `/conversations/:id/receipts/notify-received` | Ack nhận thông báo |
| POST | `/conversations/:id/receipts/delivered` | Delivered |
| POST | `/conversations/:id/receipts/read` | Đã đọc |
| POST | `/presence` | Heartbeat |
| DELETE | `/presence` | Gỡ presence (khi đóng tab / unload) |

## Phụ thuộc

| Thành phần | Mô tả |
|------------|--------|
| **chat-service** | Bật và cùng `INTERNAL_API_TOKEN` với `VITE_INTERNAL_TOKEN` |

## Biến môi trường

Xem `.env.example`.

| Biến | Mô tả |
|------|--------|
| `VITE_CHAT_SERVICE_URL` | Origin chat-service, ví dụ `http://localhost:4000` |
| `VITE_INTERNAL_TOKEN` | Trùng `INTERNAL_API_TOKEN` của chat-service |

**Cảnh báo:** token nội bộ trong bundle chỉ phù hợp **localhost / demo**. Production cần gateway và xác thực người dùng thật, không nhúng internal token vào trình duyệt công khai.

## Chạy

```bash
cd chatapp-ui
cp .env.example .env
npm install
npm run dev
```

Mặc định Vite: **http://localhost:5173**. Trong Cài đặt nhập **User id** (UUID) trùng participant trên API; tạo hội thoại bằng nút **+** (UUID người còn lại, cách nhau bằng dấu phẩy hoặc khoảng trắng).

```bash
npm run build
npm run preview
```
