const router = require('express').Router();
const { register, login, me } = require('../controllers/authController');
const { protect, authorize } = require('../middlewares/auth');

router.post('/login', login);
router.post('/register', protect, authorize('ADMIN'), register); // Admin สร้างบัญชีผู้ใช้
router.get('/me', protect, me);

module.exports = router;
