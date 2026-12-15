# Dress Code Violation System – Frontend
React (Vite) + Tailwind CSS 3 + React Router 6 + Axios + Lucide-React

## รัน
1. เปิด Backend ให้ทำงานที่ http://localhost:5000 ก่อน
2. `npm install`
3. `cp .env.example .env` (ปกติไม่ต้องแก้ ถ้า Backend อยู่พอร์ต 5000)
4. `npm run dev` → เปิด http://localhost:5173
   - ทดสอบบนมือถือ: เปิด URL แบบ Network ที่ Vite แสดง (เครื่องต้องอยู่ Wi-Fi เดียวกัน)
5. Build: `npm run build` (ไฟล์อยู่ใน dist/) — ตอน deploy ตั้ง `VITE_API_URL` เป็น URL ของ Backend เช่น https://api.example.com/api และตั้ง CORS_ORIGIN ฝั่ง Backend ให้ตรง

ล็อกอินครั้งแรกด้วยบัญชี Admin ที่ seed ไว้ (ค่าเริ่มต้น admin / Admin@1234)
