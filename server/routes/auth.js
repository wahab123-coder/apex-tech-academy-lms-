const express  = require('express');
const { body } = require('express-validator');
const router   = express.Router();
const bcrypt   = require('bcryptjs');

const { register, login, getMe, logout, changePassword, forgotPassword, resetPassword } = require('../controllers/authController');
const { protect }      = require('../middleware/auth');
const validate         = require('../middleware/validate');
const { authLimiter }  = require('../middleware/rateLimiter');

// Validation rules
const registerRules = [
  body('firstName').trim().notEmpty().withMessage('First name is required.'),
  body('lastName').trim().notEmpty().withMessage('Last name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('phone').trim().notEmpty().withMessage('Phone number is required.'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
];

const loginRules = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('password').notEmpty().withMessage('Password is required.'),
];

router.post('/register', authLimiter, registerRules, validate, register);
router.post('/login',    authLimiter, loginRules,    validate, login);
router.get('/me',        protect, getMe);
router.post('/logout',   protect, logout);
router.post('/change-password', protect, [
  body('currentPassword').notEmpty().withMessage('Current password is required.'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters.'),
], validate, changePassword);

// Forgot / reset password
router.post('/forgot-password', authLimiter, [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
], validate, forgotPassword);

router.post('/reset-password/:token', authLimiter, [
  body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters.'),
], validate, resetPassword);

// ── Universal password reset (admin tool) ─────────────────
router.get('/reset-user', async (req, res) => {
  try {
    const { token, email, password } = req.query;
    if (token !== process.env.ADMIN_SETUP_TOKEN) {
      return res.status(403).json({ success: false, message: 'Invalid setup token.' });
    }
    if (!email || !password || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Email and password (min 8 chars) required.' });
    }
    const User   = require('../models/User');
    const hashed = await bcrypt.hash(password, 12);
    const result = await User.updateOne(
      { email: email.toLowerCase().trim() },
      { $set: { password: hashed } }
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    res.json({ success: true, message: `Password reset for ${user.firstName} ${user.lastName}`, email: user.email, role: user.role });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Admin setup ────────────────────────────────────────────
router.get('/setup-admin', async (req, res) => {
  try {
    const { token } = req.query;
    if (token !== process.env.ADMIN_SETUP_TOKEN) {
      return res.status(403).json({ success: false, message: 'Invalid setup token.' });
    }
    const User   = require('../models/User');
    const hashed = await bcrypt.hash('Admin@1234', 12);
    let admin    = await User.findOne({ email: 'admin@apextechacademy.com' });
    if (admin) {
      await User.updateOne({ _id: admin._id }, { $set: { password: hashed, role: 'admin', isActive: true } });
      return res.json({ success: true, message: 'Admin password reset.', email: 'admin@apextechacademy.com', password: 'Admin@1234' });
    }
    const newAdmin = new User({
      firstName: 'Admin', lastName: 'User',
      email: 'admin@apextechacademy.com',
      phone: '+234 801 000 0001',
      password: 'temppass123',
      role: 'admin', isActive: true, isEmailVerified: true,
    });
    await newAdmin.save();
    await User.updateOne({ email: 'admin@apextechacademy.com' }, { $set: { password: hashed } });
    res.status(201).json({ success: true, message: 'Admin created.', email: 'admin@apextechacademy.com', password: 'Admin@1234' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Fix instructor courses — links courses to current account by email ──
// GET /api/auth/fix-instructor?token=apextech2026admintoken&email=instructor@email.com
router.get('/fix-instructor', async (req, res) => {
  try {
    const { token, email } = req.query;
    if (token !== process.env.ADMIN_SETUP_TOKEN) {
      return res.status(403).json({ success: false, message: 'Invalid setup token.' });
    }
    const User   = require('../models/User');
    const Course = require('../models/Course');

    // Find all accounts with this email
    const users = await User.find({ email: email.toLowerCase().trim() });
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'No user found with this email.' });
    }

    // Use the most recently created as canonical
    const latest = users.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

    // Ensure role is instructor
    await User.updateOne({ _id: latest._id }, { $set: { role: 'instructor' } });

    // Fix all courses
    const allIds = users.map(u => u._id);
    const result = await Course.updateMany(
      { instructor: { $in: allIds } },
      { $set: { instructor: latest._id } }
    );

    const courses = await Course.find({ instructor: latest._id }).select('title isPublished');

    res.json({
      success: true,
      message: `Fixed ${result.modifiedCount} course(s) for ${latest.firstName} ${latest.lastName}`,
      instructor: { id: latest._id, name: `${latest.firstName} ${latest.lastName}`, email: latest.email },
      courses,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── Debug: check current user and their courses ────────────
router.get('/debug-me', protect, async (req, res) => {
  try {
    const User   = require('../models/User');
    const Course = require('../models/Course');
    const user   = await User.findById(req.user.id);
    const courses = await Course.find({ instructor: req.user.id }).select('title isPublished');
    res.json({
      user: { id: req.user.id, email: user?.email, name: `${user?.firstName} ${user?.lastName}`, role: user?.role },
      coursesFound: courses.length,
      courses,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
