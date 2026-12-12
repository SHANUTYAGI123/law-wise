const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const emailService = require('../services/emailService');

// Initialize Razorpay client only if credentials exist
let razorpayInstance = null;
if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  razorpayInstance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
}

/**
 * @route   POST /api/payments/create-order
 * @desc    Initialize a payment order (Client only)
 * @access  Private (Client only)
 */
router.post('/create-order', protect, authorize('client'), async (req, res) => {
  const { appointmentId } = req.body;

  if (!appointmentId) {
    return res.status(400).json({ message: 'Appointment ID is required.' });
  }

  try {
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized. You are not the client for this appointment.' });
    }

    const lawyer = await User.findById(appointment.lawyerId).select('consultationFee');
    const fee = lawyer?.consultationFee || 1000;

    if (!razorpayInstance) {
      // Mock Sandbox Mode
      console.log('💳 Razorpay keys missing. Initializing Mock Sandbox Payment Order.');
      const mockOrderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
      
      appointment.paymentId = mockOrderId;
      await appointment.save();

      return res.json({
        isMock: true,
        orderId: mockOrderId,
        amount: fee,
        currency: 'INR',
        keyId: 'mock_key_id'
      });
    }

    // Real Razorpay Order
    const options = {
      amount: fee * 100, // in paise
      currency: 'INR',
      receipt: appointmentId.toString()
    };

    const order = await razorpayInstance.orders.create(options);
    appointment.paymentId = order.id;
    await appointment.save();

    res.json({
      isMock: false,
      orderId: order.id,
      amount: fee,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID
    });
  } catch (error) {
    console.error('Payment order creation error:', error.message);
    res.status(500).json({ message: 'Server error generating payment order' });
  }
});

/**
 * @route   POST /api/payments/verify
 * @desc    Verify Razorpay payment signature & mark appointment as paid
 * @access  Private (Client only)
 */
router.post('/verify', protect, authorize('client'), async (req, res) => {
  const { appointmentId, razorpay_order_id, razorpay_payment_id, razorpay_signature, simulateSuccess } = req.body;

  const allowSimulation = !razorpayInstance ||
    (process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_') ||
    process.env.NODE_ENV !== 'production';

  if (!appointmentId) {
    return res.status(400).json({ message: 'Appointment ID is required.' });
  }

  if (!simulateSuccess && (!razorpay_order_id || !razorpay_payment_id)) {
    return res.status(400).json({ message: 'Missing required payment verification details.' });
  }

  if (simulateSuccess && !allowSimulation) {
    return res.status(403).json({ message: 'Payment simulation is disabled in live mode.' });
  }

  try {
    const appointment = await Appointment.findById(appointmentId)
      .populate('clientId', 'name email')
      .populate('lawyerId', 'name email consultationFee');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    if (appointment.clientId?._id?.toString() !== req.user._id.toString() && appointment.clientId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized: You are not the client for this consultation.' });
    }

    let finalPaymentId = razorpay_payment_id;

    if (simulateSuccess) {
      finalPaymentId = `pay_sim_${crypto.randomBytes(8).toString('hex')}`;
    } else if (razorpayInstance && process.env.RAZORPAY_KEY_SECRET) {
      // Signature verification if real Razorpay is active
      const generatedSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        return res.status(400).json({ message: 'Invalid payment signature. Transaction verification failed.' });
      }
    }

    const wasAlreadyPaid = appointment.paymentStatus === 'paid';
    const fee = appointment.lawyerId?.consultationFee || 1000;

    appointment.paymentStatus = 'paid';
    appointment.paymentId = finalPaymentId;
    await appointment.save();

    if (!wasAlreadyPaid && appointment.lawyerId) {
      await User.findByIdAndUpdate(appointment.lawyerId._id || appointment.lawyerId, {
        $inc: { earnings: fee }
      });
    }

    // Send confirmation email (non-blocking)
    if (appointment.clientId?.email) {
      emailService.sendPaymentConfirmation(
        appointment.clientId.email,
        appointment.clientId.name,
        appointment.lawyerId?.name || 'Advocate',
        fee,
        finalPaymentId
      ).catch(err => {
        console.error('Error sending payment confirmation email:', err.message);
      });
    }

    res.json({
      message: 'Payment verified successfully! Your consultation slot is fully confirmed.',
      appointment
    });
  } catch (error) {
    console.error('Payment verification error:', error.message);
    res.status(500).json({ message: 'Server error verifying payment transaction' });
  }
});

/**
 * @route   POST /api/payments/mock-confirm
 * @desc    Sandbox Instant Payment Confirmation Simulator
 * @access  Private (Client only)
 */
router.post('/mock-confirm', protect, authorize('client'), async (req, res) => {
  const { appointmentId } = req.body;

  if (!appointmentId) {
    return res.status(400).json({ message: 'Appointment ID is required.' });
  }

  try {
    const appointment = await Appointment.findById(appointmentId)
      .populate('clientId', 'name email')
      .populate('lawyerId', 'name email consultationFee');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.clientId?._id?.toString() !== req.user._id.toString() && appointment.clientId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized: You are not the client for this consultation.' });
    }

    const wasAlreadyPaid = appointment.paymentStatus === 'paid';
    const fee = appointment.lawyerId?.consultationFee || 1000;
    const mockPaymentId = `pay_mock_${crypto.randomBytes(8).toString('hex')}`;
    appointment.paymentStatus = 'paid';
    appointment.paymentId = mockPaymentId;
    await appointment.save();

    if (!wasAlreadyPaid && appointment.lawyerId) {
      await User.findByIdAndUpdate(appointment.lawyerId._id || appointment.lawyerId, {
        $inc: { earnings: fee }
      });
    }

    if (appointment.clientId?.email) {
      emailService.sendPaymentConfirmation(
        appointment.clientId.email,
        appointment.clientId.name,
        appointment.lawyerId?.name || 'Advocate',
        fee,
        mockPaymentId
      ).catch(err => {
        console.error('Error sending payment confirmation email:', err.message);
      });
    }

    res.json({
      message: 'Sandbox payment successfully simulated and captured!',
      appointment
    });
  } catch (error) {
    console.error('Mock payment error:', error.message);
    res.status(500).json({ message: 'Server error processing sandbox payment' });
  }
});

/**
 * @route   POST /api/payments/:id/refund
 * @route   POST /api/payments/refund
 * @desc    Refund a paid appointment (Admin or automatic system trigger)
 * @access  Private (Admin only)
 */
const handleRefund = async (req, res) => {
  const targetId = req.params.id || req.body.appointmentId;
  if (!targetId) {
    return res.status(400).json({ message: 'Appointment ID is required.' });
  }
  try {
    const appointment = await Appointment.findById(targetId)
      .populate('clientId', 'name email')
      .populate('lawyerId', 'name email consultationFee');

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.paymentStatus !== 'paid') {
      return res.status(400).json({ message: 'Cannot refund: Appointment payment status is not paid.' });
    }

    const fee = appointment.lawyerId?.consultationFee || 1000;
    appointment.paymentStatus = 'refunded';
    appointment.status = 'cancelled';
    await appointment.save();

    if (appointment.lawyerId) {
      await User.findByIdAndUpdate(appointment.lawyerId._id || appointment.lawyerId, [
        { $set: { earnings: { $max: [0, { $subtract: ['$earnings', fee] }] } } }
      ]);
    }

    res.json({
      message: 'Payment refunded successfully.',
      appointment
    });
  } catch (error) {
    console.error('Refund error:', error.message);
    res.status(500).json({ message: 'Server error processing refund' });
  }
};

router.post('/refund', protect, authorize('admin'), handleRefund);
router.post('/:id/refund', protect, authorize('admin'), handleRefund);

module.exports = router;
