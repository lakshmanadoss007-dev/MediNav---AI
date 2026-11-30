import db from '../db.js';
import { detectRedFlags, evaluateSpecialistRecommendation } from './triageEngine.js';

export interface IvrSessionState {
  callId: number;
  step: 'consent' | 'category' | 'subpart' | 'severity' | 'complete' | 'emergency';
  language: 'hi' | 'en';
  category?: string;
  bodyPartCode?: string;
  dtmfPath: string[];
  consentRecording: boolean;
}

const LEG_SUBPARTS: Record<string, { code: string; hi: string; en: string }> = {
  '1': { code: 'knee', hi: 'घुटना (Knee)', en: 'Knee' },
  '2': { code: 'ankle', hi: 'टखना (Ankle)', en: 'Ankle' },
  '3': { code: 'foot', hi: 'पैर का पंजा (Foot)', en: 'Foot' },
  '4': { code: 'thigh', hi: 'जांघ (Thigh)', en: 'Thigh' },
  '5': { code: 'lower_leg', hi: 'पिंडली (Lower leg)', en: 'Lower leg' },
};

const HAND_SUBPARTS: Record<string, { code: string; hi: string; en: string }> = {
  '1': { code: 'shoulder', hi: 'कंधा (Shoulder)', en: 'Shoulder' },
  '2': { code: 'elbow', hi: 'कोहनी (Elbow)', en: 'Elbow' },
  '3': { code: 'wrist', hi: 'कलाई (Wrist)', en: 'Wrist' },
  '4': { code: 'palm', hi: 'हथेली (Palm)', en: 'Palm' },
  '5': { code: 'fingers', hi: 'उंगलियां (Fingers)', en: 'Fingers' },
};

const BODY_SUBPARTS: Record<string, { code: string; hi: string; en: string }> = {
  '1': { code: 'chest', hi: 'छाती / दिल (Chest)', en: 'Chest' },
  '2': { code: 'stomach', hi: 'पेट (Stomach)', en: 'Stomach' },
  '3': { code: 'back', hi: 'पीठ (Back)', en: 'Back' },
  '4': { code: 'waist', hi: 'कमर (Waist)', en: 'Waist' },
  '5': { code: 'neck', hi: 'गर्दन (Neck)', en: 'Neck' },
};

const HEAD_SUBPARTS: Record<string, { code: string; hi: string; en: string }> = {
  '1': { code: 'forehead', hi: 'माथा / सिरदर्द (Forehead)', en: 'Forehead' },
  '2': { code: 'eyes', hi: 'आंखें (Eyes)', en: 'Eyes' },
  '3': { code: 'ears', hi: 'कान (Ears)', en: 'Ears' },
  '4': { code: 'nose', hi: 'नाक (Nose)', en: 'Nose' },
  '5': { code: 'mouth', hi: 'मुंह और दांत (Mouth)', en: 'Mouth' },
  '6': { code: 'scalp', hi: 'सिर की त्वचा (Scalp)', en: 'Scalp' },
};

export function startIvrSession(params: {
  callerPhone: string;
  language: 'hi' | 'en';
  patientId?: number | null;
}) {
  const res = db
    .prepare(`
      INSERT INTO voice_calls (patient_id, caller_phone, language, status)
      VALUES (?, ?, ?, 'in_progress')
    `)
    .run(params.patientId || null, params.callerPhone || '+91-1800-425-6336', params.language);

  const callId = Number(res.lastInsertRowid);
  const welcomePrompt =
    params.language === 'hi'
      ? 'MedNav AI स्वास्थ्य सहायता में आपका स्वागत है। कृपया अपनी स्वास्थ्य चिंता का चयन करें: पैर की समस्याओं के लिए 1 दबाएं। हाथ या बांह की समस्याओं के लिए 2 दबाएं। शरीर से संबंधित समस्याओं के लिए 3 दबाएं। सिर या चेहरे से संबंधित समस्याओं के लिए 4 दबाएं। आपातकाल के लिए कभी भी 9 दबाएं।'
      : 'Welcome to MedNav AI Healthcare Assistance. Please select your health concern: Press 1 for Leg-related problems. Press 2 for Hand or Arm-related problems. Press 3 for Body-related problems. Press 4 for Head-related problems. Press 9 anytime for Emergency.';

  db.prepare(`
    INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
    VALUES (?, 'ivr', ?, 0)
  `).run(callId, welcomePrompt);

  return {
    callId,
    step: 'category' as const,
    prompt: welcomePrompt,
    options:
      params.language === 'hi'
        ? [
            { digit: '1', label: '1 - पैर से संबंधित समस्याएं (Leg)' },
            { digit: '2', label: '2 - हाथ या बांह से संबंधित समस्याएं (Hand / Arm)' },
            { digit: '3', label: '3 - शरीर से संबंधित समस्याएं (Body)' },
            { digit: '4', label: '4 - सिर या चेहरे से संबंधित समस्याएं (Head)' },
            { digit: '9', label: '9 - आपातकालीन सहायता (108 Emergency)' },
          ]
        : [
            { digit: '1', label: '1 - Leg-related problems' },
            { digit: '2', label: '2 - Hand or Arm-related problems' },
            { digit: '3', label: '3 - Body-related problems' },
            { digit: '4', label: '4 - Head-related problems' },
            { digit: '9', label: '9 - Emergency Assistance (108)' },
          ],
  };
}

export function processIvrStep(params: {
  callId: number;
  currentStep: 'category' | 'subpart' | 'severity';
  digit?: string;
  speechText?: string;
  language: 'hi' | 'en';
  category?: string;
  bodyPartCode?: string;
  dtmfPath: string[];
}) {
  const input = (params.digit || '').trim();
  const speech = (params.speechText || '').trim();
  const nextPath = input ? [...params.dtmfPath, input] : [...params.dtmfPath];

  if (speech) {
    db.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'caller', ?, ?)
    `).run(params.callId, speech, nextPath.length * 10);
  } else if (input) {
    db.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, dtmf_digit, timestamp_sec)
      VALUES (?, 'caller', ?, ?, ?)
    `).run(params.callId, `Pressed DTMF ${input}`, input, nextPath.length * 10);
  }

  // Emergency escape on digit 9 or red flags
  if (input === '9' || (speech && detectRedFlags(speech))) {
    const emergencyMsg =
      params.language === 'hi'
        ? '🚨 आपातकालीन चेतावनी! सीने में दर्द, सांस लेने में तकलीफ या गंभीर कमजोरी के लिए कृपया तुरंत 108 डायल करें या निकटतम 24x7 आपातकालीन अस्पताल पहुंचें।'
        : '🚨 EMERGENCY ALERT: If you have severe chest pain, breathing difficulty, or sudden weakness, dial 108 immediately or visit the nearest 24x7 hospital.';

    db.prepare(`
      UPDATE voice_calls
      SET emergency_triggered = 1, dtmf_path = ?, recommended_specialist = 'Emergency 108', duration_seconds = ?, status = 'completed'
      WHERE id = ?
    `).run(nextPath.join(' > '), nextPath.length * 12 + 10, params.callId);

    db.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'ivr', ?, ?)
    `).run(params.callId, emergencyMsg, nextPath.length * 10 + 2);

    return {
      step: 'emergency' as const,
      prompt: emergencyMsg,
      dtmfPath: nextPath,
      emergencyTriggered: true,
      options: [],
    };
  }

  if (params.currentStep === 'category') {
    const catDigit = input || '1';

    const catMap: Record<string, { name: string; hiPrompt: string; enPrompt: string; sub: Record<string, { code: string; hi: string; en: string }> }> = {
      '1': {
        name: 'LEGS',
        hiPrompt: 'पैर में किस जगह समस्या है? 1-घुटना, 2-टखना, 3-पैर का पंजा, 4-जांघ, 5-पिंडली।',
        enPrompt: 'Which specific part of your leg is affected? Press 1 for Knee, 2 for Ankle, 3 for Foot, 4 for Thigh, 5 for Lower leg.',
        sub: LEG_SUBPARTS,
      },
      '2': {
        name: 'HANDS',
        hiPrompt: 'हाथ में किस जगह समस्या है? 1-कंधा, 2-कोहनी, 3-कलाई, 4-हथेली, 5-उंगलियां।',
        enPrompt: 'Which part of your hand or arm? Press 1 for Shoulder, 2 for Elbow, 3 for Wrist, 4 for Palm, 5 for Fingers.',
        sub: HAND_SUBPARTS,
      },
      '3': {
        name: 'BODY',
        hiPrompt: 'शरीर के किस हिस्से में परेशानी है? 1-छाती, 2-पेट, 3-पीठ, 4-कमर, 5-गर्दन।',
        enPrompt: 'Which body area? Press 1 for Chest, 2 for Stomach, 3 for Back, 4 for Waist, 5 for Neck.',
        sub: BODY_SUBPARTS,
      },
      '4': {
        name: 'HEAD',
        hiPrompt: 'सिर या चेहरे पर किस जगह समस्या है? 1-माथा, 2-आंखें, 3-कान, 4-नाक, 5-मुंह/दांत, 6-सिर की त्वचा।',
        enPrompt: 'Which head/facial area? Press 1 for Forehead, 2 for Eyes, 3 for Ears, 4 for Nose, 5 for Mouth/Teeth, 6 for Scalp.',
        sub: HEAD_SUBPARTS,
      },
    };

    const chosen = catMap[catDigit] || catMap['1'];
    db.prepare('UPDATE voice_calls SET body_category = ?, dtmf_path = ? WHERE id = ?').run(
      chosen.name,
      nextPath.join(' > '),
      params.callId
    );

    const prompt = params.language === 'hi' ? chosen.hiPrompt : chosen.enPrompt;
    db.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'ivr', ?, 15)
    `).run(params.callId, prompt);

    const options = Object.entries(chosen.sub).map(([digit, info]) => ({
      digit,
      label: `${digit} - ${params.language === 'hi' ? info.hi : info.en}`,
    }));
    options.push({ digit: '9', label: params.language === 'hi' ? '9 - आपातकालीन सहायता (108)' : '9 - Emergency (108)' });

    return {
      step: 'subpart' as const,
      category: chosen.name,
      prompt,
      dtmfPath: nextPath,
      options,
    };
  }

  if (params.currentStep === 'subpart') {
    const cat = params.category || 'LEGS';
    const subMap =
      cat === 'HANDS'
        ? HAND_SUBPARTS
        : cat === 'BODY'
        ? BODY_SUBPARTS
        : cat === 'HEAD'
        ? HEAD_SUBPARTS
        : LEG_SUBPARTS;

    const picked = subMap[input] || Object.values(subMap)[0];

    db.prepare('UPDATE voice_calls SET selected_body_part = ?, dtmf_path = ? WHERE id = ?').run(
      picked.en,
      nextPath.join(' > '),
      params.callId
    );

    const sevPrompt =
      params.language === 'hi'
        ? `आपने ${picked.hi} चुना है। दर्द या परेशानी का स्तर बताएं: 1-हल्का दर्द, 2-मध्यम दर्द, 3-अत्यधिक तेज दर्द।`
        : `You selected ${picked.en}. How severe is the discomfort? Press 1 for Mild, 2 for Moderate, 3 for Severe.`;

    db.prepare(`
      INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
      VALUES (?, 'ivr', ?, 25)
    `).run(params.callId, sevPrompt);

    return {
      step: 'severity' as const,
      category: cat,
      bodyPartCode: picked.code,
      prompt: sevPrompt,
      dtmfPath: nextPath,
      options:
        params.language === 'hi'
          ? [
              { digit: '1', label: '1 - हल्का दर्द (Mild)' },
              { digit: '2', label: '2 - मध्यम दर्द (Moderate)' },
              { digit: '3', label: '3 - तेज / असहनीय दर्द (Severe)' },
              { digit: '9', label: '9 - आपातकाल (108)' },
            ]
          : [
              { digit: '1', label: '1 - Mild Discomfort' },
              { digit: '2', label: '2 - Moderate Pain' },
              { digit: '3', label: '3 - Severe Pain' },
              { digit: '9', label: '9 - Emergency (108)' },
            ],
    };
  }

  // Final step: Severity -> Recommendation
  let sevScore = 3;
  if (input === '3') {
    sevScore = 8;
  } else if (input === '2') {
    sevScore = 5;
  }
  const evalResult = evaluateSpecialistRecommendation({
    bodyCategory: params.category,
    affectedSubarea: params.bodyPartCode,
    symptomText: `${params.category || ''} ${params.bodyPartCode || ''} ${speech}`,
    severityScore: sevScore,
    durationText: 'IVR assessment',
    injuryOccurred: false,
    language: params.language,
  });

  const doc = evalResult.verifiedDoctor;
  const finalPrompt = evalResult.isEmergency
    ? params.language === 'hi'
      ? `🚨 आपातकालीन सूचना: लक्षणों की गंभीरता को देखते हुए तुरंत 108 डायल करें या निकटतम सरकारी आपातकालीन केंद्र पहुंचें।`
      : `🚨 EMERGENCY GUIDANCE: Immediate emergency care is advised. Dial 108 now or visit the nearest 24x7 emergency center.`
    : params.language === 'hi'
    ? `सिफारिश: आपकी समस्या के लिए **${evalResult.specializationNameHi} (${evalResult.specializationName})** से परामर्श लें। ${
        doc ? `सुझाए गए चिकित्सक: ${doc.full_name}, क्लिनिक: ${doc.hospital_name || doc.location}, संपर्क: ${doc.contact_number}।` : ''
      } (यह केवल प्राथमिक मार्गदर्शन है, डॉक्टर की प्रत्यक्ष जांच आवश्यक है।)`
    : `Recommendation: Please consult a **${evalResult.specializationName}**. ${
        doc ? `Doctor: ${doc.full_name} at ${doc.hospital_name || doc.location}. Phone: ${doc.contact_number}.` : ''
      } (Note: This is preliminary guidance only and not a confirmed medical diagnosis.)`;

  db.prepare(`
    UPDATE voice_calls
    SET dtmf_path = ?, emergency_triggered = ?, recommended_specialist = ?, recommended_doctor_id = ?, duration_seconds = ?, status = 'completed'
    WHERE id = ?
  `).run(
    nextPath.join(' > '),
    evalResult.isEmergency ? 1 : 0,
    evalResult.specializationName,
    doc?.id || null,
    nextPath.length * 15 + 15,
    params.callId
  );

  db.prepare(`
    INSERT INTO call_transcripts (call_id, speaker, message_text, timestamp_sec)
    VALUES (?, 'ai', ?, 45)
  `).run(params.callId, finalPrompt);

  return {
    step: evalResult.isEmergency ? ('emergency' as const) : ('complete' as const),
    prompt: finalPrompt,
    dtmfPath: nextPath,
    emergencyTriggered: evalResult.isEmergency,
    recommendation: evalResult,
    options: [],
  };
}
