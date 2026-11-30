import React, { useState, useRef } from 'react';
import {
  Camera,
  Upload,
  CheckCircle2,
  Stethoscope,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { Language, TriageEvaluation } from '../types';
import { apiFetch } from '../lib/api';

const BODY_CATEGORIES = [
  {
    id: 'LEGS',
    nameEn: 'Leg',
    nameTa: 'கால் பகுதி',
    nameHi: 'पैर (Leg)',
    icon: '🦵',
    subcategories: [
      { id: 'knee', nameEn: 'Knee', nameTa: 'முழங்கால்', nameHi: 'घुटना' },
      { id: 'ankle', nameEn: 'Ankle', nameTa: 'கணுக்கால்', nameHi: 'टखना' },
      { id: 'foot', nameEn: 'Foot', nameTa: 'பாதம்', nameHi: 'पैर का पंजा' },
      { id: 'thigh', nameEn: 'Thigh', nameTa: 'தொடை', nameHi: 'जांघ' },
      { id: 'lower_leg', nameEn: 'Lower leg', nameTa: 'கெண்டைக்கால்', nameHi: 'पिंडली' },
    ],
  },
  {
    id: 'HANDS',
    nameEn: 'Hand / Arm',
    nameTa: 'கை பகுதி',
    nameHi: 'हाथ / बांह',
    icon: '💪',
    subcategories: [
      { id: 'shoulder', nameEn: 'Shoulder', nameTa: 'தோள்பட்டை', nameHi: 'कंधा' },
      { id: 'elbow', nameEn: 'Elbow', nameTa: 'முழங்கை', nameHi: 'कोहनी' },
      { id: 'wrist', nameEn: 'Wrist', nameTa: 'மணிக்கட்டு', nameHi: 'कलाई' },
      { id: 'palm', nameEn: 'Palm', nameTa: 'உள்ளங்கை', nameHi: 'हथेली' },
      { id: 'fingers', nameEn: 'Fingers', nameTa: 'விரல்கள்', nameHi: 'उंगलियां' },
    ],
  },
  {
    id: 'BODY',
    nameEn: 'Body',
    nameTa: 'உடல் பகுதி',
    nameHi: 'शरीर (Body)',
    icon: '🫁',
    subcategories: [
      { id: 'chest', nameEn: 'Chest', nameTa: 'மார்பு', nameHi: 'छाती' },
      { id: 'stomach', nameEn: 'Stomach', nameTa: 'வயிறு', nameHi: 'पेट' },
      { id: 'back', nameEn: 'Back', nameTa: 'முதுகு', nameHi: 'पीठ' },
      { id: 'waist', nameEn: 'Waist', nameTa: 'இடுப்பு', nameHi: 'कमर' },
      { id: 'neck', nameEn: 'Neck', nameTa: 'கழுத்து', nameHi: 'गर्दन' },
    ],
  },
  {
    id: 'HEAD',
    nameEn: 'Head',
    nameTa: 'தலை பகுதி',
    nameHi: 'सिर और चेहरा',
    icon: '🧠',
    subcategories: [
      { id: 'forehead', nameEn: 'Forehead', nameTa: 'நெற்றி / தலைவலி', nameHi: 'माथा / सिर' },
      { id: 'eyes', nameEn: 'Eyes', nameTa: 'கண்கள்', nameHi: 'आंखें' },
      { id: 'ears', nameEn: 'Ears', nameTa: 'காதுகள்', nameHi: 'कान' },
      { id: 'nose', nameEn: 'Nose', nameTa: 'மூக்கு', nameHi: 'नाक' },
      { id: 'mouth', nameEn: 'Mouth / Teeth', nameTa: 'வாய் / பற்கள்', nameHi: 'मुंह और दांत' },
      { id: 'scalp', nameEn: 'Scalp', nameTa: 'உச்சந்தலை', nameHi: 'सिर की त्वचा' },
    ],
  },
];

interface Props {
  lang: Language;
  patientLocation?: string;
  onReportSubmitted: (reportId: number, evaluation: TriageEvaluation) => void;
  onBookDoctor?: (doctorId: number) => void;
}

export const CameraSymptomReporting: React.FC<Props> = ({
  lang,
  patientLocation = 'Melur Rural Village, Madurai',
  onReportSubmitted,
  onBookDoctor,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('LEGS');
  const [selectedSubarea, setSelectedSubarea] = useState<string>('Knee');
  const [symptomSummary, setSymptomSummary] = useState('');
  const [durationText, setDurationText] = useState('3-5 days');
  const [severityScore, setSeverityScore] = useState(5);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [imageConsent, setImageConsent] = useState(true);
  const [medicalHistory, setMedicalHistory] = useState('');
  const [loading, setLoading] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<{ reportId: number; eval: TriageEvaluation } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const getLocalizedText = (en: string, ta: string, hi: string) => {
    if (lang === 'ta') return ta;
    if (lang === 'hi') return hi;
    return en;
  };

  const activeCategory = BODY_CATEGORIES.find((c) => c.id === selectedCategory) || BODY_CATEGORIES[0];

  const startCamera = async () => {
    try {
      setCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      alert('Camera device could not be opened.');
      setCameraActive(false);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        setImageDataUrl(canvas.toDataURL('image/jpeg', 0.8));
      }
      stopCamera();
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImageDataUrl(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!symptomSummary.trim()) {
      alert(getLocalizedText('Please describe your symptoms.', 'அறிகுறிகளை விவரிக்கவும்.', 'कृपया लक्षण लिखें।'));
      return;
    }

    setLoading(true);
    try {
      let aiVisibleFindings = null;
      if (imageDataUrl && imageConsent) {
        try {
          const imgRes = await apiFetch<any>('/api/ai/analyze-image', {
            method: 'POST',
            body: JSON.stringify({
              imageBase64: imageDataUrl,
              affectedArea: `${activeCategory.nameEn} - ${selectedSubarea}`,
              notes: symptomSummary,
              consentGiven: imageConsent,
              language: lang,
            }),
          });
          aiVisibleFindings = imgRes.findings;
        } catch {
          // Continue if image analysis fails
        }
      }

      const res = await apiFetch<{ reportId: number; evaluation: TriageEvaluation }>('/api/symptoms/report', {
        method: 'POST',
        body: JSON.stringify({
          bodyCategory: selectedCategory,
          affectedSubarea: selectedSubarea,
          symptomSummary,
          severityScore,
          durationText,
          medicalHistoryNotes: medicalHistory,
          patientLocation,
          imageDataUrl,
          imageConsent,
          aiVisibleFindings,
          language: lang,
        }),
      });

      setSubmittedResult({ reportId: res.reportId, eval: res.evaluation });
      onReportSubmitted(res.reportId, res.evaluation);
    } catch (err: any) {
      alert(err.message || 'Error submitting report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] bg-white">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
          <Camera className="w-4 h-4" />
          <span>{getLocalizedText('AI Symptom Reporting', 'அறிகுறி அறிக்கை', 'लक्षण रिपोर्टिंग')}</span>
        </div>
        <h2 className="text-2xl font-black text-slate-900 mt-1">
          {getLocalizedText('Camera & Image-Based Symptom Reporting', 'கேமரா & பட அடிப்படையிலான அறிகுறி பதிவு', 'कैमरा और लक्षण आधारित रिपोर्टिंग')}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {lang === 'ta'
            ? 'பாதிக்கப்பட்ட உடல் பகுதியைத் தேர்வுசெய்து, அறிகுறிகளை விவரித்து உடனடியாக தகுந்த மருத்துவரைத் கண்டறியவும்.'
            : 'Capture or upload an image, select affected body region, and receive instant specialist triage navigation.'}
        </p>
      </div>

      {submittedResult ? (
        <div className="ref-card p-8 border-2 border-emerald-400 bg-emerald-50/20 space-y-6">
          <div className="flex items-center gap-3 text-emerald-600">
            <CheckCircle2 className="w-8 h-8 shrink-0" />
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {getLocalizedText('Symptom Report Submitted Successfully!', 'அறிகுறி அறிக்கை வெற்றிகரமாக சமர்ப்பிக்கப்பட்டது!', 'लक्षण रिपोर्ट सफलतापूर्वक दर्ज की गई!')}
              </h3>
              <p className="text-xs text-slate-600">
                Report Reference ID: <strong className="font-mono text-[#0284C7]">#REP-{String(submittedResult.reportId).padStart(5, '0')}</strong>
              </p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Recommended Specialist</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                {submittedResult.eval.urgencyLevel.toUpperCase()}
              </span>
            </div>

            <div className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-[#0284C7]" />
              <span>
                {lang === 'ta'
                  ? submittedResult.eval.specializationNameTa || submittedResult.eval.specializationName
                  : lang === 'hi'
                  ? submittedResult.eval.specializationNameHi || submittedResult.eval.specializationName
                  : submittedResult.eval.specializationName}
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'ta'
                ? submittedResult.eval.reasoningTa || submittedResult.eval.reasoningEn
                : lang === 'hi'
                ? submittedResult.eval.reasoningHi || submittedResult.eval.reasoningEn
                : submittedResult.eval.reasoningEn}
            </p>

            {submittedResult.eval.verifiedDoctor && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={submittedResult.eval.verifiedDoctor.avatar_url}
                    alt={submittedResult.eval.verifiedDoctor.full_name}
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                  />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">{submittedResult.eval.verifiedDoctor.full_name}</h4>
                    <p className="text-xs text-slate-500">
                      {submittedResult.eval.verifiedDoctor.hospital_name || submittedResult.eval.verifiedDoctor.location}
                    </p>
                    <p className="text-xs font-bold text-emerald-600">
                      Verified Specialist
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBookDoctor && onBookDoctor(submittedResult.eval.verifiedDoctor!.id)}
                  className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <span>Book Consultation</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSubmittedResult(null)}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Submit Another Report
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1: Camera & Image Option */}
          <div className="ref-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#0284C7]" />
              <span>Step 1: Camera & Image-Based Capture (Optional)</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={startCamera}
                className="py-3 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all"
              >
                <Camera className="w-4 h-4" />
                <span>Open Camera</span>
              </button>

              <label className="py-3 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all">
                <Upload className="w-4 h-4 text-[#0284C7]" />
                <span>Upload Image</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            {/* Live Camera Viewfinder */}
            {cameraActive && (
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-w-md mx-auto border-2 border-[#0284C7]">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover">
                  <track kind="captions" />
                </video>
                <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={capturePhoto}
                    className="px-4 py-2 rounded-xl bg-[#0284C7] text-white font-bold text-xs shadow-md cursor-pointer"
                  >
                    Take Photo
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-4 py-2 rounded-xl bg-slate-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Image Preview */}
            {imageDataUrl && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-4">
                <img src={imageDataUrl} alt="Preview" className="w-16 h-16 rounded-xl object-cover border border-slate-300" />
                <div className="text-xs space-y-1">
                  <span className="text-emerald-600 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Image Attached Successfully
                  </span>
                  <button
                    type="button"
                    onClick={() => setImageDataUrl(null)}
                    className="text-red-500 hover:underline cursor-pointer font-bold block"
                  >
                    Remove Photo
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Where are you experiencing the problem? */}
          <div className="ref-card p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {getLocalizedText('Where are you experiencing the problem?', 'உடலில் எந்த பகுதியில் பிரச்சனை?', 'आप किस हिस्से में समस्या महसूस कर रहे हैं?')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Select one of the 4 primary categories, then choose your specific affected area.
              </p>
            </div>

            {/* 4 Main Categories: Leg, Hand/Arm, Body, Head */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {BODY_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                const catName = getLocalizedText(cat.nameEn, cat.nameTa, cat.nameHi);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setSelectedSubarea(cat.subcategories[0]?.nameEn || 'General');
                    }}
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between h-28 ${
                      active
                        ? 'bg-[#0284C7] border-[#0284C7] text-white shadow-md shadow-blue-500/20'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-2xl">{cat.icon}</span>
                    <div>
                      <div className="font-extrabold text-sm">
                        {catName}
                      </div>
                      <div className={`text-[10px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                        {cat.subcategories.length} subareas
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Subareas selector */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block">
                {lang === 'ta' ? `குறிப்பிட்ட பகுதி (${activeCategory.nameTa}):` : `Specific Area (${activeCategory.nameEn}):`}
              </span>
              <div className="flex flex-wrap gap-2">
                {activeCategory.subcategories.map((sub) => {
                  const isSelected = selectedSubarea === sub.nameEn;
                  const subLabel = getLocalizedText(sub.nameEn, `${sub.nameTa} (${sub.nameEn})`, `${sub.nameHi} (${sub.nameEn})`);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubarea(sub.nameEn)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#0284C7] text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {subLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 3: Symptom Form */}
          <div className="ref-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              {lang === 'ta' ? 'அறிகுறி விவரங்கள்' : 'Symptom Details & Clinical Form'}
            </h3>

            <div>
              <label htmlFor="symptom-textarea" className="block text-xs font-bold text-slate-700 mb-1">
                {lang === 'ta' ? 'அறிகுறிகளை விவரிக்கவும்' : 'Describe your symptoms'} *
              </label>
              <textarea
                id="symptom-textarea"
                rows={3}
                required
                value={symptomSummary}
                onChange={(e) => setSymptomSummary(e.target.value)}
                placeholder="e.g. Sharp pain when walking, swelling around the knee for 3 days..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="duration-select" className="block text-xs font-bold text-slate-700 mb-1">
                  Duration of symptoms
                </label>
                <select
                  id="duration-select"
                  value={durationText}
                  onChange={(e) => setDurationText(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none"
                >
                  <option value="1-2 days">1-2 days</option>
                  <option value="3-5 days">3-5 days</option>
                  <option value="1-2 weeks">1-2 weeks</option>
                  <option value="3+ weeks">3+ weeks</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>Pain Severity (1-10)</span>
                  <span className="text-[#0284C7] font-mono">{severityScore}/10</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  value={severityScore}
                  onChange={(e) => setSeverityScore(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#0284C7]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="medical-history" className="block text-xs font-bold text-slate-700 mb-1">
                Prior Medical History (Optional)
              </label>
              <input
                id="medical-history"
                type="text"
                value={medicalHistory}
                onChange={(e) => setMedicalHistory(e.target.value)}
                placeholder="e.g. Hypertension, previous surgery, allergy..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="image-consent-check"
                type="checkbox"
                checked={imageConsent}
                onChange={(e) => setImageConsent(e.target.checked)}
                className="rounded border-slate-300 text-[#0284C7] focus:ring-[#0284C7]"
              />
              <label htmlFor="image-consent-check" className="text-xs text-slate-600 font-medium">
                I give consent for AI and clinical specialists to securely inspect this visual report.
              </label>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
              <span>Patient Location: <strong className="text-slate-900">{patientLocation}</strong></span>
              <span className="text-emerald-600 font-bold">✓ Geo-Targeted</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-6 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-extrabold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Submitting & Routing Specialists...' : 'Submit Symptom Report'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
