/**
 * Fix instructor courses — links courses to the current instructor account by email
 * Run: node fixInstructorCourses.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('./models/User');
const Course   = require('./models/Course');

async function fix() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected');

  // Get all instructors
  const instructors = await User.find({ role: 'instructor' });
  console.log(`Found ${instructors.length} instructor(s)`);

  for (const instructor of instructors) {
    // Find all users with same email (old recreated accounts)
    const sameEmailUsers = await User.find({ email: instructor.email }).select('_id');
    const allIds = sameEmailUsers.map(u => u._id);

    // Update all courses pointing to any old version of this instructor
    const result = await Course.updateMany(
      { instructor: { $in: allIds } },
      { $set: { instructor: instructor._id } }
    );

    if (result.modifiedCount > 0) {
      console.log(`✅ Fixed ${result.modifiedCount} course(s) for ${instructor.firstName} ${instructor.lastName} (${instructor.email})`);
    } else {
      console.log(`ℹ️  No courses to fix for ${instructor.firstName} ${instructor.lastName}`);
    }
  }

  await mongoose.connection.close();
  console.log('🔌 Done');
}

fix().catch(err => { console.error(err); process.exit(1); });
