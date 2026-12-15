const router = require('express').Router();
const { getFollowUps, createFollowUp, updateFollowUp, updateFollowUpStatus } = require('../controllers/followUpController');
const { protect, authorize } = require('../middlewares/auth');

router.use(protect, authorize('ADMIN', 'TEACHER'));
router.get('/', getFollowUps);
router.post('/', createFollowUp);
router.put('/:id', updateFollowUp);
router.patch('/:id/status', updateFollowUpStatus);

module.exports = router;
