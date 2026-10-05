const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const User = require('../models/User');
const LegalOpinion = require('../models/LegalOpinion');
const Message = require('../models/Message');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const aiService = require('../services/aiService');
const emailService = require('../services/emailService');
const pdfService = require('../services/pdfService');

/**
 * @route   POST /api/appointments/case-check
 * @desc    Public AI Case Analyzer suggesting which legal practice area to consult
 * @access  Public
 */
router.post('/case-check', async (req, res) => {
  const caseQuery = req.body.caseDescription || req.body.symptoms || req.body.query;
  if (!caseQuery) {
    return res.status(400).json({ message: 'Legal inquiry or case description is required.' });
  }
  try {
    const suggestion = await aiService.getSpecialistRecommendation(caseQuery);
    res.json(suggestion);
  } catch (error) {
    console.error('AI Case check endpoint error:', error.message);
    res.status(500).json({ message: 'Server error analyzing case inquiry' });
  }
});

/**
 * @route   POST /api/appointments
 * @desc    Book an appointment slot (Client only)
 * @access  Private (Client only)
 */
router.post('/', protect, authorize('client'), async (req, res) => {
  const { lawyerId, slotId, caseDescription, symptoms } = req.body;
  const description = caseDescription || symptoms;

  if (!lawyerId || !slotId || !description) {
    return res.status(400).json({ message: 'Lawyer ID, Slot ID, and case description are required.' });
  }

  try {
    // 1. Verify lawyer exists
    const lawyer = await User.findOne({ _id: lawyerId, role: 'lawyer', isApproved: true });
    if (!lawyer) {
      return res.status(404).json({ message: 'Approved lawyer not found.' });
    }

    // 2. Verify slot is available
    const slot = await Slot.findOne({ _id: slotId, lawyerId, status: 'available' });
    if (!slot) {
      return res.status(400).json({ message: 'Slot is not available or does not belong to this lawyer.' });
    }

    // 3. Run AI Case Analyzer to recommend practice area
    const aiSuggestion = await aiService.getSpecialistRecommendation(description);

    // 4. Lock slot status to 'booked' to prevent double booking
    slot.status = 'booked';
    await slot.save();

    // 5. Create appointment in pending status
    const appointment = await Appointment.create({
      clientId: req.user._id,
      lawyerId,
      slotId,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: 'pending', // Pending payment
      caseDescription: description,
      aiPracticeAreaSuggestion: `${aiSuggestion.specialty} - ${aiSuggestion.reasoning}`,
      paymentStatus: 'pending'
    });

    res.status(201).json(appointment);
  } catch (error) {
    console.error('Book appointment error:', error.message);
    res.status(500).json({ message: 'Server error creating appointment' });
  }
});

/**
 * @route   GET /api/appointments
 * @desc    Get user's appointments (Client or Lawyer)
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
  try {
    let appointments;

    if (req.user.role === 'client') {
      appointments = await Appointment.find({ clientId: req.user._id })
        .populate('lawyerId', 'name email practiceArea barNumber consultationFee profilePic')
        .sort({ date: 1, startTime: 1 });
    } else if (req.user.role === 'lawyer') {
      appointments = await Appointment.find({ lawyerId: req.user._id })
        .populate('clientId', 'name email profilePic')
        .sort({ date: 1, startTime: 1 });
    } else if (req.user.role === 'admin') {
      appointments = await Appointment.find()
        .populate('clientId', 'name email')
        .populate('lawyerId', 'name email practiceArea barNumber')
        .sort({ createdAt: -1 });
    }

    res.json(appointments);
  } catch (error) {
    console.error('Fetch appointments error:', error.message);
    res.status(500).json({ message: 'Server error fetching appointments' });
  }
});

/**
 * @route   GET /api/appointments/admin/all
 * @desc    Get all platform appointments with details
 * @access  Private (Admin only)
 */
router.get('/admin/all', protect, authorize('admin'), async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .populate('clientId', 'name email')
      .populate('lawyerId', 'name email practiceArea consultationFee')
      .sort({ createdAt: -1 });
    res.json(appointments);
  } catch (error) {
    console.error('Admin fetch appointments error:', error.message);
    res.status(500).json({ message: 'Server error fetching admin appointments' });
  }
});

/**
 * @route   GET /api/appointments/:id
 * @desc    Get single appointment details with chat history and legal opinion
 * @access  Private
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('clientId', 'name email profilePic')
      .populate('lawyerId', 'name email practiceArea barNumber consultationFee profilePic');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Verify authorized access
    const isClient = appointment.clientId._id.toString() === req.user._id.toString();
    const isLawyer = appointment.lawyerId._id.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isClient && !isLawyer && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to view this appointment.' });
    }

    // Include legalOpinion if it exists
    const legalOpinion = await LegalOpinion.findOne({ appointmentId: appointment._id });

    res.json({
      appointment,
      legalOpinion
    });
  } catch (error) {
    console.error('Fetch appointment detail error:', error.message);
    res.status(500).json({ message: 'Server error fetching appointment detail' });
  }
});

/**
 * @route   PUT /api/appointments/:id/status
 * @desc    Update appointment status (accepted, rejected, completed, cancelled)
 * @access  Private (Lawyer or Client involved, or Admin)
 */
router.put('/:id/status', protect, async (req, res) => {
  const { status, cancellationReason } = req.body;

  if (!['accepted', 'rejected', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status update.' });
  }

  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    // Role-based status transition checks
    if (req.user.role === 'client') {
      if (appointment.clientId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized.' });
      }
      // Clients can only cancel
      if (status !== 'cancelled') {
        return res.status(403).json({ message: 'Clients can only cancel appointments.' });
      }
    } else if (req.user.role === 'lawyer') {
      if (appointment.lawyerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized.' });
      }
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized.' });
    }

    appointment.status = status;
    if (cancellationReason) {
      appointment.cancellationReason = cancellationReason;
    }

    // Handle slot release if status is rejected or cancelled
    if (['rejected', 'cancelled'].includes(appointment.status)) {
      await Slot.findByIdAndUpdate(appointment.slotId, { status: 'available' });

      // Send cancellation emails
      const client = await User.findById(appointment.clientId);
      const lawyer = await User.findById(appointment.lawyerId);
      if (client && lawyer) {
        await emailService.sendCancellationNotification(
          client.email,
          client.name,
          lawyer.name,
          appointment.date,
          appointment.startTime,
          cancellationReason || 'Cancelled by practitioner/client',
          appointment.paymentStatus === 'refunded'
        );
      }
    }

    await appointment.save();
    res.json(appointment);
  } catch (error) {
    console.error('Update appointment status error:', error.message);
    res.status(500).json({ message: 'Server error updating appointment status' });
  }
});

/**
 * @route   POST /api/appointments/:id/legalOpinion
 * @desc    Submit a digital legal opinion (Lawyer only)
 * @access  Private (Lawyer only)
 */
router.post('/:id/legalOpinion', protect, authorize('lawyer'), async (req, res) => {
  const { legalAssessment, recommendations, notes } = req.body;

  if (!legalAssessment || !recommendations || !Array.isArray(recommendations) || recommendations.length === 0) {
    return res.status(400).json({ message: 'Legal Assessment and at least one recommendation are required.' });
  }

  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    if (appointment.lawyerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized. You are not the lawyer for this appointment.' });
    }

    // Create legalOpinion
    const legalOpinion = await LegalOpinion.create({
      appointmentId: appointment._id,
      clientId: appointment.clientId,
      lawyerId: req.user._id,
      legalAssessment,
      recommendations,
      notes: notes || ''
    });

    // Update appointment status to completed
    appointment.status = 'completed';

    // Fetch chat messages for AI summaries
    const chatHistory = await Message.find({ appointmentId: appointment._id }).sort({ createdAt: 1 });

    // Generate AI summary and follow-up
    console.log('🤖 Invoking AI to generate consultation summary and follow-up reminders...');
    const summary = await aiService.generateConsultationSummary(chatHistory, legalOpinion);
    const followUp = await aiService.generateFollowUpReminder(chatHistory, legalOpinion);

    appointment.aiSummary = summary;
    appointment.followUpReminder = followUp;

    // Credit Lawyer earnings (consultation fee)
    const lawyer = await User.findById(req.user._id);
    if (lawyer) {
      lawyer.earnings = (lawyer.earnings || 0) + (lawyer.consultationFee || 0);
      await lawyer.save();
    }

    await appointment.save();

    // Send notification emails
    const client = await User.findById(appointment.clientId);
    if (client && lawyer) {
      await emailService.sendLegalOpinionReadyNotification(client.email, client.name, lawyer.name);
    }

    res.status(201).json({
      message: 'Legal opinion submitted and appointment marked as completed.',
      legalOpinion,
      aiSummary: summary,
      followUpReminder: followUp
    });
  } catch (error) {
    console.error('Submit legal opinion error:', error.message);
    res.status(500).json({ message: 'Server error processing legal opinion' });
  }
});

/**
 * @route   GET /api/appointments/:id/legalOpinion/pdf
 * @desc    Download legal opinion as PDF
 * @access  Private (Client or Lawyer involved in appointment, or Admin)
 */
router.get('/:id/legalOpinion/pdf', async (req, res) => {
  try {
    let user = req.user;
    // Support query param token for direct tab opens
    if (!user && req.query.token) {
      const jwt = require('jsonwebtoken');
      try {
        const decoded = jwt.verify(req.query.token, process.env.JWT_SECRET || 'super_secret_key_lawwise_123!@#');
        user = await User.findById(decoded.id);
      } catch (err) {
        return res.status(401).json({ message: 'Invalid authentication token in query' });
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    const isClient = appointment.clientId.toString() === user._id.toString();
    const isLawyer = appointment.lawyerId.toString() === user._id.toString();
    const isAdmin = user.role === 'admin';

    if (!isClient && !isLawyer && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to download this legal opinion.' });
    }

    const legalOpinion = await LegalOpinion.findOne({ appointmentId: appointment._id });
    if (!legalOpinion) {
      return res.status(404).json({ message: 'Legal opinion not found.' });
    }

    const client = await User.findById(appointment.clientId);
    const lawyer = await User.findById(appointment.lawyerId);

    const pdfBuffer = await pdfService.generateLegalOpinionPDF(legalOpinion, appointment, lawyer, client);

    res.contentType('application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=legalOpinion_${appointment._id.toString().slice(-6)}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('PDF Download Error:', error.message);
    res.status(500).json({ message: 'Server error generating PDF download' });
  }
});

/**
 * @route   GET /api/appointments/:id/invoice/pdf
 * @desc    Download invoice/receipt as PDF
 * @access  Private (Client or Lawyer involved in appointment, or Admin)
 */
router.get('/:id/invoice/pdf', async (req, res) => {
  try {
    let user = req.user;
    if (!user && req.query.token) {
      const jwt = require('jsonwebtoken');
      try {
        const decoded = jwt.verify(req.query.token, process.env.JWT_SECRET || 'super_secret_key_lawwise_123!@#');
        user = await User.findById(decoded.id);
      } catch (err) {
        return res.status(401).json({ message: 'Invalid authentication token in query' });
      }
    }

    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    // Verify authorized access
    const isClient = appointment.clientId.toString() === user._id.toString();
    const isLawyer = appointment.lawyerId.toString() === user._id.toString();
    const isAdmin = user.role === 'admin';

    if (!isClient && !isLawyer && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to download this invoice.' });
    }

    const client = await User.findById(appointment.clientId);
    const lawyer = await User.findById(appointment.lawyerId);

    const pdfBuffer = await pdfService.generateInvoicePDF(appointment, lawyer, client);

    res.contentType('application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=invoice_${appointment._id.toString().slice(-6)}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Invoice PDF Download Error:', error.message);
    res.status(500).json({ message: 'Server error generating invoice PDF' });
  }
});

module.exports = router;
