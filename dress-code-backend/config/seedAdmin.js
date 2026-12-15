const User = require('../models/User');

// สร้างบัญชี Admin เริ่มต้นอัตโนมัติ หากยังไม่มี ADMIN ในระบบ
const seedAdmin = async () => {
  const exists = await User.exists({ role: 'ADMIN' });
  if (exists) return;

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD || 'Admin@1234';
  const fullName = process.env.ADMIN_FULLNAME || 'ผู้ดูแลระบบ';

  await User.create({ username, password, fullName, role: 'ADMIN' });
  console.log(`🌱 Seeded admin account → username: "${username}" (โปรดเปลี่ยนรหัสผ่านหลังเข้าใช้งานครั้งแรก)`);
};

module.exports = seedAdmin;
