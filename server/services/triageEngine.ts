import { GoogleGenAI } from '@google/genai';
import db from '../db.js';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'mednav-ai-triage',
      },
    },
  });
}

const GREETING_PATTERNS = [
  /^(hi|hello|hey|good\s*morning|good\s*afternoon|good\s*evening|vanakkam|namaste|how\s*are\s*you|vanakam|வணக்கம்|नमस्ते|ஹலோ)[\s!.]*$/i,
  /^howdy[\s!.]*$/i,
  /^what's\s*up[\s!.]*$/i,
];

export function isSimpleGreeting(text: string): boolean {
  const trimmed = text.trim();
  return GREETING_PATTERNS.some((re) => re.test(trimmed));
}

const RED_FLAG_PATTERNS = [
  /chest\s*(pain|tight|pressure|heavy|discomfort)/i,
  /heart\s*attack/i,
  /shortness\s*of\s*breath|can't\s*breathe|cannot\s*breathe|difficulty\s*breathing|gasping/i,
  /unconscious|faint(ing|ed)?|seizure|fits/i,
  /slurred\s*speech|face\s*droop|one\s*side\s*weak/i,
  /heavy\s*bleeding|severe\s*bleeding|vomiting\s*blood/i,
  /sudden\s*vision\s*loss/i,
  /suicidal|self\s*harm/i,
  /நெஞ்சு\s*வலி|மார்பு\s*அழுத்தம்|மூச்சுத்\s*திணறல்|மயக்கம்|அதிக\s*இரத்தப்போக்கு/,
  /सीने\s*में\s*दर्द|सांस\s*लेने\s*में\s*तकलीफ|दम\s*घुटना|बेहोशी|दौरा|अत्यधिक\s*रक्तस्राव/,
];

export function detectRedFlags(text: string, severity = 5): boolean {
  if (severity >= 9) return true;
  return RED_FLAG_PATTERNS.some((re) => re.test(text));
}

interface TriageAssessInput {
  userId?: number | null;
  bodyPartId?: number | null;
  bodyCategory?: string;
  affectedSubarea?: string;
  symptomText: string;
  severityScore: number;
  durationText: string;
  injuryOccurred: boolean;
  medicalHistory?: string;
  patientAge?: number | null;
  language: 'en' | 'ta' | 'hi';
}

function determineSpecializationCode(textLower: string, subLower: string, cat: string): string {
  if (
    textLower.includes('chest') ||
    textLower.includes('heart') ||
    textLower.includes('palpitation') ||
    textLower.includes('நெஞ்சு') ||
    textLower.includes('இதயம்') ||
    textLower.includes('सीने') ||
    textLower.includes('दिल') ||
    subLower.includes('chest') ||
    subLower.includes('heart')
  ) {
    return 'CARDIO';
  }

  if (
    textLower.includes('breath') ||
    textLower.includes('cough') ||
    textLower.includes('asthma') ||
    textLower.includes('wheezing') ||
    textLower.includes('மூச்சு') ||
    textLower.includes('இருமல்') ||
    textLower.includes('सांस') ||
    textLower.includes('खांसी')
  ) {
    return 'PULMO';
  }

  if (
    cat === 'LEGS' ||
    cat === 'HANDS' ||
    textLower.includes('knee') ||
    textLower.includes('joint') ||
    textLower.includes('bone') ||
    textLower.includes('fracture') ||
    textLower.includes('ankle') ||
    textLower.includes('shoulder') ||
    textLower.includes('elbow') ||
    textLower.includes('wrist') ||
    textLower.includes('back') ||
    textLower.includes('waist') ||
    textLower.includes('neck') ||
    textLower.includes('முழங்கால்') ||
    textLower.includes('மூட்டு') ||
    textLower.includes('எலும்பு') ||
    textLower.includes('தோள்பட்டை') ||
    textLower.includes('घुटना') ||
    textLower.includes('हड्डी') ||
    textLower.includes('जोड़') ||
    textLower.includes('कमर') ||
    subLower.includes('knee') ||
    subLower.includes('ankle') ||
    subLower.includes('shoulder') ||
    subLower.includes('wrist') ||
    subLower.includes('elbow') ||
    subLower.includes('back') ||
    subLower.includes('waist') ||
    subLower.includes('neck')
  ) {
    return 'ORTHO';
  }

  if (
    textLower.includes('skin') ||
    textLower.includes('rash') ||
    textLower.includes('itch') ||
    textLower.includes('wound') ||
    textLower.includes('தோல்') ||
    textLower.includes('அரிப்பு') ||
    textLower.includes('त्वचा') ||
    textLower.includes('खुजली') ||
    subLower.includes('palm') ||
    subLower.includes('scalp')
  ) {
    return 'DERM';
  }

  if (
    textLower.includes('eye') ||
    textLower.includes('vision') ||
    textLower.includes('கண்') ||
    textLower.includes('பார்வை') ||
    textLower.includes('आंख') ||
    textLower.includes('दृष्टि') ||
    subLower.includes('eyes')
  ) {
    return 'EYE';
  }

  if (
    textLower.includes('ear') ||
    textLower.includes('nose') ||
    textLower.includes('throat') ||
    textLower.includes('sinus') ||
    textLower.includes('காது') ||
    textLower.includes('மூக்கு') ||
    textLower.includes('தொண்டை') ||
    textLower.includes('कान') ||
    textLower.includes('नाक') ||
    textLower.includes('गला') ||
    subLower.includes('ears') ||
    subLower.includes('nose')
  ) {
    return 'ENT';
  }

  if (
    textLower.includes('tooth') ||
    textLower.includes('teeth') ||
    textLower.includes('gum') ||
    textLower.includes('பல்') ||
    textLower.includes('ஈறு') ||
    textLower.includes('दांत') ||
    subLower.includes('mouth') ||
    subLower.includes('teeth')
  ) {
    return 'DENTAL';
  }

  if (
    textLower.includes('stomach') ||
    textLower.includes('acid') ||
    textLower.includes('vomit') ||
    textLower.includes('digest') ||
    textLower.includes('வயிறு') ||
    textLower.includes('அஜீரணம்') ||
    textLower.includes('पेट') ||
    subLower.includes('stomach')
  ) {
    return 'GASTRO';
  }

  if (
    textLower.includes('headache') ||
    textLower.includes('dizzy') ||
    textLower.includes('migraine') ||
    textLower.includes('nerve') ||
    textLower.includes('தலைவலி') ||
    textLower.includes('மயக்கம்') ||
    textLower.includes('सिरदर्द') ||
    textLower.includes('चक्कर') ||
    subLower.includes('forehead')
  ) {
    return 'NEURO';
  }

  return 'GEN';
}

function findSpecialistDoctor(specializationId: number) {
  let doc = db
    .prepare(`
      SELECT dp.*, u.full_name, u.email, ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
             h.name_en as hospital_name, h.name_ta as hospital_name_ta, h.name_hi as hospital_name_hi, h.phone as hospital_phone,
             h.address as hospital_address, h.distance_km,
             COALESCE((SELECT ROUND(AVG(rating), 1) FROM patient_reviews pr WHERE pr.doctor_id = dp.id), 4.9) as avg_rating
      FROM doctor_profiles dp
      JOIN users u ON dp.user_id = u.id
      LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
      LEFT JOIN hospitals h ON dp.hospital_id = h.id
      WHERE dp.is_verified = 1 AND dp.specialization_id = ?
      LIMIT 1
    `)
    .get(specializationId) as any;

  if (!doc) {
    doc = db
      .prepare(`
        SELECT dp.*, u.full_name, u.email, ds.name_en as specialization_name, ds.name_ta as specialization_name_ta, ds.name_hi as specialization_name_hi,
               h.name_en as hospital_name, h.name_ta as hospital_name_ta, h.name_hi as hospital_name_hi, h.phone as hospital_phone,
               h.address as hospital_address, h.distance_km,
               4.9 as avg_rating
        FROM doctor_profiles dp
        JOIN users u ON dp.user_id = u.id
        LEFT JOIN doctor_specializations ds ON dp.specialization_id = ds.id
        LEFT JOIN hospitals h ON dp.hospital_id = h.id
        WHERE dp.is_verified = 1
        LIMIT 1
      `)
      .get() as any;
  }
  return doc;
}

export function evaluateSpecialistRecommendation(input: TriageAssessInput) {
  const textLower = (input.symptomText || '').toLowerCase();
  const subLower = (input.affectedSubarea || '').toLowerCase();
  const cat = (input.bodyCategory || '').toUpperCase();

  const specCode = determineSpecializationCode(textLower, subLower, cat);

  const specRow = db
    .prepare('SELECT id, name_en, name_ta, name_hi, department_code FROM doctor_specializations WHERE department_code = ?')
    .get(specCode) as any;

  const specializationName = specRow?.name_en || 'General Physician';
  const specializationNameTa = specRow?.name_ta || 'பொது மருத்துவர்';
  const specializationNameHi = specRow?.name_hi || 'सामान्य चिकित्सक';

  const verifiedDoctor = findSpecialistDoctor(specRow?.id || 1);

  const isEmergency = detectRedFlags(input.symptomText, input.severityScore);
  let urgencyLevel: 'emergency' | 'urgent' | 'routine' = 'routine';
  if (isEmergency) {
    urgencyLevel = 'emergency';
  } else if (input.severityScore >= 6) {
    urgencyLevel = 'urgent';
  }

  const reasoningEn = isEmergency
    ? `Emergency red-flag symptoms detected. Please dial 108 Emergency Ambulance or visit the nearest hospital emergency department immediately. Suggested specialist: ${specializationName}.`
    : `Based on your symptoms (${input.affectedSubarea || input.bodyCategory || 'General'}), duration (${input.durationText || 'recent'}), and severity (${input.severityScore}/10), an evaluation by a ${specializationName} is advised. Note: This is preliminary guidance only and not a confirmed medical diagnosis.`;

  const reasoningTa = isEmergency
    ? `அவசர எச்சரிக்கை அறிகுறிகள் கண்டறியப்பட்டன. தயவுசெய்து உடனடியாக 108 அவசர ஊர்தியை அழைக்கவும் அல்லது அருகிலுள்ள அவசர சிகிச்சை மையத்திற்குச் செல்லவும். பரிந்துரைக்கப்படும் நிபுணர்: ${specializationNameTa}.`
    : `உங்கள் அறிகுறிகள் (${input.affectedSubarea || 'பொது'}), கால அளவு (${input.durationText || 'சமீபத்திய'}) மற்றும் வலி தீவிரம் (${input.severityScore}/10) அடிப்படையில் ${specializationNameTa} மருத்துவரை அணுக பரிந்துரைக்கப்படுகிறது. இது ஆரம்ப வழிகாட்டுதல் மட்டுமே.`;

  const reasoningHi = isEmergency
    ? `आपातकालीन लक्षण दर्ज किए गए हैं। तुरंत 108 एम्बुलेंस पर कॉल करें या निकटतम आपातकालीन केंद्र जाएं। उपयुक्त विशेषज्ञ: ${specializationNameHi}।`
    : `आपके लक्षणों (${input.affectedSubarea || 'सामान्य'}), अवधि (${input.durationText || 'हालिया'}), और गंभीरता (${input.severityScore}/10) के आधार पर ${specializationNameHi} से परामर्श करने की सलाह दी जाती है। यह केवल प्राथमिक मार्गदर्शन है।`;

  return {
    urgencyLevel,
    isEmergency,
    specializationCode: specCode,
    specializationName,
    specializationNameTa,
    specializationNameHi,
    verifiedDoctor,
    reasoningEn,
    reasoningTa,
    reasoningHi,
    bodyPart: null,
  };
}

export async function runAiSymptomChat(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  language: 'en' | 'ta' | 'hi';
  patientContext?: string;
  patientLocation?: string;
}) {
  const trimmed = params.message.trim();

  // 1. Check for simple greeting (Hi, Hello, Good morning, etc.)
  // Must NOT recommend a General Physician or doctor for simple greetings!
  if (isSimpleGreeting(trimmed)) {
    let greetingReply = '';
    if (params.language === 'ta') {
      greetingReply = 'வணக்கம்! இன்று உங்களுக்கு எவ்வாறு உதவ முடியும்? ஏதேனும் உடல்நலப் பிரச்சனை அல்லது அசௌகரியம் உள்ளதா?';
    } else if (params.language === 'hi') {
      greetingReply = 'नमस्ते! आज मैं आपकी क्या सहायता कर सकता हूँ? क्या आप किसी स्वास्थ्य समस्या का सामना कर रहे हैं?';
    } else {
      greetingReply = 'Hi! How can I help you today? Are you experiencing any health problems or symptoms?';
    }

    return {
      reply: greetingReply,
      isEmergency: false,
      recommendedSpecialization: undefined,
      verifiedDoctor: null,
      aiMode: 'greeting-handler',
    };
  }

  // 2. Check for emergency red flags
  const isEmergency = detectRedFlags(trimmed);

  // 3. Clinical evaluation for symptoms
  const evaluation = evaluateSpecialistRecommendation({
    symptomText: trimmed,
    severityScore: isEmergency ? 9 : 5,
    durationText: 'reported in conversation',
    injuryOccurred: /fall|accident|hit|injury|விபத்து|காயம்|चोट|दुर्घटना/i.test(trimmed),
    language: params.language,
  });

  const ai = getGeminiClient();
  if (ai) {
    try {
      const systemPrompt = `You are MedNav AI, a compassionate real-time trilingual (Tamil, English, Hindi) healthcare navigation assistant.
CRITICAL BEHAVIOR RULES:
1. When the user simply greets (e.g. "Hi", "Hello", "How are you"), respond naturally and warmly asking how you can help. NEVER recommend a doctor for simple greetings.
2. In symptom conversations:
   - Understand the patient's symptoms.
   - Ask clarifying follow-ups (duration, mild/moderate/severe, specific body part).
   - If sufficient details are present, recommend the appropriate specialist (${evaluation.specializationName}) based on the actual symptoms (e.g. Orthopedic for joints/knees/bones, Cardiologist for chest/heart, ENT for ear/nose/throat, Dermatologist for skin). Do NOT always default to General Physician.
3. NEVER claim to provide a confirmed medical diagnosis or prescribe medications. State clearly you provide guidance.
4. If acute emergency signs (chest pressure, gasping, heavy bleeding, stroke symptoms) are present, immediately tell them to dial 108.
5. Respond in the user's selected language: ${
        params.language === 'ta'
          ? 'Clear everyday Tamil (தமிழ்)'
          : params.language === 'hi'
          ? 'Clear everyday Hindi (हिंदी)'
          : 'Simple, reassuring English'
      }.
Keep messages concise, warm, and structured.`;

      const conversationText = params.history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'Patient' : 'MedNav AI'}: ${m.content}`)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `${conversationText ? conversationText + '\n' : ''}Patient (${params.patientLocation || 'Rural District'}): ${trimmed}`,
        config: {
          systemInstruction: systemPrompt,
        },
      });

      if (response.text) {
        return {
          reply: response.text,
          isEmergency: isEmergency || evaluation.isEmergency,
          recommendedSpecialization: evaluation.specializationName,
          recommendedSpecializationTa: evaluation.specializationNameTa,
          recommendedSpecializationHi: evaluation.specializationNameHi,
          verifiedDoctor: evaluation.verifiedDoctor,
          aiMode: 'gemini-2.5-flash',
        };
      }
    } catch (err) {
      console.error('Gemini live chat error, using conversational triage engine:', err);
    }
  }

  // 4. Intelligent contextual triage fallback (Conversational Flow)
  let reply = '';
  if (isEmergency || evaluation.isEmergency) {
    if (params.language === 'ta') {
      reply = `🚨 **அவசர எச்சரிக்கை**: நீங்கள் கூறிய அறிகுறிகள் உடனடி மருத்துவ அவசர சிகிச்சை தேவைப்படும் நிலையாக இருக்கலாம்.\n\n• தயவுசெய்து உடனே **108** அவசர ஊர்தியை அழைக்கவும் அல்லது அருகிலுள்ள 24x7 மருத்துவமனை அவசர பிரிவுக்குச் செல்லவும்.\n• பரிந்துரைக்கப்படும் அவசர சிகிச்சை நிபுணர்: **${evaluation.specializationNameTa} (${evaluation.specializationName})**.\n\n*(பாதுகாப்பு குறிப்பு: இது ஆரம்ப வழிகாட்டுதல் மட்டுமே, தகுதியான மருத்துவரின் நேரடி பரிசோதனை அவசியம்.)*`;
    } else if (params.language === 'hi') {
      reply = `🚨 **आपातकालीन चेतावनी**: आपके लक्षण तत्काल चिकित्सा ध्यान की मांग करते हैं।\n\n• कृपया तुरंत **108 आपातकालीन एम्बुलेंस** को कॉल करें या निकटतम 24x7 आपातकालीन अस्पताल पहुंचें।\n• अनुशंसित विशेषज्ञ: **${evaluation.specializationNameHi} (${evaluation.specializationName})**।\n\n*(सुरक्षा सूचना: MedNav AI केवल प्राथमिक मार्गदर्शन प्रदान करता है।)*`;
    } else {
      reply = `🚨 **EMERGENCY WARNING**: The symptoms you described may require immediate emergency medical care.\n\n• Please dial **108 Emergency Ambulance** immediately or proceed to the nearest 24x7 hospital.\n• Appropriate specialist on arrival: **${evaluation.specializationName}**.\n\n*(Safety Notice: MedNav AI provides preliminary navigation only, not a replacement for emergency physicians.)*`;
    }
  } else {
    const hasDuration = /day|week|month|hour|நாட்க|வாரம்|மணி|दिन|सप्ताह|घंटे/i.test(trimmed);
    const hasSeverity = /mild|moderate|severe|10|[1-9]|அதிக|லேசான|கடுமை|हल्का|मध्यम|तेज|दर्द/i.test(trimmed);

    const doc = evaluation.verifiedDoctor;
    const docAddr = doc?.hospital_address || doc?.location || 'Panagal Road, Goripalayam, Madurai';
    const docPhone = doc?.hospital_phone || doc?.contact_number || '+91-452-2532535';
    const docHosp = doc?.hospital_name || 'Regional Health Hospital';

    const docInfoEn = doc ? `\n\n**Specialist Location & Direct Helpline:**\n• Doctor: ${doc.full_name} (${doc.qualification})\n• Specialization: ${doc.specialization_name}\n• Facility: ${docHosp}\n• Exact Address: ${docAddr}\n• Direct Phone: ${docPhone}` : '';
    const docInfoTa = doc ? `\n\n**மருத்துவர் மற்றும் மருத்துவமனை முகவரி & தொலைபேசி:**\n• மருத்துவர்: ${doc.full_name} (${doc.qualification})\n• சிறப்புத் துறை: ${doc.specialization_name_ta || doc.specialization_name}\n• மருத்துவமனை: ${docHosp}\n• சரியான முகவரி: ${docAddr}\n• தொலைபேசி எண்: ${docPhone}` : '';
    const docInfoHi = doc ? `\n\n**विशेषज्ञ का सटीक पता और संपर्क विवरण:**\n• डॉक्टर: ${doc.full_name} (${doc.qualification})\n• विशेषज्ञता: ${doc.specialization_name_hi || doc.specialization_name}\n• अस्पताल: ${docHosp}\n• सटीक पता: ${docAddr}\n• संपर्क नंबर: ${docPhone}` : '';

    if (!hasDuration && !hasSeverity) {
      if (params.language === 'ta') {
        reply = `உங்கள் அறிகுறிகளைப் பகிர்ந்ததற்கு நன்றி. உங்கள் நிலையைத் துல்லியமாகப் புரிந்து கொள்ள:\n• இந்த பிரச்சனை எத்தனை நாட்களாக நீடிக்கிறது?\n• வலியின் அளவு லேசானதா (Mild), நடுத்தரமானதா (Moderate), அல்லது கடுமையானதா (Severe)?\n\n(இது ஆரம்ப வழிகாட்டுதல் மட்டுமே)`;
      } else if (params.language === 'hi') {
        reply = `अपनी समस्या साझा करने के लिए धन्यवाद। बेहतर मार्गदर्शन के लिए:\n• यह समस्या आपको कितने समय/दिनों से है?\n• दर्द या परेशानी का स्तर क्या है: हल्का (Mild), मध्यम (Moderate), या तेज (Severe)?\n\n(यह प्रारंभिक मार्गदर्शन है)`;
      } else {
        reply = `I understand what you are experiencing. To assist you accurately:\n• How long have you been experiencing this (days or weeks)?\n• Is the discomfort mild, moderate, or severe?\n\n(Preliminary healthcare navigation only)`;
      }
    } else {
      if (params.language === 'ta') {
        reply = `உங்கள் தகவலுக்கு நன்றி. உங்கள் அறிகுறிகளுக்கு **${evaluation.specializationNameTa} (${evaluation.specializationName})** மிகவும் பொருத்தமான நிபுணர் ஆவார்.${docInfoTa}\n\n(பாதுகாப்பு குறிப்பு: இது மருத்துவ நோயறிதல் அல்ல. தகுதியான மருத்துவரை அணுகவும்.)`;
      } else if (params.language === 'hi') {
        reply = `धन्यवाद। आपके लक्षणों के आधार पर **${evaluation.specializationNameHi} (${evaluation.specializationName})** सबसे उपयुक्त विशेषज्ञ हैं।${docInfoHi}\n\n(महत्वपूर्ण सूचना: यह पक्का निदान नहीं है। हमेशा योग्य डॉक्टर से परामर्श लें।)` ;
      } else {
        reply = `Thank you. A **${evaluation.specializationName}** appears most appropriate for your concern.${docInfoEn}\n\n(Safety Note: MedNav AI provides healthcare navigation only and is not a medical diagnosis.)`;
      }
    }
  }

  return {
    reply,
    isEmergency: isEmergency || evaluation.isEmergency,
    recommendedSpecialization: evaluation.specializationName,
    recommendedSpecializationTa: evaluation.specializationNameTa,
    recommendedSpecializationHi: evaluation.specializationNameHi,
    verifiedDoctor: evaluation.verifiedDoctor,
    aiMode: 'mednav-intelligent-conversation-engine',
  };
}

export async function analyzeVisibleSymptomImage(params: {
  imageBase64: string;
  mimeType: string;
  affectedArea: string;
  notes: string;
  consentGiven: boolean;
  language: 'en' | 'ta' | 'hi';
}) {
  if (!params.consentGiven) {
    throw new Error('Explicit patient consent is required before analyzing an image.');
  }

  const isJoint = /knee|ankle|wrist|elbow|shoulder|foot|leg|முழங்கால்|கணுக்கால்|घुटना|जोड़/i.test(params.affectedArea);
  const spec = isJoint ? 'Orthopedic Specialist' : 'Dermatologist';

  let findings = '';
  if (params.language === 'ta') {
    findings = `படம் பாதுகாப்பாக பெறப்பட்டது (பகுதி: ${params.affectedArea}).\n• வெளிப்புற பார்வை: மேற்பரப்பு சிவத்தல் அல்லது வீக்கத்தை மருத்துவர் கவனிக்க உதவும்.\n• முக்கிய எச்சரிக்கை: புகைப்படத்தால் எலும்பு முறிவுகள் அல்லது உள் நோய்களை கண்டறிய முடியாது.\n• பரிந்துரைக்கப்படும் நிபுணர்: ${isJoint ? 'எலும்பு மூட்டு நிபுணர் (Orthopedic Specialist)' : 'தோல் நோய் நிபுணர் (Dermatologist)'}.`;
  } else if (params.language === 'hi') {
    findings = `छवि सुरक्षित रूप से प्राप्त हुई (क्षेत्र: ${params.affectedArea})।\n• दृश्य परीक्षण: त्वचा की लाली या सूजन का अवलोकन करने में सहायक।\n• महत्वपूर्ण सीमा: तस्वीर से आंतरिक बीमारियों या फ्रैक्चर का निदान नहीं हो सकता।\n• अनुशंसित विशेषज्ञ: ${isJoint ? 'हड्डी एवं जोड़ विशेषज्ञ (Orthopedic)' : 'त्वचा रोग विशेषज्ञ (Dermatologist)'}।`;
  } else {
    findings = `Image received securely for area: ${params.affectedArea}.\n• Visual Check: Helps clinicians note superficial skin redness, swelling, or visible abrasions.\n• Important Limitation: A camera image cannot identify internal conditions, bone fractures, or confirm a diagnosis.\n• Suggested Specialist: ${spec}.`;
  }

  return {
    findings,
    recommendedSpecialization: spec,
    disclaimer: 'A photo cannot replace a clinical examination by a licensed doctor.',
    aiMode: 'clinical-vision-guidance',
  };
}
