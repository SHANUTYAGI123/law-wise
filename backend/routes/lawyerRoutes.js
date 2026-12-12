const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Review = require('../models/Review');
const Appointment = require('../models/Appointment');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const emailService = require('../services/emailService');

/**
 * @route   GET /api/lawyers
 * @desc    Get all approved lawyers with optional filters (practiceArea, language, rating, fee)
 * @access  Public
 */
router.get('/', async (req, res) => {
  const { practiceArea, language, rating, maxFee } = req.query;

  try {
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

    const lawyers = await User.find(query)
      .select('-password')
      .sort({ rating: -1 });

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
    const lawyers = await User.find({ role: 'lawyer' })
      .select('-password')
      .sort({ createdAt: -1 });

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
    lawyer.isApproved = Boolean(isApproved);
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
        id: lawyer._id,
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
 * @route   GET /api/lawyers/:id/profile
 * @desc    Get detailed public profile of a lawyer including reviews & stats
 * @access  Public
 */
router.get('/:id/profile', async (req, res) => {
  try {
    const lawyer = await User.findOne({ _id: req.params.id, role: 'lawyer', isApproved: true }).select('-password');
    if (!lawyer) {
      return res.status(404).json({ message: 'Approved lawyer not found' });
    }

    const [reviews, completedCount] = await Promise.all([
      Review.find({ lawyerId: lawyer._id })
        .populate('clientId', 'name profilePic')
        .sort({ updatedAt: -1 }),
      Appointment.countDocuments({ lawyerId: lawyer._id, status: 'completed' })
    ]);

    res.json({
      lawyer,
      reviews,
      reviewCount: reviews.length,
      completedConsultations: completedCount
    });
  } catch (error) {
    console.error('Fetch lawyer profile error:', error.message);
    res.status(500).json({ message: 'Server error fetching lawyer profile' });
  }
});

/**
 * @route   POST /api/lawyers/:id/reviews
 * @desc    Submit or update client rating & feedback for a consulted lawyer
 * @access  Private (Client only)
 */
router.post('/:id/reviews', protect, authorize('client'), async (req, res) => {
  const { rating, comment, appointmentId } = req.body;
  const numericRating = Number(rating);

  if (!numericRating || numericRating < 1 || numericRating > 5) {
    return res.status(400).json({ message: 'Rating must be between 1 and 5 stars.' });
  }

  try {
    const lawyer = await User.findOne({ _id: req.params.id, role: 'lawyer', isApproved: true });
    if (!lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    // Verify client has had at least one paid consultation with this lawyer
    const paidConsult = await Appointment.findOne({
      clientId: req.user._id,
      lawyerId: lawyer._id,
      paymentStatus: 'paid'
    });

    if (!paidConsult) {
      return res.status(403).json({
        message: 'You can only rate and review advocates you have consulted and paid for.'
      });
    }

    const review = await Review.findOneAndUpdate(
      { lawyerId: lawyer._id, clientId: req.user._id },
      {
        lawyerId: lawyer._id,
        clientId: req.user._id,
        appointmentId: appointmentId || paidConsult._id,
        rating: numericRating,
        comment: (comment || '').trim()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate('clientId', 'name profilePic');

    // Recalculate lawyer's average rating
    const allReviews = await Review.find({ lawyerId: lawyer._id }).select('rating');
    const avgRating = allReviews.length > 0
      ? Math.round((allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length) * 10) / 10
      : 5.0;

    lawyer.rating = avgRating;
    await lawyer.save();

    res.status(201).json({
      message: 'Thank you! Your rating and feedback have been saved.',
      review,
      rating: avgRating,
      reviewCount: allReviews.length
    });
  } catch (error) {
    console.error('Submit review error:', error.message);
    res.status(500).json({ message: 'Server error saving feedback' });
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
