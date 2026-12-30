const express = require('express');
const router  = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { uploadGallery, uploadToCloudinary } = require('../utils/cloudinary');
const {
  getPayments,
  initiatePayment,
  verifyPayment,
  handleWebhook,
  adminVerifyPayment,
} = require('../controllers/paymentController');

// ── Paystack webhook — must be raw body, no auth ──────────
router.post('/webhook', handleWebhook);

router.use(protect);

// Student
router.get('/',                         getPayments);
router.post('/initiate',                authorize('student'), initiatePayment);
router.get('/verify/:reference',        authorize('student'), verifyPayment);

// ── Bank Transfer — Student submits payment with screenshot ──
router.post('/bank-transfer',
  authorize('student'),
  uploadGallery.single('screenshot'),
  async (req, res, next) => {
    try {
      const { courseId, amount, bankName, accountName, transferDate, description } = req.body;
      if (!courseId || !amount) {
        return res.status(400).json({ success: false, message: 'Course and amount are required.' });
      }

      const Payment = require('../models/Payment');

      let screenshotUrl = null;
      let screenshotPublicId = null;

      if (req.file) {
        const result = await uploadToCloudinary(
          req.file.buffer,
          'apex-tech-academy/payment-screenshots',
          'image',
          `payment-${Date.now()}`
        );
        screenshotUrl = result.url;
        screenshotPublicId = result.publicId;
      }

      const payment = await Payment.create({
        student:       req.user.id,
        course:        courseId,
        amount:        Number(amount),
        currency:      'NGN',
        paymentMethod: 'Bank Transfer',
        status:        'Pending',
        description:   description || `Bank transfer for course fee`,
        screenshotUrl,
        screenshotPublicId,
      });

      res.status(201).json({
        success: true,
        message: 'Payment submitted. Admin will verify your transfer within 24 hours.',
        payment,
      });
    } catch (err) {
      console.error('Bank transfer error:', err.message);
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// Admin
router.patch('/:id/verify',             authorize('admin'),   adminVerifyPayment);

// ── Admin: reject payment ─────────────────────────────────
router.patch('/:id/reject', authorize('admin'), async (req, res, next) => {
  try {
    const Payment = require('../models/Payment');
    const { reason } = req.body;
    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { status: 'Failed', rejectionReason: reason || 'Payment could not be verified.' },
      { new: true }
    );
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found.' });
    res.json({ success: true, payment });
  } catch (err) { next(err); }
});

module.exports = router;
