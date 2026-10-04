const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const { supabase, mapAppointment, mapProfile } = require('../lib/supabase');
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
    const { data: appointment, error: apptErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', appointmentId)
      .single();

    if (apptErr || !appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.client_id !== req.user._id) {
      return res.status(403).json({ message: 'Not authorized. You are not the client for this appointment.' });
    }

    const { data: lawyer } = await supabase
      .from('profiles')
      .select('consultation_fee')
      .eq('id', appointment.lawyer_id)
      .single();

    const fee = lawyer?.consultation_fee || 1000;

    if (!razorpayInstance) {
      // Mock Sandbox Mode
      console.log('💳 Razorpay keys missing. Initializing Mock Sandbox Payment Order.');
      const mockOrderId = `order_mock_${crypto.randomBytes(8).toString('hex')}`;
      
      await supabase
        .from('appointments')
        .update({ payment_id: mockOrderId })
        .eq('id', appointment.id);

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
      amount: fee * 100, // paisa
      currency: 'INR',
      receipt: appointmentId.toString()
    };

    const order = await razorpayInstance.orders.create(options);

    await supabase
      .from('appointments')
      .update({ payment_id: order.id })
      .eq('id', appointment.id);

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
    const { data: appointment, error: apptErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', appointmentId)
      .single();

    if (apptErr || !appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const { data: lawyerRow } = await supabase.from('profiles').select('*').eq('id', appointment.lawyer_id).single();
    const { data: clientRow } = await supabase.from('profiles').select('*').eq('id', appointment.client_id).single();

    const lawyer = mapProfile(lawyerRow);
    const client = mapProfile(clientRow) || req.user;

    // Check if simulating mock success
    if (!razorpayInstance || simulateSuccess) {
      if (simulateSuccess) {
        await supabase
          .from('appointments')
          .update({
            payment_status: 'paid',
            status: 'accepted'
          })
          .eq('id', appointmentId);

        // Send confirmation emails (non-blocking)
        console.log(`📧 Booking confirmed in Mock Mode. Dispatching email alerts to ${client.email || req.user.email}`);
        
        let clientEmail = client.email || req.user.email;
        let lawyerEmail = lawyer?.email;
        if (!lawyerEmail && lawyer?.id) {
          try {
            const { data: authLawyer } = await supabase.auth.admin.getUserById(lawyer.id);
            lawyerEmail = authLawyer?.user?.email;
          } catch (_) {}
        }

        if (clientEmail) {
          emailService.sendClientBookingAndPaymentNotification(
            clientEmail, 
            client.name || req.user.name, 
            lawyer?.name || 'Advocate', 
            appointment.date, 
            appointment.start_time,
            lawyer?.consultationFee || 1000
          ).catch(err => console.error('Error sending client booking notification:', err.message));
        }

        if (lawyerEmail) {
          emailService.sendLawyerBookingAndPaymentNotification(
            lawyerEmail,
            lawyer?.name || 'Advocate',
            client.name || req.user.name,
            appointment.date,
            appointment.start_time,
            lawyer?.consultationFee || 1000
          ).catch(err => console.error('Error sending lawyer booking notification:', err.message));
        }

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
      await supabase
        .from('appointments')
        .update({
          payment_status: 'paid',
          status: 'accepted'
        })
        .eq('id', appointmentId);

      let clientEmail = client.email || req.user.email;
      let lawyerEmail = lawyer?.email;
      if (!lawyerEmail && lawyer?.id) {
        try {
          const { data: authLawyer } = await supabase.auth.admin.getUserById(lawyer.id);
          lawyerEmail = authLawyer?.user?.email;
        } catch (_) {}
      }

      if (clientEmail) {
        emailService.sendClientBookingAndPaymentNotification(
          clientEmail, 
          client.name || req.user.name, 
          lawyer?.name || 'Advocate', 
          appointment.date, 
          appointment.start_time,
          lawyer?.consultationFee || 1000
        ).catch(err => console.error('Error sending client booking notification:', err.message));
      }

      if (lawyerEmail) {
        emailService.sendLawyerBookingAndPaymentNotification(
          lawyerEmail, 
          lawyer?.name || 'Advocate', 
          client.name || req.user.name, 
          appointment.date, 
          appointment.start_time,
          lawyer?.consultationFee || 1000
        ).catch(err => console.error('Error sending lawyer booking notification:', err.message));
      }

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
    const { data: appointment, error: apptErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', appointmentId)
      .single();

    if (apptErr || !appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appointment.payment_status !== 'paid' && appointment.status !== 'cancelled') {
      return res.status(400).json({ message: 'Only paid and cancelled appointments can be refunded.' });
    }

    const { data: lawyerRow } = await supabase.from('profiles').select('*').eq('id', appointment.lawyer_id).single();
    const { data: clientRow } = await supabase.from('profiles').select('*').eq('id', appointment.client_id).single();

    const lawyer = mapProfile(lawyerRow);
    const client = mapProfile(clientRow);

    // Call Razorpay refund API if instance is active and not mock
    if (razorpayInstance && appointment.payment_id && !appointment.payment_id.startsWith('order_mock_')) {
      try {
        const payments = await razorpayInstance.orders.fetchPayments(appointment.payment_id);
        if (payments && payments.items && payments.items.length > 0) {
          const actualPaymentId = payments.items[0].id;
          await razorpayInstance.payments.refund(actualPaymentId, {
            amount: (lawyer ? lawyer.consultationFee : 1000) * 100,
            notes: { reason: 'Admin approved cancellation refund' }
          });
        }
      } catch (err) {
        console.error('Razorpay refund API call failed:', err.message);
        return res.status(500).json({ message: `Razorpay refund failed: ${err.message}` });
      }
    }

    // Update DB status
    const { data: updatedAppt } = await supabase
      .from('appointments')
      .update({
        payment_status: 'refunded',
        status: 'cancelled'
      })
      .eq('id', appointmentId)
      .select('*')
      .single();

    // Release slot back to available
    if (appointment.slot_id) {
      await supabase
        .from('slots')
        .update({ status: 'available' })
        .eq('id', appointment.slot_id);
    }

    // Notify client via email
    if (client && lawyer) {
      let clientEmail = client.email;
      if (!clientEmail) {
        try {
          const { data: authUser } = await supabase.auth.admin.getUserById(client.id);
          clientEmail = authUser?.user?.email;
        } catch (_) {}
      }
      if (clientEmail) {
        await emailService.sendCancellationNotification(
          clientEmail,
          client.name,
          lawyer.name,
          appointment.date,
          appointment.start_time,
          'Admin approved refund request',
          true
        ).catch(err => console.error('Refund email error:', err.message));
      }
    }

    res.json({ message: 'Refund processed successfully.', appointment: mapAppointment(updatedAppt) });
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
        await supabase
          .from('appointments')
          .update({
            payment_status: 'refunded',
            status: 'cancelled'
          })
          .eq('payment_id', orderId);
        
        console.log(`Appointment with paymentId ${orderId} successfully updated to REFUNDED via webhook.`);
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
