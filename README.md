# TransportApp Web (Next.js)

Bản web của hai app React Native trong repo `Project4`:

| App gốc | Route mới | Vai trò |
|---|---|---|
| `client-project4/client` | `/`, `/booking`, `/schedule`, `/vehicle`, `/order/[id]`, `/account`, `/login`, `/signup` | Khách hàng & tài xế |
| `test-project4` | `/admin/...` (đăng nhập tại `/admin/login`) | Quản trị viên |

Backend Express (`server2-project4/new-server`) giữ nguyên.

## Chạy

```bash
cp .env.example .env.local   # sửa NEXT_PUBLIC_API_URL trỏ tới backend
npm install
npm run dev                  # http://localhost:3000
npm run build && npm start   # production
```

## Thay thế từ React Native

| React Native | Web |
|---|---|
| expo-router | App Router (route group `(customer)`, `admin/(panel)`) |
| expo-secure-store | `localStorage` + kiểm tra hạn JWT (`src/lib/storage.ts`) |
| react-native-maps / MapLibre | Leaflet + OpenStreetMap (`src/components/map`) |
| expo-location | `navigator.geolocation` (`src/hooks/useDriverLocation.ts`) |
| Alert.alert | `useFeedback()` → `confirm()` / toast |
| StyleSheet | Tailwind CSS 4 |
| IconSymbol | lucide-react |

## Lưu ý
- Theo dõi GPS tài xế chỉ chạy trên HTTPS (hoặc localhost) và khi tab đang mở.
- Tile bản đồ mặc định là OSM; đổi bằng `NEXT_PUBLIC_MAP_TILE_URL`.
- Deploy web bằng HTTPS thì backend cũng cần HTTPS (tránh mixed content).

## Chạy trong mạng LAN (điện thoại / máy khác)
```bash
npm run dev:lan        # hoặc: npm run build && npm run start:lan
```
Mở `http://<IP-máy-chạy-web>:3000` trên thiết bị khác. Quan trọng:
- Trong `.env.local`, `NEXT_PUBLIC_API_URL` phải là **IP LAN của máy chạy server** (vd `http://192.168.1.10:4040`), không dùng `localhost` — vì với thiết bị khác, `localhost` là chính nó.
- Tường lửa phải cho phép cổng 3000 (web) và 4040 (server).
- Định vị GPS của tài xế cần HTTPS khi truy cập bằng IP: dùng `npx next dev -H 0.0.0.0 --experimental-https`.
