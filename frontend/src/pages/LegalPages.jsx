import React, { useEffect, useState } from 'react';

// ─── Shared Legal Page Layout ─────────────────────────────────────────────────
function LegalLayout({ icon, title, subtitle, lastUpdated, children }) {
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);

  return (
    <div className="legal-root">
      {/* Background orbs */}
      <div className="legal-orb legal-orb-1" />
      <div className="legal-orb legal-orb-2" />

      {/* Header hero */}
      <div className="legal-hero">
        <div className="legal-hero-icon">{icon}</div>
        <h1 className="legal-hero-title">{title}</h1>
        <p className="legal-hero-subtitle">{subtitle}</p>
        {lastUpdated && (
          <span className="legal-hero-date">Last updated: {lastUpdated}</span>
        )}
      </div>

      {/* Content card */}
      <div className="legal-card">
        {children}
      </div>

      {/* Back link */}
      <div className="legal-back">
        <a href="#/" className="legal-back-link">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back to Home
        </a>
        <span className="legal-back-sep">·</span>
        <a href="#/contact" className="legal-back-link">Contact Us</a>
      </div>
    </div>
  );
}

// ─── Section helper ───────────────────────────────────────────────────────────
function Section({ title, children }) {
  return (
    <div className="legal-section">
      <h2 className="legal-section-title">{title}</h2>
      <div className="legal-section-body">{children}</div>
    </div>
  );
}

// ─── Privacy Policy ───────────────────────────────────────────────────────────
export function PrivacyPolicy() {
  return (
    <LegalLayout
      icon="🔒"
      title="Privacy Policy"
      subtitle="How we collect, use, and protect your personal information"
      lastUpdated="October 2026"
    >
      <Section title="1. Information We Collect">
        <p>We collect the following categories of information when you use LawWise:</p>
        <ul>
          <li><strong>Account Information:</strong> Name, email address, password (hashed), and role (client or lawyer).</li>
          <li><strong>Lawyer Credentials:</strong> Bar Council registration number, practice area, years of experience, and consultation fee.</li>
          <li><strong>Consultation Data:</strong> Case descriptions, appointment records, chat messages, and legal opinions generated during consultations.</li>
          <li><strong>Legal Documents:</strong> PDF files uploaded by clients for AI-assisted analysis.</li>
          <li><strong>Payment Information:</strong> Transaction IDs and payment status. We do <strong>not</strong> store card numbers or banking credentials — all payments are processed by Razorpay.</li>
          <li><strong>Usage Data:</strong> IP address, browser type, and access timestamps for security monitoring.</li>
        </ul>
      </Section>

      <Section title="2. How We Use Your Information">
        <ul>
          <li>To provide and maintain the LawWise legal consultation platform.</li>
          <li>To match clients with qualified, verified legal practitioners.</li>
          <li>To send transactional emails (booking confirmations, payment receipts, legal opinion alerts).</li>
          <li>To process payments and issue refunds through our payment gateway.</li>
          <li>To generate AI-assisted legal document analysis and consultation summaries.</li>
          <li>To detect and prevent fraud, abuse, and unauthorized access.</li>
          <li>To comply with applicable legal obligations under Indian law.</li>
        </ul>
      </Section>

      <Section title="3. Document Confidentiality">
        <p>
          Legal documents uploaded to LawWise are subject to strict confidentiality controls. 
          A document uploaded by a client is <strong>only accessible to the lawyer explicitly assigned by the client</strong>. 
          No other lawyer, administrator, or third party can access your documents unless you explicitly grant permission. 
          Clients can reassign or revoke document access at any time from their dashboard.
        </p>
      </Section>

      <Section title="4. Data Sharing">
        <p>We do not sell, rent, or trade your personal information. We may share data with:</p>
        <ul>
          <li><strong>Supabase:</strong> Our backend database and authentication provider (GDPR-compliant).</li>
          <li><strong>Razorpay:</strong> Payment gateway for processing transactions.</li>
          <li><strong>Google Gemini AI:</strong> For legal document analysis and consultation summaries (document text is processed but not stored by Google).</li>
          <li><strong>Law enforcement:</strong> If required by a valid court order or legal obligation under Indian law.</li>
        </ul>
      </Section>

      <Section title="5. Data Retention">
        <p>
          We retain your account data for as long as your account is active. Appointment and consultation records 
          are retained for <strong>7 years</strong> in accordance with legal record-keeping standards. 
          You may request deletion of your account and associated data by contacting us — subject to any legal 
          retention requirements that may apply.
        </p>
      </Section>

      <Section title="6. Security">
        <p>
          We implement industry-standard security measures including TLS encryption in transit, 
          bcrypt password hashing, JWT-based authentication via Supabase Auth, rate limiting on all API endpoints, 
          and HTTP security headers (via Helmet.js). However, no system is 100% secure and we cannot 
          guarantee absolute security of your data.
        </p>
      </Section>

      <Section title="7. Your Rights">
        <p>You have the right to:</p>
        <ul>
          <li>Access a copy of the personal data we hold about you.</li>
          <li>Correct inaccurate or incomplete information.</li>
          <li>Request deletion of your account and data.</li>
          <li>Withdraw consent for non-essential data processing.</li>
        </ul>
        <p>To exercise these rights, contact us at <strong>privacy@lawwise.in</strong>.</p>
      </Section>

      <Section title="8. Contact">
        <p>
          For privacy-related inquiries, email us at <strong>privacy@lawwise.in</strong> or use our{' '}
          <a href="#/contact" className="legal-link">Contact Page</a>.
        </p>
      </Section>
    </LegalLayout>
  );
}

// ─── Terms & Conditions ───────────────────────────────────────────────────────
export function TermsAndConditions() {
  return (
    <LegalLayout
      icon="📜"
      title="Terms & Conditions"
      subtitle="Please read these terms carefully before using LawWise"
      lastUpdated="October 2026"
    >
      <div className="legal-disclaimer-banner">
        ⚖️ LawWise is a technology platform that connects clients with independent legal practitioners. 
        LawWise itself does not provide legal advice and is not a law firm.
      </div>

      <Section title="1. Acceptance of Terms">
        <p>
          By accessing or using LawWise ("the Platform"), you agree to be bound by these Terms and Conditions 
          and our Privacy Policy. If you do not agree, you must not use the Platform.
        </p>
      </Section>

      <Section title="2. Platform Description">
        <p>
          LawWise is an online legal consultation marketplace that enables clients to discover, 
          book, and consult with verified legal practitioners via video/chat consultations. 
          The Platform provides AI-assisted tools for document analysis and case routing — 
          these tools are informational only and do not constitute legal advice.
        </p>
      </Section>

      <Section title="3. User Accounts">
        <ul>
          <li>You must be at least 18 years of age to create an account.</li>
          <li>You are responsible for maintaining the confidentiality of your login credentials.</li>
          <li>You must provide accurate and truthful information during registration.</li>
          <li>Lawyers must hold a valid Bar Council of India registration. False credentials will result in immediate account suspension and may be reported to the Bar Council.</li>
          <li>Admin accounts require a valid administrator passcode issued by LawWise operations.</li>
        </ul>
      </Section>

      <Section title="4. Lawyer Verification">
        <p>
          All lawyer profiles on LawWise are subject to admin review before being approved. 
          LawWise makes reasonable efforts to verify credentials but does not guarantee the 
          accuracy of lawyer-submitted information. Clients should independently verify credentials 
          for high-stakes matters.
        </p>
      </Section>

      <Section title="5. Consultation & Payments">
        <ul>
          <li>Consultation fees are set by individual lawyers and displayed before booking.</li>
          <li>Payment is required to confirm a booking. All payments are processed by Razorpay and are subject to their terms.</li>
          <li>LawWise may charge a platform service fee on transactions (disclosed at checkout).</li>
          <li>Refund eligibility is governed by our <a href="#/refund-policy" className="legal-link">Refund Policy</a>.</li>
        </ul>
      </Section>

      <Section title="6. Prohibited Conduct">
        <p>Users must not:</p>
        <ul>
          <li>Use the Platform for any unlawful purpose.</li>
          <li>Impersonate another person or legal practitioner.</li>
          <li>Upload malicious files or attempt to compromise Platform security.</li>
          <li>Share confidential consultation content publicly without consent.</li>
          <li>Use AI tools to generate false or misleading legal documents.</li>
          <li>Abuse the rating or review system.</li>
        </ul>
      </Section>

      <Section title="7. Intellectual Property">
        <p>
          All Platform content, design, trademarks, and software are owned by LawWise and protected 
          under applicable intellectual property laws. You may not reproduce, distribute, or create 
          derivative works without express written permission.
        </p>
      </Section>

      <Section title="8. Limitation of Liability">
        <p>
          To the fullest extent permitted by law, LawWise shall not be liable for any indirect, 
          incidental, or consequential damages arising from your use of the Platform. LawWise's 
          total liability to you for any claim shall not exceed the amount you paid for the specific 
          consultation giving rise to the claim.
        </p>
      </Section>

      <Section title="9. Governing Law">
        <p>
          These Terms are governed by the laws of India. Any disputes shall be subject to the 
          exclusive jurisdiction of the courts of New Delhi, India.
        </p>
      </Section>

      <Section title="10. Changes to Terms">
        <p>
          We reserve the right to modify these Terms at any time. Continued use of the Platform 
          after changes constitutes acceptance of the revised Terms. We will notify registered users 
          of material changes via email.
        </p>
      </Section>
    </LegalLayout>
  );
}

// ─── Refund Policy ────────────────────────────────────────────────────────────
export function RefundPolicy() {
  return (
    <LegalLayout
      icon="💸"
      title="Refund Policy"
      subtitle="Our fair and transparent approach to cancellations and refunds"
      lastUpdated="October 2026"
    >
      <div className="legal-disclaimer-banner" style={{ borderColor: '#10b981', background: 'rgba(16,185,129,0.06)', color: '#065f46' }}>
        ✅ We are committed to fair refunds. Most refund requests are processed within 5–7 business days.
      </div>

      <Section title="1. Cancellation by Client">
        <table className="legal-table">
          <thead>
            <tr>
              <th>Cancellation Timing</th>
              <th>Refund Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>More than 24 hours before slot</td>
              <td className="legal-refund-full">100% Full Refund</td>
            </tr>
            <tr>
              <td>Between 6–24 hours before slot</td>
              <td className="legal-refund-partial">50% Partial Refund</td>
            </tr>
            <tr>
              <td>Less than 6 hours before slot</td>
              <td className="legal-refund-none">No Refund</td>
            </tr>
            <tr>
              <td>After consultation has started</td>
              <td className="legal-refund-none">No Refund</td>
            </tr>
          </tbody>
        </table>
      </Section>

      <Section title="2. Cancellation by Lawyer">
        <p>
          If a lawyer cancels a confirmed appointment, the client receives a <strong>100% full refund</strong>, 
          processed automatically to the original payment method. The slot is released back to the lawyer's 
          availability calendar.
        </p>
      </Section>

      <Section title="3. Technical Issues">
        <p>
          If a consultation cannot proceed due to a verified technical fault on the LawWise Platform 
          (not due to the user's own internet connection or device), a full refund or complimentary 
          rescheduling will be offered at the discretion of LawWise support.
        </p>
      </Section>

      <Section title="4. No-Show Policy">
        <ul>
          <li><strong>Client no-show:</strong> No refund will be issued if a client fails to join the consultation room within 15 minutes of the scheduled start time.</li>
          <li><strong>Lawyer no-show:</strong> If a lawyer fails to appear within 15 minutes, the client is entitled to a full refund or a free rescheduling.</li>
        </ul>
      </Section>

      <Section title="5. Refund Processing">
        <ul>
          <li>Refunds are processed via Razorpay to the original payment source.</li>
          <li>Refunds typically appear within <strong>5–7 business days</strong> depending on your bank.</li>
          <li>UPI refunds may process faster (1–3 business days).</li>
          <li>Refund requests must be raised within <strong>7 days</strong> of the appointment date.</li>
        </ul>
      </Section>

      <Section title="6. How to Request a Refund">
        <p>
          To request a refund, go to your Client Dashboard → Booking History → select the appointment → 
          click "Cancel & Refund". Alternatively, contact us at{' '}
          <strong>support@lawwise.in</strong> with your appointment ID and registered email.
        </p>
      </Section>

      <Section title="7. Disputes">
        <p>
          If you are dissatisfied with a consultation outcome and believe a refund is warranted beyond 
          the above policy, you may raise a formal dispute within 14 days by writing to{' '}
          <strong>disputes@lawwise.in</strong>. LawWise will review and respond within 5 business days.
        </p>
      </Section>
    </LegalLayout>
  );
}

// ─── Contact Page ─────────────────────────────────────────────────────────────
export function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    // Simulate submission delay
    await new Promise(r => setTimeout(r, 1200));
    setLoading(false);
    setSubmitted(true);
  };

  return (
    <div className="legal-root">
      <div className="legal-orb legal-orb-1" />
      <div className="legal-orb legal-orb-2" />

      <div className="legal-hero">
        <div className="legal-hero-icon">✉️</div>
        <h1 className="legal-hero-title">Contact Us</h1>
        <p className="legal-hero-subtitle">We're here to help. Reach out and we'll respond within 24 hours.</p>
      </div>

      <div className="contact-grid">
        {/* Contact Info Cards */}
        <div className="contact-info-col">
          {[
            { icon: '📧', label: 'General Support', value: 'support@lawwise.in', sub: 'Mon–Sat, 9am–6pm IST' },
            { icon: '⚖️', label: 'Legal Disputes', value: 'disputes@lawwise.in', sub: 'Response within 5 business days' },
            { icon: '🔒', label: 'Privacy Concerns', value: 'privacy@lawwise.in', sub: 'Data requests & DSAR' },
            { icon: '📍', label: 'Registered Office', value: 'New Delhi, India', sub: 'LawWise Technologies Pvt. Ltd.' },
          ].map(({ icon, label, value, sub }) => (
            <div key={label} className="contact-info-card">
              <div className="contact-info-icon">{icon}</div>
              <div>
                <div className="contact-info-label">{label}</div>
                <div className="contact-info-value">{value}</div>
                <div className="contact-info-sub">{sub}</div>
              </div>
            </div>
          ))}

          {/* Quick links */}
          <div className="contact-quick-links">
            <div className="contact-quick-title">Quick Links</div>
            {[
              { href: '#/privacy-policy', label: 'Privacy Policy' },
              { href: '#/terms', label: 'Terms & Conditions' },
              { href: '#/refund-policy', label: 'Refund Policy' },
              { href: '#/login', label: 'Sign In / Register' },
            ].map(({ href, label }) => (
              <a key={href} href={href} className="contact-quick-link">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
                {label}
              </a>
            ))}
          </div>
        </div>

        {/* Contact Form */}
        <div className="contact-form-card">
          {submitted ? (
            <div className="contact-success">
              <div className="contact-success-icon">✅</div>
              <h3>Message Sent!</h3>
              <p>Thank you for reaching out. Our team will get back to you at <strong>{form.email}</strong> within 24 hours.</p>
              <button className="nf-btn nf-btn-primary" onClick={() => { setSubmitted(false); setForm({ name: '', email: '', subject: '', message: '' }); }}>
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="contact-form">
              <h2 className="contact-form-title">Send a Message</h2>
              <div className="contact-form-row">
                <div className="contact-field">
                  <label className="contact-label">Your Name *</label>
                  <input
                    type="text" name="name" required
                    className="contact-input"
                    placeholder="Rahul Sharma"
                    value={form.name} onChange={handleChange}
                  />
                </div>
                <div className="contact-field">
                  <label className="contact-label">Email Address *</label>
                  <input
                    type="email" name="email" required
                    className="contact-input"
                    placeholder="rahul@example.com"
                    value={form.email} onChange={handleChange}
                  />
                </div>
              </div>
              <div className="contact-field">
                <label className="contact-label">Subject *</label>
                <select name="subject" required className="contact-input" value={form.subject} onChange={handleChange}>
                  <option value="">Select a subject…</option>
                  <option value="booking">Booking / Appointment Issue</option>
                  <option value="payment">Payment / Refund Request</option>
                  <option value="lawyer">Lawyer Complaint or Feedback</option>
                  <option value="account">Account / Login Problem</option>
                  <option value="privacy">Privacy / Data Request</option>
                  <option value="technical">Technical Issue</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="contact-field">
                <label className="contact-label">Message *</label>
                <textarea
                  name="message" required rows={5}
                  className="contact-input contact-textarea"
                  placeholder="Describe your issue or question in detail…"
                  value={form.message} onChange={handleChange}
                />
              </div>
              <button type="submit" className="nf-btn nf-btn-primary contact-submit" disabled={loading}>
                {loading ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="contact-spinner" />Sending…
                  </span>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                    Send Message
                  </>
                )}
              </button>
              <p className="contact-privacy-note">
                🔒 Your message is encrypted in transit. We'll never share your details with third parties.
              </p>
            </form>
          )}
        </div>
      </div>

      <div className="legal-back" style={{ marginTop: 0 }}>
        <a href="#/" className="legal-back-link">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back to Home
        </a>
      </div>
    </div>
  );
}

// ─── FAQ Data ─────────────────────────────────────────────────────────────────
const FAQ_CATEGORIES = [
  {
    category: '📋 General',
    items: [
      {
        q: 'What is LawWise?',
        a: 'LawWise is a digital legal consultation platform that connects clients with verified, Bar Council-registered lawyers across India. You can browse lawyers by practice area, book consultation slots, complete secure payments, and consult via our built-in chat interface — all in one place.'
      },
      {
        q: 'Is LawWise a law firm?',
        a: 'No. LawWise is a technology platform, not a law firm. We facilitate connections between clients and independent legal practitioners. The legal advice you receive comes from the individual lawyer you consult, not from LawWise.'
      },
      {
        q: 'Is LawWise available across all of India?',
        a: 'Yes. LawWise is an online platform accessible from anywhere in India. Lawyers on LawWise may specialize in the laws of specific states or operate nationally, depending on their practice area and registration.'
      },
      {
        q: 'What practice areas are available?',
        a: 'LawWise covers a wide range of practice areas including Corporate & Commercial Law, Criminal Defense, Family & Matrimonial Law, Real Estate & Property Law, Intellectual Property, Civil Litigation, Labor & Employment, Tax & Financial Law, and General Practice.'
      },
      {
        q: 'How is LawWise different from just searching for a lawyer online?',
        a: 'All lawyers on LawWise are verified by our admin team before approval. You can view their credentials, ratings, practice area, fees, and available slots — then book and pay in minutes. The entire consultation happens on-platform without exchanging personal contact details.'
      },
    ]
  },
  {
    category: '👤 For Clients',
    items: [
      {
        q: 'How do I book a consultation?',
        a: 'Create a free client account, browse approved lawyers by practice area or rating, select an available slot, and complete the payment. You\'ll receive a booking confirmation email and can access your consultation room from the Client Dashboard.'
      },
      {
        q: 'Can I upload legal documents before the consultation?',
        a: 'Yes. From your Client Dashboard, you can upload PDF documents (contracts, agreements, notices, etc.) and have them analyzed by our AI assistant before or during your consultation. You can also assign documents to your lawyer for review.'
      },
      {
        q: 'What is the AI Legal Analysis feature?',
        a: 'Our AI Legal Analysis tool extracts text from your uploaded PDF and uses the Gemini AI model to generate a structured legal analysis — identifying the document type, key issues, urgency level, and recommended next steps. This is informational only and is not a substitute for professional legal advice.'
      },
      {
        q: 'Can I choose which lawyer sees my documents?',
        a: 'Yes. Document confidentiality is a core feature of LawWise. You explicitly assign a document to a specific lawyer. No other lawyer, admin, or third party can view your documents without your permission. You can also revoke access at any time.'
      },
      {
        q: 'What happens after a consultation?',
        a: 'After your consultation, your lawyer can issue a Digital Legal Opinion — a formal document summarizing the case assessment and recommendations. You can download this as a PDF from your Booking History. You\'ll also receive an email notification when it is ready.'
      },
      {
        q: 'Can I rate or review a lawyer after a consultation?',
        a: 'Lawyer ratings on LawWise are based on completed consultations. If you are satisfied (or unsatisfied) with your experience, you can leave feedback from your dashboard, which helps other clients make informed decisions.'
      },
    ]
  },
  {
    category: '⚖️ For Lawyers',
    items: [
      {
        q: 'How do I register as a lawyer on LawWise?',
        a: 'Click "Get Started" and select the Lawyer role during registration. Provide your Bar Council registration number, practice area, and other credentials. Your profile will be submitted for admin review. Once approved, you\'ll receive an email and can start setting your availability.'
      },
      {
        q: 'How long does lawyer approval take?',
        a: 'Our admin team typically reviews and approves lawyer profiles within 1–3 business days. You\'ll receive an email notification at your registered email address as soon as your profile is approved or if additional information is required.'
      },
      {
        q: 'How do I set my consultation fee?',
        a: 'You can configure your consultation fee from your Lawyer Dashboard under Profile Settings. The fee is displayed to clients when they view your profile and is charged at the time of booking.'
      },
      {
        q: 'Can I manage my available time slots?',
        a: 'Yes. From your Lawyer Dashboard under "Manage Slots", you can add date-and-time slots for which you are available. Clients can only book slots that you have explicitly made available.'
      },
      {
        q: 'How do I receive payment?',
        a: 'Payments are collected from clients by Razorpay at the time of booking. Your earnings are credited to your LawWise wallet and settled to your registered bank account on a weekly basis, subject to our platform service fee and any applicable taxes.'
      },
    ]
  },
  {
    category: '💳 Payments & Refunds',
    items: [
      {
        q: 'What payment methods are accepted?',
        a: 'LawWise accepts all major payment methods via Razorpay including UPI, credit/debit cards (Visa, Mastercard, RuPay), net banking, and popular wallets like Paytm and PhonePe.'
      },
      {
        q: 'Is my payment information secure?',
        a: 'Yes. LawWise does not store your card numbers or banking credentials. All payment processing is handled by Razorpay, which is PCI-DSS compliant and RBI-authorized. Your card data never touches our servers.'
      },
      {
        q: 'What is the refund policy?',
        a: 'If you cancel more than 24 hours before your slot, you receive a 100% refund. Between 6–24 hours before, you receive a 50% refund. Less than 6 hours before or after the consultation starts, no refund is issued. If the lawyer cancels, you always receive a full refund. See our full Refund Policy for details.'
      },
      {
        q: 'How long does a refund take?',
        a: 'Refunds are processed through Razorpay back to your original payment method. This typically takes 5–7 business days for cards and net banking, and 1–3 business days for UPI.'
      },
    ]
  },
  {
    category: '🔒 Privacy & Security',
    items: [
      {
        q: 'How is my personal data protected?',
        a: 'All data in transit is encrypted via TLS. Passwords are hashed using bcrypt. Authentication uses JWT tokens via Supabase Auth. Our API enforces rate limiting to prevent abuse. We never sell your data to third parties.'
      },
      {
        q: 'Who can see my chat messages during a consultation?',
        a: 'Only you and the lawyer assigned to your appointment can see your consultation chat messages. LawWise staff do not monitor real-time consultations. Messages are stored securely in our database for your records.'
      },
      {
        q: 'Can I delete my account?',
        a: 'Yes. You can request account deletion by contacting us at privacy@lawwise.in. Note that certain records (like completed transaction receipts) may be retained for up to 7 years as required by Indian financial regulations.'
      },
    ]
  }
];

// ─── FAQ Accordion Item ───────────────────────────────────────────────────────
function FaqItem({ q, a, isOpen, onToggle }) {
  return (
    <div className={`faq-item ${isOpen ? 'faq-item-open' : ''}`}>
      <button
        type="button"
        className="faq-question"
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <span>{q}</span>
        <span className={`faq-chevron ${isOpen ? 'faq-chevron-open' : ''}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </span>
      </button>
      <div className="faq-answer-wrap" style={{ maxHeight: isOpen ? '400px' : '0' }}>
        <div className="faq-answer">{a}</div>
      </div>
    </div>
  );
}

// ─── FAQ Page ─────────────────────────────────────────────────────────────────
export function FAQPage() {
  const [search, setSearch] = useState('');
  const [openQuestion, setOpenQuestion] = useState(null);

  const filtered = search.trim().length > 1
    ? FAQ_CATEGORIES.map(cat => ({
        ...cat,
        items: cat.items.filter(
          ({ q, a }) =>
            q.toLowerCase().includes(search.toLowerCase()) ||
            a.toLowerCase().includes(search.toLowerCase())
        )
      })).filter(cat => cat.items.length > 0)
    : FAQ_CATEGORIES;

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, []);

  return (
    <div className="legal-root" style={{ maxWidth: 780 }}>
      <div className="legal-orb legal-orb-1" />
      <div className="legal-orb legal-orb-2" />

      {/* Hero */}
      <div className="legal-hero">
        <div className="legal-hero-icon">💬</div>
        <h1 className="legal-hero-title">Frequently Asked Questions</h1>
        <p className="legal-hero-subtitle">
          Everything you need to know about LawWise — from booking consultations to payments and privacy.
        </p>

        {/* Search */}
        <div className="faq-search-wrap">
          <svg className="faq-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text"
            className="faq-search"
            placeholder="Search questions…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="faq-search-clear" onClick={() => setSearch('')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Categories */}
      {filtered.length === 0 ? (
        <div className="faq-empty">
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🔍</div>
          <p>No questions match "<strong>{search}</strong>"</p>
          <button className="faq-empty-clear" onClick={() => setSearch('')}>Clear search</button>
        </div>
      ) : (
        filtered.map(({ category, items }) => (
          <div key={category} className="faq-category">
            <div className="faq-category-title">{category}</div>
            <div className="faq-list">
              {items.map(({ q, a }) => (
                <FaqItem
                  key={q}
                  q={q}
                  a={a}
                  isOpen={openQuestion === q}
                  onToggle={() => setOpenQuestion(prev => (prev === q ? null : q))}
                />
              ))}
            </div>
          </div>
        ))
      )}

      {/* Still have questions */}
      <div className="faq-cta">
        <div className="faq-cta-icon">🤝</div>
        <h3 className="faq-cta-title">Still have questions?</h3>
        <p className="faq-cta-desc">Our support team is here to help. Reach out and we'll get back to you within 24 hours.</p>
        <a href="#/contact" className="nf-btn nf-btn-primary" style={{ display: 'inline-flex' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
          </svg>
          Contact Support
        </a>
      </div>

      <div className="legal-back">
        <a href="#/" className="legal-back-link">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back to Home
        </a>
        <span className="legal-back-sep">·</span>
        <a href="#/contact" className="legal-back-link">Contact Us</a>
      </div>
    </div>
  );
}
