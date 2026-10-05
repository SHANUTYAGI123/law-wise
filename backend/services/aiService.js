const { OpenAI } = require('openai');

let openaiClient = null;

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GROK_API_KEY;

if (GEMINI_API_KEY) {
  openaiClient = new OpenAI({
    apiKey: GEMINI_API_KEY,
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
  });
}

/**
 * AI Case Analyzer & Practice Area Recommender
 * Analyzes case description or legal concerns and suggests which legal specialist to consult.
 */
async function getSpecialistRecommendation(caseDescription) {
  const defaultSpecialists = [
    'General Practice',
    'Corporate & Commercial Law',
    'Criminal Defense',
    'Family & Matrimonial Law',
    'Real Estate & Property Law',
    'Intellectual Property',
    'Civil Litigation',
    'Labor & Employment',
    'Tax & Financial Law'
  ];

  if (!openaiClient) {
    // Mock Rule-Based Legal Case Classifier
    const desc = (caseDescription || '').toLowerCase();
    let specialty = 'General Practice';
    let reasoning = 'Based on your case details, an initial consultation with a General Practice Advocate is recommended.';

    if (desc.includes('contract') || desc.includes('company') || desc.includes('incorporat') || desc.includes('startup') || desc.includes('merger') || desc.includes('shareholder') || desc.includes('nda')) {
      specialty = 'Corporate & Commercial Law';
      reasoning = 'Commercial agreements, company formation, and contractual matters require a Corporate & Commercial Lawyer.';
    } else if (desc.includes('police') || desc.includes('arrest') || desc.includes('bail') || desc.includes('fir') || desc.includes('crime') || desc.includes('theft') || desc.includes('fraud') || desc.includes('court hearing') || desc.includes('criminal')) {
      specialty = 'Criminal Defense';
      reasoning = 'Criminal allegations, police investigations, or pending bail proceedings require prompt Criminal Defense counsel.';
    } else if (desc.includes('divorce') || desc.includes('custody') || desc.includes('marriage') || desc.includes('alimony') || desc.includes('maintenance') || desc.includes('domestic')) {
      specialty = 'Family & Matrimonial Law';
      reasoning = 'Matrimonial disputes, child custody, and family settlement issues are handled by Family Law advocates.';
    } else if (desc.includes('property') || desc.includes('tenant') || desc.includes('landlord') || desc.includes('lease') || desc.includes('rent') || desc.includes('title') || desc.includes('registry') || desc.includes('eviction')) {
      specialty = 'Real Estate & Property Law';
      reasoning = 'Property transactions, title due diligence, and landlord-tenant conflicts require Real Estate counsel.';
    } else if (desc.includes('patent') || desc.includes('trademark') || desc.includes('copyright') || desc.includes('brand') || desc.includes('logo') || desc.includes('intellectual property') || desc.includes('infring')) {
      specialty = 'Intellectual Property';
      reasoning = 'Brand protection, trademark filing, and copyright disputes require an Intellectual Property attorney.';
    } else if (desc.includes('job') || desc.includes('fired') || desc.includes('termination') || desc.includes('salary') || desc.includes('wages') || desc.includes('workplace') || desc.includes('employment') || desc.includes('hr')) {
      specialty = 'Labor & Employment';
      reasoning = 'Wrongful termination, employment contracts, and labor disputes are best reviewed by an Employment Lawyer.';
    } else if (desc.includes('tax') || desc.includes('gst') || desc.includes('income tax') || desc.includes('audit') || desc.includes('penalty')) {
      specialty = 'Tax & Financial Law';
      reasoning = 'Tax notices, compliance, and revenue disputes require a Tax & Financial Law specialist.';
    } else if (desc.includes('suit') || desc.includes('injunction') || desc.includes('defamation') || desc.includes('damages') || desc.includes('money recovery')) {
      specialty = 'Civil Litigation';
      reasoning = 'Monetary recovery, civil injunctions, and breach of agreement disputes necessitate a Civil Litigation lawyer.';
    }

    return { specialty, reasoning };
  }

  try {
    const response = await openaiClient.chat.completions.create({
      model: 'gemini-2.5-flash',
      messages: [
        {
          role: 'system',
          content: `You are an expert AI Legal Intake Specialist for LawWise. Analyze the client's legal inquiry and recommend exactly ONE of the following practice areas: ${defaultSpecialists.join(', ')}. Return a JSON object with keys "specialty" and "reasoning". Keep "reasoning" under 30 words.`
        },
        {
          role: 'user',
          content: `Legal inquiry: "${caseDescription}"`
        }
      ],
      response_format: { type: 'json_object' }
    });

    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error('Error with Gemini API (Case Analysis):', error.message);
    return {
      specialty: 'General Practice',
      reasoning: 'Consulting a General Legal Practice advocate is recommended for your initial case evaluation.'
    };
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
      model: 'gemini-2.5-flash',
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
      model: 'gemini-2.5-flash',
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
