const express = require('express');
const router = express.Router();
const { supabase, mapAppointment, mapProfile, mapLegalOpinion, mapMessage } = require('../lib/supabase');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const aiService = require('../services/aiService');
const emailService = require('../services/emailService');
const pdfService = require('../services/pdfService');

// Helper to enrich appointment rows with client and lawyer profile details
async function enrichAppointments(appointments) {
  if (!appointments || appointments.length === 0) return [];

  const userIds = [...new Set(
    appointments.flatMap(a => [a.client_id, a.lawyer_id]).filter(Boolean)
  )];

  let profileMap = new Map();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', userIds);

    if (profiles) {
      profiles.forEach(p => profileMap.set(p.id, mapProfile(p)));
    }
  }

  return appointments.map(a => {
    const client = profileMap.get(a.client_id) || { _id: a.client_id, id: a.client_id };
    const lawyer = profileMap.get(a.lawyer_id) || { _id: a.lawyer_id, id: a.lawyer_id };
    return mapAppointment({
      ...a,
      client,
      lawyer
    });
  });
}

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
    const { data: lawyer, error: lawyerErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', lawyerId)
      .eq('role', 'lawyer')
      .eq('is_approved', true)
      .single();

    if (lawyerErr || !lawyer) {
      return res.status(404).json({ message: 'Approved lawyer not found.' });
    }

    // 2. Verify slot is available
    const { data: slot, error: slotErr } = await supabase
      .from('slots')
      .select('*')
      .eq('id', slotId)
      .eq('lawyer_id', lawyerId)
      .eq('status', 'available')
      .single();

    if (slotErr || !slot) {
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
    await supabase
      .from('slots')
      .update({ status: 'booked' })
      .eq('id', slotId);

    // 5. Create appointment
    const { data: appointment, error: apptErr } = await supabase
      .from('appointments')
      .insert({
        client_id: req.user._id,
        lawyer_id: lawyerId,
        slot_id: slotId,
        date: slot.date,
        start_time: slot.start_time,
        end_time: slot.end_time,
        status: 'pending',
        case_description: description,
        ai_practice_area_suggestion: `${aiSuggestion.specialty} - ${aiSuggestion.reasoning}`,
        payment_status: 'pending'
      })
      .select('*')
      .single();

    if (apptErr) {
      // Revert slot if appointment creation failed
      await supabase.from('slots').update({ status: 'available' }).eq('id', slotId);
      return res.status(500).json({ message: 'Error creating appointment: ' + apptErr.message });
    }

    const [enriched] = await enrichAppointments([appointment]);
    res.status(201).json(enriched);
  } catch (error) {
    console.error('Book appointment error:', error.message);
    res.status(500).json({ message: 'Server error creating appointment' });
  }
});

/**
 * @route   GET /api/appointments/my-bookings
 * @route   GET /api/appointments
 * @desc    Get user's appointments (Client or Lawyer or Admin)
 * @access  Private
 */
const fetchUserAppointments = async (req, res) => {
  try {
    let query = supabase.from('appointments').select('*');

    if (req.user.role === 'client') {
      query = query.eq('client_id', req.user._id).order('date', { ascending: true }).order('start_time', { ascending: true });
    } else if (req.user.role === 'lawyer') {
      query = query.eq('lawyer_id', req.user._id).order('date', { ascending: true }).order('start_time', { ascending: true });
    } else if (req.user.role === 'admin') {
      query = query.order('created_at', { ascending: false });
    }

    const { data: rawAppointments, error } = await query;

    if (error) {
      return res.status(500).json({ message: 'Error fetching appointments: ' + error.message });
    }

    const enriched = await enrichAppointments(rawAppointments || []);
    res.json(enriched);
  } catch (error) {
    console.error('Fetch appointments error:', error.message);
    res.status(500).json({ message: 'Server error fetching appointments' });
  }
};

router.get('/my-bookings', protect, fetchUserAppointments);
router.get('/', protect, fetchUserAppointments);

/**
 * @route   GET /api/appointments/admin/all
 * @desc    Get all platform appointments with details
 * @access  Private (Admin only)
 */
router.get('/admin/all', protect, authorize('admin'), async (req, res) => {
  try {
    const { data: rawAppointments, error } = await supabase
      .from('appointments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ message: 'Error fetching admin appointments: ' + error.message });
    }

    const enriched = await enrichAppointments(rawAppointments || []);
    res.json(enriched);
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
    const { data: rawAppt, error: apptErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (apptErr || !rawAppt) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const [appointment] = await enrichAppointments([rawAppt]);

    const isClient = (appointment.client_id === req.user._id) || (appointment.clientId?._id === req.user._id) || (appointment.client?._id === req.user._id);
    const isLawyer = (appointment.lawyer_id === req.user._id) || (appointment.lawyerId?._id === req.user._id) || (appointment.lawyer?._id === req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isClient && !isLawyer && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to view this appointment.' });
    }

    const { data: rawOpinion } = await supabase
      .from('legal_opinions')
      .select('*')
      .eq('appointment_id', appointment.id)
      .maybeSingle();

    res.json({
      appointment,
      legalOpinion: rawOpinion ? mapLegalOpinion(rawOpinion) : null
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
    const { data: appt, error: findErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (findErr || !appt) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (req.user.role === 'client') {
      if (appt.client_id !== req.user._id) {
        return res.status(403).json({ message: 'Not authorized.' });
      }
      if (status !== 'cancelled') {
        return res.status(403).json({ message: 'Clients can only cancel appointments.' });
      }
    } else if (req.user.role === 'lawyer') {
      if (appt.lawyer_id !== req.user._id) {
        return res.status(403).json({ message: 'Not authorized.' });
      }
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized.' });
    }

    const updates = { status };
    if (cancellationReason) {
      updates.cancellation_reason = cancellationReason;
    }

    // Release slot if rejected or cancelled
    if (['rejected', 'cancelled'].includes(status)) {
      await supabase
        .from('slots')
        .update({ status: 'available' })
        .eq('id', appt.slot_id);

      // Send cancellation emails
      const { data: client } = await supabase.from('profiles').select('*').eq('id', appt.client_id).single();
      const { data: lawyer } = await supabase.from('profiles').select('*').eq('id', appt.lawyer_id).single();
      if (client && lawyer) {
        let clientEmail = client.email;
        if (!clientEmail) {
          try {
            const { data: authUser } = await supabase.auth.admin.getUserById(client.id);
            clientEmail = authUser?.user?.email;
          } catch (_) {}
        }
        if (clientEmail) {
          emailService.sendCancellationNotification(
            clientEmail,
            client.name,
            lawyer.name,
            appt.date,
            appt.start_time,
            cancellationReason || 'Cancelled by practitioner/client',
            appt.payment_status === 'refunded'
          ).catch(err => console.error('Cancellation email error:', err.message));
        }
      }
    }

    const { data: updatedAppt, error: updateErr } = await supabase
      .from('appointments')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (updateErr) {
      return res.status(500).json({ message: 'Error updating status: ' + updateErr.message });
    }

    const [enriched] = await enrichAppointments([updatedAppt]);
    res.json(enriched);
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
    const { data: appt, error: findErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (findErr || !appt) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    if (appt.lawyer_id !== req.user._id) {
      return res.status(403).json({ message: 'Not authorized. You are not the lawyer for this appointment.' });
    }

    // Insert legalOpinion
    const { data: legalOpinion, error: opErr } = await supabase
      .from('legal_opinions')
      .insert({
        appointment_id: appt.id,
        client_id: appt.client_id,
        lawyer_id: req.user._id,
        legal_assessment: legalAssessment,
        recommendations,
        notes: notes || ''
      })
      .select('*')
      .single();

    if (opErr) {
      return res.status(500).json({ message: 'Error creating legal opinion: ' + opErr.message });
    }

    // Fetch chat history for AI summary
    const { data: rawMessages } = await supabase
      .from('messages')
      .select('*')
      .eq('appointment_id', appt.id)
      .order('created_at', { ascending: true });

    const chatHistory = (rawMessages || []).map(mapMessage);

    let summary = '';
    let followUp = '';
    try {
      console.log('🤖 Invoking AI to generate consultation summary and follow-up reminders...');
      summary = await aiService.generateConsultationSummary(chatHistory, legalOpinion);
      followUp = await aiService.generateFollowUpReminder(chatHistory, legalOpinion);
    } catch (e) {
      console.warn('AI summary generation warning:', e.message);
    }

    // Update appointment status to completed and save AI summaries
    await supabase
      .from('appointments')
      .update({
        status: 'completed',
        ai_summary: summary,
        follow_up_reminder: followUp
      })
      .eq('id', appt.id);

    // Credit lawyer earnings
    const { data: lawyerProfile } = await supabase
      .from('profiles')
      .select('earnings, consultation_fee')
      .eq('id', req.user._id)
      .single();

    if (lawyerProfile) {
      const currentEarnings = lawyerProfile.earnings || 0;
      const fee = lawyerProfile.consultation_fee || 1000;
      await supabase
        .from('profiles')
        .update({ earnings: currentEarnings + fee })
        .eq('id', req.user._id);
    }

    // Send notification email to client
    const { data: clientProfile } = await supabase.from('profiles').select('*').eq('id', appt.client_id).single();
    if (clientProfile) {
      let clientEmail = clientProfile.email;
      if (!clientEmail) {
        try {
          const { data: authUser } = await supabase.auth.admin.getUserById(clientProfile.id);
          clientEmail = authUser?.user?.email;
        } catch (_) {}
      }
      if (clientEmail) {
        emailService.sendLegalOpinionReadyNotification(clientEmail, clientProfile.name, req.user.name).catch(err => {
          console.error('Email notification error:', err.message);
        });
      }
    }

    res.status(201).json({
      message: 'Legal opinion submitted and appointment marked as completed.',
      legalOpinion: mapLegalOpinion(legalOpinion),
      aiSummary: summary,
      followUpReminder: followUp
    });
  } catch (error) {
    console.error('Submit legal opinion error:', error.message);
    res.status(500).json({ message: 'Server error processing legal opinion' });
  }
});

// Helper for verifying user from header or query param token for PDF downloads
async function resolveUserFromReq(req) {
  if (req.user) return req.user;
  const token = req.query.token || (req.headers.authorization && req.headers.authorization.split(' ')[1]);
  if (!token) return null;

  try {
    const { data: authData } = await supabase.auth.getUser(token);
    if (authData?.user) {
      const { data: profile } = await supabase.from('profiles').select('*').eq('id', authData.user.id).single();
      if (profile) return mapProfile(profile, authData.user.email);
    }
  } catch (_) {}

  return null;
}

/**
 * @route   GET /api/appointments/:id/legalOpinion/pdf
 * @desc    Download legal opinion as PDF
 * @access  Private (Client or Lawyer involved in appointment, or Admin)
 */
router.get('/:id/legalOpinion/pdf', async (req, res) => {
  try {
    const user = await resolveUserFromReq(req);
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { data: rawAppt, error: apptErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (apptErr || !rawAppt) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    const isClient = rawAppt.client_id === user._id;
    const isLawyer = rawAppt.lawyer_id === user._id;
    const isAdmin = user.role === 'admin';

    if (!isClient && !isLawyer && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to download this legal opinion.' });
    }

    const { data: rawOpinion } = await supabase
      .from('legal_opinions')
      .select('*')
      .eq('appointment_id', rawAppt.id)
      .maybeSingle();

    if (!rawOpinion) {
      return res.status(404).json({ message: 'Legal opinion not found.' });
    }

    const { data: clientRow } = await supabase.from('profiles').select('*').eq('id', rawAppt.client_id).single();
    const { data: lawyerRow } = await supabase.from('profiles').select('*').eq('id', rawAppt.lawyer_id).single();

    const client = mapProfile(clientRow);
    const lawyer = mapProfile(lawyerRow);
    const appointment = mapAppointment({ ...rawAppt, client, lawyer });
    const legalOpinion = mapLegalOpinion(rawOpinion);

    const pdfBuffer = await pdfService.generateLegalOpinionPDF(legalOpinion, appointment, lawyer, client);

    res.contentType('application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=legalOpinion_${rawAppt.id.slice(-6)}.pdf`);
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
    const user = await resolveUserFromReq(req);
    if (!user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { data: rawAppt, error: apptErr } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (apptErr || !rawAppt) {
      return res.status(404).json({ message: 'Appointment not found.' });
    }

    const isClient = rawAppt.client_id === user._id;
    const isLawyer = rawAppt.lawyer_id === user._id;
    const isAdmin = user.role === 'admin';

    if (!isClient && !isLawyer && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to download this invoice.' });
    }

    const { data: clientRow } = await supabase.from('profiles').select('*').eq('id', rawAppt.client_id).single();
    const { data: lawyerRow } = await supabase.from('profiles').select('*').eq('id', rawAppt.lawyer_id).single();

    const client = mapProfile(clientRow);
    const lawyer = mapProfile(lawyerRow);
    const appointment = mapAppointment({ ...rawAppt, client, lawyer });

    const pdfBuffer = await pdfService.generateInvoicePDF(appointment, lawyer, client);

    res.contentType('application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=invoice_${rawAppt.id.slice(-6)}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Invoice PDF Download Error:', error.message);
    res.status(500).json({ message: 'Server error generating invoice PDF' });
  }
});

module.exports = router;
