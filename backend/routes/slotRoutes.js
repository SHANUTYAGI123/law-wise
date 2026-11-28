const express = require('express');
const router = express.Router();
const Slot = require('../models/Slot');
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
    const createdSlots = [];
    const errors = [];

    for (const slotData of slots) {
      const { date, startTime, endTime } = slotData;
      if (!date || !startTime || !endTime) {
        errors.push({ slot: slotData, error: 'Missing date, startTime, or endTime.' });
        continue;
      }

      try {
        const slot = await Slot.create({
          lawyerId: req.user._id,
          date,
          startTime,
          endTime,
          status: 'available'
        });
        createdSlots.push(slot);
      } catch (err) {
        errors.push({ slot: slotData, error: err.message });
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
    const query = { lawyerId: req.params.lawyerId };
    if (all !== 'true') {
      query.status = 'available';
    }

    const slots = await Slot.find(query).sort({ date: 1, startTime: 1 });
    res.json(slots);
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
router.get('/:lawyerId', getSlotsHandler);

/**
 * @route   DELETE /api/slots/:id
 * @desc    Delete an unbooked slot (Lawyer only)
 * @access  Private (Lawyer only)
 */
router.delete('/:id', protect, authorize('lawyer'), async (req, res) => {
  try {
    const slot = await Slot.findOne({
      _id: req.params.id,
      lawyerId: req.user._id,
      status: 'available'
    });

    if (!slot) {
      return res.status(404).json({ message: 'Available slot not found or not owned by you' });
    }

    await slot.deleteOne();
    res.json({ message: 'Slot deleted successfully' });
  } catch (error) {
    console.error('Delete slot error:', error.message);
    res.status(500).json({ message: 'Server error deleting slot' });
  }
});

module.exports = router;
