const express = require('express');
const router = express.Router();
const { supabase, getAuthClient, mapProfile } = require('../lib/supabase');
const { protect } = require('../middleware/auth');
const { uploadFile } = require('../services/storageService');
const emailService = require('../services/emailService');
const { curateAuthError } = require('../utils/curatedErrors');

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user (client, lawyer, or admin) via Supabase
 * @access  Public
 */
router.post('/register', async (req, res) => {
  const { 
    name, 
    email, 
    password, 
    role, 
    languages, 
    practiceArea, 
    barNumber, 
    experience, 
    consultationFee,
    adminSecretKey
  } = req.body;

  try {
    // If attempting to register as Admin, enforce strict authorization passcode
    if (role === 'admin') {
      const validSecret = process.env.ADMIN_SECRET_KEY;
      if (!validSecret) {
        console.error('[SECURITY] ADMIN_SECRET_KEY is not set in .env. Admin registration is disabled.');
        return res.status(403).json({ message: 'Admin registration is currently disabled. Contact the system administrator.' });
      }
      if (!adminSecretKey || adminSecretKey.trim() !== validSecret) {
        return res.status(403).json({ 
          message: 'Invalid or missing Administrator Security Passcode. You are not authorized to create an administrative account.' 
        });
      }
    }

    if (role === 'lawyer') {
      if (!practiceArea || !barNumber || !experience || !consultationFee) {
        return res.status(400).json({ 
          message: 'All lawyer verification details (practiceArea, license number, experience, and fee) are required.' 
        });
      }
    }

    const assignedRole = role || 'client';
    const isApproved = assignedRole !== 'lawyer';

    // 1. Create User in Supabase Auth via admin API (auto-confirms email)
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        name: name || '',
        role: assignedRole,
        practiceArea: practiceArea || null,
        barNumber: barNumber || null,
        experience: experience ? Number(experience) : null,
        consultationFee: consultationFee ? Number(consultationFee) : 1000,
        isApproved
      }
    });

    if (authError) {
      const curated = curateAuthError(authError);
      return res.status(curated.status).json({ message: curated.message, code: curated.code });
    }

    const userId = authData.user.id;

    // 2. Ensure profile row exists in public.profiles table
    const profilePayload = {
      id: userId,
      name: name || '',
      role: assignedRole,
      languages: Array.isArray(languages) ? languages : ['English'],
      profile_pic: '',
      practice_area: assignedRole === 'lawyer' ? practiceArea : null,
      bar_number: assignedRole === 'lawyer' ? barNumber : null,
      experience: assignedRole === 'lawyer' ? Number(experience) : null,
      consultation_fee: assignedRole === 'lawyer' ? Number(consultationFee) : 1000,
      is_approved: isApproved,
      rating: 5.0,
      earnings: 0
    };

    const { error: profileError } = await supabase
      .from('profiles')
      .upsert(profilePayload);

    if (profileError) {
      console.error('Error inserting profile in Supabase:', profileError.message);
    }

    // 3. Issue Native Supabase Session Token
    let token = '';
    try {
      const { data: sessionData } = await getAuthClient().auth.signInWithPassword({
        email,
        password
      });
      token = sessionData?.session?.access_token || '';
    } catch (signErr) {
      console.warn('Auto sign-in token generation notice:', signErr.message);
    }

    // 4. Send non-blocking notification emails
    emailService.sendSignupNotification(email, name, assignedRole).catch(err => {
      console.error('Error triggering signup notification email:', err.message);
    });

    if (assignedRole === 'lawyer') {
      supabase.from('profiles').select('id, name').eq('role', 'admin').then(({ data: admins }) => {
        if (admins && admins.length > 0) {
          admins.forEach(admin => {
            emailService.sendLawyerPendingApprovalNotification(
              email,
              admin.name || 'Administrator',
              name,
              practiceArea,
              barNumber
            ).catch(err => {
              console.error(`Error notifying admin about lawyer approval:`, err.message);
            });
          });
        }
      }).catch(err => {
        console.error('Error querying admins for approval alert:', err.message);
      });
    }

    res.status(201).json({
      _id: userId,
      id: userId,
      name,
      email,
      role: assignedRole,
      isApproved,
      token
    });
  } catch (error) {
    console.error('Registration error:', error.message);
    const curated = curateAuthError(error);
    res.status(curated.status).json({ message: curated.message, code: curated.code });
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user & get token using Supabase Auth
 * @access  Public
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const { data, error } = await getAuthClient().auth.signInWithPassword({
      email,
      password
    });

    if (error || !data?.user) {
      const curated = curateAuthError(error || 'Invalid email or password');
      return res.status(curated.status).json({ message: curated.message, code: curated.code });
    }

    const userId = data.user.id;

    // Fetch user profile from public.profiles
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    const role = profile?.role || data.user.user_metadata?.role || 'client';
    const name = profile?.name || data.user.user_metadata?.name || '';
    const isApproved = profile?.is_approved !== undefined ? profile.is_approved : true;
    const token = data.session?.access_token || '';

    // Send login alert (non-blocking)
    emailService.sendLoginNotification(email, name, role).catch(err => {
      console.error('Error sending login notification email:', err.message);
    });

    res.json({
      _id: userId,
      id: userId,
      name,
      email,
      role,
      isApproved,
      token
    });
  } catch (error) {
    console.error('Login error:', error.message);
    const curated = curateAuthError(error);
    res.status(curated.status).json({ message: curated.message, code: curated.code });
  }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current logged in user details
 * @access  Private
 */
router.get('/me', protect, async (req, res) => {
  try {
    res.json(req.user);
  } catch (error) {
    console.error('Fetch profile error:', error.message);
    res.status(500).json({ message: 'Server error fetching user profile' });
  }
});

/**
 * @route   PUT /api/auth/profile
 * @desc    Update current logged in user profile details
 * @access  Private
 */
router.put('/profile', protect, async (req, res) => {
  const { name, email, languages, practiceArea, experience, consultationFee, profilePic } = req.body;

  try {
    const updates = {};
    if (name) updates.name = name;
    if (languages) {
      updates.languages = Array.isArray(languages)
        ? languages
        : languages.split(',').map(l => l.trim()).filter(Boolean);
    }

    // Supabase Storage profile pic upload handling
    if (profilePic !== undefined) {
      if (profilePic.startsWith('data:image')) {
        const publicUrl = await uploadFile(profilePic, 'profiles');
        updates.profile_pic = publicUrl;
      } else {
        updates.profile_pic = profilePic;
      }
    }

    // Lawyer specific fields
    if (req.user.role === 'lawyer') {
      if (practiceArea) updates.practice_area = practiceArea;
      if (experience !== undefined) updates.experience = Number(experience);
      if (consultationFee !== undefined) updates.consultation_fee = Number(consultationFee);
    }

    // Update in profiles table
    const { data: updatedProfile, error: updateErr } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.user._id)
      .select('*')
      .single();

    if (updateErr) {
      return res.status(400).json({ message: updateErr.message });
    }

    // Update email in Supabase auth if changed
    if (email && email !== req.user.email) {
      await supabase.auth.admin.updateUserById(req.user._id, { email });
    }

    res.json(mapProfile(updatedProfile, email || req.user.email));
  } catch (error) {
    console.error('Update profile error:', error.message);
    res.status(500).json({ message: 'Server error updating profile' });
  }
});

/**
 * @route   POST /api/auth/upload
 * @desc    Upload an image directly to Supabase Storage (used by chat attachments)
 * @access  Private
 */
router.post('/upload', protect, async (req, res) => {
  const { image } = req.body;
  if (!image) {
    return res.status(400).json({ message: 'No image data provided' });
  }

  try {
    const publicUrl = await uploadFile(image, 'chat');
    res.json({ imageUrl: publicUrl });
  } catch (error) {
    console.error('Upload endpoint error:', error.message);
    res.status(500).json({ message: 'Server error uploading image: ' + error.message });
  }
});

module.exports = router;
