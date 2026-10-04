const express = require('express');
const router = express.Router();
const { supabase, mapProfile } = require('../lib/supabase');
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
    let query = supabase
      .from('profiles')
      .select('*')
      .eq('role', 'lawyer')
      .eq('is_approved', true);

    if (practiceArea) {
      query = query.ilike('practice_area', `%${practiceArea}%`);
    }

    if (language) {
      query = query.contains('languages', [language]);
    }

    if (rating) {
      query = query.gte('rating', Number(rating));
    }

    if (maxFee) {
      query = query.lte('consultation_fee', Number(maxFee));
    }

    const { data: lawyers, error } = await query.order('rating', { ascending: false });

    if (error) {
      console.error('Fetch lawyers error from Supabase:', error.message);
      return res.status(500).json({ message: 'Error fetching lawyers: ' + error.message });
    }

    const formatted = (lawyers || []).map(l => mapProfile(l));
    res.json(formatted);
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
    const { data: lawyers, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'lawyer')
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ message: 'Error fetching admin lawyer list: ' + error.message });
    }

    res.json((lawyers || []).map(l => mapProfile(l)));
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
    // Check if lawyer exists
    const { data: lawyer, error: findErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.params.id)
      .eq('role', 'lawyer')
      .single();

    if (findErr || !lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    const previouslyApproved = lawyer.is_approved;

    const { data: updatedList, error: updateErr } = await supabase
      .from('profiles')
      .update({ is_approved: Boolean(isApproved) })
      .eq('id', req.params.id)
      .select('*');

    if (updateErr || !updatedList || updatedList.length === 0) {
      return res.status(500).json({ message: 'Error updating lawyer approval: ' + (updateErr?.message || 'Lawyer not found') });
    }
    const updatedLawyer = updatedList[0];

    // Send email to lawyer if newly approved (non-blocking)
    if (isApproved && !previouslyApproved) {
      // Fetch email from auth admin if needed
      let lawyerEmail = lawyer.email;
      if (!lawyerEmail) {
        try {
          const { data: authUser } = await supabase.auth.admin.getUserById(lawyer.id);
          lawyerEmail = authUser?.user?.email;
        } catch (_) {}
      }

      if (lawyerEmail) {
        emailService.sendLawyerApprovedNotification(lawyerEmail, lawyer.name).catch(err => {
          console.error(`Error sending approval email to Adv. ${lawyer.name}:`, err.message);
        });
      }
    }

    res.json({
      message: `Lawyer ${updatedLawyer.name} has been ${isApproved ? 'approved' : 'unapproved'}.`,
      lawyer: {
        _id: updatedLawyer.id,
        id: updatedLawyer.id,
        name: updatedLawyer.name,
        isApproved: updatedLawyer.is_approved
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
    const { data: lawyer, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', req.params.id)
      .eq('role', 'lawyer')
      .single();

    if (error || !lawyer) {
      return res.status(404).json({ message: 'Lawyer not found' });
    }

    res.json(mapProfile(lawyer));
  } catch (error) {
    console.error('Fetch lawyer details error:', error.message);
    res.status(500).json({ message: 'Server error fetching lawyer details' });
  }
});

module.exports = router;
