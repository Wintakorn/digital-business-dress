const router = require('express').Router();
const { createViolation, getViolations, updateStatus, updateViolationRecord } = require('../controllers/violationController');
const { protect, authorize } = require('../middlewares/auth');
const upload = require('../middlewares/upload');

router.use(protect);

router.get('/', getViolations);
router.post('/', authorize('ADMIN', 'TEACHER', 'STAFF'), upload, createViolation);
router.patch('/:id', authorize('ADMIN', 'TEACHER'), updateViolationRecord);
router.patch('/:id/status', authorize('ADMIN', 'TEACHER'), updateStatus);

module.exports = router;
