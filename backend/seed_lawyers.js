require('dotenv').config();
const { supabase } = require('./lib/supabase');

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
  console.log('🏛️ Seeding Real Advocates & Live Slots into Supabase...');

  for (const lawyer of REAL_LAWYERS) {
    let userId = null;

    // 1. Check if user already exists in auth
    const { data: userList } = await supabase.auth.admin.listUsers();
    const existing = userList?.users?.find(u => u.email === lawyer.email);

    if (existing) {
      userId = existing.id;
      console.log(`Found existing auth user for ${lawyer.name}: ${userId}`);
    } else {
      const { data: newUser, error: createErr } = await supabase.auth.admin.createUser({
        email: lawyer.email,
        password: 'LawyerPassword2026!',
        email_confirm: true,
        user_metadata: {
          name: lawyer.name,
          role: 'lawyer',
          practiceArea: lawyer.practiceArea,
          barNumber: lawyer.barNumber,
          experience: lawyer.experience,
          consultationFee: lawyer.consultationFee,
          isApproved: true
        }
      });

      if (createErr) {
        console.error(`Error creating user ${lawyer.email}:`, createErr.message);
        continue;
      }
      userId = newUser.user.id;
      console.log(`Created auth user for ${lawyer.name}: ${userId}`);
    }

    // 2. Upsert Profile
    const { error: profileErr } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        name: lawyer.name,
        role: 'lawyer',
        profile_pic: lawyer.profilePic,
        languages: lawyer.languages,
        practice_area: lawyer.practiceArea,
        bar_number: lawyer.barNumber,
        experience: lawyer.experience,
        consultation_fee: lawyer.consultationFee,
        is_approved: true,
        rating: lawyer.rating,
        earnings: 0
      });

    if (profileErr) {
      console.error(`Error updating profile for ${lawyer.name}:`, profileErr.message);
      continue;
    }

    console.log(`✅ Profile verified & approved for ${lawyer.name}`);

    // 3. Create real slots for the next 7 days
    const slotTimes = generateSlotTimes();
    const dates = getNextDays(7);
    let slotsAdded = 0;

    for (const date of dates) {
      for (const t of slotTimes) {
        const { error: slotErr } = await supabase
          .from('slots')
          .insert({
            lawyer_id: userId,
            date,
            start_time: t.start,
            end_time: t.end,
            status: 'available'
          });

        if (!slotErr) {
          slotsAdded++;
        }
      }
    }

    console.log(`📅 Added ${slotsAdded} available slots for ${lawyer.name}`);
  }

  console.log('\n🎉 Real Lawyer Seeding Complete!');
}

seed().then(() => process.exit(0)).catch(err => {
  console.error('Fatal seed error:', err);
  process.exit(1);
});
