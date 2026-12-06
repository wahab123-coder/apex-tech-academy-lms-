const Lesson     = require('../models/Lesson');
const Course     = require('../models/Course');
const Enrollment = require('../models/Enrollment');

// ── Verify instructor owns the course ─────────────────────
const verifyInstructorOwnership = async (courseId, instructorId) => {
  const course = await Course.findById(courseId);
  if (!course) return { error: 'Course not found.', status: 404 };

  // Direct ID match
  if (course.instructor.toString() === instructorId.toString()) {
    return { course };
  }

  // Email-based match (handles account recreation)
  const User = require('../models/User');
  const currentUser = await User.findById(instructorId);
  if (!currentUser) return { error: 'Instructor not found.', status: 404 };

  const courseInstructor = await User.findById(course.instructor);
  if (courseInstructor && courseInstructor.email === currentUser.email) {
    // Auto-fix the course to point to current ID
    await Course.updateOne({ _id: courseId }, { $set: { instructor: instructorId } });
    return { course };
  }

  return { error: 'You are not authorized to manage this course.', status: 403 };
};

// ── @GET /api/lessons?courseId= — Authenticated enrolled students & instructor/admin
exports.getLessons = async (req, res, next) => {
  try {
    const { courseId } = req.query;
    if (!courseId) return res.status(400).json({ success: false, message: 'courseId is required.' });

    // Students can only view lessons of their enrolled courses
    if (req.user.role === 'student') {
      const enrolled = await Enrollment.findOne({ student: req.user.id, course: courseId, status: 'Active' });
      if (!enrolled) return res.status(403).json({ success: false, message: 'You are not enrolled in this course.' });
    }

    const lessons = await Lesson.find({ course: courseId }).sort({ order: 1 });
    res.json({ success: true, count: lessons.length, lessons });
  } catch (err) {
    next(err);
  }
};

// ── @POST /api/lessons — Instructor / Admin ───────────────
exports.createLesson = async (req, res, next) => {
  try {
    // Frontend sends 'course', some places send 'courseId' — handle both
    const courseId = req.body.courseId || req.body.course;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    // Verify the course exists
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ success: false, message: 'Course not found.' });

    // For instructors: verify they belong to this course by email
    if (req.user.role === 'instructor') {
      const User = require('../models/User');
      const currentUser      = await User.findById(req.user.id);
      const courseInstructor = await User.findById(course.instructor);

      const sameId    = course.instructor.toString() === req.user.id.toString();
      const sameEmail = courseInstructor?.email === currentUser?.email;

      if (!sameId && !sameEmail) {
        return res.status(403).json({ success: false, message: 'You are not authorized to manage this course.' });
      }

      // Auto-fix: update course to current instructor ID
      if (!sameId && sameEmail) {
        await Course.updateOne({ _id: courseId }, { $set: { instructor: req.user.id } });
      }
    }

    // Ensure body has 'course' field (Lesson model uses 'course' not 'courseId')
    const lessonData = { ...req.body, course: courseId };
    delete lessonData.courseId;

    const lesson = await Lesson.create(lessonData);
    res.status(201).json({ success: true, lesson });
  } catch (err) {
    next(err);
  }
};

// ── @PUT /api/lessons/:id — Instructor / Admin ───────────
exports.updateLesson = async (req, res, next) => {
  try {
    const lesson = await Lesson.findById(req.params.id);
    if (!lesson) return res.status(404).json({ success: false, message: 'Lesson not found.' });

    if (req.user.role === 'instructor') {
      const check = await verifyInstructorOwnership(lesson.course, req.user.id);
      if (check.error) return res.status(check.status).json({ success: false, message: check.error });
    }

    const updated = await Lesson.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    res.json({ success: true, lesson: updated });
  } catch (err) {
    next(err);
  }
};

// ── @DELETE /api/lessons/:id — Admin ─────────────────────
exports.deleteLesson = async (req, res, next) => {
  try {
    await Lesson.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Lesson deleted.' });
  } catch (err) {
    next(err);
  }
};
