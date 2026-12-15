export const VIOLATION_TYPES = [
  { code: 'V01', title: 'ทรงผม / สีผมผิดระเบียบ', points: 10 },
  { code: 'V02', title: 'เสื้อผิดระเบียบ / ไม่ปักชื่อ / ไม่ติดเข็ม', points: 5 },
  { code: 'V03', title: 'กางเกง / กระโปรงผิดระเบียบ', points: 5 },
  { code: 'V04', title: 'รองเท้า / ถุงเท้าผิดระเบียบ', points: 5 },
  { code: 'V05', title: 'ไม่สวมบัตรนักศึกษา', points: 5 },
];

export const ROLE_LABELS = {
  ADMIN: 'ผู้ดูแลระบบ',
  TEACHER: 'ครู / อาจารย์',
  STAFF: 'สารวัตร / เจ้าหน้าที่',
};

// เกณฑ์เตือนคะแนนสะสม (ควรตรงกับ POINT_THRESHOLD ฝั่ง Backend)
export const POINT_THRESHOLD = 30;
