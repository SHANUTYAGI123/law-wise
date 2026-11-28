require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Slot = require('./models/Slot');
const Appointment = require('./models/Appointment');
const Report = require('./models/Report');
const Message = require('./models/Message');

async function viewDatabase() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lawwise';
  console.log(`\n======================================================`);
  console.log(`🍃 MongoDB Database Inspector: lawwise`);
  console.log(`📡 Connected to: ${uri}`);
  console.log(`======================================================\n`);

  await mongoose.connect(uri);

  // 1. Users
  const users = await User.find({}).select('name email role isApproved practiceArea consultationFee');
  console.log(`👤 USERS COLLECTION (${users.length} total):`);
  console.table(users.map(u => ({
    ID: u._id.toString().slice(-6),
    Name: u.name,
    Email: u.email,
    Role: u.role,
    Approved: u.isApproved,
    PracticeArea: u.practiceArea || 'N/A',
    Fee: u.consultationFee ? `₹${u.consultationFee}` : 'N/A'
  })));

  // 2. Slots
  const totalSlots = await Slot.countDocuments();
  const availableSlots = await Slot.countDocuments({ status: 'available' });
  const bookedSlots = await Slot.countDocuments({ status: 'booked' });
  console.log(`\n📅 SLOTS COLLECTION:`);
  console.log(`   Total Slots: ${totalSlots} | Available: ${availableSlots} | Booked: ${bookedSlots}`);

  // 3. Appointments
  const appointments = await Appointment.find({}).populate('clientId', 'name').populate('lawyerId', 'name');
  console.log(`\n⚖️ APPOINTMENTS COLLECTION (${appointments.length} total):`);
  if (appointments.length === 0) {
    console.log(`   (No appointments booked yet)`);
  } else {
    console.table(appointments.map(a => ({
      ID: a._id.toString().slice(-6),
      Client: a.clientId?.name || 'Unknown',
      Lawyer: a.lawyerId?.name || 'Unknown',
      Date: a.date,
      Time: `${a.startTime} - ${a.endTime}`,
      Status: a.status,
      Payment: a.paymentStatus
    })));
  }

  // 4. Reports
  const reports = await Report.find({});
  console.log(`\n📄 REPORTS COLLECTION (${reports.length} total):`);
  if (reports.length === 0) {
    console.log(`   (No legal reports analyzed yet)`);
  } else {
    console.table(reports.map(r => ({
      ID: r._id.toString().slice(-6),
      File: r.fileName,
      Status: r.status,
      Severity: r.analysis?.severity || 'N/A',
      Lawyer: r.assignedLawyerName || 'Private'
    })));
  }

  // 5. Messages
  const totalMessages = await Message.countDocuments();
  console.log(`\n💬 MESSAGES COLLECTION: ${totalMessages} messages recorded.`);
  console.log(`\n======================================================\n`);

  await mongoose.connection.close();
}

viewDatabase().then(() => process.exit(0)).catch(err => {
  console.error('Database inspection error:', err.message);
  process.exit(1);
});
