const express = require('express');
const router = express.Router();
const { supabase, mapSlot } = require('../lib/supabase');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/role');

/**
 * @route   POST /api/slots
 * @desc    Batch create availability slots (Lawyers only)
 * @access  Private (Lawyer only)
 */
router.post('/', protect, authorize('lawyer'), async (req, res) => {
  const { slots } = req.body;

  if (!req.user.isApproved) {
    return res.status(403).json({ message: 'Your lawyer profile is pending admin approval. You cannot set slots yet.' });
  }

  if (!slots || !Array.isArray(slots) || slots.length === 0) {
    return res.status(400).json({ message: 'Please provide an array of slot objects.' });
  }

  try {
    // Build valid slot payloads, collecting validation errors immediately
    const slotsToInsert = [];
    const errors = [];

    for (const slotData of slots) {
      const { date, startTime, endTime } = slotData;
      if (!date || !startTime || !endTime) {
        errors.push({ slot: slotData, error: 'Missing date, startTime, or endTime.' });
      } else {
        slotsToInsert.push({
          lawyer_id: req.user._id,
          date,
          start_time: startTime,
          end_time: endTime,
          status: 'available'
        });
      }
    }

    let createdSlots = [];
    if (slotsToInsert.length > 0) {
      // Single batch insert — one DB round-trip instead of N
      const { data, error } = await supabase
        .from('slots')
        .insert(slotsToInsert)
        .select('*');

      if (error) {
        // If batch fails, report all as errors (duplicate key etc.)
        slotsToInsert.forEach(s => errors.push({ slot: s, error: error.message }));
      } else {
        createdSlots = (data || []).map(mapSlot);
      }
    }

    res.status(201).json({
      message: `Created ${createdSlots.length} slots. ${errors.length} slots failed to create.`,
      slots: createdSlots,
      errors
    });
  } catch (error) {
    console.error('Batch slot creation error:', error.message);
    res.status(500).json({ message: 'Server error during slot setup' });
  }
});

const getSlotsHandler = async (req, res) => {
  const { all } = req.query;

  try {
    let query = supabase
      .from('slots')
      .select('*')
      .eq('lawyer_id', req.params.lawyerId);

    if (all !== 'true') {
      query = query.eq('status', 'available');
    }

    const { data: slots, error } = await query
      .order('date', { ascending: true })
      .order('start_time', { ascending: true });

    if (error) {
      return res.status(500).json({ message: 'Error fetching slots: ' + error.message });
    }

    res.json((slots || []).map(mapSlot));
  } catch (error) {
    console.error('Fetch slots error:', error.message);
    res.status(500).json({ message: 'Server error fetching slots' });
  }
};

/**
 * @route   GET /api/slots/lawyer/:lawyerId
 * @desc    Get all available slots for a specific lawyer
 * @access  Public
 */
router.get('/lawyer/:lawyerId', getSlotsHandler);

/**
 * @route   DELETE /api/slots/:id
 * @desc    Delete a slot (Lawyer only - if not booked)
 * @access  Private (Lawyer only)
 */
router.delete('/:id', protect, authorize('lawyer'), async (req, res) => {
  try {
    const { data: slot, error: findErr } = await supabase
      .from('slots')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (findErr || !slot) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    if (slot.lawyer_id !== req.user._id) {
      return res.status(403).json({ message: 'You are not authorized to delete this slot.' });
    }

    if (slot.status === 'booked') {
      return res.status(400).json({ message: 'Cannot delete a booked slot.' });
    }

    const { error: delErr } = await supabase
      .from('slots')
      .delete()
      .eq('id', req.params.id);

    if (delErr) {
      return res.status(500).json({ message: 'Error deleting slot: ' + delErr.message });
    }

    res.json({ message: 'Slot deleted successfully' });
  } catch (error) {
    console.error('Delete slot error:', error.message);
    res.status(500).json({ message: 'Server error deleting slot' });
  }
});

module.exports = router;
