const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const emailService = require('../services/emailService');

/**
 * @route   GET /api/lawyers
 * @desc    Get all approved lawyers with optional filters (practiceArea, language, rating, fee)
 * @access  Private (Registered Clients/Lawyers/Admins)
 */
router.get('/', protect, async (req, res) => {
  const { practiceArea, language, rating, maxFee } = req.query;

  try {
    // Basic filter: must be a lawyer and must be approved by admin
    const query = { role: 'lawyer', isApproved: true };

    if (practiceArea) {
      query.practiceArea = { $regex: new RegExp(practiceArea, 'i') };
    }

    if (language) {
      query.languages = { $in: [new RegExp(language, 'i')] };
    }

    if (rating) {
      query.rating = { $gte: Number(rating) };
    }

    if (maxFee) {
      query.consultationFee = { $lte: Number(maxFee) };
    }

    const lawyers = await User.find(query).select('-password');
    res.json(lawyers);
  } catch (error) {
    console.error('Fetch lawyers error:', error.message);
    res.status(500).json({ message: 'Server error fetching lawyer list' });
  }
});

/**
 * @route   GET /api/lawyers/admin/all
 * @desc    Get all lawyers (both approved and pending)
 * @access  Private (Admin only)
 */
router.get('/admin/all', protect, authorize('admin'), async (req, res) => {
  try {
    const lawyers = await User.find({ role: 'lawyer' }).select('-password');
    res.json(lawyers);
  } catch (error) {
    console.error('Fetch all admin lawyers error:', error.message);
    res.status(500).json({ message: 'Server error fetching admin lawyer list' });
  }
});

/**
 * @route   PUT /api/lawyers/:id/approve
 * @desc    Approve or reject a lawyer profile
 * @access  Private (Admin only)
 */
router.put('/:id/approve', protect, authorize('admin'), async (req, res) => {
  const { isApproved } = req.body;

  try {
    const lawyer = await User.findOne({ _id: req.params.id, role: 'lawyer' });
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    const previouslyApproved = lawyer.isApproved;
    lawyer.isApproved = isApproved;
    await lawyer.save();

    // Send email to lawyer if they were newly approved (non-blocking)
    if (isApproved && !previouslyApproved) {
      emailService.sendLawyerApprovedNotification(lawyer.email, lawyer.name).catch(err => {
        console.error(`Error sending approval email to Adv. ${lawyer.name}:`, err.message);
      });
    }

    res.json({
      message: `Lawyer ${lawyer.name} has been ${isApproved ? 'approved' : 'unapproved'}.`,
      lawyer: {
        _id: lawyer._id,
        name: lawyer.name,
        isApproved: lawyer.isApproved
      },
      doctor: {
        _id: lawyer._id,
        name: lawyer.name,
        isApproved: lawyer.isApproved
      }
    });
  } catch (error) {
    console.error('Approve lawyer error:', error.message);
    res.status(500).json({ message: 'Server error during lawyer approval status toggle' });
  }
});

/**
 * @route   GET /api/lawyers/:id
 * @desc    Get details of a single lawyer
 * @access  Private
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const lawyer = await User.findOne({ _id: req.params.id, role: 'lawyer' }).select('-password');
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }
    res.json(lawyer);
  } catch (error) {
    console.error('Fetch lawyer details error:', error.message);
    res.status(500).json({ message: 'Server error fetching lawyer details' });
  }
});

module.exports = router;
