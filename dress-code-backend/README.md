# Dress Code Violation System – Backend
แผนกวิชาเทคโนโลยีธุรกิจดิจิทัล | Node.js + Express + MongoDB (Mongoose)

## ติดตั้งและรัน
1. ติดตั้ง Node.js 18+ และ MongoDB (หรือใช้ MongoDB Atlas)
2. `npm install`
3. `cp .env.example .env` แล้วแก้ค่า (อย่างน้อย MONGO_URI, JWT_SECRET)
4. `npm run dev` (หรือ `npm start`)
5. เปิด http://localhost:5000/api/health — ครั้งแรกระบบจะสร้าง Admin ตามค่า ADMIN_* ใน .env

## Roles
| Role | สิทธิ์ |
|---|---|
| ADMIN | ทุกอย่าง รวม register ผู้ใช้ และ import นักศึกษา |
| TEACHER | ดู/บันทึกความผิด, เปลี่ยนสถานะ, ดู Dashboard (ถ้ามี assignedRoom จะเห็น/บันทึกได้เฉพาะห้องนั้น) |
| STAFF | ดูนักศึกษา, บันทึกความผิด, ดูประวัติ |

## API
| Method | Path | สิทธิ์ |
|---|---|---|
| POST | /api/auth/login | สาธารณะ |
| POST | /api/auth/register | ADMIN |
| GET | /api/auth/me | ทุก role |
| GET | /api/students?q=&level=&room=&page=&limit= | ทุก role |
| GET | /api/students/:studentId | ทุก role |
| POST | /api/students/bulk | ADMIN |
| POST | /api/violations (multipart) | ADMIN/TEACHER/STAFF |
| GET | /api/violations?date=&level=&room=&status= | ทุก role |
| PATCH | /api/violations/:id | ADMIN/TEACHER (แก้รายการความผิดและหมายเหตุ พร้อมปรับคะแนนสะสม) |
| PATCH | /api/violations/:id/status | ADMIN/TEACHER |
| GET | /api/dashboard/summary | ADMIN/TEACHER |
| GET | /api/follow-ups | ADMIN/TEACHER |
| POST | /api/follow-ups | ADMIN/TEACHER |
| PUT | /api/follow-ups/:id | ADMIN/TEACHER |
| PATCH | /api/follow-ups/:id/status | ADMIN/TEACHER |

ทุก endpoint (ยกเว้น login/health) ต้องส่ง header `Authorization: Bearer <token>`

## ตัวอย่างการเรียกใช้ (curl)
```bash
# Login
curl -X POST localhost:5000/api/auth/login -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@1234"}'

# นำเข้านักศึกษา
curl -X POST localhost:5000/api/students/bulk -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d @sample-students.json

# บันทึกความผิด (แนบรูปได้ 1 รูป ใน field evidenceImage)
curl -X POST localhost:5000/api/violations -H "Authorization: Bearer $TOKEN" \
  -F studentId=66001 -F semester=2/2569 -F note="ไม่ใส่เนคไท" \
  -F 'violations=[{"code":"D01","title":"ไม่สวมเนคไท","points":5}]' \
  -F evidenceImage=@photo.jpg

# เปลี่ยนสถานะ
curl -X PATCH localhost:5000/api/violations/<id>/status -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"status":"ACKNOWLEDGED"}'
```

## ข้อมูลจำลองสำหรับทดสอบ
ใช้เฉพาะฐานข้อมูลสำหรับพัฒนา/ทดสอบ โดยตั้งค่า `MONGO_URI` ในไฟล์ `dress-code-backend/.env` (สคริปต์จะโหลดไฟล์นี้จากตำแหน่งของตัวเอง) แล้วรัน:

```bash
node seed.js
```

สคริปต์จะสร้างหรืออัปเดตบัญชี `admin`, `teacher1`, `staff1` (รหัสผ่าน `123456`), นักศึกษาตัวอย่าง 20 คน และประวัติย้อนหลัง 7 วัน 15 รายการแบบสุ่ม พร้อมคำนวณคะแนนสะสมใหม่สำหรับนักศึกษาตัวอย่าง สคริปต์จะลบและสร้างใหม่เฉพาะประวัติที่มีหมายเหตุขึ้นต้นด้วย `[TEST-SEED]`; รายการอื่นจะไม่ถูกลบ

## นัดติดตามผู้ปกครอง
ผู้ดูแลระบบและครูสามารถบันทึกนัดหมายผ่าน `POST /api/follow-ups` โดยส่ง `studentId`, `scheduledAt` (ISO date-time ในอนาคต), `reason` และเลือกส่ง `parentName`, `parentPhone` ได้ แก้ไขนัดหมายที่ยังมีสถานะ `SCHEDULED` ผ่าน `PUT /api/follow-ups/:id` ครูที่มีห้องรับผิดชอบจะดูและจัดการนัดหมายได้เฉพาะนักศึกษาในห้องนั้น สถานะเปลี่ยนได้เป็น `SCHEDULED`, `COMPLETED` หรือ `CANCELLED`
