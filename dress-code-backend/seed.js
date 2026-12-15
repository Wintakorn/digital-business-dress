const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Student = require('./models/Student');
const ViolationRecord = require('./models/ViolationRecord');
const { LEVELS, STATUSES } = require('./utils/constants');
const { toDateKey } = require('./utils/date');

const SEED_NOTE = '[TEST-SEED] ข้อมูลจำลองสำหรับทดสอบ';
const SAMPLE_SEMESTER = process.env.DEFAULT_SEMESTER || '2/2569';
const VIOLATION_TYPES = [
  { code: 'V01', title: 'ทรงผม / สีผมผิดระเบียบ', points: 10 },
  { code: 'V02', title: 'เสื้อผิดระเบียบ / ไม่ปักชื่อ / ไม่ติดเข็ม', points: 5 },
  { code: 'V03', title: 'กางเกง / กระโปรงผิดระเบียบ', points: 5 },
  { code: 'V04', title: 'รองเท้า / ถุงเท้าผิดระเบียบ', points: 5 },
  { code: 'V05', title: 'ไม่สวมบัตรนักศึกษา', points: 5 },
];

const USERS = [
  { username: 'admin', password: '123456', fullName: 'หัวหน้าแผนก', role: 'ADMIN', assignedRoom: null },
  { username: 'teacher1', password: '123456', fullName: 'ครูที่ปรึกษา ปวช.1/1', role: 'TEACHER', assignedRoom: 'ปวช.1/1' },
  { username: 'staff1', password: '123456', fullName: 'สารวัตรนักเรียน', role: 'STAFF', assignedRoom: null },
];

const STUDENT_PROFILES = [
  ['นาย', 'กิตติ', 'ใจดี'],
  ['นางสาว', 'ขวัญใจ', 'รักเรียน'],
  ['นาย', 'ณัฐพล', 'มั่นคง'],
  ['นางสาว', 'ชลธิชา', 'ตั้งใจ'],
  ['นาย', 'ธนกร', 'ศรีสุข'],
  ['นางสาว', 'นภัสสร', 'แสงทอง'],
  ['นาย', 'ปกรณ์', 'พูนทรัพย์'],
  ['นางสาว', 'พิมพ์ชนก', 'วัฒนชัย'],
  ['นาย', 'ภาคิน', 'มีสุข'],
  ['นางสาว', 'มนัสวี', 'แก้วใส'],
  ['นาย', 'รชต', 'บุญมี'],
  ['นางสาว', 'ลลิตา', 'วงศ์ดี'],
  ['นาย', 'วรเมธ', 'เจริญผล'],
  ['นางสาว', 'ศิริพร', 'สุขใจ'],
  ['นาย', 'สิรภพ', 'เก่งกิจ'],
  ['นางสาว', 'สุชาดา', 'พงษ์ไทย'],
  ['นาย', 'อธิวัฒน์', 'เพียรดี'],
  ['นางสาว', 'อรทัย', 'แสนงาม'],
  ['นาย', 'เอกภพ', 'บุญส่ง'],
  ['นางสาว', 'ไอรดา', 'พัฒนกิจ'],
];

const shuffle = (items) => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
};

const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

async function seedUsers() {
  const seeded = {};
  for (const details of USERS) {
    let user = await User.findOne({ username: details.username });
    if (!user) user = new User({ username: details.username });

    user.password = details.password;
    user.fullName = details.fullName;
    user.role = details.role;
    user.assignedRoom = details.assignedRoom;
    await user.save();
    seeded[user.username] = user;
  }
  return seeded;
}

async function seedStudents() {
  const students = [];
  for (let index = 0; index < STUDENT_PROFILES.length; index += 1) {
    const level = LEVELS[Math.floor(index / 4)];
    const [prefix, firstName, lastName] = STUDENT_PROFILES[index];
    const studentId = `TEST-DBT-${String(index + 1).padStart(3, '0')}`;
    let student = await Student.findOne({ studentId });
    if (!student) student = new Student({ studentId });

    student.prefix = prefix;
    student.firstName = firstName;
    student.lastName = lastName;
    student.level = level;
    student.room = `${level}/1`;
    await student.save();
    students.push(student);
  }
  return students;
}

async function seedViolations(students, users) {
  await ViolationRecord.deleteMany({ note: /^\[TEST-SEED\]/ });

  const baseDate = new Date();
  const dateKeys = Array.from({ length: 7 }, (_, offset) =>
    toDateKey(new Date(baseDate.getTime() - offset * 24 * 60 * 60 * 1000))
  );
  const studentIds = students.map((student) => student._id);
  const existing = await ViolationRecord.find({
    student: { $in: studentIds },
    dateKey: { $in: dateKeys },
  }).select('student dateKey').lean();
  const occupied = new Set(existing.map((record) => `${record.student}:${record.dateKey}`));

  const pairs = shuffle(
    students.flatMap((student) =>
      dateKeys
        .filter((dateKey) => !occupied.has(`${student._id}:${dateKey}`))
        .map((dateKey) => ({ student, dateKey }))
    )
  );
  if (pairs.length < 15) {
    throw new Error('มีวันที่ว่างไม่พอสำหรับสร้างประวัติทดสอบ 15 รายการในช่วง 7 วัน');
  }

  const recorders = [users.teacher1, users.staff1];
  const records = pairs.slice(0, 15).map(({ student, dateKey }) => {
    const violations = shuffle(VIOLATION_TYPES).slice(0, randomInt(1, 2));
    return {
      student: student._id,
      recordedBy: recorders[randomInt(0, recorders.length - 1)]._id,
      date: new Date(`${dateKey}T09:00:00+07:00`),
      dateKey,
      semester: SAMPLE_SEMESTER,
      violations,
      totalPoints: violations.reduce((sum, item) => sum + item.points, 0),
      status: STATUSES[randomInt(0, STATUSES.length - 1)],
      note: SEED_NOTE,
    };
  });

  await ViolationRecord.insertMany(records);
  return records.length;
}

async function syncStudentPoints(students) {
  const totals = await ViolationRecord.aggregate([
    { $match: { student: { $in: students.map((student) => student._id) } } },
    { $group: { _id: '$student', totalPoints: { $sum: '$totalPoints' } } },
  ]);
  const totalByStudent = new Map(totals.map((entry) => [String(entry._id), entry.totalPoints]));

  await Student.bulkWrite(
    students.map((student) => ({
      updateOne: {
        filter: { _id: student._id },
        update: { $set: { totalDeductedPoints: totalByStudent.get(String(student._id)) || 0 } },
      },
    }))
  );
}

async function main() {
  await connectDB();
  const users = await seedUsers();
  const students = await seedStudents();
  const recordCount = await seedViolations(students, users);
  await syncStudentPoints(students);

  const [userCount, studentCount, savedRecordCount] = await Promise.all([
    User.countDocuments({ username: { $in: USERS.map((user) => user.username) } }),
    Student.countDocuments({ studentId: { $in: students.map((student) => student.studentId) } }),
    ViolationRecord.countDocuments({ note: /^\[TEST-SEED\]/ }),
  ]);
  if (userCount !== USERS.length || studentCount !== STUDENT_PROFILES.length || savedRecordCount !== 15) {
    throw new Error(
      `ตรวจสอบข้อมูลหลังบันทึกไม่ผ่าน (users=${userCount}, students=${studentCount}, violations=${savedRecordCount})`
    );
  }

  console.log('Seed completed successfully.');
  console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}`);
  console.log(`Users: ${USERS.map((user) => user.username).join(', ')}`);
  console.log(`Students: ${studentCount}`);
  console.log(`Violation records: ${recordCount} (verified: ${savedRecordCount})`);
  console.log('Test passwords: 123456');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
