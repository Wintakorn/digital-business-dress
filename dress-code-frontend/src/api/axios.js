import axios from 'axios';

export const TOKEN_KEY = 'dc_token';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
});

// แนบ JWT ทุก request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// token หมดอายุ / ไม่ถูกต้อง → แจ้ง AuthContext ให้ออกจากระบบ
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const isLoginCall = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLoginCall) {
      window.dispatchEvent(new Event('auth:unauthorized'));
    }
    return Promise.reject(error);
  }
);

// ดึงข้อความ error ภาษาไทยจาก Backend
export const getErrorMessage = (err, fallback = 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง') => {
  if (err.response?.data?.message) {
    const d = err.response.data.details;
    return Array.isArray(d) && d.length ? `${err.response.data.message}: ${d.join(', ')}` : err.response.data.message;
  }
  if (err.code === 'ERR_NETWORK') return 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต';
  return fallback;
};

export default api;
