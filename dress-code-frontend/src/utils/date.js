// วันที่ปัจจุบันรูปแบบ YYYY-MM-DD ตามเวลาไทย (ตรงกับ dateKey ใน Backend)
export const todayKey = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
