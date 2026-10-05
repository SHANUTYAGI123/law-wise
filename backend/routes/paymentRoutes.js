const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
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

    const lawyer = await User.findById(appointment.lawyerId);
    const fee = lawyer ? (lawyer.consultationFee || 500) : 500; // default 500 INR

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
      amount: fee * 100, // amount in paisa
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
 * @desc    Verify payment signature or handle simulation verification
 * @access  Private (Client only)
 */
router.post('/verify', protect, authorize('client'), async (req, res) => {
  const { 
    appointmentId, 
    razorpay_payment_id, 
    razorpay_order_id, 
    razorpay_signature,
    simulateSuccess 
  } = req.body;

  if (!appointmentId) {
    return res.status(400).json({ message: 'Appointment ID is required.' });
  }

  try {
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const lawyer = await User.findById(appointment.lawyerId);
    const client = await User.findById(appointment.clientId) || req.user;

    // Check if simulating mock success
    if (!razorpayInstance || simulateSuccess) {
      if (simulateSuccess) {
        appointment.paymentStatus = 'paid';
        appointment.status = 'accepted'; // Auto-accept on successful payment in mock mode
        await appointment.save();

        // Send confirmation emails (non-blocking)
        console.log(`📧 Booking confirmed in Mock Mode. Dispatching email alerts to ${client.email} and ${lawyer.email}`);
        emailService.sendClientBookingAndPaymentNotification(
          client.email, 
          client.name, 
          lawyer.name, 
          appointment.date, 
          appointment.startTime,
          lawyer.consultationFee || 500
        ).catch(err => console.error('Error sending client booking notification:', err.message));

        emailService.sendLawyerBookingAndPaymentNotification(
          lawyer.email,
          lawyer.name,
          client.name,
          appointment.date,
          appointment.startTime,
          lawyer.consultationFee || 500
        ).catch(err => console.error('Error sending lawyer booking notification:', err.message));

        return res.json({ success: true, message: 'Mock payment verified successfully.' });
      } else {
        return res.status(400).json({ message: 'Mock simulation signal missing.' });
      }
    }

    // Real Signature Verification
    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Missing Razorpay parameters for verification.' });
    }

    const body = razorpay_order_id + '|' + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest('hex');

    if (expectedSignature === razorpay_signature) {
      appointment.paymentStatus = 'paid';
      appointment.status = 'accepted'; // Auto-accept on successful payment
      await appointment.save();

      // Send confirmation emails (non-blocking)
      emailService.sendClientBookingAndPaymentNotification(
        client.email, 
        client.name, 
        lawyer.name, 
        appointment.date, 
        appointment.startTime,
        lawyer.consultationFee || 500
      ).catch(err => console.error('Error sending client booking notification:', err.message));

      emailService.sendLawyerBookingAndPaymentNotification(
        lawyer.email, 
        lawyer.name, 
        client.name, 
        appointment.date, 
        appointment.startTime,
        lawyer.consultationFee || 500
      ).catch(err => console.error('Error sending lawyer booking notification:', err.message));

      res.json({ success: true, message: 'Payment verified and appointment confirmed.' });
    } else {
      res.status(400).json({ success: false, message: 'Payment verification failed. Invalid signature.' });
    }
  } catch (error) {
    console.error('Payment verification error:', error.message);
    res.status(500).json({ message: 'Server error verifying payment' });
  }
});

/**
 * @route   POST /api/payments/refund
 * @desc    Initiate a refund for a cancelled appointment (Admin only)
 * @access  Private (Admin only)
 */
router.post('/refund', protect, authorize('admin'), async (req, res) => {
  const { appointmentId } = req.body;

  if (!appointmentId) {
    return res.status(400).json({ message: 'Appointment ID is required.' });
  }

  try {
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.paymentStatus !== 'paid' && appointment.status !== 'cancelled') {
      return res.status(400).json({ message: 'Only paid and cancelled appointments can be refunded.' });
    }

    const lawyer = await User.findById(appointment.lawyerId);
    const client = await User.findById(appointment.clientId);

    // Call Razorpay refund API if instance is active
    if (razorpayInstance && appointment.paymentId && !appointment.paymentId.startsWith('order_mock_')) {
      try {
        const payments = await razorpayInstance.orders.fetchPayments(appointment.paymentId);
        if (payments && payments.items && payments.items.length > 0) {
          const actualPaymentId = payments.items[0].id;
          await razorpayInstance.payments.refund(actualPaymentId, {
            amount: (lawyer ? lawyer.consultationFee : 500) * 100,
            notes: { reason: 'Admin approved cancellation refund' }
          });
        }
      } catch (err) {
        console.error('Razorpay refund API call failed:', err.message);
        return res.status(500).json({ message: `Razorpay refund failed: ${err.message}` });
      }
    }

    // Update DB status
    appointment.paymentStatus = 'refunded';
    appointment.status = 'cancelled';
    await appointment.save();

    // Release slot back to available
    await Slot.findByIdAndUpdate(appointment.slotId, { status: 'available' });

    // Notify user
    if (client && lawyer) {
      await emailService.sendCancellationNotification(
        client.email,
        client.name,
        lawyer.name,
        appointment.date,
        appointment.startTime,
        'Admin approved refund request',
        true // marked as refunded
      );
    }

    res.json({ message: 'Refund processed successfully.', appointment });
  } catch (error) {
    console.error('Refund processing error:', error.message);
    res.status(500).json({ message: 'Server error processing refund' });
  }
});

/**
 * @route   POST /api/payments/webhook
 * @desc    Listen to Razorpay Webhook events (e.g. refund.processed)
 * @access  Public
 */
router.post('/webhook', async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!secret) {
    console.log('⚠️ Razorpay Webhook secret is not configured in .env. Ignoring webhook verification.');
    return res.status(200).send('OK');
  }

  const signature = req.headers['x-razorpay-signature'];
  const shasum = crypto.createHmac('sha256', secret);
  shasum.update(JSON.stringify(req.body));
  const digest = shasum.digest('hex');

  if (digest === signature) {
    const event = req.body.event;
    console.log(`🔔 Razorpay Webhook Event Received: ${event}`);

    try {
      if (event === 'refund.processed') {
        const orderId = req.body.payload.payment.entity.order_id;
        const appointment = await Appointment.findOne({ paymentId: orderId });
        
        if (appointment) {
          appointment.paymentStatus = 'refunded';
          appointment.status = 'cancelled';
          await appointment.save();
          console.log(`Appointment ${appointment._id} successfully updated to REFUNDED via webhook.`);
        }
      }
    } catch (err) {
      console.error('Error handling webhook event:', err.message);
    }
    
    res.status(200).send('OK');
  } else {
    res.status(400).send('Invalid signature');
  }
});

module.exports = router;
