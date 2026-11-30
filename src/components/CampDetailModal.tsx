import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Stethoscope,
  Users,
  CheckCircle,
  X,
  Phone,
  Info,
  ShieldCheck,
  Building,
} from 'lucide-react';
import { Language } from '../types';

export interface CampData {
  id: number;
  doctor_id: number;
  doctor_name?: string;
  doctor_avatar?: string;
  specialization?: string;
  specialization_name?: string;
  title_en: string;
  description: string;
  service_date: string;
  service_time: string;
  start_time?: string;
  end_time?: string;
  location: string;
  address?: string;
  city?: string;
  available_services: string;
  contact_details: string;
  registration_limit: number;
  registration_required?: number | boolean;
  registered_count?: number;
  is_registered?: boolean;
  camp_image?: string;
  status?: string;
}

interface CampDetailModalProps {
  camp: CampData;
  onClose: () => void;
  onRegister?: (campId: number) => Promise<void>;
  lang: Language;
}

export const CampDetailModal: React.FC<CampDetailModalProps> = ({
  camp,
  onClose,
  onRegister,
  lang,
}) => {
  const [registering, setRegistering] = useState(false);
  const isRegRequired = camp.registration_required !== 0 && camp.registration_required !== false;
  const isFull = camp.registered_count !== undefined && camp.registered_count >= camp.registration_limit;

  const handleRegister = async () => {
    if (!onRegister || camp.is_registered || isFull) return;
    setRegistering(true);
    try {
      await onRegister(camp.id);
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-sky-100 flex flex-col max-h-[90vh]">
        {/* Header Image / Banner */}
        <div className="relative h-44 bg-gradient-to-r from-sky-600 to-teal-700 overflow-hidden shrink-0">
          {camp.camp_image && (
            <img
              src={camp.camp_image}
              alt={camp.title_en}
              className="w-full h-full object-cover mix-blend-overlay opacity-50"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-white shadow-xs inline-block mb-2">
              Free Medical Camp
            </span>
            <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight leading-tight">
              {camp.title_en}
            </h2>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Doctor Info Banner */}
          <div className="flex items-center gap-3 p-3.5 bg-sky-50/70 rounded-2xl border border-sky-100">
            {camp.doctor_avatar ? (
              <img
                src={camp.doctor_avatar}
                alt={camp.doctor_name || 'Doctor'}
                className="w-12 h-12 rounded-full object-cover border-2 border-[#0284C7] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#0284C7] text-white flex items-center justify-center font-bold shrink-0">
                <Stethoscope className="w-6 h-6" />
              </div>
            )}
            <div>
              <div className="font-bold text-slate-900 text-base">{camp.doctor_name || 'Dr. Specialist'}</div>
              <div className="text-xs text-[#0284C7] font-semibold flex items-center gap-1.5">
                <span>{camp.specialization || camp.specialization_name || 'General Medicine'}</span>
                <span>•</span>
                <span className="text-slate-500">Camp Organizer</span>
              </div>
            </div>
          </div>

          {/* Quick Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-500 block">Date</span>
                <span className="font-bold text-slate-900 text-sm">{camp.service_date}</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-500 block">Timing</span>
                <span className="font-bold text-slate-900 text-sm">
                  {camp.start_time && camp.end_time
                    ? `${camp.start_time} - ${camp.end_time}`
                    : camp.service_time}
                </span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-start gap-2.5 sm:col-span-2">
              <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-500 block">Venue & Full Address</span>
                <span className="font-bold text-slate-900 block">{camp.location}</span>
                {camp.address && camp.address !== camp.location && (
                  <span className="text-slate-600 block mt-0.5">{camp.address}</span>
                )}
                {camp.city && (
                  <span className="text-slate-500 font-medium block mt-0.5">Area / City: {camp.city}</span>
                )}
              </div>
            </div>
          </div>

          {/* Description */}
          {camp.description && (
            <div>
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-500 mb-1.5">
                About this Medical Camp
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                {camp.description}
              </p>
            </div>
          )}

          {/* Services Offered */}
          {camp.available_services && (
            <div>
              <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-500 mb-1.5">
                Free Services Offered
              </h4>
              <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl text-emerald-900 font-medium text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{camp.available_services}</span>
              </div>
            </div>
          )}

          {/* Contact Information */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#0284C7]" />
              <span className="font-semibold text-slate-800">Helpline / Inquiries:</span>
              <span>{camp.contact_details}</span>
            </div>
            {camp.registration_limit > 0 && (
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  Slots: {camp.registered_count || 0} / {camp.registration_limit}
                </span>
              </div>
            )}
          </div>

          {/* Registration Notice */}
          {!isRegRequired ? (
            <div className="p-3 bg-sky-50 border border-sky-100 rounded-xl text-xs text-[#0369A1] flex items-center gap-2 font-medium">
              <Info className="w-4 h-4 shrink-0 text-[#0284C7]" />
              <span>Walk-in friendly! No prior registration is required. You can attend directly at the venue during camp hours.</span>
            </div>
          ) : (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2 font-medium">
              <Info className="w-4 h-4 shrink-0 text-amber-600" />
              <span>Registration is requested to ensure adequate physician availability and medication stocks.</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Close
          </button>

          {isRegRequired ? (
            <button
              type="button"
              onClick={handleRegister}
              disabled={camp.is_registered || registering || isFull}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer ${
                camp.is_registered
                  ? 'bg-emerald-600 text-white cursor-default'
                  : isFull
                  ? 'bg-slate-300 text-slate-600 cursor-not-allowed'
                  : 'bg-[#0284C7] hover:bg-[#0369A1] text-white hover:shadow-md'
              }`}
            >
              {camp.is_registered
                ? 'Registered ✓'
                : isFull
                ? 'Camp Slots Full'
                : registering
                ? 'Registering...'
                : 'Register for Camp'}
            </button>
          ) : (
            <div className="px-4 py-2 bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4" />
              <span>No Registration Required – Open to All</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
