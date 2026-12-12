const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const User = require('../models/User');
const Message = require('../models/Message');
const LegalOpinion = require('../models/LegalOpinion');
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
    // 1. Verify lawyer exists and is approved
    const lawyer = await User.findOne({ _id: lawyerId, role: 'lawyer', isApproved: true });
    if (!lawyer) {
      return res.status(404).json({ message: 'Approved lawyer not found.' });
    }

    // 2. Verify slot is available
    const slot = await Slot.findOne({ _id: slotId, lawyerId, status: 'available' });
    if (!slot) {
      return res.status(400).json({ message: 'Slot is not available or does not belong to this lawyer.' });
    }

    // 3. AI Case Analyzer to recommend practice area
    let aiSuggestion = { specialty: 'General Practice', reasoning: 'Standard intake' };
    try {
      aiSuggestion = await aiService.getSpecialistRecommendation(description);
    } catch (e) {
      console.warn('AI recommendation fallback:', e.message);
    }

    // 4. Lock slot status to 'booked'
    slot.status = 'booked';
    await slot.save();

    // 5. Create appointment
    const appointment = await Appointment.create({
      clientId: req.user._id,
      lawyerId: lawyer._id,
      slotId: slot._id,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      caseDescription: description,
      aiPracticeAreaSuggestion: aiSuggestion.specialty || '',
      status: 'pending',
      paymentStatus: 'pending'
    });

    // Populate for response
    const populated = await Appointment.findById(appointment._id)
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee rating experience barNumber')
      .populate('clientId', 'name email profilePic')
      .populate('slotId');

    // Send email notification to lawyer (non-blocking)
    emailService.sendNewAppointmentNotification(
      lawyer.email,
      lawyer.name,
      req.user.name,
      `${slot.date} (${slot.startTime} - ${slot.endTime})`,
      description
    ).catch(err => {
      console.error(`Error sending appointment email to Adv. ${lawyer.name}:`, err.message);
    });

    res.status(201).json(populated);
  } catch (error) {
    console.error('Booking appointment error:', error.message);
    res.status(500).json({ message: 'Server error booking consultation slot' });
  }
});

/**
 * @route   GET /api/appointments/my-bookings
 * @route   GET /api/appointments/my
 * @desc    Get all appointments for the logged-in user (client or lawyer)
 * @access  Private
 */
const getMyBookings = async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'client') {
      query.clientId = req.user._id;
    } else if (req.user.role === 'lawyer') {
      query.lawyerId = req.user._id;
    }

    const appointments = await Appointment.find(query)
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee rating experience barNumber')
      .populate('clientId', 'name email profilePic')
      .populate('slotId')
      .sort({ createdAt: -1 });

    res.json(appointments);
  } catch (error) {
    console.error('Fetch my-bookings error:', error.message);
    res.status(500).json({ message: 'Server error fetching your consultations' });
  }
};

router.get('/my-bookings', protect, getMyBookings);
router.get('/my', protect, getMyBookings);

/**
 * @route   GET /api/appointments/client
 * @desc    Get all appointments for the logged-in client
 * @access  Private (Client only)
 */
router.get('/client', protect, authorize('client'), async (req, res) => {
  try {
    const appointments = await Appointment.find({ clientId: req.user._id })
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee rating experience barNumber')
      .populate('clientId', 'name email profilePic')
      .populate('slotId')
      .sort({ createdAt: -1 });

    res.json(appointments);
  } catch (error) {
    console.error('Fetch client appointments error:', error.message);
    res.status(500).json({ message: 'Server error fetching your consultations' });
  }
});

/**
 * @route   GET /api/appointments/lawyer
 * @desc    Get all appointments for the logged-in lawyer
 * @access  Private (Lawyer only)
 */
router.get('/lawyer', protect, authorize('lawyer'), async (req, res) => {
  try {
    const appointments = await Appointment.find({ lawyerId: req.user._id })
      .populate('clientId', 'name email profilePic')
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee rating experience barNumber')
      .populate('slotId')
      .sort({ createdAt: -1 });

    res.json(appointments);
  } catch (error) {
    console.error('Fetch lawyer appointments error:', error.message);
    res.status(500).json({ message: 'Server error fetching client appointments' });
  }
});

/**
 * @route   GET /api/appointments/admin/all
 * @desc    Get all platform appointments (Admin only)
 * @access  Private (Admin only)
 */
router.get('/admin/all', protect, authorize('admin'), async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .populate('clientId', 'name email profilePic')
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee rating experience barNumber')
      .populate('slotId')
      .sort({ createdAt: -1 });

    res.json(appointments);
  } catch (error) {
    console.error('Fetch all admin appointments error:', error.message);
    res.status(500).json({ message: 'Server error fetching all appointments' });
  }
});

/**
 * @route   PUT /api/appointments/:id/status
 * @desc    Update appointment status (accepted, rejected, completed, cancelled)
 * @access  Private (Lawyer or Client)
 */
router.put('/:id/status', protect, async (req, res) => {
  const { status, cancellationReason } = req.body;
  const validStatuses = ['accepted', 'rejected', 'completed', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid appointment status.' });
  }

  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('clientId', 'name email profilePic')
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee rating experience barNumber');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const clientIdStr = appointment.clientId?._id ? appointment.clientId._id.toString() : appointment.clientId?.toString();
    const lawyerIdStr = appointment.lawyerId?._id ? appointment.lawyerId._id.toString() : appointment.lawyerId?.toString();
    const userIdStr = req.user._id.toString();

    // Verify authorized user
    if (clientIdStr !== userIdStr && lawyerIdStr !== userIdStr && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to modify this appointment.' });
    }

    // Role-specific constraints
    if (req.user.role === 'lawyer' && (status === 'cancelled')) {
      return res.status(400).json({ message: 'Lawyers should reject pending consultations rather than cancel them.' });
    }
    if (req.user.role === 'client' && (status === 'accepted' || status === 'rejected' || status === 'completed')) {
      return res.status(403).json({ message: 'Clients cannot accept, reject, or mark consultations as completed.' });
    }

    appointment.status = status;
    if (cancellationReason) {
      appointment.cancellationReason = cancellationReason;
    }

    // If cancelled or rejected, release slot back to 'available'
    if (status === 'cancelled' || status === 'rejected') {
      await Slot.findByIdAndUpdate(appointment.slotId, { status: 'available' });

      // If client already paid, initiate refund and deduct lawyer earnings
      if (appointment.paymentStatus === 'paid') {
        appointment.paymentStatus = 'refunded';
        const fee = appointment.lawyerId?.consultationFee || 1000;
        if (appointment.lawyerId) {
          await User.findByIdAndUpdate(appointment.lawyerId._id || appointment.lawyerId, [
            { $set: { earnings: { $max: [0, { $subtract: ['$earnings', fee] }] } } }
          ]);
        }
      }
    }

    await appointment.save();

    // Send status update notification email to client
    if (appointment.clientId?.email) {
      emailService.sendAppointmentStatusUpdate(
        appointment.clientId.email,
        appointment.clientId.name,
        appointment.lawyerId?.name || 'Advocate',
        status,
        `${appointment.date} (${appointment.startTime} - ${appointment.endTime})`
      ).catch(err => {
        console.error('Error sending appointment status notification email:', err.message);
      });
    }

    res.json(appointment);
  } catch (error) {
    console.error('Update appointment status error:', error.message);
    res.status(500).json({ message: 'Server error updating consultation status' });
  }
});

/**
 * @route   POST /api/appointments/:id/opinion
 * @desc    Submit a formal legal opinion / consultation assessment (Lawyer only)
 * @access  Private (Lawyer only)
 */
const submitLegalOpinionHandler = async (req, res) => {
  const { legalAssessment, recommendations, notes } = req.body;

  if (!legalAssessment || !legalAssessment.trim()) {
    return res.status(400).json({ message: 'Legal assessment commentary is required.' });
  }

  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('clientId', 'name email')
      .populate('lawyerId', 'name email');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const lawyerIdStr = appointment.lawyerId?._id ? appointment.lawyerId._id.toString() : appointment.lawyerId?.toString();
    if (lawyerIdStr !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized: You are not the assigned lawyer for this consultation.' });
    }

    const opinion = await LegalOpinion.findOneAndUpdate(
      { appointmentId: appointment._id },
      {
        appointmentId: appointment._id,
        clientId: appointment.clientId._id || appointment.clientId,
        lawyerId: req.user._id,
        legalAssessment,
        recommendations: Array.isArray(recommendations) ? recommendations : [],
        notes: notes || '',
        date: new Date()
      },
      { upsert: true, new: true }
    );

    // Auto mark appointment as completed
    appointment.status = 'completed';
    await appointment.save();

    // Send opinion ready email to client
    if (appointment.clientId?.email) {
      emailService.sendLegalOpinionEmail(
        appointment.clientId.email,
        appointment.clientId.name,
        req.user.name,
        legalAssessment
      ).catch(err => {
        console.error('Error sending legal opinion email:', err.message);
      });
    }

    res.status(201).json(opinion);
  } catch (error) {
    console.error('Submit legal opinion error:', error.message);
    res.status(500).json({ message: 'Server error saving legal opinion' });
  }
};

router.post('/:id/opinion', protect, authorize('lawyer'), submitLegalOpinionHandler);
router.post('/:id/legalOpinion', protect, authorize('lawyer'), submitLegalOpinionHandler);

/**
 * @route   GET /api/appointments/:id/opinion
 * @route   GET /api/appointments/:id/legalOpinion
 * @desc    Get the legal opinion associated with an appointment
 * @access  Private
 */
const getLegalOpinionHandler = async (req, res) => {
  try {
    const opinion = await LegalOpinion.findOne({ appointmentId: req.params.id });
    if (!opinion) {
      return res.status(404).json({ message: 'No legal opinion registered for this consultation yet.' });
    }

    // Verify authorized user
    const clientIdStr = opinion.clientId.toString();
    const lawyerIdStr = opinion.lawyerId.toString();
    const userIdStr = req.user._id.toString();

    if (clientIdStr !== userIdStr && lawyerIdStr !== userIdStr && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: You are not authorized to view this legal opinion.' });
    }

    res.json(opinion);
  } catch (error) {
    console.error('Fetch legal opinion error:', error.message);
    res.status(500).json({ message: 'Server error fetching legal opinion' });
  }
};

router.get('/:id/opinion', protect, getLegalOpinionHandler);
router.get('/:id/legalOpinion', protect, getLegalOpinionHandler);

// Helper to resolve user from either Bearer header or query parameter (e.g. for window.open PDF downloads)
const resolveUserFromReq = async (req) => {
  if (req.user) return req.user;
  let token = null;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query.token) {
    token = req.query.token;
  }
  if (!token) return null;
  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_jwt_key_lawwise_2026');
    return await User.findById(decoded.id);
  } catch (err) {
    return null;
  }
};

/**
 * @route   GET /api/appointments/:id/invoice
 * @route   GET /api/appointments/:id/invoice/pdf
 * @desc    Generate and download a PDF payment invoice / consultation receipt
 * @access  Private
 */
const handleDownloadInvoice = async (req, res) => {
  try {
    const user = await resolveUserFromReq(req);
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const appointment = await Appointment.findById(req.params.id)
      .populate('clientId', 'name email profilePic')
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee barNumber');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const clientIdStr = appointment.clientId?._id ? appointment.clientId._id.toString() : appointment.clientId?.toString();
    const lawyerIdStr = appointment.lawyerId?._id ? appointment.lawyerId._id.toString() : appointment.lawyerId?.toString();
    const userIdStr = user._id.toString();

    if (clientIdStr !== userIdStr && lawyerIdStr !== userIdStr && user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: You are not authorized to download this invoice.' });
    }

    const pdfBuffer = await pdfService.generateInvoicePDF(
      appointment,
      appointment.lawyerId,
      appointment.clientId
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=LawWise_Invoice_${appointment._id}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Invoice generation error:', error.message);
    res.status(500).json({ message: 'Server error generating PDF invoice' });
  }
};

router.get('/:id/invoice', handleDownloadInvoice);
router.get('/:id/invoice/pdf', handleDownloadInvoice);

/**
 * @route   GET /api/appointments/:id/legalOpinion/pdf
 * @route   GET /api/appointments/:id/opinion/pdf
 * @desc    Generate and download a PDF of the legal opinion
 * @access  Private
 */
const handleDownloadLegalOpinionPdf = async (req, res) => {
  try {
    const user = await resolveUserFromReq(req);
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const appointment = await Appointment.findById(req.params.id)
      .populate('clientId', 'name email profilePic')
      .populate('lawyerId', 'name email profilePic practiceArea consultationFee barNumber');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const clientIdStr = appointment.clientId?._id ? appointment.clientId._id.toString() : appointment.clientId?.toString();
    const lawyerIdStr = appointment.lawyerId?._id ? appointment.lawyerId._id.toString() : appointment.lawyerId?.toString();
    const userIdStr = user._id.toString();

    if (clientIdStr !== userIdStr && lawyerIdStr !== userIdStr && user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: You are not authorized to download this legal opinion.' });
    }

    const legalOpinion = await LegalOpinion.findOne({ appointmentId: appointment._id });
    if (!legalOpinion) {
      return res.status(404).json({ message: 'No legal opinion registered for this consultation yet.' });
    }

    const pdfBuffer = await pdfService.generateLegalOpinionPDF(
      legalOpinion,
      appointment,
      appointment.lawyerId,
      appointment.clientId
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=LawWise_LegalOpinion_${appointment._id}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Legal opinion PDF error:', error.message);
    res.status(500).json({ message: 'Server error generating legal opinion PDF' });
  }
};

router.get('/:id/legalOpinion/pdf', handleDownloadLegalOpinionPdf);
router.get('/:id/opinion/pdf', handleDownloadLegalOpinionPdf);

/**
 * @route   POST /api/appointments/:id/ai-summary
 * @desc    Generate a post-consultation AI summary and follow-up guidance
 * @access  Private (Lawyer or Client)
 */
router.post('/:id/ai-summary', protect, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const [chatHistory, legalOpinion] = await Promise.all([
      Message.find({ appointmentId: appointment._id }).sort({ createdAt: 1 }),
      LegalOpinion.findOne({ appointmentId: appointment._id })
    ]);

    const [summaryText, followUpText] = await Promise.all([
      aiService.generateConsultationSummary(chatHistory, legalOpinion),
      aiService.generateFollowUpReminder(chatHistory, legalOpinion)
    ]);

    appointment.aiSummary = summaryText || '';
    appointment.followUpReminder = followUpText || '';
    await appointment.save();

    res.json({
      aiSummary: appointment.aiSummary,
      followUpReminder: appointment.followUpReminder
    });
  } catch (error) {
    console.error('AI summary error:', error.message);
    res.status(500).json({ message: 'Server error generating AI consultation summary' });
  }
});

/**
 * @route   DELETE /api/appointments/:id
 * @desc    Delete a cancelled or rejected consultation record
 * @access  Private (Client, Lawyer, or Admin)
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const clientIdStr = appointment.clientId?.toString();
    const lawyerIdStr = appointment.lawyerId?.toString();
    const userIdStr = req.user._id.toString();

    if (clientIdStr !== userIdStr && lawyerIdStr !== userIdStr && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this consultation.' });
    }

    if (!['cancelled', 'rejected'].includes(appointment.status)) {
      return res.status(400).json({ message: 'Only cancelled or rejected consultations can be deleted.' });
    }

    await Message.deleteMany({ appointmentId: appointment._id });
    await appointment.deleteOne();

    res.json({ message: 'Cancelled consultation deleted successfully.' });
  } catch (error) {
    console.error('Delete appointment error:', error.message);
    res.status(500).json({ message: 'Server error deleting consultation' });
  }
});

module.exports = router;
