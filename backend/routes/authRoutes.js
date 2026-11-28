const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { uploadFile } = require('../services/storageService');
const emailService = require('../services/emailService');

// Helper to generate JWT token
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'super_secret_key_lawwise_123!@#', {
    expiresIn: '30d'
  });
};

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user (client, lawyer, or admin)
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
    if (!email || !password || !name) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }

    // If attempting to register as Admin, enforce strict authorization passcode
    if (role === 'admin') {
      const validSecret = process.env.ADMIN_SECRET_KEY || 'LAWWISE_ADMIN_2026';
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

    // Check if user already exists
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({ message: 'A user with this email address is already registered.' });
    }

    // Hash password with bcrypt
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      password: passwordHash,
      role: assignedRole,
      languages: Array.isArray(languages) ? languages : ['English'],
      practiceArea: assignedRole === 'lawyer' ? practiceArea : '',
      barNumber: assignedRole === 'lawyer' ? barNumber : '',
      experience: assignedRole === 'lawyer' ? Number(experience) : 0,
      consultationFee: assignedRole === 'lawyer' ? Number(consultationFee) : 1000,
      isApproved,
      rating: 5.0,
      earnings: 0
    });

    const token = generateToken(user._id, user.role);

    // Non-blocking notification emails
    emailService.sendSignupNotification(email, name, assignedRole).catch(err => {
      console.error('Error triggering signup notification email:', err.message);
    });

    if (assignedRole === 'lawyer') {
      User.find({ role: 'admin' }).select('email name').then(admins => {
        admins.forEach(admin => {
          emailService.sendLawyerPendingApprovalNotification(
            admin.email,
            admin.name || 'Administrator',
            name,
            practiceArea,
            barNumber
          ).catch(err => {
            console.error('Error notifying admin about lawyer approval:', err.message);
          });
        });
      }).catch(err => {
        console.error('Error querying admins for approval alert:', err.message);
      });
    }

    res.status(201).json({
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isApproved: user.isApproved,
      token
    });
  } catch (error) {
    console.error('Registration error:', error.message);
    res.status(500).json({ message: 'Server error during registration: ' + error.message });
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user & get token
 * @access  Public
 */
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = generateToken(user._id, user.role);

    // Send login alert (non-blocking)
    emailService.sendLoginNotification(user.email, user.name, user.role).catch(err => {
      console.error('Error sending login notification email:', err.message);
    });

    res.json({
      _id: user._id,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isApproved: user.isApproved,
      token
    });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({ message: 'Server error during authentication.' });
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
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name) user.name = name;
    if (email) user.email = email.toLowerCase().trim();
    if (languages) {
      user.languages = Array.isArray(languages)
        ? languages
        : languages.split(',').map(l => l.trim()).filter(Boolean);
    }

    if (profilePic !== undefined) {
      if (profilePic.startsWith('data:image')) {
        const publicUrl = await uploadFile(profilePic, 'profiles');
        user.profilePic = publicUrl;
      } else {
        user.profilePic = profilePic;
      }
    }

    if (user.role === 'lawyer') {
      if (practiceArea) user.practiceArea = practiceArea;
      if (experience !== undefined) user.experience = Number(experience);
      if (consultationFee !== undefined) user.consultationFee = Number(consultationFee);
    }

    await user.save();
    res.json(user);
  } catch (error) {
    console.error('Update profile error:', error.message);
    res.status(500).json({ message: 'Server error updating profile' });
  }
});

/**
 * @route   POST /api/auth/upload
 * @desc    Upload an image (used by chat attachments)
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
