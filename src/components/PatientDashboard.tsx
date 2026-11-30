import React, { useEffect, useState, useCallback } from 'react';
import {
  Calendar,
  Clock,
  Stethoscope,
  ChevronRight,
  Video,
  FileText,
  UserCheck,
  CheckCircle,
  MapPin,
  Navigation,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { AuthUser, DoctorItem, Language } from '../types';
import { apiFetch } from '../lib/api';
import { t } from '../i18n';
import { supabase } from '../lib/supabaseClient';
import { HelplineIvrModal } from './HelplineIvrModal';
import { AppointmentsPage } from './AppointmentsPage';
import { DoctorsDirectoryPage } from './DoctorsDirectoryPage';
import { BodyPartSelectionPage } from './BodyPartSelectionPage';
import { MedicalRecordsSection } from './MedicalRecordsSection';
import { AppointmentBookingModal } from './AppointmentBookingModal';
import { VideoConsultationModal } from './VideoConsultationModal';
import { CampDetailModal } from './CampDetailModal';
import { AiChatbotPanel } from './AiChatbotPanel';
import { NearbyHospitalsMap } from './NearbyHospitalsMap';
import { useLiveLocation } from '../hooks/useLiveLocation';

export type PatientTab =
  | 'overview'
  | 'appointments'
  | 'doctors'
  | 'nearbyHospitals'
  | 'bodyParts'
  | 'records'
  | 'community'
  | 'aiAssistant';

interface Props {
  activeTab: PatientTab;
  onTabChange: (tab: PatientTab) => void;
  lang: Language;
  user: AuthUser | null;
  searchQuery: string;
  helplineNumber: string;
  onRequireAuth: () => void;
  onSelectDoctorToBook?: (doctorId: number) => void;
}

export const PatientDashboard: React.FC<Props> = ({
  activeTab,
  onTabChange,
  lang,
  user,
  searchQuery,
  helplineNumber,
}) => {
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [communityCamps, setCommunityCamps] = useState<any[]>([]);
  const [bookingDoctor, setBookingDoctor] = useState<DoctorItem | null>(null);
  const [activeVideoCallDoctor, setActiveVideoCallDoctor] = useState<DoctorItem | null>(null);
  const [selectedCamp, setSelectedCamp] = useState<any | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const copy = t(lang);
  const patientName = user?.full_name || 'Masud Rana';

  // Live High-Accuracy Location Hook with continuous watch
  const liveLoc = useLiveLocation(useCallback((coords, address) => {
    // When real location detected, refresh hospitals and doctors biased around coordinates
    void loadLocationSpecificData(coords.lat, coords.lng);
    if (user) {
      void apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ location: address }),
      }).catch(() => {});
    }
  }, [user]));

  const loadLocationSpecificData = async (lat?: number, lng?: number) => {
    try {
      const docUrl = lat && lng ? `/api/doctors?lat=${lat}&lng=${lng}` : '/api/doctors';
      const hospUrl = lat && lng ? `/api/hospitals?lat=${lat}&lng=${lng}&radius=50` : '/api/hospitals';

      const [docRes, hospRes] = await Promise.all([
        apiFetch<{ doctors: DoctorItem[] }>(docUrl),
        apiFetch<{ hospitals: any[] }>(hospUrl),
      ]);
      if (docRes.doctors) setDoctors(docRes.doctors);
      if (hospRes.hospitals) setHospitals(hospRes.hospitals);
    } catch {
      // Graceful fallback
    }
  };

  const loadData = async () => {
    try {
      const lat = liveLoc.coords?.lat;
      const lng = liveLoc.coords?.lng;
      const docUrl = lat && lng ? `/api/doctors?lat=${lat}&lng=${lng}` : '/api/doctors';
      const hospUrl = lat && lng ? `/api/hospitals?lat=${lat}&lng=${lng}&radius=50` : '/api/hospitals';

      const [docRes, hospRes, ovRes] = await Promise.all([
        apiFetch<{ doctors: DoctorItem[] }>(docUrl),
        apiFetch<{ hospitals: any[] }>(hospUrl),
        apiFetch<{ reports: any[]; consultations: any[]; communityCamps: any[] }>('/api/patient/overview'),
      ]);
      setDoctors(docRes.doctors || []);
      setHospitals(hospRes.hospitals || []);
      setReports(ovRes.reports || []);
      setConsultations(ovRes.consultations || []);
      setCommunityCamps(ovRes.communityCamps || []);
    } catch {
      // Graceful fallback
    }
  };

  // Ask for location permission immediately as soon as patient enters dashboard after Sign In
  useEffect(() => {
    liveLoc.requestPosition();
  }, []);

  useEffect(() => {
    void loadData();

    // Real-Time Event Subscription (SSE stream from server)
    const eventSource = new EventSource('/api/realtime/events');

    eventSource.onopen = () => {
      setRealtimeConnected(true);
    };

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (
          payload.type === 'APPOINTMENT_BOOKED' ||
          payload.type === 'APPOINTMENT_CANCELLED' ||
          payload.type === 'APPOINTMENT_UPDATED' ||
          payload.type === 'CAMP_PUBLISHED' ||
          payload.type === 'CAMP_CANCELLED'
        ) {
          // Immediately reload live data without requiring page refresh
          void loadData();
        }
      } catch (err) {
        console.error('SSE parse error:', err);
      }
    };

    eventSource.onerror = () => {
      setRealtimeConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, [user?.id]);

  const handleBookDoctor = (doctorId: number) => {
    const doc = doctors.find((d) => d.id === doctorId);
    if (doc) setBookingDoctor(doc);
  };

  const handleConfirmBooking = async (details: {
    doctorId: number;
    scheduledAt: string;
    consultationType: 'in_person' | 'video';
  }) => {
    // 1. Sync to Supabase appointments table
    if (user?.id) {
      try {
        await supabase.from('appointments').insert({
          patient_id: String(user.id),
          appointment_date: details.scheduledAt.slice(0, 10),
          appointment_time: new Date(details.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          reason: `${details.consultationType === 'video' ? 'Video' : 'In-Person'} Consultation`,
          status: 'confirmed',
        });
      } catch (err) {
        console.warn('Supabase appointment insert notice:', err);
      }
    }

    await apiFetch('/api/consultations', {
      method: 'POST',
      body: JSON.stringify({
        doctorId: details.doctorId,
        consultationType: details.consultationType,
        scheduledAt: details.scheduledAt,
      }),
    });
    await loadData();
  };

  const handleCancelAppointment = async (consultationId: number) => {
    if (user?.id) {
      try {
        await supabase
          .from('appointments')
          .update({ status: 'cancelled' })
          .eq('patient_id', String(user.id));
      } catch (err) {
        console.warn('Supabase appointment cancel notice:', err);
      }
    }

    await apiFetch(`/api/consultations/${consultationId}/cancel`, {
      method: 'PATCH',
    });
    await loadData();
  };

  // Sub-Views Routing
  if (activeTab === 'appointments') {
    return (
      <>
        <AppointmentsPage
          consultations={consultations}
          doctors={doctors}
          lang={lang}
          onBookDoctor={handleBookDoctor}
          onStartVideoCall={(doc) => setActiveVideoCallDoctor(doc)}
          onCancelAppointment={handleCancelAppointment}
          onGoToDirectory={() => onTabChange('doctors')}
        />
        {bookingDoctor && (
          <AppointmentBookingModal
            doctor={bookingDoctor}
            lang={lang}
            onClose={() => setBookingDoctor(null)}
            onBookingConfirmed={handleConfirmBooking}
          />
        )}
        {activeVideoCallDoctor && (
          <VideoConsultationModal
            doctor={activeVideoCallDoctor}
            onEndCall={() => setActiveVideoCallDoctor(null)}
          />
        )}
      </>
    );
  }

  if (activeTab === 'doctors') {
    return (
      <>
        <DoctorsDirectoryPage
          doctors={doctors}
          lang={lang}
          onBookDoctor={handleBookDoctor}
          onStartVideoCall={(doc) => setActiveVideoCallDoctor(doc)}
        />
        {bookingDoctor && (
          <AppointmentBookingModal
            doctor={bookingDoctor}
            lang={lang}
            onClose={() => setBookingDoctor(null)}
            onBookingConfirmed={handleConfirmBooking}
          />
        )}
        {activeVideoCallDoctor && (
          <VideoConsultationModal
            doctor={activeVideoCallDoctor}
            onEndCall={() => setActiveVideoCallDoctor(null)}
          />
        )}
      </>
    );
  }

  if (activeTab === 'nearbyHospitals') {
    return (
      <>
        <NearbyHospitalsMap
          hospitals={hospitals}
          doctors={doctors}
          lang={lang}
          patientLocation={liveLoc.address || user?.location || 'Detecting Live GPS...'}
          userCoords={liveLoc.coords}
          accuracyMeters={liveLoc.accuracyMeters}
          onBookDoctor={handleBookDoctor}
          onLocationUpdate={(loc, lat, lng) => {
            if (user) {
              void apiFetch('/api/auth/profile', {
                method: 'PUT',
                body: JSON.stringify({ location: loc }),
              });
            }
            if (lat !== undefined && lng !== undefined) {
              void loadLocationSpecificData(lat, lng);
            }
          }}
        />
        {bookingDoctor && (
          <AppointmentBookingModal
            doctor={bookingDoctor}
            lang={lang}
            onClose={() => setBookingDoctor(null)}
            onBookingConfirmed={handleConfirmBooking}
          />
        )}
      </>
    );
  }

  if (activeTab === 'bodyParts') {
    return (
      <>
        <BodyPartSelectionPage
          doctors={doctors}
          lang={lang}
          patientLocation={liveLoc.address || user?.location || 'Detecting Live GPS...'}
          onBookDoctor={handleBookDoctor}
          onStartVideoCall={(doc) => setActiveVideoCallDoctor(doc)}
        />
        {bookingDoctor && (
          <AppointmentBookingModal
            doctor={bookingDoctor}
            lang={lang}
            onClose={() => setBookingDoctor(null)}
            onBookingConfirmed={handleConfirmBooking}
          />
        )}
        {activeVideoCallDoctor && (
          <VideoConsultationModal
            doctor={activeVideoCallDoctor}
            onEndCall={() => setActiveVideoCallDoctor(null)}
          />
        )}
      </>
    );
  }

  if (activeTab === 'aiAssistant') {
    return (
      <div className="space-y-6">
        <AiChatbotPanel
          lang={lang}
          patientLocation={liveLoc.address || user?.location || 'Detecting Live GPS...'}
          onBookDoctor={(docId) => handleBookDoctor(docId)}
        />
        {bookingDoctor && (
          <AppointmentBookingModal
            doctor={bookingDoctor}
            lang={lang}
            onClose={() => setBookingDoctor(null)}
            onBookingConfirmed={handleConfirmBooking}
          />
        )}
      </div>
    );
  }

  if (activeTab === 'records') {
    return (
      <MedicalRecordsSection
        consultations={consultations}
        lang={lang}
        userId={user?.id}
        patientName={patientName}
        patientLocation={user?.location}
        patientAge={user?.age}
      />
    );
  }

  if (activeTab === 'community') {
    return (
      <div className="space-y-6">
        <div className="ref-card p-6 border-l-4 border-[#0284C7] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              {lang === 'ta' ? 'இலவச மருத்துவ முகாம்கள்' : lang === 'hi' ? 'मुफ्त स्वास्थ्य शिविर' : 'Free Medical Camps Near You'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Qualified doctors organizing free rural outreach, orthopedic screenings, and free health consultation events.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-[#0284C7]">
            {communityCamps.filter((c) => c.status !== 'cancelled').length} Active Camps
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {communityCamps.filter((c) => c.status !== 'cancelled').map((camp) => {
            const isRegRequired = camp.registration_required !== 0 && camp.registration_required !== false;
            return (
              <div
                key={camp.id}
                className="ref-card overflow-hidden flex flex-col justify-between border border-sky-100 hover:shadow-md transition-shadow group"
              >
                {camp.camp_image && (
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={camp.camp_image}
                      alt={camp.title_en}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-3 left-3 flex gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black uppercase shadow-xs">
                        Free Camp
                      </span>
                      {!isRegRequired && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-bold shadow-xs">
                          Walk-in
                        </span>
                      )}
                    </div>
                  </div>
                )}
                <div className="p-5 space-y-3 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-semibold">
                    <span className="flex items-center gap-1 text-[#0284C7]">
                      <Calendar className="w-3.5 h-3.5" />
                      {camp.service_date}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      {camp.start_time && camp.end_time ? `${camp.start_time} - ${camp.end_time}` : camp.service_time}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2">
                    {camp.title_en}
                  </h3>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {camp.description}
                  </p>

                  <div className="p-3 bg-sky-50/60 rounded-xl space-y-1.5 text-xs text-slate-700 border border-sky-100/60">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900">
                      <Stethoscope className="w-3.5 h-3.5 text-[#0284C7]" />
                      <span>{camp.doctor_name || 'Dr. Specialist'}</span>
                      <span className="text-[10px] font-normal text-slate-500">
                        ({camp.specialization || camp.specialization_name || 'Specialist'})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600 truncate">
                      <span className="font-semibold text-slate-500 shrink-0">Venue:</span>
                      <span className="truncate">{camp.location} {camp.city ? `(${camp.city})` : ''}</span>
                    </div>
                    {camp.available_services && (
                      <div className="flex items-center gap-1.5 text-emerald-800 text-[11px] font-semibold truncate">
                        <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{camp.available_services}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-5 pt-0 space-y-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCamp(camp)}
                    className="w-full py-2 rounded-xl text-xs font-bold text-[#0284C7] bg-sky-50 hover:bg-sky-100 transition-colors cursor-pointer border border-sky-200"
                  >
                    View Camp Details
                  </button>

                  {isRegRequired ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/community-camps/${camp.id}/register`, { method: 'POST' });
                        alert('Registered successfully for medical camp!');
                        void loadData();
                      }}
                      disabled={camp.is_registered}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs ${
                        camp.is_registered
                          ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          : 'bg-[#0284C7] hover:bg-[#0369A1] text-white hover:shadow-md'
                      }`}
                    >
                      {camp.is_registered ? 'Registered ✓' : 'Register for Camp'}
                    </button>
                  ) : (
                    <div className="py-2 text-center text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-100">
                      Walk-in Allowed • No Registration Required
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {selectedCamp && (
          <CampDetailModal
            camp={selectedCamp}
            lang={lang}
            onClose={() => setSelectedCamp(null)}
            onRegister={async (campId) => {
              await apiFetch(`/api/community-camps/${campId}/register`, { method: 'POST' });
              alert('Registered successfully for medical camp!');
              await loadData();
              setSelectedCamp(null);
            }}
          />
        )}
      </div>
    );
  }

  // Meaningful Patient Statistics Calculation from real database records
  const uniqueConsultedDoctorIds = new Set(
    consultations
      .filter((c) => (c.doctor_id || c.doctor_name) && c.status !== 'cancelled')
      .map((c) => c.doctor_id || c.doctor_name)
  );
  const doctorsConsultedCount = uniqueConsultedDoctorIds.size;

  // Total appointments booked by the patient based on real database records
  const totalAppointmentsCount = consultations.filter((c) => c.status !== 'cancelled').length;

  // Upcoming appointments
  const upcomingAppointmentsCount = consultations.filter(
    (c) => c.status !== 'completed' && c.status !== 'cancelled'
  ).length;

  // Medical Records count (consultations with physician notes / clinical summaries)
  const medicalRecordsCount = consultations.filter(
    (c) => c.notes || c.status === 'completed'
  ).length;

  // Completed Consultations count
  const completedConsultationsCount = consultations.filter((c) => c.status === 'completed').length;

  // Display consultations (only real database records)
  const displayedConsultations = consultations;

  // ================= MAIN PATIENT DASHBOARD =================
  return (
    <div className="space-y-6">
      {/* 0. LIVE GPS LOCATION & ACCURACY STATUS BANNER */}
      {liveLoc.status === 'denied' || liveLoc.status === 'unavailable' || liveLoc.status === 'timeout' ? (
        <div className="p-4 sm:p-5 rounded-3xl bg-amber-50 border-2 border-amber-300 text-amber-900 shadow-sm space-y-2.5 animate-in fade-in">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 font-extrabold text-sm text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <span>Please turn on location to find hospitals and specialist doctors near you</span>
            </div>
            <button
              type="button"
              onClick={() => liveLoc.requestPosition()}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs cursor-pointer shadow-xs flex items-center gap-2 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry GPS Location</span>
            </button>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            {liveLoc.errorMessage || 'Accurate device GPS is required to list genuine nearby hospitals and calculate real distance in kilometers. To enable: Click the lock or settings icon in your browser address bar and set Location to "Allow".'}
          </p>
        </div>
      ) : liveLoc.status === 'granted' && liveLoc.coords ? (
        <div className="p-4 rounded-3xl bg-emerald-50/80 border border-emerald-200 text-emerald-950 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Navigation className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-emerald-900 uppercase tracking-wide">Live High-Accuracy Location Active</span>
                {liveLoc.accuracyMeters != null && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    ±{liveLoc.accuracyMeters} meters accuracy
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-slate-800 mt-0.5">
                {liveLoc.address}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => liveLoc.requestPosition()}
              className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-emerald-100/60 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Location</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-3xl bg-sky-50 border border-sky-200 text-sky-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold text-sky-900">
            <RefreshCw className="w-4 h-4 text-[#0284C7] animate-spin" />
            <span>Detecting high-accuracy device location via GPS...</span>
          </div>
          <button
            type="button"
            onClick={() => liveLoc.requestPosition()}
            className="px-3 py-1 rounded-xl bg-[#0284C7] text-white text-xs font-bold"
          >
            Allow Location
          </button>
        </div>
      )}

      {/* Real-time Connection Indicator & Helpline Bar */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              realtimeConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span>
            {realtimeConnected
              ? 'Real-Time Sync Active (Live Database Subscriptions)'
              : 'Connecting Real-Time Sync...'}
          </span>
        </div>
      </div>

      <HelplineIvrModal helplineNumber={helplineNumber} lang={lang} />

      {/* 1. TOP SECTION: Clean Patient Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Doctors Consulted */}
        <div
          onClick={() => onTabChange('doctors')}
          className="ref-card p-5 cursor-pointer hover:border-[#0284C7] hover:shadow-md transition-all group relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-teal-600 group-hover:text-white transition-all shadow-xs">
              <Stethoscope className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
              Directory
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {doctorsConsultedCount}
            </div>
            <div className="text-xs font-bold text-slate-700 mt-1">
              {copy.doctorsConsulted || 'Doctors Consulted'}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Specialists & primary physicians
            </p>
          </div>
        </div>

        {/* Card 2: Appointments Overview (Total appointments booked with doctors) */}
        <div
          onClick={() => onTabChange('appointments')}
          className="ref-card p-5 cursor-pointer hover:border-[#0284C7] hover:shadow-md transition-all group relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-100 text-[#0284C7] flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-[#0284C7] group-hover:text-white transition-all shadow-xs">
              <Calendar className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-100">
              Total Booked
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {totalAppointmentsCount}
            </div>
            <div className="text-xs font-bold text-slate-700 mt-1">
              {copy.nav.appointment || 'Appointments'}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Total doctor visits booked
            </p>
          </div>
        </div>

        {/* Card 3: Medical Records */}
        <div
          onClick={() => onTabChange('records')}
          className="ref-card p-5 cursor-pointer hover:border-[#0284C7] hover:shadow-md transition-all group relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-xs">
              <FileText className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
              Clinical Files
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {medicalRecordsCount}
            </div>
            <div className="text-xs font-bold text-slate-700 mt-1">
              {copy.medicalRecordsStat || 'Medical Records'}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Consultation history & prescriptions
            </p>
          </div>
        </div>

        {/* Card 4: Completed Consultations */}
        <div
          onClick={() => onTabChange('appointments')}
          className="ref-card p-5 cursor-pointer hover:border-[#0284C7] hover:shadow-md transition-all group relative overflow-hidden"
        >
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-xs">
              <CheckCircle className="w-6 h-6" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
              Completed
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-black text-slate-900 tracking-tight">
              {completedConsultationsCount}
            </div>
            <div className="text-xs font-bold text-slate-700 mt-1">
              {copy.completedConsultations || 'Completed Consultations'}
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Concluded treatment sessions
            </p>
          </div>
        </div>
      </div>

      {/* 2. MAIN CONTENT GRID: Left (Recent Consultations & Appointments) + Right (Popular Doctors) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (8 cols): Recent Consultations & Appointments */}
        <div className="lg:col-span-8 space-y-6">
          <div className="ref-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  {copy.appointmentActivity}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Recent doctor appointments and scheduled telehealth sessions
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTabChange('appointments')}
                className="text-xs font-bold text-[#0284C7] hover:text-[#0369A1] hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>{copy.actions.viewAll}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-sky-100 text-[11px] font-semibold">
                    <th className="pb-3">Patient</th>
                    <th className="pb-3">Doctor</th>
                    <th className="pb-3">Date</th>
                    <th className="pb-3">Visit Time</th>
                    <th className="pb-3">Type</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50 text-slate-700">
                  {displayedConsultations.slice(0, 5).map((c, i) => (
                    <tr key={c.id || i} className="hover:bg-sky-50/50 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 flex items-center gap-2">
                        <img
                          src={
                            user?.avatar_url ||
                            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'
                          }
                          alt={patientName}
                          className="w-7 h-7 rounded-full object-cover border border-sky-100 shrink-0"
                        />
                        <span className="truncate max-w-[120px]">{patientName}</span>
                      </td>
                      <td className="py-3 text-slate-800 font-medium">
                        {c.doctor_name || 'Dr. Rajesh Kumar'}
                      </td>
                      <td className="py-3 text-slate-500 whitespace-nowrap">
                        {c.scheduled_at?.slice(0, 10) || '2026-11-20'}
                      </td>
                      <td className="py-3 text-slate-500 whitespace-nowrap">
                        {c.scheduled_at && c.scheduled_at.includes('T')
                          ? new Date(c.scheduled_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '10:30 AM'}
                      </td>
                      <td className="py-3">
                        <span className="capitalize px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-[#0284C7] inline-flex items-center gap-1">
                          {c.consultation_type === 'video' || c.consultation_type === 'teleconsult' ? (
                            <>
                              <Video className="w-3 h-3 text-teal-600" />
                              <span>Video</span>
                            </>
                          ) : (
                            <>
                              <Stethoscope className="w-3 h-3 text-[#0284C7]" />
                              <span>In-Person</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            c.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                              : c.status === 'cancelled'
                              ? 'bg-rose-50 text-rose-700 border border-rose-100'
                              : 'bg-sky-50 text-[#0284C7] border border-sky-200'
                          }`}
                        >
                          {c.status === 'completed'
                            ? 'Completed'
                            : c.status === 'cancelled'
                            ? 'Cancelled'
                            : 'Confirmed'}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onTabChange('appointments')}
                          className="text-[#0284C7] hover:text-[#0369A1] hover:underline font-bold text-[11px] cursor-pointer"
                        >
                          {copy.actions.view}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {displayedConsultations.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                        No appointments booked yet. Click on "Doctors" or "Appointments" to schedule your first visit.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Popular Doctors Only */}
        <div className="lg:col-span-4 space-y-6">
          <div className="ref-doctor-list-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-sm">{copy.popularDoctors}</h3>
              <span
                onClick={() => onTabChange('doctors')}
                className="text-sky-300 text-xs font-bold hover:underline cursor-pointer"
              >
                {copy.actions.viewAll}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-sky-200/80 border-b border-sky-800/80 pb-2 font-medium">
              <span>Doctor Name</span>
              <span>Status</span>
            </div>

            <div className="space-y-3">
              {doctors.slice(0, 5).map((doc, idx) => {
                const isAvailable = idx % 2 === 1;
                return (
                  <div key={doc.id} className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={doc.avatar_url}
                        alt={doc.full_name}
                        className="w-8 h-8 rounded-full object-cover border border-sky-700 shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-white truncate max-w-[120px]">
                          {doc.full_name}
                        </div>
                        <div className="text-[10px] text-sky-300/80 truncate max-w-[120px]">
                          {doc.specialization_name}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleBookDoctor(doc.id)}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                        isAvailable
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30'
                          : 'bg-sky-950 text-sky-400 border border-sky-800 hover:text-white'
                      }`}
                    >
                      {isAvailable ? copy.actions.available : copy.actions.book}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Free Medical Camps Near You (Patient Dashboard Section) */}
      {communityCamps.filter((c) => c.status !== 'cancelled').length > 0 && (
        <div className="ref-card p-6 border border-sky-100 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="font-bold text-slate-900 text-base">Free Medical Camps Near You</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Community medical camps organized by verified specialists with free health screenings and consultations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange('community')}
              className="text-[#0284C7] hover:text-[#0369A1] text-xs font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View All Camps</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {communityCamps
              .filter((c) => c.status !== 'cancelled')
              .slice(0, 3)
              .map((camp) => {
                const isRegRequired = camp.registration_required !== 0 && camp.registration_required !== false;
                return (
                  <div
                    key={camp.id}
                    className="p-4 rounded-2xl bg-gradient-to-br from-sky-50/70 via-white to-teal-50/40 border border-sky-100/80 hover:border-sky-300 transition-all shadow-xs hover:shadow-md flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800">
                          Free Camp
                        </span>
                        <span className="text-[11px] font-bold text-[#0284C7]">
                          {camp.service_date}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-1">
                        {camp.title_en}
                      </h4>

                      <div className="text-xs text-slate-600 space-y-1">
                        <div className="flex items-center gap-1 font-semibold text-slate-800">
                          <Stethoscope className="w-3.5 h-3.5 text-[#0284C7]" />
                          <span>{camp.doctor_name || 'Dr. Specialist'}</span>
                          <span className="text-[10px] text-slate-500 font-normal">
                            ({camp.specialization || camp.specialization_name || 'Specialist'})
                          </span>
                        </div>
                        <div className="text-slate-500 text-[11px] truncate">
                          Venue: {camp.location} {camp.city ? `• ${camp.city}` : ''}
                        </div>
                      </div>

                      {camp.available_services && (
                        <div className="text-[11px] text-emerald-700 bg-emerald-50/60 p-2 rounded-lg truncate font-medium">
                          ✓ {camp.available_services}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 mt-2 border-t border-sky-100/60 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCamp(camp)}
                        className="flex-1 py-1.5 rounded-xl text-xs font-bold text-[#0284C7] bg-white hover:bg-sky-50 border border-sky-200 transition-colors cursor-pointer text-center"
                      >
                        Details
                      </button>
                      {isRegRequired ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/community-camps/${camp.id}/register`, { method: 'POST' });
                            alert('Registered successfully for medical camp!');
                            void loadData();
                          }}
                          disabled={camp.is_registered}
                          className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-center ${
                            camp.is_registered
                              ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              : 'bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-xs'
                          }`}
                        >
                          {camp.is_registered ? 'Registered ✓' : 'Register'}
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-700 px-2 py-1 bg-emerald-50 rounded-lg">
                          Walk-in
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Booking Modal */}
      {bookingDoctor && (
        <AppointmentBookingModal
          doctor={bookingDoctor}
          lang={lang}
          onClose={() => setBookingDoctor(null)}
          onBookingConfirmed={handleConfirmBooking}
        />
      )}

      {/* Video Call Modal */}
      {activeVideoCallDoctor && (
        <VideoConsultationModal
          doctor={activeVideoCallDoctor}
          onEndCall={() => setActiveVideoCallDoctor(null)}
        />
      )}

      {/* Camp Detail Modal */}
      {selectedCamp && (
        <CampDetailModal
          camp={selectedCamp}
          lang={lang}
          onClose={() => setSelectedCamp(null)}
          onRegister={async (campId) => {
            await apiFetch(`/api/community-camps/${campId}/register`, { method: 'POST' });
            alert('Registered successfully for medical camp!');
            await loadData();
            setSelectedCamp(null);
          }}
        />
      )}
    </div>
  );
};
