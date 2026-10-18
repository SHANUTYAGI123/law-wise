/**
 * Centralized Curated Error Handler for LawWise Backend
 * Prevents raw syntax errors (e.g. Supabase cold-start JSON parse failures)
 * from leaking to clients, replacing them with curated, actionable messages.
 */

function curateAuthError(error) {
  if (!error) {
    return {
      status: 500,
      message: 'An unexpected authentication error occurred. Please try again.',
      code: 'AUTH_UNKNOWN'
    };
  }

  const raw = typeof error === 'string' ? error : (error.message || String(error));
  const lower = raw.toLowerCase();

  // 1. Supabase paused / cold start / 502 / 503 / 521 / SyntaxError
  if (
    lower.includes('project pa') ||
    lower.includes('project paused') ||
    lower.includes('unexpected token') ||
    lower.includes('is not valid json') ||
    lower.includes('bad gateway') ||
    lower.includes('web server is down') ||
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('521') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed')
  ) {
    return {
      status: 503,
      message: 'The database service is currently waking up from standby. Please wait 10–15 seconds and try again.',
      code: 'DATABASE_STANDBY'
    };
  }

  // 2. User already registered (handles "already registered", "already been registered", duplicate key)
  if (
    lower.includes('already registered') ||
    lower.includes('already been registered') ||
    lower.includes('already exists') ||
    lower.includes('user with this email') ||
    lower.includes('duplicate key') ||
    lower.includes('23505')
  ) {
    return {
      status: 400,
      message: 'An account with this email address already exists. Please sign in instead.',
      code: 'USER_ALREADY_EXISTS'
    };
  }

  // 3. Invalid credentials
  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_grant') ||
    lower.includes('invalid password') ||
    lower.includes('invalid email')
  ) {
    return {
      status: 401,
      message: 'Invalid email or password. Please verify your credentials and try again.',
      code: 'INVALID_CREDENTIALS'
    };
  }

  // 4. Unconfirmed email
  if (lower.includes('email not confirmed')) {
    return {
      status: 403,
      message: 'Your email address has not been verified yet. Please check your inbox for the confirmation link.',
      code: 'EMAIL_NOT_CONFIRMED'
    };
  }

  // 5. Password length / complexity
  if (lower.includes('password should be') || lower.includes('weak_password') || lower.includes('password must')) {
    return {
      status: 400,
      message: 'Password must be at least 6 characters long.',
      code: 'WEAK_PASSWORD'
    };
  }

  // 6. Rate limits
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('over_email_send_rate_limit')) {
    return {
      status: 429,
      message: 'Too many attempts. For security reasons, please wait a few moments before trying again.',
      code: 'RATE_LIMITED'
    };
  }

  // 7. Missing table or schema cache warming
  if (lower.includes('schema cache') || lower.includes('pgrst205')) {
    return {
      status: 503,
      message: 'Database schema is initializing. Please try again in a few moments.',
      code: 'SCHEMA_INITIALIZING'
    };
  }

  // Fallback: Return clean message without raw internal code
  return {
    status: 400,
    message: raw.length > 120 ? 'Authentication failed. Please verify your details and try again.' : raw,
    code: 'AUTH_FAILED'
  };
}

module.exports = {
  curateAuthError
};
