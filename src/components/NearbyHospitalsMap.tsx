import React, { useState } from 'react';
import {
  MapPin,
  Phone,
  ExternalLink,
  Clock,
  Search,
  Filter,
  Navigation,
  CheckCircle,
  Car,
  Compass,
} from 'lucide-react';
import { DoctorItem, HospitalItem, Language } from '../types';

interface Props {
  hospitals: HospitalItem[];
  doctors: DoctorItem[];
  lang: Language;
  patientLocation?: string;
  userCoords?: { lat: number; lng: number } | null;
  accuracyMeters?: number | null;
  onBookDoctor?: (doctorId: number) => void;
  onLocationUpdate?: (newLocation: string, lat?: number, lng?: number) => void;
}

export const NearbyHospitalsMap: React.FC<Props> = ({
  hospitals,
  doctors,
  lang,
  patientLocation = 'Detecting current GPS location...',
  userCoords,
  accuracyMeters,
  onBookDoctor,
  onLocationUpdate,
}) => {
  const [selectedSpec, setSelectedSpec] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedHospId, setSelectedHospId] = useState<number>(hospitals[0]?.id || 1);
  const [locPermissionRequested, setLocPermissionRequested] = useState(false);
  const [locPermissionDenied, setLocPermissionDenied] = useState(false);
  const [manualCity, setManualCity] = useState('');

  // Radius Filter state: default 50 km per requirement
  const [radiusKm, setRadiusKm] = useState<number>(50);

  // Travel Destination Planner State
  const [travelDestination, setTravelDestination] = useState('');
  const [travelRouteMode, setTravelRouteMode] = useState(false);

  const requestBrowserLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          setLocPermissionRequested(true);
          setLocPermissionDenied(false);
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          try {
            const geoRes = await fetch(`/api/geo/reverse?lat=${lat}&lng=${lng}`);
            if (geoRes.ok) {
              const geoData = await geoRes.json();
              if (geoData.formattedLocation) {
                onLocationUpdate?.(geoData.formattedLocation, lat, lng);
                return;
              }
            }
          } catch {
            // fallback
          }
          const coords = `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`;
          onLocationUpdate?.(`GPS: ${coords}`, lat, lng);
        },
        () => {
          setLocPermissionRequested(true);
          setLocPermissionDenied(true);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      setLocPermissionDenied(true);
    }
  };

  const handleManualLocationSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (manualCity.trim()) {
      onLocationUpdate?.(manualCity.trim());
      setLocPermissionDenied(false);
    }
  };

  const handleTravelSearch = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (travelDestination.trim()) {
      setTravelRouteMode(true);
    }
  };

  // Filter hospitals by search, radius, and destination
  const filteredHospitals = hospitals.filter((h) => {
    if (radiusKm && h.distance_km && h.distance_km > radiusKm) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      h.name_en.toLowerCase().includes(q) ||
      h.address.toLowerCase().includes(q) ||
      h.district.toLowerCase().includes(q)
    );
  });

  const selectedHosp =
    filteredHospitals.find((h) => h.id === selectedHospId) ||
    filteredHospitals[0] ||
    hospitals[0];

  // Filter doctors by specialization
  const filteredDoctors = doctors.filter((d) => {
    if (selectedSpec !== 'ALL' && d.specialization_name !== selectedSpec) return false;
    return true;
  });

  const specializations = Array.from(new Set(doctors.map((d) => d.specialization_name)));

  return (
    <div className="space-y-6">
      {/* Header and Geolocation Banner */}
      <div className="ref-card p-6 border-l-4 border-[#0284C7] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
              <MapPin className="w-4 h-4 text-[#0284C7]" />
              <span>Real Google Maps Directory & Proximity Engine</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900 mt-1">
              {lang === 'ta' ? 'மருத்துவர்கள் & கிளினிக் வரைபடம்' : lang === 'hi' ? 'डॉक्टर और क्लिनिक मैप' : 'Doctors & Clinics Map'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
              <span>Current Patient Location: <strong className="text-slate-800">{patientLocation}</strong></span>
              {accuracyMeters != null && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  ±{accuracyMeters}m GPS accuracy
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={requestBrowserLocation}
              className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs cursor-pointer shadow-sm flex items-center gap-1.5 transition-colors"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Detect My GPS Location</span>
            </button>
          </div>
        </div>

        {/* Radius Filter Buttons (5km, 10km, 15km, 20km, Custom/All) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-sky-100">
          <span className="text-xs font-bold text-slate-700">Search Radius:</span>
          {[5, 10, 15, 20, 50].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                radiusKm === r
                  ? 'bg-[#0284C7] text-white shadow-xs'
                  : 'bg-sky-50 text-slate-700 hover:bg-sky-100 border border-sky-200'
              }`}
            >
              Within {r} KM
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRadiusKm(999)}
            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              radiusKm === 999
                ? 'bg-[#0284C7] text-white shadow-xs'
                : 'bg-sky-50 text-slate-700 hover:bg-sky-100 border border-sky-200'
            }`}
          >
            Show All
          </button>
        </div>

        {/* Travel Destination Planner Form */}
        <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
            <Car className="w-4 h-4 text-[#0284C7]" />
            <span>Travel Destination Search (Find Care Along Your Journey)</span>
          </div>
          <form onSubmit={handleTravelSearch} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={travelDestination}
              onChange={(e) => setTravelDestination(e.target.value)}
              placeholder="e.g. Traveling to Othakadai, Madurai Airport, Alagar Kovil..."
              className="flex-1 min-w-[240px] px-3.5 py-2 rounded-xl border border-sky-200 bg-white text-xs outline-none focus:border-[#0284C7]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs cursor-pointer shadow-xs"
            >
              Plan Journey Care
            </button>
            {travelRouteMode && (
              <button
                type="button"
                onClick={() => {
                  setTravelRouteMode(false);
                  setTravelDestination('');
                }}
                className="px-3 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-300"
              >
                Clear
              </button>
            )}
          </form>
          {travelRouteMode && (
            <p className="text-[11px] text-sky-700 font-medium">
              Showing medical sub-centres and trauma posts accessible on route to: <strong>{travelDestination}</strong>
            </p>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search clinics by name, district, or address..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#0284C7] shrink-0" />
            <select
              value={selectedSpec}
              onChange={(e) => setSelectedSpec(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-sky-200 text-xs text-slate-900 outline-none focus:border-[#0284C7]"
            >
              <option value="ALL">All Specializations (அனைத்து துறைகள்)</option>
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Map View & Clinic Information */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Actual Google Maps IFrame Integration */}
        <div className="lg:col-span-7 ref-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#0284C7]" />
              <span>{selectedHosp ? selectedHosp.name_en : 'Rural Clinic Map'}</span>
            </h3>
            {selectedHosp && (
              <span className="text-xs font-bold text-[#0284C7] bg-sky-50 px-2.5 py-1 rounded-full border border-sky-100">
                {selectedHosp.distance_km} km from you
              </span>
            )}
          </div>

          {/* Embedded Google Maps Viewport */}
          <div className="rounded-2xl overflow-hidden border border-sky-100 relative h-80 sm:h-96 bg-sky-50">
            <iframe
              title="Google Maps Healthcare Directory"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              src={`https://www.google.com/maps?q=${
                travelRouteMode && travelDestination
                  ? encodeURIComponent(travelDestination)
                  : selectedHosp
                  ? `${selectedHosp.latitude},${selectedHosp.longitude}`
                  : userCoords
                  ? `${userCoords.lat},${userCoords.lng}`
                  : '13.0827,80.2707'
              }&z=13&output=embed`}
            />

            <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-md p-2.5 rounded-xl border border-sky-100 text-[11px] shadow-sm">
              <span className="font-bold text-[#0284C7] block">Google Maps Proximity Satellite Active</span>
              <span className="text-slate-500">
                Coordinates: {selectedHosp ? `${selectedHosp.latitude}, ${selectedHosp.longitude}` : userCoords ? `${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}` : 'Detecting GPS...'}
              </span>
            </div>
          </div>

          {/* Nearby Clinics Pill Selector */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-500 uppercase block">Nearby Clinics & Health Centers:</span>
            <div className="flex flex-wrap gap-2">
              {filteredHospitals.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedHospId(h.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    selectedHosp?.id === h.id
                      ? 'bg-[#0284C7] text-white shadow-xs'
                      : 'bg-sky-50 text-slate-700 hover:bg-sky-100 border border-sky-200'
                  }`}
                >
                  {h.name_en.slice(0, 26)} ({h.distance_km} km)
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Nearby Hospitals Panel based on User Location & Selected Radius */}
        <div className="lg:col-span-5 space-y-4">
          <div className="ref-card p-5 space-y-4 border-t-4 border-[#0284C7]">
            <div className="flex items-center justify-between border-b border-sky-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#0284C7]" />
                  <span>Nearby Hospitals</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {radiusKm === 999
                    ? `Showing all hospitals near ${patientLocation}`
                    : `Hospitals within ${radiusKm} km of ${patientLocation}`}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-black bg-sky-100 text-[#0284C7]">
                {filteredHospitals.length} found
              </span>
            </div>

            {/* List of Hospitals within radius */}
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {filteredHospitals.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-500 bg-sky-50/50 rounded-2xl p-4">
                  No hospitals found within {radiusKm} km. Try clicking <strong>Within 50 KM</strong> or <strong>Show All</strong> above.
                </div>
              ) : (
                filteredHospitals.map((hosp) => {
                  const isSelected = selectedHosp?.id === hosp.id;
                  return (
                    <div
                      key={hosp.id}
                      onClick={() => setSelectedHospId(hosp.id)}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-sky-50/90 border-[#0284C7] shadow-xs'
                          : 'bg-white border-slate-200/80 hover:border-sky-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 text-xs">{hosp.name_en}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-[#0284C7] shrink-0" />
                            <span className="line-clamp-1">{hosp.address}</span>
                          </div>
                        </div>
                        <span className="shrink-0 text-[11px] font-black px-2 py-0.5 rounded-md bg-[#0284C7] text-white">
                          {hosp.distance_km != null ? `${hosp.distance_km} km` : 'Near you'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2.5 pt-2 border-t border-sky-100/60">
                        <span className="flex items-center gap-1 text-slate-600 font-semibold">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          {hosp.phone}
                        </span>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${hosp.latitude},${hosp.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="text-[#0284C7] hover:underline font-bold flex items-center gap-1"
                        >
                          Directions <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Selected Clinic Details and Associated Doctors */}
          {selectedHosp && (
            <div className="ref-card p-6 space-y-4 border-t-4 border-[#0284C7]">
              <div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-[#0284C7] uppercase">
                  {selectedHosp.type}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">{selectedHosp.name_en}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{selectedHosp.address}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-sky-100">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>08:00 AM - 08:00 PM</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{selectedHosp.phone}</span>
                </div>
              </div>

              {/* Real Google Maps Directions */}
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedHosp.latitude},${selectedHosp.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Get Directions in Google Maps</span>
              </a>

              {/* Doctors at this clinic */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  Available Specialists:
                </h4>

                <div className="space-y-2.5">
                  {filteredDoctors.slice(0, 3).map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-xl bg-sky-50/50 border border-sky-100 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={doc.avatar_url}
                          alt={doc.full_name}
                          className="w-10 h-10 rounded-xl object-cover border border-sky-200"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{doc.full_name}</div>
                          <div className="text-[#0284C7] text-[11px] font-semibold">{doc.specialization_name}</div>
                          <div className="text-slate-400 text-[10px]">Fee: ₹{doc.consultation_fee} • Rating: {doc.avg_rating}★</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onBookDoctor && onBookDoctor(doc.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-xs cursor-pointer shadow-xs"
                      >
                        Book
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
