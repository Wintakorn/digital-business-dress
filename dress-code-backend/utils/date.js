// แปลงวันที่เป็น "YYYY-MM-DD" ตามเวลาประเทศไทย (ใช้ตรวจบันทึกซ้ำรายวัน / กรองรายวัน)
const toDateKey = (date = new Date()) =>
  new Date(date).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

const isValidDateKey = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);

module.exports = { toDateKey, isValidDateKey };
