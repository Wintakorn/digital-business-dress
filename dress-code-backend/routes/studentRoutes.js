const router = require('express').Router();
const { getStudents, getStudentById, bulkImport } = require('../controllers/studentController');
const { protect, authorize } = require('../middlewares/auth');

router.use(protect);

router.post('/bulk', authorize('ADMIN'), bulkImport); // ต้องอยู่ก่อน /:studentId
router.get('/', getStudents);
router.get('/:studentId', getStudentById);

module.exports = router;
