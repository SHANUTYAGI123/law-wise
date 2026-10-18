/**
 * LawWise Frontend Curated Error Handler
 * Transforms raw JavaScript, HTTP, and Supabase database errors into
 * human-friendly, curated messages with actionable context.
 */

/**
 * Safely parse a fetch Response object.
 * Prevents "Unexpected token 'P', "Project pa"... is not valid JSON" SyntaxErrors
 * by inspecting headers and checking for plain text / HTML responses.
 */
export async function safeParseResponse(res) {
  if (!res) {
    return { ok: false, status: 0, data: { message: 'No response received from server.' } };
  }

  const contentType = res.headers ? (res.headers.get('content-type') || '') : '';
  let data = null;

  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  } else {
    // Non-JSON response (e.g. HTML or plain text from Cloudflare or paused Supabase)
    const rawText = await res.text().catch(() => '');
    const lowerText = rawText.toLowerCase();

    if (
      lowerText.includes('project pa') ||
      lowerText.includes('project paused') ||
      lowerText.includes('web server is down') ||
      lowerText.includes('521') ||
      lowerText.includes('502') ||
      lowerText.includes('bad gateway')
    ) {
      data = {
        message: 'The database service is currently waking up from standby. Please wait 10–15 seconds and try again.',
        code: 'DATABASE_STANDBY'
      };
    } else {
      data = {
        message: rawText.length > 0 && rawText.length < 150 ? rawText : 'Service temporarily unavailable. Please try again shortly.',
        code: 'SERVICE_UNAVAILABLE'
      };
    }
  }

  return {
    ok: res.ok,
    status: res.status,
    data: data || { message: res.ok ? 'Success' : `Request failed with status ${res.status}` }
  };
}

/**
 * Parse and curate any error into a structured presentation object.
 * @param {Error|string|object} rawError
 * @param {object} [context]
 * @returns {{ title: string, message: string, type: string, isDatabaseStandby: boolean, isUserExists: boolean, canRetry: boolean }}
 */
export function curateErrorMessage(rawError, context = {}) {
  let raw = '';
  if (typeof rawError === 'string') {
    raw = rawError;
  } else if (rawError && typeof rawError.message === 'string') {
    raw = rawError.message;
  } else if (rawError && typeof rawError.error === 'string') {
    raw = rawError.error;
  } else {
    raw = String(rawError || '');
  }

  const lower = raw.toLowerCase();

  // 1. Supabase paused / cold start / Bad Gateway / SyntaxError JSON parsing
  if (
    lower.includes('project pa') ||
    lower.includes('project paused') ||
    lower.includes('unexpected token') ||
    lower.includes('is not valid json') ||
    lower.includes('database_standby') ||
    lower.includes('bad gateway') ||
    lower.includes('web server is down') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('521')
  ) {
    return {
      title: 'Database Waking Up',
      message: 'The database service was in power-saving standby and is currently waking up. Please wait 10–15 seconds and try again.',
      type: 'service_standby',
      isDatabaseStandby: true,
      isUserExists: false,
      canRetry: true
    };
  }

  // 2. Network connectivity / server offline
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('connection failure') ||
    lower.includes('econnrefused') ||
    lower.includes('unable to connect')
  ) {
    return {
      title: 'Connection Notice',
      message: 'Unable to reach the LawWise server. Please ensure the backend service is running and verify your internet connection.',
      type: 'network',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: true
    };
  }

  // 3. User already exists / duplicate account
  if (
    lower.includes('already registered') ||
    lower.includes('already been registered') ||
    lower.includes('already exists') ||
    lower.includes('user_already_exists') ||
    lower.includes('duplicate key')
  ) {
    return {
      title: 'Account Already Exists',
      message: 'An account with this email address is already registered on LawWise.',
      type: 'user_exists',
      isDatabaseStandby: false,
      isUserExists: true,
      canRetry: false
    };
  }

  // 4. Invalid login credentials
  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid credentials') ||
    lower.includes('invalid email') ||
    lower.includes('invalid password') ||
    lower.includes('invalid email or password') ||
    lower.includes('invalid_grant') ||
    lower.includes('invalid_credentials') ||
    (lower.includes('invalid') && lower.includes('credential'))
  ) {
    return {
      title: 'Incorrect Credentials',
      message: 'The email or password you entered is incorrect. Please check your credentials and try again.',
      type: 'credentials',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: false
    };
  }

  // 5. Unconfirmed email address
  if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
    return {
      title: 'Email Verification Required',
      message: 'Your email address has not been verified yet. Please check your inbox for the verification link.',
      type: 'validation',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: false
    };
  }

  // 6. Weak password
  if (lower.includes('password should be') || lower.includes('weak_password') || lower.includes('at least 6 characters')) {
    return {
      title: 'Password Requirement',
      message: 'Password must be at least 6 characters long.',
      type: 'validation',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: false
    };
  }

  // 7. Rate limits
  if (lower.includes('too many') || lower.includes('rate limit') || lower.includes('rate_limited')) {
    return {
      title: 'Rate Limit Reached',
      message: 'Too many attempts in a short period. For security, please wait a few moments before trying again.',
      type: 'rate_limit',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: true
    };
  }

  // 8. Admin Security Passcode
  if (lower.includes('administrator security passcode') || lower.includes('admin registration')) {
    return {
      title: 'Administrative Access Denied',
      message: 'The Administrator Security Passcode is invalid. Only authorized personnel may register administrative accounts.',
      type: 'unauthorized',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: false
    };
  }

  // 9. Lawyer verification details missing
  if (lower.includes('lawyer verification details') || lower.includes('license number')) {
    return {
      title: 'Incomplete Lawyer Information',
      message: 'Please fill in all verification fields: Practice Area, Bar Council License Number, Experience, and Consultation Fee.',
      type: 'validation',
      isDatabaseStandby: false,
      isUserExists: false,
      canRetry: false
    };
  }

  // Fallback: Return clean message
  return {
    title: 'Action Notice',
    message: raw.length > 150 ? 'An issue occurred while processing your request. Please try again.' : raw,
    type: 'generic',
    isDatabaseStandby: false,
    isUserExists: false,
    canRetry: true
  };
}
