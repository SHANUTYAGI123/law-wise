require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Slot = require('./models/Slot');

const REAL_LAWYERS = [
  {
    email: 'adv.sarah.jenkins@lawwise.io',
    name: 'Adv. Sarah Jenkins',
    practiceArea: 'Corporate & Commercial Law',
    barNumber: 'D/1482/2015',
    experience: 11,
    consultationFee: 2500,
    rating: 4.9,
    languages: ['English', 'Hindi'],
    profilePic: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
    bio: 'Specializing in M&A, cross-border commercial contracts, venture financing, and compliance for high-growth tech startups.'
  },
  {
    email: 'adv.rajesh.kumar@lawwise.io',
    name: 'Adv. Rajesh V. Kumar',
    practiceArea: 'Criminal Defense',
    barNumber: 'D/892/2010',
    experience: 16,
    consultationFee: 3000,
    rating: 4.9,
    languages: ['English', 'Hindi', 'Punjabi'],
    profilePic: 'https://images.unsplash.com/photo-1556157382-97eda2d62296?w=400&auto=format&fit=crop&q=80',
    bio: 'Senior trial advocate with extensive experience in white-collar crime, anticipatory bail, and appellate defense before High Courts.'
  },
  {
    email: 'adv.meenakshi.s@lawwise.io',
    name: 'Adv. Meenakshi Sundaram',
    practiceArea: 'Family Law',
    barNumber: 'MAH/3421/2012',
    experience: 14,
    consultationFee: 1800,
    rating: 4.8,
    languages: ['English', 'Hindi', 'Tamil'],
    profilePic: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?w=400&auto=format&fit=crop&q=80',
    bio: 'Compassionate advocate representing clients in child custody disputes, matrimonial mediation, division of marital assets, and succession.'
  },
  {
    email: 'adv.kabir.anand@lawwise.io',
    name: 'Adv. Kabir Anand',
    practiceArea: 'Intellectual Property',
    barNumber: 'D/2190/2017',
    experience: 9,
    consultationFee: 2200,
    rating: 4.9,
    languages: ['English', 'Hindi'],
    profilePic: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
    bio: 'Practicing patent, trademark registration, IP infringement litigation, data privacy advisory, and AI ethics compliance.'
  },
  {
    email: 'adv.elena.fernandez@lawwise.io',
    name: 'Adv. Elena Fernandez',
    practiceArea: 'Labor & Employment',
    barNumber: 'KAR/1182/2016',
    experience: 10,
    consultationFee: 1500,
    rating: 4.7,
    languages: ['English', 'Kannada', 'Spanish'],
    profilePic: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80',
    bio: 'Advising on workplace sexual harassment compliance (POSH), employment termination disputes, executive compensation, and labor union negotiations.'
  },
  {
    email: 'adv.vikram.rathore@lawwise.io',
    name: 'Adv. Vikramaditya Rathore',
    practiceArea: 'General Practice',
    barNumber: 'D/512/2008',
    experience: 18,
    consultationFee: 3500,
    rating: 5.0,
    languages: ['English', 'Hindi'],
    profilePic: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80',
    bio: 'Designated Senior Counsel focusing on constitutional writs, property title disputes, civil recovery, and arbitration.'
  }
];

function generateSlotTimes() {
  return [
    { start: '09:30', end: '10:00' },
    { start: '10:30', end: '11:00' },
    { start: '11:30', end: '12:00' },
    { start: '14:00', end: '14:30' },
    { start: '15:30', end: '16:00' },
    { start: '17:00', end: '17:30' }
  ];
}

function getNextDays(daysCount = 7) {
  const dates = [];
  const now = new Date();
  for (let i = 0; i < daysCount; i++) {
    const d = new Date();
    d.setDate(now.getDate() + i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lawwise';
  console.log(`Connecting to MongoDB at ${uri}...`);
  await mongoose.connect(uri);

  console.log('🏛️ Seeding Real Advocates & Live Slots into MongoDB...');
  const salt = await bcrypt.genSalt(10);
  const defaultHashedPassword = await bcrypt.hash('LawyerPassword2026!', salt);

  for (const lawyer of REAL_LAWYERS) {
    let user = await User.findOne({ email: lawyer.email });

    if (user) {
      console.log(`Found existing user for ${lawyer.name}: ${user._id}`);
      user.name = lawyer.name;
      user.practiceArea = lawyer.practiceArea;
      user.barNumber = lawyer.barNumber;
      user.experience = lawyer.experience;
      user.consultationFee = lawyer.consultationFee;
      user.rating = lawyer.rating;
      user.languages = lawyer.languages;
      user.profilePic = lawyer.profilePic;
      user.bio = lawyer.bio;
      user.isApproved = true;
      await user.save();
    } else {
      user = await User.create({
        email: lawyer.email,
        password: defaultHashedPassword,
        name: lawyer.name,
        role: 'lawyer',
        practiceArea: lawyer.practiceArea,
        barNumber: lawyer.barNumber,
        experience: lawyer.experience,
        consultationFee: lawyer.consultationFee,
        rating: lawyer.rating,
        languages: lawyer.languages,
        profilePic: lawyer.profilePic,
        bio: lawyer.bio,
        isApproved: true
      });
      console.log(`Created user for ${lawyer.name}: ${user._id}`);
    }

    // Create real slots for the next 7 days
    const slotTimes = generateSlotTimes();
    const dates = getNextDays(7);
    let slotsAdded = 0;

    for (const date of dates) {
      for (const t of slotTimes) {
        const existingSlot = await Slot.findOne({
          lawyerId: user._id,
          date,
          startTime: t.start
        });

        if (!existingSlot) {
          await Slot.create({
            lawyerId: user._id,
            date,
            startTime: t.start,
            endTime: t.end,
            status: 'available'
          });
          slotsAdded++;
        }
      }
    }

    console.log(`📅 Added ${slotsAdded} available slots for ${lawyer.name}`);
  }

  // Seed Demo Client
  let demoClient = await User.findOne({ email: 'client@lawwise.io' });
  if (!demoClient) {
    const clientPass = await bcrypt.hash('ClientPassword2026!', salt);
    demoClient = await User.create({
      email: 'client@lawwise.io',
      password: clientPass,
      name: 'Demo Client',
      role: 'client',
      isApproved: true
    });
    console.log(`👤 Created Demo Client: client@lawwise.io`);
  } else {
    demoClient.isApproved = true;
    await demoClient.save();
    console.log(`👤 Updated Demo Client: client@lawwise.io`);
  }

  // Seed Demo Admin
  let demoAdmin = await User.findOne({ email: 'admin@lawwise.io' });
  if (!demoAdmin) {
    const adminPass = await bcrypt.hash('AdminPassword2026!', salt);
    demoAdmin = await User.create({
      email: 'admin@lawwise.io',
      password: adminPass,
      name: 'LawWise Administrator',
      role: 'admin',
      isApproved: true
    });
    console.log(`🛡️ Created Demo Administrator: admin@lawwise.io`);
  } else {
    demoAdmin.isApproved = true;
    await demoAdmin.save();
    console.log(`🛡️ Updated Demo Administrator: admin@lawwise.io`);
  }

  console.log('\n🎉 Real Lawyer, Client & Admin Seeding Complete!');
  await mongoose.connection.close();
}

seed().then(() => process.exit(0)).catch(err => {
  console.error('Fatal seed error:', err);
  process.exit(1);
});
