const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { uploadImage } = require('../services/cloudinaryService');
const emailService = require('../services/emailService');

// Helper to generate JWT token
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'super_secret_key_lawwise_123!@#', {
    expiresIn: '30d'
  });
};

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user (client or lawyer or admin)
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
      const validSecret = process.env.ADMIN_SECRET_KEY || 'LAWWISE_ADMIN_2026';
      if (!adminSecretKey || adminSecretKey.trim() !== validSecret) {
        return res.status(403).json({ 
          message: 'Invalid or missing Administrator Security Passcode. You are not authorized to create an administrative account.' 
        });
      }
    }

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Build user record
    const userFields = {
      name,
      email,
      password: passwordHash,
      role: role || 'client',
      languages: languages || ['English']
    };

    // If role is lawyer, populate lawyer-specific fields
    if (role === 'lawyer') {
      if (!practiceArea || !barNumber || !experience || !consultationFee) {
        return res.status(400).json({ 
          message: 'All lawyer verification details (practiceArea, license number, experience, and fee) are required.' 
        });
      }
      userFields.practiceArea = practiceArea;
      userFields.barNumber = barNumber;
      userFields.experience = Number(experience);
      userFields.consultationFee = Number(consultationFee);
      userFields.isApproved = false; // Must be approved by admin
    }

    const user = await User.create(userFields);

    if (user) {
      // Send signup notification email (non-blocking)
      emailService.sendSignupNotification(user.email, user.name, user.role).catch(err => {
        console.error('Error triggering signup notification email:', err.message);
      });

      // If registered user is a lawyer, notify all admins for approval (non-blocking)
      if (user.role === 'lawyer') {
        User.find({ role: 'admin' }).then(admins => {
          admins.forEach(admin => {
            emailService.sendLawyerPendingApprovalNotification(
              admin.email,
              admin.name,
              user.name,
              user.practiceArea,
              user.barNumber
            ).catch(err => {
              console.error(`Error notifying admin ${admin.email} about lawyer approval:`, err.message);
            });
          });
        }).catch(err => {
          console.error('Error querying admins for lawyer approval notification:', err.message);
        });
      }

      res.status(201).json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: user.isApproved,
        token: generateToken(user._id, user.role)
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error('Registration error:', error.message);
    res.status(500).json({ message: 'Server error during registration' });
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
    const user = await User.findOne({ email });

    if (user && (await bcrypt.compare(password, user.password))) {
      // Send login notification email (non-blocking)
      emailService.sendLoginNotification(user.email, user.name, user.role).catch(err => {
        console.error('Error triggering login notification email:', err.message);
      });

      res.json({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isApproved: user.isApproved,
        token: generateToken(user._id, user.role)
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({ message: 'Server error during login' });
  }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current logged in user details
 * @access  Private
 */
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json(user);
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

    // Update common fields
    if (name) user.name = name;
    if (email) {
      const emailExists = await User.findOne({ email, _id: { $ne: req.user._id } });
      if (emailExists) {
        return res.status(400).json({ message: 'Email is already in use' });
      }
      user.email = email;
    }
    if (languages) {
      if (Array.isArray(languages)) {
        user.languages = languages;
      } else if (typeof languages === 'string') {
        user.languages = languages.split(',').map(l => l.trim()).filter(Boolean);
      }
    }
    
    // Cloudinary profile pic upload handling
    if (profilePic !== undefined) {
      if (profilePic.startsWith('data:image')) {
        const secureUrl = await uploadImage(profilePic, 'lawwise_profiles');
        user.profilePic = secureUrl;
      } else {
        user.profilePic = profilePic;
      }
    }

    // Lawyer specific fields
    if (user.role === 'lawyer') {
      if (practiceArea) user.practiceArea = practiceArea;
      if (experience !== undefined) user.experience = Number(experience);
      if (consultationFee !== undefined) user.consultationFee = Number(consultationFee);
    }

    await user.save();

    const updatedUser = await User.findById(user._id).select('-password');
    res.json(updatedUser);
  } catch (error) {
    console.error('Update profile error:', error.message);
    res.status(500).json({ message: 'Server error updating profile' });
  }
});

/**
 * @route   POST /api/auth/upload
 * @desc    Upload an image directly to Cloudinary (used by chat attachments)
 * @access  Private
 */
router.post('/upload', protect, async (req, res) => {
  const { image } = req.body;
  if (!image) {
    return res.status(400).json({ message: 'No image data provided' });
  }

  try {
    const secureUrl = await uploadImage(image, 'lawwise_chat');
    res.json({ imageUrl: secureUrl });
  } catch (error) {
    console.error('Upload endpoint error:', error.message);
    res.status(500).json({ message: 'Server error uploading image to Cloudinary' });
  }
});

module.exports = router;
