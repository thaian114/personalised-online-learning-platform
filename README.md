# Luma English — Personalised Online Learning Platform

CO3103 · HK261 · Advanced component: **Direction 2 — personalised learning path & course recommendations**.

React (Vite) frontend + Express/Prisma backend in one repository. In production a single Node
process serves the API under `/api` and the built React app at `/`.

- [What changed in this integration pass](docs/CHANGES.md)
- [Deployment](docs/DEPLOYMENT.md) · [Testing](docs/TESTING.md) · [Backend API](src/backend/README.md)
- [Recommender evaluation report](docs/evaluation/recommender-evaluation.md)

## Chạy nhanh (local)

Yêu cầu Node.js 22.12+.

```sh
npm install                 # cũng chạy prisma generate
cp .env.example .env        # Windows: copy .env.example .env
npm run setup               # tạo DB SQLite + seed dữ liệu mẫu
npm run server:dev          # API: http://localhost:5000/api/health
npm run dev                 # Terminal thứ 2 — UI: http://127.0.0.1:5173 (proxy /api → 5000)
```

Chạy giống production (một cổng duy nhất):

```sh
npm run build && npm start  # http://localhost:5000 — tự db push + seed nếu DB trống
```

Docker: `JWT_SECRET=$(openssl rand -hex 32) docker compose up --build` → http://localhost:5000

> Windows + Prisma 5: nếu `db push` báo không mở được file, tạo file rỗng trước:
> `node -e "require('fs').closeSync(require('fs').openSync('src/backend/prisma/dev.db','a'))"`

## Bản triển khai (Deployment)

**URL:** https://luma-english.onrender.com — đăng nhập bằng các tài khoản dùng thử bên dưới
(hoặc nút "Khám phá với tài khoản mẫu" trên trang đăng nhập).

Kiểm tra bản đang chạy (chỉ đọc, không thay đổi dữ liệu demo):

```sh
npm run smoke:prod          # health + giao diện + đăng nhập 3 vai trò + phân quyền + metrics
```

Hoặc trên GitHub: **Actions → Production smoke → Run workflow**. Kết quả từng lần chạy được lưu
lại làm minh chứng. Chi tiết: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#verify-a-deployment).

Giới hạn của gói Render miễn phí:

- Không có ổ đĩa lưu trữ: mỗi lần deploy hoặc restart, database được tạo lại và seed dữ liệu mẫu từ đầu
  (dữ liệu tạo thử và file upload sẽ mất).
- Dịch vụ ngủ sau khoảng 15 phút không có truy cập; lần mở đầu tiên mất 30–60 giây.
  **Chạy workflow "Production smoke" khoảng 5 phút trước buổi demo** để đánh thức và kiểm tra hệ thống.

Log, metrics (`/api/metrics`, cần `METRICS_TOKEN`) và Sentry: [docs/OBSERVABILITY.md](docs/OBSERVABILITY.md).

## Tài khoản dùng thử (mật khẩu `Demo@123`)

| Vai trò | Email | Hồ sơ cho demo cá nhân hóa |
| --- | --- | --- |
| Học viên | minhanh@example.com | Mục tiêu *Củng cố nền tảng*, A2, ngữ pháp yếu, đang học 3 khóa |
| Học viên | hoangnam@example.com | *Học tập và công việc*, B1, đã xong 2 khóa, đọc hiểu yếu |
| Học viên | lanpham@example.com | *Chuẩn bị thi cử*, B2, đang học Exam Foundations |
| Giảng viên | linhtran@example.com | Sở hữu các khóa seed |
| Quản trị viên | admin@example.com | |

Ba học viên mẫu cho thấy **gợi ý và lộ trình khác nhau theo hồ sơ** — dùng cho phần demo thành phần nâng cao.

## Nội dung học

Nền tảng chỉ dạy **tiếng Anh viết**: Ngữ pháp, Từ vựng, Đọc hiểu, Viết và phần đọc/viết của Luyện thi
(không có nghe/nói). 12 khóa (11 công khai, *Grammar in Use* là bản nháp để demo xuất bản) ở 3 trình độ,
74 bài học; **mỗi bài có nội dung và quiz riêng** (`src/course-content.js` + `src/course-library.js`).

Bài kiểm tra đầu vào: 20 câu chia 4 mức A1/A2/B1/B2 (mỗi mức 2 ngữ pháp, 1 từ vựng, 1 đọc hiểu, 1 viết).
Đạt một mức khi đúng ≥3/5 ở mức đó **và mọi mức thấp hơn** (`placementLevel` trong `src/data.js`;
đổi ngưỡng ở `PLACEMENT_PASS_MARK`).

## Thành phần nâng cao (Hướng 2)

| Yêu cầu đề (5.2) | Hiện thực |
| --- | --- |
| Gợi ý dựa trên hồ sơ, mục tiêu, lịch sử, kết quả | `recommender.core.js`: điểm có trọng số của 6 yếu tố — mục tiêu, trình độ CEFR, điều kiện tiên quyết, kỹ năng yếu tương đối (từ bài xếp lớp gắn nhãn kỹ năng + quiz), đang học dở, độ phổ biến |
| Giải thích lý do | Mỗi gợi ý có `reasons` (VI) / `reasonsEn` và phân rã đóng góp từng yếu tố; UI: Dashboard → “Vì sao gợi ý khóa này?” |
| So sánh với baseline bằng chỉ số phù hợp | `evaluation.js` + `npm run evaluate`: Precision@3, NDCG@3, HitRate@1, feasibility, coverage trên học viên mô phỏng; so với **Most Popular** và **luật thủ công**, kèm ablation. Trang `/evaluation` |
| Tích hợp luồng chính | Dashboard, Catalog (sắp xếp “Phù hợp nhất với bạn”), Course detail, Learning path (DAG + bước tiếp theo), cập nhật sau đổi mục tiêu / làm bài xếp lớp / hoàn thành bài |
| Minh chứng online | `RecommendationEvent`: impression / click / enroll → CTR, tỷ lệ gợi ý → đăng ký |

Kết quả hiện tại (5 seed × 1000 học viên mô phỏng): NDCG@3 **67.6%** so với 54.4% (luật) và 35.3% (phổ biến nhất). Xem giới hạn của phương pháp mô phỏng trong báo cáo đánh giá.

## Cấu trúc

```text
src/
  api/                client.js (fetch + token) · index.js (endpoints + mappers)
  store.jsx           phiên đăng nhập, nạp dữ liệu theo vai trò từ API, toast/âm thanh
  pages/              Account, Student, Learning, Instructor, Admin, Evaluation
  backend/
    app.js            Express: /api + phục vụ dist/ (SPA fallback)
    lib/              token.js (HS256 có chữ ký + hạn), audit.js (nhật ký, thông báo)
    middleware/auth.js
    modules/          users, courses, enrollment, assessments, path (recommender), interaction, files, admin
    prisma/schema.prisma
    seed.js
scripts/              start.mjs (production), e2e-server.mjs, evaluate-recommender.mjs, test-integration.mjs
tests/                API + unit tests (node:test), e2e/ (Playwright, full stack)
```

## Kiểm thử

```sh
npm test                    # unit: domain, content, recommender (không cần DB)
npm run test:integration    # mọi test API trên DB SQLite tạm, đã seed
npm run test:e2e            # Playwright trên full stack (tự build + khởi động server)
npm run evaluate            # tạo lại docs/evaluation/recommender-evaluation.{md,json}
```

## Giới hạn đã biết

- Giao diện vẫn chủ yếu bằng tiếng Việt (nội dung bài học, quiz đã bằng tiếng Anh); đề yêu cầu demo bằng tiếng Anh (mục 8.1.1). Các key dữ liệu (mục tiêu, kỹ năng) đang là chuỗi tiếng Việt, nên khi dịch chỉ đổi phần hiển thị.
- SQLite thay cho PostgreSQL trong proposal (đủ cho demo; đổi `provider` trong `schema.prisma` nếu cần).
- Đánh giá offline dùng học viên mô phỏng; chỉ số online cần người dùng thật.
