const router = require('express').Router();
const { getSummary } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middlewares/auth');

router.get('/summary', protect, authorize('ADMIN', 'TEACHER'), getSummary);

module.exports = router;
