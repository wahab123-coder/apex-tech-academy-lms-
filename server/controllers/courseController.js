const Course     = require('../models/Course');
const Enrollment = require('../models/Enrollment');

// ── @GET /api/courses — Public ────────────────────────────
exports.getCourses = async (req, res, next) => {
  try {
    const { level, category, search, published = true } = req.query;
    const filter = {};
    if (published !== 'all') filter.isPublished = published === 'false' ? false : true;
    if (level)    filter.level    = level;
    if (category) filter.category = category;
    if (search)   filter.title    = { $regex: search, $options: 'i' };

    const courses = await Course.find(filter).populate('instructor', 'firstName lastName').sort({ createdAt: -1 });
    res.json({ success: true, count: courses.length, courses });
  } catch (err) {
    next(err);
  }
};

// ── @GET /api/courses/:id — Public ───────────────────────
exports.getCourseById = async (req, res, next) => {
  try {
    const course = await Course.findById(req.params.id).populate('instructor', 'firstName lastName bio');
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });
    res.json({ success: true, course });
  } catch (err) {
    next(err);
  }
};

// ── @POST /api/courses — Admin or Instructor ─────────────
exports.createCourse = async (req, res, next) => {
  try {
    const data = { ...req.body };
    // Instructors are automatically set as the instructor of the course they create
    if (req.user.role === 'instructor') {
      data.instructor = req.user.id;
    }
    const course = await Course.create(data);
    res.status(201).json({ success: true, course });
  } catch (err) {
    next(err);
  }
};

// ── @PUT /api/courses/:id — Admin ────────────────────────
exports.updateCourse = async (req, res, next) => {
  try {
    const course = await Course.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });
    res.json({ success: true, course });
  } catch (err) {
    next(err);
  }
};

// ── @DELETE /api/courses/:id — Admin ─────────────────────
exports.deleteCourse = async (req, res, next) => {
  try {
    const course = await Course.findByIdAndDelete(req.params.id);
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });
    res.json({ success: true, message: 'Course deleted.' });
  } catch (err) {
    next(err);
  }
};

// ── @GET /api/courses/instructor/mine — Instructor / Admin ─
exports.getMyCourses = async (req, res, next) => {
  try {
    let courses;
    if (req.user.role === 'admin') {
      courses = await Course.find({}).populate('instructor', 'firstName lastName').sort({ createdAt: -1 });
    } else {
      // First try direct ID match
      courses = await Course.find({ instructor: req.user.id }).populate('instructor', 'firstName lastName').sort({ createdAt: -1 });

      // If none found, try matching by email (handles account recreation)
      if (courses.length === 0) {
        const User = require('../models/User');
        const allVersions = await User.find({ email: req.user.email }).select('_id');
        const allIds = allVersions.map(u => u._id);
        courses = await Course.find({ instructor: { $in: allIds } }).populate('instructor', 'firstName lastName').sort({ createdAt: -1 });

        // Auto-fix: update courses to point to current user ID
        if (courses.length > 0) {
          await Course.updateMany(
            { instructor: { $in: allIds } },
            { $set: { instructor: req.user.id } }
          );
        }
      }
    }
    res.json({ success: true, count: courses.length, courses });
  } catch (err) {
    next(err);
  }
};
