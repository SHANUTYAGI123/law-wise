const express = require('express');
const router = express.Router();
const Report = require('../models/Report');
const { protect } = require('../middleware/auth');
const { uploadFile } = require('../services/storageService');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

function getTimeoutMs() {
  return parseInt(process.env.AI_SERVICE_TIMEOUT_MS || '90000', 10);
}

/**
 * Core analysis pipeline for MongoDB:
 * Executes FastAPI /analyze request with configurable timeout, validates genuine AI output,
 * eliminates false AI success, and updates the Report document in MongoDB.
 */
async function runReportAnalysis(reportId, pdfBuffer, fileName, baseAnalysisMeta = {}) {
  let outcome = {
    status: 'failed',
    extracted_text: '',
    analysis: null,
    error: null,
    errorCode: null
  };

  try {
    const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
    const formData = new FormData();
    formData.append('file', blob, fileName);

    const timeoutMs = getTimeoutMs();
    console.log(`[AI Analysis] Calling FastAPI at ${AI_SERVICE_URL}/analyze with timeout ${timeoutMs}ms for report ${reportId}...`);

    let aiRes;
    try {
      aiRes = await fetch(`${AI_SERVICE_URL}/analyze`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (fetchErr) {
      if (fetchErr.name === 'TimeoutError' || fetchErr.name === 'AbortError') {
        outcome.status = 'failed';
        outcome.errorCode = 'AI_TIMEOUT';
        outcome.error = `AI analysis timed out after ${Math.round(timeoutMs / 1000)} seconds. The document may be complex or the AI service is experiencing high load.`;
      } else {
        outcome.status = 'failed';
        outcome.errorCode = 'AI_SERVICE_ERROR';
        outcome.error = `AI service is unreachable (${fetchErr.message}).`;
      }
      console.warn(`[AI Analysis] Connection failed for report ${reportId}: ${outcome.error}`);
    }

    if (aiRes) {
      if (aiRes.ok) {
        let aiData;
        try {
          aiData = await aiRes.json();
        } catch (jsonErr) {
          outcome.status = 'failed';
          outcome.errorCode = 'MALFORMED_OUTPUT';
          outcome.error = 'AI service returned non-JSON response.';
        }

        if (aiData) {
          const rawAnalysis = aiData.analysis || (aiData.summary ? aiData : null);
          const rawText = aiData.text || aiData.extracted_text || '';

          // Validate required analysis structure
          if (rawAnalysis && typeof rawAnalysis === 'object' && rawAnalysis.summary) {
            outcome.status = 'completed';
            outcome.extracted_text = rawText;
            outcome.analysis = rawAnalysis;
          } else {
            outcome.status = 'failed';
            outcome.errorCode = 'MALFORMED_OUTPUT';
            outcome.error = 'AI service response is missing required analysis fields (e.g. summary).';
          }
        }
      } else {
        let errDetail = '';
        try {
          const errJson = await aiRes.json();
          errDetail = errJson.detail || errJson.message || '';
        } catch (_) {
          errDetail = await aiRes.text().catch(() => '');
        }

        outcome.status = 'failed';
        if (aiRes.status === 504) {
          outcome.errorCode = 'AI_TIMEOUT';
          outcome.error = errDetail || 'Upstream AI model timed out.';
        } else if (aiRes.status === 400) {
          outcome.errorCode = 'EXTRACTION_FAILED';
          outcome.error = errDetail || 'PDF extraction failed. Document may be empty, image-only, or corrupted.';
        } else {
          outcome.errorCode = 'AI_SERVICE_ERROR';
          outcome.error = errDetail || `AI analysis service failed with HTTP ${aiRes.status}.`;
        }
        console.warn(`[AI Analysis] Service returned error ${aiRes.status} for report ${reportId}: ${outcome.error}`);
      }
    }
  } catch (err) {
    outcome.status = 'failed';
    outcome.errorCode = 'PROCESSING_ERROR';
    outcome.error = err.message || 'Unexpected error while running AI analysis.';
  }

  // Update MongoDB record
  try {
    const report = await Report.findById(reportId);
    if (report) {
      report.status = outcome.status;
      report.error = outcome.error;
      report.errorCode = outcome.errorCode;
      report.extractedText = outcome.extracted_text || '';
      report.analysis = {
        ...(outcome.analysis || {}),
        status: outcome.status,
        error: outcome.error,
        errorCode: outcome.errorCode,
        assignedLawyerId: baseAnalysisMeta.assignedLawyerId || null,
        assignedLawyerName: baseAnalysisMeta.assignedLawyerName || 'Private (Only Me)',
        processedAt: new Date().toISOString()
      };
      await report.save();
      console.log(`[AI Analysis] Completed processing for report ${reportId}. Status: ${outcome.status}`);
      return report;
    }
  } catch (dbErr) {
    console.error(`[AI Analysis] Error saving report ${reportId} in MongoDB:`, dbErr.message);
  }

  return { id: reportId, _id: reportId, ...outcome };
}

/**
 * @route   POST /api/reports/upload
 * @desc    Upload a client legal document (base64 PDF), create initial processing record,
 *          and trigger AI document analysis asynchronously (or synchronously if requested).
 * @access  Private (Client only)
 */
router.post('/upload', protect, async (req, res) => {
  try {
    if (req.user.role !== 'client') {
      return res.status(403).json({ message: 'Access denied. Only clients can upload legal documents.' });
    }

    const { fileBase64, fileName, assignedLawyerId, assignedLawyerName } = req.body;
    if (!fileBase64 || !fileName) {
      return res.status(400).json({ message: 'PDF file data (base64) and file name are required.' });
    }

    // Normalize: ensure we have the data URI header for storage, and raw base64 for buffer
    const base64Data = fileBase64.startsWith('data:application/pdf;base64,')
      ? fileBase64.slice('data:application/pdf;base64,'.length)
      : fileBase64;
    const base64WithHeader = `data:application/pdf;base64,${base64Data}`;

    // 1. Upload file
    let fileUrl = '';
    try {
      fileUrl = await uploadFile(base64WithHeader, 'reports', fileName);
      console.log(`PDF hosted: ${fileUrl}`);
    } catch (err) {
      console.warn('Storage upload notice, proceeding without hosted PDF file url:', err.message);
    }

    // 2. Prepare PDF buffer
    const pdfBuffer = Buffer.from(base64Data, 'base64');

    // 3. Create initial report record with status 'processing'
    let report;
    try {
      report = await Report.create({
        clientId: req.user._id,
        fileName,
        fileUrl,
        status: 'processing',
        extractedText: '',
        assignedLawyerId: assignedLawyerId || null,
        assignedLawyerName: assignedLawyerName || 'Private (Only Me)',
        analysis: {
          status: 'processing',
          assignedLawyerId: assignedLawyerId || null,
          assignedLawyerName: assignedLawyerName || 'Private (Only Me)'
        },
        chatHistory: []
      });
    } catch (dbErr) {
      console.error('Error inserting initial report in database:', dbErr.message);
      return res.status(500).json({ message: 'Error saving report in database', error: dbErr.message });
    }

    console.log(`Successfully created report record ${report._id} (status: processing) for client ${req.user._id}`);

    const baseAnalysisMeta = { assignedLawyerId, assignedLawyerName };
    const isSync = req.query.sync === 'true' || req.body.sync === true;

    if (isSync) {
      // Synchronous flow: await analysis and respond with outcome
      const finalReport = await runReportAnalysis(report._id, pdfBuffer, fileName, baseAnalysisMeta);
      if (finalReport.status === 'completed') {
        return res.status(201).json(finalReport);
      } else {
        const httpStatus = finalReport.errorCode === 'AI_TIMEOUT' ? 504 : (finalReport.errorCode === 'EXTRACTION_FAILED' ? 400 : 502);
        return res.status(httpStatus).json({
          message: finalReport.error || 'AI analysis failed',
          report: finalReport
        });
      }
    }

    // Asynchronous background flow: start processing and respond immediately with 202 Accepted
    runReportAnalysis(report._id, pdfBuffer, fileName, baseAnalysisMeta).catch(err => {
      console.error(`Background analysis execution failed for report ${report._id}:`, err);
    });

    res.status(202).json(report);
  } catch (error) {
    console.error('Report upload/analyze endpoint error:', error);
    res.status(500).json({ message: 'Server error processing and analyzing legal document.' });
  }
});

/**
 * @route   GET /api/reports/:id
 * @desc    Retrieve a single legal document report by ID (with status and analysis details).
 * @access  Private (Owner Client, Assigned Lawyer, or Admin)
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    // Authorization check
    if (req.user.role === 'client' && report.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: You can only view your own reports.' });
    }

    if (req.user.role === 'lawyer') {
      const assignedId = report.assignedLawyerId || report.analysis?.assignedLawyerId;
      if (assignedId !== req.user._id.toString() && assignedId !== 'all') {
        return res.status(403).json({ message: 'Confidential document: You do not have permission to view this report.' });
      }
    }

    res.json(report);
  } catch (error) {
    console.error('Error fetching report by ID:', error.message);
    res.status(500).json({ message: 'Server error fetching report.' });
  }
});

/**
 * @route   POST /api/reports/:id/retry
 * @desc    Retry AI analysis on a failed report.
 * @access  Private (Client owner only)
 */
router.post('/:id/retry', protect, async (req, res) => {
  try {
    if (req.user.role !== 'client') {
      return res.status(403).json({ message: 'Access denied. Only clients can retry report analysis.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (report.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. You can only retry your own reports.' });
    }

    // Obtain the PDF buffer: from request body if re-uploaded, or from stored fileUrl
    let pdfBuffer = null;
    if (req.body.fileBase64) {
      const base64Data = req.body.fileBase64.startsWith('data:application/pdf;base64,')
        ? req.body.fileBase64.slice('data:application/pdf;base64,'.length)
        : req.body.fileBase64;
      pdfBuffer = Buffer.from(base64Data, 'base64');
    } else if (report.fileUrl) {
      try {
        const fileRes = await fetch(report.fileUrl);
        if (fileRes.ok) {
          const arrayBuf = await fileRes.arrayBuffer();
          pdfBuffer = Buffer.from(arrayBuf);
        }
      } catch (fetchErr) {
        console.warn(`Failed to fetch PDF from ${report.fileUrl}:`, fetchErr.message);
      }
    }

    if (!pdfBuffer) {
      return res.status(400).json({
        message: 'Unable to retrieve PDF data for retry. Please upload the PDF document again.'
      });
    }

    // Update status to processing
    report.status = 'processing';
    report.error = null;
    report.errorCode = null;
    if (report.analysis) {
      report.analysis.status = 'processing';
      report.analysis.error = null;
      report.analysis.errorCode = null;
    }
    await report.save();

    const baseAnalysisMeta = {
      assignedLawyerId: report.assignedLawyerId,
      assignedLawyerName: report.assignedLawyerName
    };

    const isSync = req.query.sync === 'true' || req.body.sync === true;

    if (isSync) {
      const finalReport = await runReportAnalysis(report._id, pdfBuffer, report.fileName, baseAnalysisMeta);
      if (finalReport.status === 'completed') {
        return res.json(finalReport);
      } else {
        const httpStatus = finalReport.errorCode === 'AI_TIMEOUT' ? 504 : (finalReport.errorCode === 'EXTRACTION_FAILED' ? 400 : 502);
        return res.status(httpStatus).json({ message: finalReport.error || 'Retry failed', report: finalReport });
      }
    }

    runReportAnalysis(report._id, pdfBuffer, report.fileName, baseAnalysisMeta).catch(err => {
      console.error(`Retry background analysis error for report ${report._id}:`, err);
    });

    res.status(202).json(report);
  } catch (error) {
    console.error('Report retry error:', error);
    res.status(500).json({ message: 'Server error retrying report analysis.' });
  }
});

/**
 * @route   GET /api/reports
 * @desc    Retrieve all reports for the logged-in client, or lawyer-requested client reports.
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
  try {
    // If the requesting user is a lawyer, enforce strict confidentiality:
    if (req.user.role === 'lawyer') {
      const { clientId } = req.query;
      if (!clientId) {
        return res.status(400).json({ message: 'Query parameter clientId is required for lawyers.' });
      }

      const reports = await Report.find({ clientId }).sort({ createdAt: -1 });

      // STRICT CONFIDENTIALITY FILTER:
      // A lawyer can ONLY see reports assigned specifically to them, or assigned to 'all'
      const authorizedReports = reports.filter(r => {
        const assignedId = r.assignedLawyerId || r.analysis?.assignedLawyerId;
        return assignedId === req.user._id.toString() || assignedId === 'all';
      });

      return res.json(authorizedReports);
    }

    // Clients see all of their own uploaded case documents
    const reports = await Report.find({ clientId: req.user._id }).sort({ createdAt: -1 });
    res.json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error.message);
    res.status(500).json({ message: 'Server error fetching reports.' });
  }
});

/**
 * @route   PUT /api/reports/:id/assign
 * @desc    Change which lawyer can access this case document (Client only)
 * @access  Private (Client only)
 */
router.put('/:id/assign', protect, async (req, res) => {
  if (req.user.role !== 'client') {
    return res.status(403).json({ message: 'Access denied. Only clients can reassign document permissions.' });
  }

  const { assignedLawyerId, assignedLawyerName } = req.body;

  try {
    const report = await Report.findOne({ _id: req.params.id, clientId: req.user._id });
    if (!report) {
      return res.status(404).json({ message: 'Document not found or access denied.' });
    }

    report.assignedLawyerId = assignedLawyerId || null;
    report.assignedLawyerName = assignedLawyerName || 'Private (Only Me)';
    if (report.analysis) {
      report.analysis.assignedLawyerId = report.assignedLawyerId;
      report.analysis.assignedLawyerName = report.assignedLawyerName;
      report.markModified('analysis');
    }

    await report.save();
    res.json(report);
  } catch (error) {
    console.error('Update report assignment error:', error.message);
    res.status(500).json({ message: 'Server error updating document assignment' });
  }
});

/**
 * @route   POST /api/reports/:id/chat
 * @desc    Ask a follow-up question regarding a specific legal document.
 * @access  Private
 */
router.post('/:id/chat', protect, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message query cannot be empty.' });
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    // Verify authorized user
    if (req.user.role === 'client' && report.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view or chat about this report.' });
    }
    if (req.user.role === 'lawyer') {
      const assignedId = report.assignedLawyerId || report.analysis?.assignedLawyerId;
      if (assignedId !== req.user._id.toString() && assignedId !== 'all') {
        return res.status(403).json({ message: 'Confidential document: You do not have permission to access this case document.' });
      }
    }
    if (req.user.role !== 'client' && req.user.role !== 'lawyer' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to access this document.' });
    }

    // Guard: ensure report analysis completed successfully before allowing chat
    if (report.status !== 'completed') {
      return res.status(400).json({
        message: report.status === 'processing'
          ? 'Document analysis is still in progress. Please wait for it to complete before asking questions.'
          : 'Cannot chat about this document because AI analysis failed or was incomplete.'
      });
    }

    // Forward chat query to FastAPI
    let answer = '';
    try {
      console.log(`Forwarding chat question to FastAPI at ${AI_SERVICE_URL}/chat...`);
      const aiRes = await fetch(`${AI_SERVICE_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_text: report.extractedText,
          question: message
        }),
        signal: AbortSignal.timeout(20000)
      });

      if (aiRes.ok) {
        const aiData = await aiRes.json();
        answer = aiData.answer || '';
      } else {
        console.warn(`FastAPI Chat returned status ${aiRes.status}`);
      }
    } catch (chatErr) {
      console.warn(`FastAPI chat unavailable (${chatErr.message}).`);
    }

    if (!answer) {
      return res.status(502).json({
        message: 'AI chat assistant is temporarily unavailable. Please try again shortly.'
      });
    }

    // Append both questions and answers to chatHistory
    const updatedHistory = [
      ...(report.chatHistory || []),
      { sender: 'client', message, createdAt: new Date() },
      { sender: 'ai', message: answer, createdAt: new Date() }
    ];

    report.chatHistory = updatedHistory;
    await report.save();

    res.json({
      answer,
      chatHistory: updatedHistory
    });
  } catch (error) {
    console.error('Error in report chat endpoint:', error);
    res.status(500).json({ message: 'Server error processing legal document chat.' });
  }
});

/**
 * @route   DELETE /api/reports/:id
 * @desc    Delete a specific legal document.
 * @access  Private (Client only)
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    // Verify ownership
    if (report.clientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied. You can only delete your own reports.' });
    }

    await report.deleteOne();
    res.json({ message: 'Legal document deleted successfully.' });
  } catch (error) {
    console.error('Error deleting report:', error.message);
    res.status(500).json({ message: 'Server error deleting report.' });
  }
});

module.exports = router;
