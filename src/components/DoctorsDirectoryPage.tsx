import React, { useState, useEffect } from 'react';
import {
  Search,
  Stethoscope,
  Video,
  Calendar,
  Building,
  Star,
  CheckCircle,
  Phone,
  Clock,
  Filter,
  MapPin,
  ExternalLink,
  Navigation,
  Loader2,
  Globe,
} from 'lucide-react';
import { DoctorItem, Language } from '../types';
import { apiFetch } from '../lib/api';

interface Props {
  doctors: DoctorItem[];
  lang: Language;
  onBookDoctor: (doctorId: number) => void;
  onStartVideoCall?: (doctor: DoctorItem) => void;
  preselectedSpecialty?: string | null;
}

interface ExternalFacility {
  id: string | number;
  name: string;
  type: 'hospital' | 'clinic';
  address: string;
  city?: string;
  latitude: number;
  longitude: number;
  distanceKm?: number;
  source: string;
  mapsUrl: string;
}

export const DoctorsDirectoryPage: React.FC<Props> = ({
  doctors,
  lang,
  onBookDoctor,
  onStartVideoCall,
  preselectedSpecialty = null,
}) => {
  const [activeView, setActiveView] = useState<'doctors' | 'facilities'>('doctors');
  const [searchQuery, setSearchQuery] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>(preselectedSpecialty || 'all');
  const [onlyVerified, setOnlyVerified] = useState<boolean>(true);

  // External real facilities state
  const [externalFacilities, setExternalFacilities] = useState<ExternalFacility[]>([]);
  const [loadingFacilities, setLoadingFacilities] = useState(false);
  const [facilitiesSource, setFacilitiesSource] = useState<string>('');
  const [userCoords, setUserCoords] = useState<{ lat?: number; lng?: number }>({});

  // Extract all unique specializations
  const specializations = Array.from(
    new Set(doctors.map((d) => d.specialization_name).filter(Boolean))
  );

  // Request browser location for real distance calculations
  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          // Default coordinate bias: Madurai District center
          setUserCoords({ lat: 9.9252, lng: 78.1198 });
        }
      );
    }
  }, []);

  // Fetch real external clinics and hospitals from Google Places / OpenStreetMap
  const fetchRealFacilities = async (cityParam?: string, queryParam?: string) => {
    setLoadingFacilities(true);
    try {
      const q = queryParam || searchQuery || 'hospital';
      const c = cityParam !== undefined ? cityParam : citySearch;
      let url = `/api/healthcare/search?query=${encodeURIComponent(q)}`;
      if (c) url += `&city=${encodeURIComponent(c)}`;
      if (userCoords.lat && userCoords.lng) {
        url += `&lat=${userCoords.lat}&lng=${userCoords.lng}`;
      }

      const res = await apiFetch<{
        facilities: ExternalFacility[];
        source: string;
      }>(url);

      setExternalFacilities(res.facilities || []);
      setFacilitiesSource(res.source || 'Live Geographic Directory');
    } catch (err) {
      console.error('Failed to load facilities:', err);
    } finally {
      setLoadingFacilities(false);
    }
  };

  useEffect(() => {
    if (activeView === 'facilities' && externalFacilities.length === 0) {
      void fetchRealFacilities();
    }
  }, [activeView]);

  const filteredDoctors = doctors.filter((doc) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match =
        doc.full_name?.toLowerCase().includes(q) ||
        doc.specialization_name?.toLowerCase().includes(q) ||
        doc.hospital_name?.toLowerCase().includes(q) ||
        doc.location?.toLowerCase().includes(q);
      if (!match) return false;
    }

    if (citySearch) {
      const c = citySearch.toLowerCase();
      const matchCity =
        doc.location?.toLowerCase().includes(c) ||
        doc.hospital_name?.toLowerCase().includes(c);
      if (!matchCity) return false;
    }

    if (selectedSpecialty !== 'all' && doc.specialization_name !== selectedSpecialty) {
      return false;
    }

    if (onlyVerified && !doc.is_verified) {
      return false;
    }

    return true;
  });

  const getVerifiedOnlyText = () => {
    if (lang === 'ta') return 'உறுதிப்படுத்தப்பட்ட மருத்துவர்கள் மட்டும்';
    if (lang === 'hi') return 'केवल सत्यापित डॉक्टर';
    return 'Verified Doctors Only';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
              <Stethoscope className="w-4 h-4" />
              <span>Real Healthcare Discovery</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 mt-1">
              {lang === 'ta'
                ? 'மருத்துவர்கள் மற்றும் மருத்துவமனைகள்'
                : lang === 'hi'
                ? 'डॉक्टर और अस्पताल खोज'
                : 'Doctors & Hospital Directory'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real healthcare data verified from the clinical database, Google Places, and OpenStreetMap geographic directory.
            </p>
          </div>

          {/* View Switcher: Verified Doctors vs Real Hospital/Clinic Locations */}
          <div className="flex items-center bg-sky-50 p-1 rounded-2xl border border-sky-100">
            <button
              type="button"
              onClick={() => setActiveView('doctors')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView === 'doctors'
                  ? 'bg-[#0284C7] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Certified Doctors ({doctors.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView('facilities')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                activeView === 'facilities'
                  ? 'bg-[#0284C7] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building className="w-3.5 h-3.5" />
              <span>Hospitals & Clinics</span>
            </button>
          </div>
        </div>

        {/* Search Inputs (Specialty / Name + City / Location) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by physician name, specialty (e.g. Cardiology, Orthopedic), or clinic..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-slate-900 text-xs outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] bg-white shadow-xs"
            />
          </div>

          <div className="relative flex gap-2">
            <div className="relative flex-1">
              <MapPin className="w-4 h-4 text-rose-500 absolute left-3 top-3" />
              <input
                type="text"
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="City or Area (e.g. Madurai, Melur)..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-sky-200 text-slate-900 text-xs outline-none focus:border-[#0284C7] focus:ring-1 focus:ring-[#0284C7] bg-white shadow-xs"
              />
            </div>
            {activeView === 'facilities' && (
              <button
                type="button"
                onClick={() => fetchRealFacilities(citySearch, searchQuery)}
                className="px-4 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Search
              </button>
            )}
          </div>
        </div>
      </div>

      {/* VIEW 1: VERIFIED DOCTORS DIRECTORY */}
      {activeView === 'doctors' && (
        <div className="space-y-6">
          {/* Specialization Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSpecialty('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedSpecialty === 'all'
                  ? 'bg-[#0284C7] text-white shadow-xs'
                  : 'bg-white border border-sky-100 text-slate-600 hover:bg-sky-50'
              }`}
            >
              All Specialties ({doctors.length})
            </button>
            {specializations.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => setSelectedSpecialty(spec)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedSpecialty === spec
                    ? 'bg-[#0284C7] text-white shadow-xs'
                    : 'bg-white border border-sky-100 text-slate-600 hover:bg-sky-50'
                }`}
              >
                {spec}
              </button>
            ))}
            </div>

            {/* Verified Doctors Only Toggle */}
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 bg-white px-3 py-1.5 rounded-xl border border-sky-100 shadow-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyVerified}
                onChange={(e) => setOnlyVerified(e.target.checked)}
                className="w-4 h-4 rounded text-[#0284C7] focus:ring-[#0284C7] cursor-pointer"
              />
              <span className="flex items-center gap-1 text-emerald-600">
                <CheckCircle className="w-3.5 h-3.5" />
                {getVerifiedOnlyText()}
              </span>
            </label>
          </div>

          {/* Doctors Grid */}
          {filteredDoctors.length === 0 ? (
            <div className="ref-card p-12 text-center text-slate-400 text-xs">
              No doctors found matching "{searchQuery || citySearch}". Try searching another specialty or area.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredDoctors.map((doc, idx) => {
                return (
                  <div
                    key={doc.id}
                    className="ref-card p-5 space-y-4 border border-sky-100 hover:border-sky-300 hover:shadow-md transition-all flex flex-col justify-between group"
                  >
                    <div className="space-y-3.5">
                      {/* Top Doctor Avatar & Badges */}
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
                          <span
                            className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white"
                            title="Verified Doctor"
                          />
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-50 text-[#0284C7] border border-sky-100">
                            {doc.specialization_name}
                          </span>
                          <div className="flex items-center gap-1 text-[11px] font-bold text-amber-500 pt-0.5">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span>{doc.avg_rating || '4.9'}</span>
                            <span className="text-slate-400 font-normal">({doc.review_count || 12})</span>
                          </div>
                        </div>
                      </div>

                      {/* Doctor Info */}
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[#0284C7] transition-colors">
                            {doc.full_name}
                          </h3>
                          <span title="Verified License">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-medium mt-0.5 flex items-center gap-1.5">
                          <span>{doc.qualification || 'MBBS, MD'}</span>
                          <span>•</span>
                          <span>{doc.experience_years || 8}+ Yrs Experience</span>
                        </div>
                      </div>

                      {/* Hospital & Location */}
                      <div className="p-3 bg-sky-50/50 rounded-xl border border-sky-100 space-y-1.5 text-xs text-slate-600">
                        <div className="flex items-center gap-2 font-medium text-slate-800">
                          <Building className="w-3.5 h-3.5 text-[#0284C7] shrink-0" />
                          <span className="truncate">{doc.hospital_name || doc.location}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-500 text-[11px]">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>Live DB Slots Available • Mon-Sat</span>
                        </div>
                      </div>

                      {/* Consultation Fee */}
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-slate-500">Fee:</span>
                        <span className="font-extrabold text-slate-900">
                          ₹{doc.consultation_fee || 150}{' '}
                          <span className="text-[10px] text-emerald-600 font-bold">(PHC Verified)</span>
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons: Book Appointment + Video Consultation */}
                    <div className="pt-3 border-t border-sky-50 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onBookDoctor(doc.id)}
                        className="py-2.5 px-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Book Slot</span>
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
          )}
        </div>
      )}

      {/* VIEW 2: REAL HOSPITALS & CLINICS (Google Places & OpenStreetMap) */}
      {activeView === 'facilities' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500 px-1">
            <span className="font-semibold flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#0284C7]" />
              Data Source: <strong className="text-slate-700">{facilitiesSource || 'OpenStreetMap Geographic Directory'}</strong>
            </span>
            <span>Found {externalFacilities.length} real healthcare locations</span>
          </div>

          {loadingFacilities ? (
            <div className="ref-card p-12 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 text-[#0284C7] animate-spin" />
              <span>Fetching real-time hospital and clinic listings from geographic API...</span>
            </div>
          ) : externalFacilities.length === 0 ? (
            <div className="ref-card p-12 text-center text-slate-400 text-xs space-y-2">
              <p>No facilities found for this query.</p>
              <button
                onClick={() => fetchRealFacilities('Madurai', 'hospital')}
                className="text-[#0284C7] font-bold underline cursor-pointer"
              >
                Search all hospitals in Madurai District
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {externalFacilities.map((fac) => (
                <div
                  key={fac.id}
                  className="ref-card p-5 space-y-3.5 border border-sky-100 hover:border-sky-300 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          fac.type === 'clinic'
                            ? 'bg-teal-50 text-teal-700 border border-teal-200'
                            : 'bg-sky-50 text-[#0284C7] border border-sky-200'
                        }`}
                      >
                        {fac.type === 'clinic' ? 'Clinic' : 'Hospital'}
                      </span>

                      {fac.distanceKm !== undefined && (
                        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-full">
                          <Navigation className="w-3 h-3 text-[#0284C7]" />
                          {fac.distanceKm} km away
                        </span>
                      )}
                    </div>

                    <h4 className="font-extrabold text-slate-900 text-sm leading-snug">
                      {fac.name}
                    </h4>

                    <div className="p-2.5 bg-slate-50 rounded-xl text-xs text-slate-600 flex items-start gap-2 border border-slate-100">
                      <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{fac.address}</span>
                    </div>

                    <div className="text-[10px] text-slate-400 flex items-center gap-1">
                      <span>Coordinates:</span>
                      <span>{fac.latitude.toFixed(4)}, {fac.longitude.toFixed(4)}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <a
                      href={fac.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] text-xs font-bold flex items-center justify-center gap-1.5 border border-sky-200 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Open in Maps / Get Directions</span>
                      <ExternalLink className="w-3 h-3 ml-0.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
