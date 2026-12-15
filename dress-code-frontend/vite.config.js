import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// ใน dev: proxy /api และ /uploads ไปที่ Backend (แก้ได้ที่ VITE_PROXY_TARGET)
const target = process.env.VITE_PROXY_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // เปิดให้ทดสอบจากมือถือในวง Wi-Fi เดียวกันได้
    port: 5173,
    proxy: {
      '/api': { target, changeOrigin: true },
      '/uploads': { target, changeOrigin: true },
    },
  },
});
