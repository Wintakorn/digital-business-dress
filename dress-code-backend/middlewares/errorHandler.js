const multer = require('multer');

const notFound = (req, res) =>
  res.status(404).json({ success: false, message: `ไม่พบเส้นทาง ${req.method} ${req.originalUrl}` });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let status = err.statusCode || 500;
  let message = err.message || 'เกิดข้อผิดพลาดภายในระบบ';
  let details = err.details;

  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'ไฟล์รูปมีขนาดใหญ่เกินกำหนด' : `อัปโหลดไม่สำเร็จ: ${err.message}`;
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'ข้อมูลไม่ถูกต้อง';
    details = Object.values(err.errors).map((e) => e.message);
  } else if (err.name === 'CastError') {
    status = 400;
    message = `ค่าของ ${err.path} ไม่ถูกต้อง`;
  } else if (err.code === 11000) {
    status = 409;
    message = `ข้อมูลซ้ำในระบบ: ${Object.keys(err.keyPattern || {}).join(', ')}`;
  }

  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message, ...(details && { details }) });
};

module.exports = { notFound, errorHandler };
