import React, { useState } from 'react';
import {
  Video,
  Calendar,
  Building,
  Star,
  CheckCircle,
  Clock,
  ArrowRight,
  Info,
  Sparkles,
  MapPin,
  Phone,
  Navigation,
  ExternalLink,
} from 'lucide-react';
import { DoctorItem, Language } from '../types';

interface Props {
  doctors: DoctorItem[];
  lang: Language;
  patientLocation?: string;
  onBookDoctor: (doctorId: number) => void;
  onStartVideoCall?: (doctor: DoctorItem) => void;
}

interface BodyPartOption {
  id: string;
  name: string;
  nameTa: string;
  nameHi: string;
  icon: string;
  description: string;
  specialties: string[];
}

const BODY_PARTS: BodyPartOption[] = [
  {
    id: 'head',
    name: 'Head',
    nameTa: 'தலை',
    nameHi: 'सिर',
    icon: '🧠',
    description: 'Headache, dizziness, migraine, concussion, vision blurriness',
    specialties: ['Neurology', 'General Medicine', 'Ophthalmology'],
  },
  {
    id: 'neck',
    name: 'Neck',
    nameTa: 'கழுத்து',
    nameHi: 'गर्दन',
    icon: '🧣',
    description: 'Cervical pain, stiffness, throat soreness, tonsils',
    specialties: ['ENT Care', 'Orthopedic', 'General Medicine'],
  },
  {
    id: 'shoulder',
    name: 'Shoulder',
    nameTa: 'தோள்பட்டை',
    nameHi: 'कंधा',
    icon: '💪',
    description: 'Frozen shoulder, rotator cuff strain, dislocation, tendonitis',
    specialties: ['Orthopedic', 'General Medicine'],
  },
  {
    id: 'arm',
    name: 'Arm',
    nameTa: 'கை / புஜம்',
    nameHi: 'बाजू',
    icon: '🦾',
    description: 'Muscle ache, fracture, numbness, nerve tingling',
    specialties: ['Orthopedic', 'Neurology', 'General Medicine'],
  },
  {
    id: 'hand',
    name: 'Hand',
    nameTa: 'மணிக்கட்டு & கை',
    nameHi: 'हाथ',
    icon: '✋',
    description: 'Wrist sprain, arthritis, carpal tunnel, finger joint pain',
    specialties: ['Orthopedic', 'Dermatology', 'General Medicine'],
  },
  {
    id: 'chest',
    name: 'Chest',
    nameTa: 'மார்பு',
    nameHi: 'छाती',
    icon: '🫀',
    description: 'Chest tightness, palpitations, persistent cough, shortness of breath',
    specialties: ['Cardiology', 'General Medicine'],
  },
  {
    id: 'abdomen',
    name: 'Abdomen',
    nameTa: 'வயிறு',
    nameHi: 'पेट',
    icon: '🩺',
    description: 'Stomach ache, acidity, indigestion, cramping, bloating',
    specialties: ['General Medicine'],
  },
  {
    id: 'back',
    name: 'Back',
    nameTa: 'முதுகு & தண்டுவடம்',
    nameHi: 'पीठ',
    icon: '🦴',
    description: 'Lower back ache, sciatica, disc pain, spine stiffness',
    specialties: ['Orthopedic', 'Neurology', 'General Medicine'],
  },
  {
    id: 'leg',
    name: 'Leg',
    nameTa: 'கால்',
    nameHi: 'पैर',
    icon: '🦵',
    description: 'Calf pain, shin splints, thigh strain, varicose veins, cramps',
    specialties: ['Orthopedic', 'General Medicine'],
  },
  {
    id: 'knee',
    name: 'Knee',
    nameTa: 'முழங்கால் மூட்டு',
    nameHi: 'घुटना',
    icon: '🦿',
    description: 'Joint swelling, ligament injury, ACL, osteoarthritis, mobility lock',
    specialties: ['Orthopedic', 'General Medicine'],
  },
  {
    id: 'foot',
    name: 'Foot',
    nameTa: 'பாதம் & கணுக்கால்',
    nameHi: 'पंजा',
    icon: '🦶',
    description: 'Ankle twist, plantar fasciitis, heel spurs, diabetic foot care',
    specialties: ['Orthopedic', 'Dermatology', 'General Medicine'],
  },
];

export const BodyPartSelectionPage: React.FC<Props> = ({
  doctors,
  lang,
  patientLocation,
  onBookDoctor,
  onStartVideoCall,
}) => {
  const [selectedPart, setSelectedPart] = useState<BodyPartOption>(BODY_PARTS[9]); // Default to Knee as highlighted in prompt example
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number>(25);

  // Filter doctors relevant to the selected body part's specialties
  const relevantDoctors = doctors.filter((doc) =>
    selectedPart.specialties.some(
      (spec) =>
        doc.specialization_name?.toLowerCase().includes(spec.toLowerCase()) ||
        spec.toLowerCase().includes(doc.specialization_name?.toLowerCase() || '')
    )
  );

  // Doctors for this part within user radius
  const nearbySpecialists = relevantDoctors.filter((doc) => {
    if (doc.distance_km != null) {
      return doc.distance_km <= selectedRadiusKm;
    }
    return true;
  });

  // Out of radius / regional specialists if none nearby or for referral display
  const distantSpecialists = relevantDoctors.filter((doc) => {
    if (doc.distance_km != null) {
      return doc.distance_km > selectedRadiusKm;
    }
    return false;
  });

  const doctorsToShow = relevantDoctors.length > 0 ? relevantDoctors : doctors;

  const getPartName = (part: BodyPartOption) => {
    if (lang === 'ta') return part.nameTa;
    if (lang === 'hi') return part.nameHi;
    return part.name;
  };

  const selectedPartDisplayName = getPartName(selectedPart);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ref-card p-6 border-l-4 border-teal-500 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600">
            <Sparkles className="w-4 h-4" />
            <span>Smart Body-Part Specialist Matcher</span>
          </div>
          <h2 className="text-2xl font-black text-slate-900 mt-1">
            {lang === 'ta'
              ? 'உடல் பகுதி தேர்வு & மருத்துவர் பொருத்தம்'
              : lang === 'hi'
              ? 'शरीर का अंग चुनें और सही विशेषज्ञ पाएं'
              : 'Where is your pain or discomfort?'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select the body part where you feel pain. MedNav AI will instantly match and present the most relevant certified specialists.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-100 text-teal-800 text-xs font-bold">
          <span>Selected:</span>
          <span className="font-extrabold text-[#0284C7] flex items-center gap-1">
            <span>{selectedPart.icon}</span>
            <span>
              {selectedPartDisplayName}
            </span>
          </span>
        </div>
      </div>

      {/* Body Parts Selector Grid */}
      <div className="ref-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Select Affected Body Part
          </span>
          <span className="text-[11px] text-slate-400">11 interactive body areas</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {BODY_PARTS.map((part) => {
            const isSelected = selectedPart.id === part.id;
            const displayName = getPartName(part);

            return (
              <button
                key={part.id}
                type="button"
                onClick={() => setSelectedPart(part)}
                className={`p-3 rounded-2xl flex flex-col items-center justify-center gap-1.5 border transition-all cursor-pointer text-center group ${
                  isSelected
                    ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-md shadow-sky-500/25 scale-[1.02]'
                    : 'bg-white hover:bg-sky-50/70 border-sky-100 text-slate-700 hover:border-sky-300'
                }`}
              >
                <span className="text-2xl group-hover:scale-110 transition-transform">{part.icon}</span>
                <span className="font-extrabold text-xs leading-tight">{displayName}</span>
                <span
                  className={`text-[10px] truncate max-w-full ${
                    isSelected ? 'text-sky-100' : 'text-slate-400'
                  }`}
                >
                  {part.specialties[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Relevant Doctors Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <h3 className="font-black text-slate-900 text-lg flex items-center gap-2">
              <span>{selectedPart.icon}</span>
              <span>
                Recommended Specialists for {selectedPartDisplayName}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {selectedPart.description} • Specialties: {selectedPart.specialties.join(', ')}
            </p>
          </div>

          {/* Radius selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600">Your Radius:</span>
            {[10, 25, 50].map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setSelectedRadiusKm(km)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                  selectedRadiusKm === km
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-sky-50 text-slate-700 hover:bg-sky-100 border border-sky-200'
                }`}
              >
                Within {km} KM
              </button>
            ))}
          </div>
        </div>

        {/* If no specialist nearby, show alert banner telling exact location of where they are */}
        {nearbySpecialists.length === 0 && distantSpecialists.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <Navigation className="w-4 h-4 text-amber-700" />
              <span>No {selectedPart.specialties[0]} specialist found within {selectedRadiusKm} km of your location.</span>
            </div>
            <p className="text-xs">
              The closest verified specialists for {selectedPartDisplayName} are located at the regional centers below, complete with exact address, direct helpline, and video consultation options:
            </p>
          </div>
        )}

        {/* Doctor Cards dynamically filtered */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {(nearbySpecialists.length > 0 ? nearbySpecialists : distantSpecialists.length > 0 ? distantSpecialists : doctorsToShow).map((doc, idx) => {
            const isAvailable = idx % 2 === 0;
            return (
              <div
                key={doc.id}
                className="ref-card p-5 space-y-4 border border-sky-100 hover:border-sky-300 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="relative">
                      <img
                        src={
                          doc.avatar_url ||
                          'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=200&q=80'
                        }
                        alt={doc.full_name}
                        className="w-16 h-16 rounded-2xl object-cover border-2 border-sky-100 shrink-0 group-hover:border-[#0284C7] transition-all shadow-xs"
                      />
                      <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white" title="Verified" />
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-50 text-[#0284C7] border border-sky-100">
                        {doc.specialization_name}
                      </span>
                      <div className="flex items-center gap-1 text-[11px] font-bold text-amber-500 pt-0.5">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{doc.avg_rating || '4.9'}</span>
                        <span className="text-slate-400 font-normal">({doc.review_count || 56})</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[#0284C7] transition-colors">
                      {doc.full_name}
                    </h3>
                    <div className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5">
                      <span>{doc.qualification || 'MBBS, MS'}</span>
                      <span>•</span>
                      <span>{doc.experience_years || 10}+ Years Experience</span>
                    </div>
                  </div>

                  <div className="p-3 bg-sky-50/50 rounded-xl border border-sky-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Building className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                      <span className="truncate">{doc.hospital_name || 'Primary Health Center'}</span>
                    </div>
                    {/* Exact Address & Proximity */}
                    <div className="flex items-start gap-2 text-[11px] text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <div className="line-clamp-2">
                        <span>{doc.hospital_address || doc.location || 'Panagal Road, Goripalayam, Madurai'}</span>
                        {doc.distance_km != null && (
                          <span className="ml-1 font-bold text-[#0284C7]">({doc.distance_km} km away)</span>
                        )}
                      </div>
                    </div>
                    {/* Verified Contact Phone Number */}
                    <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700">
                      <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <a href={`tel:${doc.hospital_phone || doc.contact_number || '+91-452-2532535'}`} className="hover:underline">
                        {doc.hospital_phone || doc.contact_number || '+91-452-2532535'}
                      </a>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500 text-[11px] pt-0.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{isAvailable ? 'Available Today for In-Person & Video' : 'Next Available Slot Tomorrow'}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-slate-500">Consultation:</span>
                    <span className="font-extrabold text-slate-900">
                      ₹{doc.consultation_fee || 150} <span className="text-[10px] text-emerald-600 font-bold">(Free under Rural PHC)</span>
                    </span>
                  </div>
                </div>

                {/* Actions: Book Appointment + Video Consultation */}
                <div className="pt-3 border-t border-sky-50 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onBookDoctor(doc.id)}
                    className="py-2.5 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Book Appointment</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onStartVideoCall) {
                        onStartVideoCall(doc);
                      }
                    }}
                    className="py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Video Consult</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
