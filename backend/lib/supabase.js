const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || '';

function isValidKey(val) {
  return typeof val === 'string' && val.length > 20 && !val.includes('paste_your_') && !val.includes('your-') && !val.includes('placeholder');
}

const SUPABASE_KEY = [
  process.env.SUPABASE_SECRET_KEY,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  process.env.SUPABASE_PUBLISHABLE_KEY,
  process.env.SUPABASE_ANON_KEY
].find(isValidKey) || '';

let supabase = null;

if (!SUPABASE_URL || !SUPABASE_KEY || SUPABASE_URL.includes('your-project')) {
  console.warn('\n⚠️  [Supabase Warning]: SUPABASE_URL or SUPABASE_SECRET_KEY is missing or contains placeholder values in backend/.env.');
  console.warn('👉 Please update backend/.env with your real Supabase Project credentials.');
  console.warn('👉 Make sure you have executed backend/supabase_schema.sql in the Supabase SQL Editor.\n');

  // Dummy client to prevent immediate startup crash before user inputs keys
  supabase = createClient(
    SUPABASE_URL || 'https://placeholder-project.supabase.co',
    SUPABASE_KEY || 'placeholder-service-role-key-1234567890',
    {
      auth: { persistSession: false, autoRefreshToken: false }
    }
  );
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  console.log('⚡ Supabase Client initialized successfully.');
}

// Cached auth client singleton (created once per process)
let _authClient = null;

function getAuthClient() {
  if (_authClient) return _authClient;
  const pubKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || SUPABASE_KEY;
  _authClient = createClient(SUPABASE_URL, pubKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return _authClient;
}

/**
 * Resolve a user's email from their profile row.
 * Falls back to Supabase Auth admin API if the profile table doesn't store email.
 */
async function getEmailForUser(userId) {
  try {
    const { data: authUser } = await supabase.auth.admin.getUserById(userId);
    return authUser?.user?.email || null;
  } catch (_) {
    return null;
  }
}

// ── Helpers to format Supabase database rows into frontend-compatible models ───
// Ensures both camelCase and snake_case properties are present, and both `id` and `_id`.

function mapProfile(row, email = null) {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    _id: row.id,
    name: row.name || '',
    email: email || row.email || '',
    role: row.role || 'client',
    profilePic: row.profile_pic || row.profilePic || '',
    languages: Array.isArray(row.languages) ? row.languages : ['English'],
    practiceArea: row.practice_area || row.practiceArea || '',
    barNumber: row.bar_number || row.barNumber || '',
    experience: row.experience !== undefined ? Number(row.experience) : null,
    consultationFee: row.consultation_fee !== undefined ? Number(row.consultation_fee) : 1000,
    isApproved: row.is_approved !== undefined ? Boolean(row.is_approved) : false,
    rating: row.rating !== undefined ? Number(row.rating) : 5.0,
    earnings: row.earnings !== undefined ? Number(row.earnings) : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapSlot(row) {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    _id: row.id,
    lawyerId: row.lawyer_id || row.lawyerId,
    date: row.date,
    startTime: row.start_time || row.startTime,
    endTime: row.end_time || row.endTime,
    status: row.status || 'available',
    createdAt: row.created_at
  };
}

function mapAppointment(row) {
  if (!row) return null;

  // Handle client relation if joined
  let client = row.client || row.client_id;
  if (row.client && typeof row.client === 'object') {
    client = mapProfile(row.client);
  } else if (row.client_id) {
    client = { _id: row.client_id, id: row.client_id };
  }

  // Handle lawyer relation if joined
  let lawyer = row.lawyer || row.lawyer_id;
  if (row.lawyer && typeof row.lawyer === 'object') {
    lawyer = mapProfile(row.lawyer);
  } else if (row.lawyer_id) {
    lawyer = { _id: row.lawyer_id, id: row.lawyer_id };
  }

  return {
    ...row,
    id: row.id,
    _id: row.id,
    clientId: client,
    client: client,
    lawyerId: lawyer,
    lawyer: lawyer,
    slotId: row.slot_id || row.slotId,
    date: row.date,
    startTime: row.start_time || row.startTime,
    endTime: row.end_time || row.endTime,
    status: row.status,
    caseDescription: row.case_description || row.caseDescription || '',
    aiPracticeAreaSuggestion: row.ai_practice_area_suggestion || row.aiPracticeAreaSuggestion || '',
    paymentId: row.payment_id || row.paymentId || '',
    paymentStatus: row.payment_status || row.paymentStatus || 'pending',
    aiSummary: row.ai_summary || row.aiSummary || '',
    followUpReminder: row.follow_up_reminder || row.followUpReminder || '',
    cancellationReason: row.cancellation_reason || row.cancellationReason || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapMessage(row) {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    _id: row.id,
    appointmentId: row.appointment_id || row.appointmentId,
    senderId: row.sender_id || row.senderId,
    content: row.content || '',
    image: row.image || '',
    createdAt: row.created_at
  };
}

function mapLegalOpinion(row) {
  if (!row) return null;
  return {
    ...row,
    id: row.id,
    _id: row.id,
    appointmentId: row.appointment_id || row.appointmentId,
    clientId: row.client_id || row.clientId,
    lawyerId: row.lawyer_id || row.lawyerId,
    legalAssessment: row.legal_assessment || row.legalAssessment || '',
    recommendations: Array.isArray(row.recommendations) ? row.recommendations : [],
    notes: row.notes || '',
    date: row.created_at,
    createdAt: row.created_at
  };
}

function mapReport(row) {
  if (!row) return null;
  const analysis = (row.analysis && typeof row.analysis === 'object') ? row.analysis : {};
  const status = row.status || analysis.status || (analysis.summary && !analysis.error ? 'completed' : (analysis.error ? 'failed' : 'completed'));
  const error = row.error || analysis.error || null;
  const errorCode = row.error_code || analysis.errorCode || null;

  return {
    ...row,
    id: row.id,
    _id: row.id,
    clientId: row.client_id || row.clientId,
    fileName: row.file_name || row.fileName || '',
    fileUrl: row.file_url || row.fileUrl || '',
    extractedText: row.extracted_text || row.extractedText || '',
    status,
    error,
    errorCode,
    analysis: analysis,
    assignedLawyerId: analysis.assignedLawyerId || row.lawyer_id || null,
    assignedLawyerName: analysis.assignedLawyerName || 'Private (Only Me)',
    chatHistory: Array.isArray(row.chat_history) ? row.chat_history : (Array.isArray(row.chatHistory) ? row.chatHistory : []),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at
  };
}

module.exports = {
  supabase,
  getAuthClient,
  getEmailForUser,
  mapProfile,
  mapSlot,
  mapAppointment,
  mapMessage,
  mapLegalOpinion,
  mapReport
};
