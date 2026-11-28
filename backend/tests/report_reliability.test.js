const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test_jwt_secret_lawwise_2026';
process.env.NODE_ENV = 'test';

// Dummy valid minimal PDF with %PDF- magic bytes
const VALID_PDF_BASE64 = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF').toString('base64');

describe('LawWise Report Flow Reliability & False-Success Elimination', () => {
  let mockAiServer;
  let mockAiPort;
  let aiHandler = null;

  // MongoDB Mongoose in-memory store & mock models
  let reportsStore = new Map();
  let failNextInsert = false;

  class MockReportDoc {
    constructor(data) {
      Object.assign(this, data);
      if (!this._id && !this.id) {
        this._id = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      }
      this.id = this._id ? String(this._id) : String(this.id);
      this._id = this.id;
      this.clientId = this.clientId ? String(this.clientId) : '';
      this.chatHistory = Array.isArray(this.chatHistory) ? [...this.chatHistory] : [];
      this.createdAt = this.createdAt || new Date();
      this.updatedAt = this.updatedAt || new Date();
    }

    markModified(field) {
      // Mock markModified
    }

    async save() {
      this.updatedAt = new Date();
      reportsStore.set(this.id, this);
      return this;
    }

    toJSON() {
      return {
        ...this,
        id: this.id,
        _id: this._id
      };
    }
  }

  const Report = require('../models/Report');
  const User = require('../models/User');

  // Override Mongoose methods for testing
  Report.create = async function (data) {
    if (failNextInsert) {
      throw new Error('Database connection / constraint violation');
    }
    const doc = new MockReportDoc(data);
    reportsStore.set(doc.id, doc);
    return doc;
  };

  Report.findById = async function (id) {
    const item = reportsStore.get(String(id));
    return item || null;
  };

  Report.findOne = async function (query) {
    for (const item of reportsStore.values()) {
      let match = true;
      for (const [k, v] of Object.entries(query)) {
        const itemVal = (k === '_id' || k === 'id') ? String(item.id) : String(item[k]);
        if (itemVal !== String(v)) {
          match = false;
          break;
        }
      }
      if (match) return item;
    }
    return null;
  };

  Report.find = function (query = {}) {
    const matched = Array.from(reportsStore.values()).filter(item => {
      for (const [k, v] of Object.entries(query)) {
        const itemVal = (k === '_id' || k === 'id') ? String(item.id) : String(item[k]);
        if (itemVal !== String(v)) return false;
      }
      return true;
    });

    return {
      sort: () => matched,
      then: (resolve) => resolve(matched)
    };
  };

  let currentAuthUser = {
    _id: 'client-user-1',
    id: 'client-user-1',
    email: 'client@example.com',
    role: 'client',
    name: 'Test Client'
  };

  User.findById = function (id) {
    return {
      select: async (fields) => {
        if (!currentAuthUser) return null;
        if (String(currentAuthUser.id) === String(id) || String(currentAuthUser._id) === String(id)) {
          return {
            ...currentAuthUser,
            _id: currentAuthUser.id,
            id: currentAuthUser.id
          };
        }
        return null;
      }
    };
  };

  function createToken(user) {
    return jwt.sign(
      { id: user.id || user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
  }

  let app;
  let testServer;
  let testServerPort;

  before(async () => {
    // 1. Start mock AI HTTP server
    mockAiServer = http.createServer((req, res) => {
      if (aiHandler) {
        aiHandler(req, res);
      } else {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ detail: 'No AI handler configured' }));
      }
    });

    await new Promise((resolve) => {
      mockAiServer.listen(0, '127.0.0.1', () => {
        mockAiPort = mockAiServer.address().port;
        process.env.AI_SERVICE_URL = `http://127.0.0.1:${mockAiPort}`;
        resolve();
      });
    });

    // 2. Create test Express application mounting reportRoutes
    app = express();
    app.use(express.json({ limit: '15mb' }));

    const reportRoutes = require('../routes/reportRoutes');
    app.use('/api/reports', reportRoutes);

    await new Promise((resolve) => {
      testServer = app.listen(0, '127.0.0.1', () => {
        testServerPort = testServer.address().port;
        resolve();
      });
    });
  });

  after(async () => {
    if (testServer) testServer.close();
    if (mockAiServer) mockAiServer.close();
  });

  beforeEach(() => {
    reportsStore.clear();
    failNextInsert = false;
    currentAuthUser = {
      _id: 'client-user-1',
      id: 'client-user-1',
      email: 'client@example.com',
      role: 'client',
      name: 'Test Client'
    };
  });

  // ── Scenario 1: Gemini returns valid analysis within timeout ─────────────────
  test('Scenario 1: Valid analysis within timeout results in completed status with genuine analysis and no fallback', async () => {
    const validAiResponse = {
      text: 'Extracted text from contract clauses...',
      analysis: {
        summary: 'Contract review indicates valid terms with minimal liability risk.',
        document_type: 'Commercial Contract',
        severity: 'low',
        key_issues: [
          {
            finding: 'Arbitration Jurisdiction',
            value: 'New Delhi',
            legal_standard: 'Arbitration and Conciliation Act',
            explanation: 'Standard dispute resolution jurisdiction specified.'
          }
        ],
        potential_issues: [],
        recommended_practice_areas: ['Corporate Law'],
        next_steps: ['Proceed to execution.'],
        requires_urgent_attention: false,
        urgent_reason: null,
        client_friendly_explanation: 'Your contract looks sound and enforceable.',
        disclaimer: 'This is AI informational output only.'
      }
    };

    aiHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(validAiResponse));
    };

    const token = createToken(currentAuthUser);
    const res = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload?sync=true`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'commercial_contract.pdf',
        assignedLawyerId: 'lawyer-42',
        assignedLawyerName: 'Adv. Sharma'
      })
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.status, 'completed');
    assert.equal(data.analysis.summary, validAiResponse.analysis.summary);
    assert.equal(data.analysis.document_type, 'Commercial Contract');
    assert.equal(data.analysis.assignedLawyerId, 'lawyer-42');
    assert.equal(data.error, null);
    // Ensure NO fallback text was used
    assert.ok(!data.analysis.summary.includes('Document analysis completed for commercial_contract.pdf'));

    // Check database store
    const stored = reportsStore.get(data.id);
    assert.ok(stored);
    assert.equal(stored.status, 'completed');
  });

  // ── Scenario 2: Gemini takes > 20s but finishes within configured limit ──────
  test('Scenario 2: Analysis takes longer than old 20s timeout and completes successfully under extended timeout', async () => {
    process.env.AI_SERVICE_TIMEOUT_MS = '3000';

    aiHandler = (req, res) => {
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          text: 'Deep extracted legal text',
          analysis: {
            summary: 'Comprehensive legal audit successfully executed after complex clause parsing.',
            document_type: 'Complex Lease Deed',
            severity: 'medium',
            key_issues: [],
            potential_issues: ['Escalation rate exceeds standard ceiling'],
            recommended_practice_areas: ['Real Estate Law'],
            next_steps: ['Review escalation terms with counsel'],
            requires_urgent_attention: false,
            urgent_reason: null,
            client_friendly_explanation: 'The lease is generally complete with a notable rent escalation clause.',
            disclaimer: 'Advisory notice only.'
          }
        }));
      }, 150);
    };

    const token = createToken(currentAuthUser);
    const res = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload?sync=true`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'lease_agreement.pdf'
      })
    });

    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.status, 'completed');
    assert.equal(data.analysis.document_type, 'Complex Lease Deed');
    assert.ok(data.analysis.summary.includes('Comprehensive legal audit'));
  });

  // ── Scenario 3: AI service times out or returns 504 ─────────────────────────
  test('Scenario 3: AI service timeout is marked as failed (AI_TIMEOUT) and never returns fabricated fallback success', async () => {
    // Configure very short timeout to trigger TimeoutError
    process.env.AI_SERVICE_TIMEOUT_MS = '80';

    aiHandler = (req, res) => {
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ summary: 'Too late' }));
        }
      }, 250);
    };

    const token = createToken(currentAuthUser);
    const res = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload?sync=true`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'slow_document.pdf'
      })
    });

    // Timeout returns 504 Gateway Timeout in sync mode
    assert.equal(res.status, 504);
    const body = await res.json();
    assert.equal(body.report.status, 'failed');
    assert.equal(body.report.errorCode, 'AI_TIMEOUT');
    assert.ok(body.report.error.includes('timed out'));

    // Verify stored DB report is marked failed with error code, NOT fake success
    const stored = reportsStore.get(body.report.id);
    assert.ok(stored);
    assert.equal(stored.status, 'failed');
    assert.equal(stored.analysis.status, 'failed');
    assert.equal(stored.analysis.errorCode, 'AI_TIMEOUT');
    // Ensure no fake summary
    assert.equal(stored.analysis.summary, undefined);

    // Reset timeout
    process.env.AI_SERVICE_TIMEOUT_MS = '90000';
  });

  // ── Scenario 4: AI service returns malformed or incomplete analysis ───────────
  test('Scenario 4: AI returns malformed JSON or missing required fields; status marked failed with MALFORMED_OUTPUT', async () => {
    aiHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      // Incomplete analysis missing 'summary'
      res.end(JSON.stringify({
        text: 'Some extracted text',
        analysis: { document_type: 'Notice' } // missing summary
      }));
    };

    const token = createToken(currentAuthUser);
    const res = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload?sync=true`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'legal_notice.pdf'
      })
    });

    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.report.status, 'failed');
    assert.equal(body.report.errorCode, 'MALFORMED_OUTPUT');

    const stored = reportsStore.get(body.report.id);
    assert.equal(stored.status, 'failed');
    assert.equal(stored.analysis.status, 'failed');
  });

  // ── Scenario 5: PDF text extraction fails (empty / scanned) ───────────────────
  test('Scenario 5: PDF text extraction failure returns status failed with EXTRACTION_FAILED', async () => {
    aiHandler = (req, res) => {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        detail: 'Uploaded PDF contains no extractable text. Scanned images are not supported.'
      }));
    };

    const token = createToken(currentAuthUser);
    const res = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload?sync=true`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'scanned_image_only.pdf'
      })
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.report.status, 'failed');
    assert.equal(body.report.errorCode, 'EXTRACTION_FAILED');
    assert.ok(body.report.error.includes('no extractable text'));

    const stored = reportsStore.get(body.report.id);
    assert.equal(stored.status, 'failed');
    assert.equal(stored.analysis.errorCode, 'EXTRACTION_FAILED');
  });

  // ── Scenario 6: Database insert fails ────────────────────────────────────────
  test('Scenario 6: Database insert failure returns 500 without crashing or declaring false success', async () => {
    failNextInsert = true;

    const token = createToken(currentAuthUser);
    const res = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'test_db_fail.pdf'
      })
    });

    assert.equal(res.status, 500);
    const body = await res.json();
    assert.ok(body.message.includes('Error saving report in database'));
  });

  // ── Scenario 7: Unauthorized or non-client role blocked ──────────────────────
  test('Scenario 7: Unauthenticated request returns 401; non-client user returns 403', async () => {
    // 7a. No token
    const resNoAuth = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileBase64: VALID_PDF_BASE64, fileName: 'test.pdf' })
    });
    assert.equal(resNoAuth.status, 401);

    // 7b. Invalid token
    const resInvalid = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer invalid-token'
      },
      body: JSON.stringify({ fileBase64: VALID_PDF_BASE64, fileName: 'test.pdf' })
    });
    assert.equal(resInvalid.status, 401);

    // 7c. Lawyer role attempting to upload client document
    const lawyerUser = {
      _id: 'lawyer-1',
      id: 'lawyer-1',
      email: 'lawyer@lawwise.com',
      role: 'lawyer'
    };
    currentAuthUser = lawyerUser;
    const lawyerToken = createToken(lawyerUser);

    const resLawyer = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lawyerToken}`
      },
      body: JSON.stringify({ fileBase64: VALID_PDF_BASE64, fileName: 'lawyer_upload.pdf' })
    });
    assert.equal(resLawyer.status, 403);
    const lawyerBody = await resLawyer.json();
    assert.ok(lawyerBody.message.includes('Only clients can upload'));
  });

  // ── Scenario 8: Success condition verification & AI Chat guard ───────────────
  test('Scenario 8: Client can only chat with AI if report status is completed', async () => {
    const token = createToken(currentAuthUser);

    // Create a failed report in store
    const failedRep = new MockReportDoc({
      id: 'rep-failed-chat-test',
      _id: 'rep-failed-chat-test',
      clientId: 'client-user-1',
      fileName: 'broken.pdf',
      status: 'failed',
      extractedText: '',
      analysis: { status: 'failed', error: 'AI analysis timed out' },
      chatHistory: []
    });
    reportsStore.set(failedRep.id, failedRep);

    // Attempt to chat on failed report
    const resChatFailed = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/${failedRep.id}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message: 'What does this clause mean?' })
    });
    assert.equal(resChatFailed.status, 400);
    const chatFailBody = await resChatFailed.json();
    assert.ok(chatFailBody.message.includes('analysis failed or was incomplete'));

    // Create completed report in store
    const completedRep = new MockReportDoc({
      id: 'rep-completed-chat-test',
      _id: 'rep-completed-chat-test',
      clientId: 'client-user-1',
      fileName: 'complete.pdf',
      status: 'completed',
      extractedText: 'Section 10 of Contract: Payment is due in 30 days.',
      analysis: { status: 'completed', summary: 'Standard payment clause.' },
      chatHistory: []
    });
    reportsStore.set(completedRep.id, completedRep);

    aiHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ answer: 'Payment must be made within 30 calendar days.' }));
    };

    const resChatSuccess = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/${completedRep.id}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message: 'When is payment due?' })
    });
    assert.equal(resChatSuccess.status, 200);
    const chatSuccessBody = await resChatSuccess.json();
    assert.ok(chatSuccessBody.answer.includes('30 calendar days'));
  });

  // ── Scenario 9: Background processing lifecycle (processing -> poll -> completed/failed) & retry
  test('Scenario 9: Asynchronous background lifecycle: creates processing status (202), updates in background, supports retry', async () => {
    let aiResolve;
    const aiPromise = new Promise(resolve => { aiResolve = resolve; });

    aiHandler = async (req, res) => {
      await aiPromise; // Wait until test signals
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        text: 'Background extracted text',
        analysis: {
          summary: 'Async analysis complete and validated.',
          document_type: 'Partnership Agreement',
          severity: 'low',
          key_issues: []
        }
      }));
    };

    const token = createToken(currentAuthUser);

    // 1. Initial upload without sync parameter -> returns 202 Accepted immediately
    const resUpload = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64,
        fileName: 'partnership.pdf'
      })
    });

    assert.equal(resUpload.status, 202);
    const initReport = await resUpload.json();
    assert.equal(initReport.status, 'processing');
    assert.equal(initReport.fileName, 'partnership.pdf');

    // 2. Poll report while still processing
    const resPoll1 = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/${initReport.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(resPoll1.status, 200);
    const poll1Data = await resPoll1.json();
    assert.equal(poll1Data.status, 'processing');

    // 3. Complete the AI service processing
    aiResolve();
    // Allow tick for background async promise to write update to store
    await new Promise(r => setTimeout(r, 80));

    // 4. Poll again -> status has transitioned to completed
    const resPoll2 = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/${initReport.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(resPoll2.status, 200);
    const poll2Data = await resPoll2.json();
    assert.equal(poll2Data.status, 'completed');
    assert.equal(poll2Data.analysis.summary, 'Async analysis complete and validated.');

    // 5. Test Retry on a failed report
    const failedReportId = 'rep-failed-to-retry';
    const failedDoc = new MockReportDoc({
      id: failedReportId,
      _id: failedReportId,
      clientId: 'client-user-1',
      fileName: 'retry_test.pdf',
      fileUrl: '',
      status: 'failed',
      error: 'Previous run timed out',
      analysis: { status: 'failed', error: 'Previous run timed out' },
      chatHistory: []
    });
    reportsStore.set(failedReportId, failedDoc);

    aiHandler = (req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        text: 'Retried extracted text',
        analysis: {
          summary: 'Analysis succeeded on retry.',
          document_type: 'Contract',
          severity: 'low'
        }
      }));
    };

    const resRetry = await fetch(`http://127.0.0.1:${testServerPort}/api/reports/${failedReportId}/retry?sync=true`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        fileBase64: VALID_PDF_BASE64
      })
    });

    assert.equal(resRetry.status, 200);
    const retryData = await resRetry.json();
    assert.equal(retryData.status, 'completed');
    assert.equal(retryData.analysis.summary, 'Analysis succeeded on retry.');
  });
});
