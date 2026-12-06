/**
 * Fix Abdulwaheed taiye courses
 * Run: node fixAbdulwahab.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User     = require('./models/User');
const Course   = require('./models/Course');

async function fix() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected');

  const email = 'goodfortuneeducationconsulta@gmail.com';

  // Find ALL accounts with this email
  const users = await User.find({ email });
  console.log(`Found ${users.length} account(s) with email ${email}`);
  users.forEach(u => console.log(` - ${u._id} | ${u.firstName} ${u.lastName} | role: ${u.role} | created: ${u.createdAt}`));

  if (users.length === 0) {
    console.log('❌ No user found with this email');
    await mongoose.connection.close();
    return;
  }

  // Use the most recently created account as the canonical one
  const latest = users.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  console.log(`\n✅ Using latest account: ${latest._id} (${latest.firstName} ${latest.lastName})`);

  // Make sure role is instructor
  await User.updateOne({ _id: latest._id }, { $set: { role: 'instructor' } });
  console.log('✅ Confirmed role: instructor');

  // Update ALL courses to point to this latest account
  const allIds = users.map(u => u._id);
  const result = await Course.updateMany(
    { instructor: { $in: allIds } },
    { $set: { instructor: latest._id } }
  );
  console.log(`✅ Fixed ${result.modifiedCount} course(s)`);

  // Show all courses now assigned
  const courses = await Course.find({ instructor: latest._id });
  console.log(`\nCourses assigned to ${latest.firstName} ${latest.lastName}:`);
  courses.forEach(c => console.log(` - ${c.title} (${c.isPublished ? 'Published' : 'Draft'})`));

  await mongoose.connection.close();
  console.log('\n🔌 Done');
}

fix().catch(err => { console.error(err); process.exit(1); });
