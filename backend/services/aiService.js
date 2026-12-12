const { OpenAI } = require('openai');

let openaiClient = null;

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GROK_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

if (GEMINI_API_KEY) {
  openaiClient = new OpenAI({
    apiKey: GEMINI_API_KEY,
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  });
}

function classifyCaseLocally(caseDescription) {
  const desc = (caseDescription || '').toLowerCase();
  let practiceArea = 'General Practice';
  let reasoning = 'Based on your case details, an initial consultation with a General Practice Advocate is recommended.';

  if (desc.includes('contract') || desc.includes('company') || desc.includes('incorporat') || desc.includes('startup') || desc.includes('merger') || desc.includes('shareholder') || desc.includes('nda') || desc.includes('business') || desc.includes('corporate')) {
    practiceArea = 'Corporate Lawyer';
    reasoning = 'Commercial agreements, company formation, and contractual matters require a Corporate Lawyer.';
  } else if (desc.includes('police') || desc.includes('arrest') || desc.includes('bail') || desc.includes('fir') || desc.includes('crime') || desc.includes('theft') || desc.includes('fraud') || desc.includes('court hearing') || desc.includes('criminal')) {
    practiceArea = 'Criminal Lawyer';
    reasoning = 'Criminal allegations, police investigations, or pending bail proceedings require prompt Criminal Defense counsel.';
  } else if (desc.includes('divorce') || desc.includes('custody') || desc.includes('marriage') || desc.includes('alimony') || desc.includes('maintenance') || desc.includes('domestic') || desc.includes('family')) {
    practiceArea = 'Family Law';
    reasoning = 'Matrimonial disputes, child custody, and family settlement issues are handled by Family Law advocates.';
  } else if (desc.includes('property') || desc.includes('tenant') || desc.includes('landlord') || desc.includes('lease') || desc.includes('rent') || desc.includes('title') || desc.includes('registry') || desc.includes('eviction') || desc.includes('real estate')) {
    practiceArea = 'Real Estate Law';
    reasoning = 'Property transactions, title due diligence, and landlord-tenant conflicts require Real Estate Law counsel.';
  } else if (desc.includes('patent') || desc.includes('trademark') || desc.includes('copyright') || desc.includes('brand') || desc.includes('logo') || desc.includes('intellectual property') || desc.includes('infring')) {
    practiceArea = 'Intellectual Property';
    reasoning = 'Brand protection, trademark filing, and copyright disputes require an Intellectual Property attorney.';
  } else if (desc.includes('visa') || desc.includes('passport') || desc.includes('immigrat') || desc.includes('citizenship') || desc.includes('deport') || desc.includes('work permit')) {
    practiceArea = 'Immigration Law';
    reasoning = 'Visa, residency, and cross-border compliance matters are handled by an Immigration Law specialist.';
  }

  return { practiceArea, specialty: practiceArea, reasoning };
}

/**
 * AI Case Analyzer & Practice Area Recommender
 * Analyzes case description or legal concerns and suggests which legal specialist to consult.
 */
async function getSpecialistRecommendation(caseDescription) {
  const defaultSpecialists = [
    'General Practice',
    'Corporate Lawyer',
    'Criminal Lawyer',
    'Family Law',
    'Immigration Law',
    'Real Estate Law',
    'Intellectual Property'
  ];

  if (!openaiClient) {
    return classifyCaseLocally(caseDescription);
  }

  try {
    const response = await openaiClient.chat.completions.create({
      model: GEMINI_MODEL,
      messages: [
        {
          role: 'system',
          content: `You are an expert AI Legal Intake Specialist for LawWise. Analyze the client's legal inquiry and recommend exactly ONE of the following practice areas: ${defaultSpecialists.join(', ')}. Return a JSON object with keys "practiceArea" and "reasoning". Keep "reasoning" under 30 words.`
        },
        {
          role: 'user',
          content: `Legal inquiry: "${caseDescription}"`
        }
      ],
      response_format: { type: 'json_object' }
    });

    const parsed = JSON.parse(response.choices[0].message.content);
    const area = parsed.practiceArea || parsed.specialty || 'General Practice';
    return {
      practiceArea: area,
      specialty: area,
      reasoning: parsed.reasoning || 'Recommended based on your legal inquiry.'
    };
  } catch (error) {
    console.error('Error with Gemini API (Case Analysis):', error.message);
    return classifyCaseLocally(caseDescription);
  }
}

/**
 * AI Consultation Summary
 * Summarizes the advocate-client dialogue and legal opinion details.
 */
async function generateConsultationSummary(chatHistory, legalOpinion) {
  if (!openaiClient) {
    // Mock summary
    const legalAssessment = legalOpinion ? legalOpinion.legalAssessment : 'general legal assessment';
    const recs = legalOpinion && legalOpinion.recommendations && legalOpinion.recommendations.length > 0
      ? legalOpinion.recommendations.map(r => r.name || r.actionItem || r.title || 'Legal Step').join(', ')
      : 'review documentation and preserve records';
    return `During the legal consultation, the advocate evaluated the matter as: "${legalAssessment}". Recommended action steps include: ${recs}. Review the formal legal opinion document in your dashboard for statutory timelines.`;
  }

  try {
    const formattedChat = chatHistory.map(m => `${m.senderId}: ${m.content}`).join('\n');
    const response = await openaiClient.chat.completions.create({
      model: GEMINI_MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are an expert legal assistant. Summarize the consultation dialogue and legal opinion into a concise 2-3 sentence client-friendly brief. Focus on what was analyzed, key legal risks, and immediate action items.'
        },
        {
          role: 'user',
          content: `Chat dialogue:\n${formattedChat}\n\nLegal Opinion details:\nAssessment: ${legalOpinion?.legalAssessment || 'N/A'}\nRecommendations: ${JSON.stringify(legalOpinion?.recommendations || [])}\nNotes: ${legalOpinion?.notes || 'None'}`
        }
      ]
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('Error with Gemini API (Summary):', error.message);
    return 'Summary generated from consultation record. Please refer to your digital legal opinion for full assessment and recommended legal procedures.';
  }
}

/**
 * AI Follow-up & Statutory Deadline Advisor
 * Analyzes the consultation dialogue and legal opinion to identify deadlines and critical legal precautions.
 */
async function generateFollowUpReminder(chatHistory, legalOpinion) {
  if (!openaiClient) {
    // Mock follow up reminder
    return `Schedule a follow-up review within 7 to 10 days or before the statutory response deadline expires. Preserve all relevant written correspondence, receipts, and agreements without alteration.`;
  }

  try {
    const formattedChat = chatHistory.map(m => `${m.senderId}: ${m.content}`).join('\n');
    const response = await openaiClient.chat.completions.create({
      model: GEMINI_MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are an AI legal timeline advisor. Based on this legal consultation and opinion, determine: 1. Recommended follow-up timeline (e.g., 7 days, 14 days, before court filing). 2. Critical warning signs or statutory limitation risks to be mindful of. Write a concise 2-sentence guidance note for the client.'
        },
        {
          role: 'user',
          content: `Chat dialogue:\n${formattedChat}\n\nLegal Opinion details:\nAssessment: ${legalOpinion?.legalAssessment || 'N/A'}\nRecommendations: ${JSON.stringify(legalOpinion?.recommendations || [])}\nNotes: ${legalOpinion?.notes || 'None'}`
        }
      ]
    });

    return response.choices[0].message.content.trim();
  } catch (error) {
    console.error('Error with Gemini API (Follow-up):', error.message);
    return 'Ensure to follow up with your advocate promptly before statutory deadlines or notice limitation periods expire.';
  }
}

module.exports = {
  getSpecialistRecommendation,
  generateConsultationSummary,
  generateFollowUpReminder
};
