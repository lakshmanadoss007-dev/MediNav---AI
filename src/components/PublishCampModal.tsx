import React, { useState } from 'react';
import {
  X,
  Calendar,
  Stethoscope,
  Users,
  CheckCircle,
  AlertCircle,
  FileText,
  Phone,
  Building,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

interface CampFormModalProps {
  doctorName: string;
  doctorSpecialization: string;
  campToEdit?: any | null;
  onClose: () => void;
  onCampSaved: () => void;
}

export const PublishCampModal: React.FC<CampFormModalProps> = ({
  doctorName,
  doctorSpecialization,
  campToEdit,
  onClose,
  onCampSaved,
}) => {
  const isEditing = Boolean(campToEdit?.id);

  const defaultAddress = campToEdit?.address ?? (campToEdit?.location || '');
  const [formData, setFormData] = useState({
    titleEn: campToEdit?.title_en || '',
    specialization: campToEdit?.specialization || doctorSpecialization || 'General Medicine',
    serviceDate: campToEdit?.service_date || new Date().toISOString().slice(0, 10),
    startTime: campToEdit?.start_time || '09:30 AM',
    endTime: campToEdit?.end_time || '02:00 PM',
    location: campToEdit?.location || '',
    address: defaultAddress,
    city: campToEdit?.city || '',
    description: campToEdit?.description || '',
    availableServices:
      campToEdit?.available_services ||
      'Free General Consultation, Blood Pressure & Sugar Screening, Basic Medicines',
    contactDetails: campToEdit?.contact_details || '+91-94431-22001',
    registrationRequired:
      campToEdit?.registration_required !== undefined
        ? Boolean(campToEdit.registration_required)
        : true,
    registrationLimit: campToEdit?.registration_limit || 100,
    campImage:
      campToEdit?.camp_image ||
      'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=600&q=80',
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    // Validation
    if (!formData.titleEn.trim()) {
      setErrorMsg('Please enter a Medical Camp Title.');
      return;
    }
    if (!formData.serviceDate) {
      setErrorMsg('Please choose the Camp Date.');
      return;
    }
    if (!formData.location.trim()) {
      setErrorMsg('Please enter the Hospital/Clinic or Venue Name.');
      return;
    }
    if (!formData.address.trim()) {
      setErrorMsg('Please enter the Full Address.');
      return;
    }
    if (!formData.city.trim()) {
      setErrorMsg('Please enter the City or Area.');
      return;
    }
    if (!formData.description.trim()) {
      setErrorMsg('Please provide a brief Camp Description.');
      return;
    }
    if (!formData.availableServices.trim()) {
      setErrorMsg('Please mention the Services Offered.');
      return;
    }
    if (!formData.contactDetails.trim()) {
      setErrorMsg('Please provide Contact Information.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEditing) {
        await apiFetch(`/api/doctor/community-camps/${campToEdit.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            titleEn: formData.titleEn,
            specialization: formData.specialization,
            description: formData.description,
            serviceDate: formData.serviceDate,
            startTime: formData.startTime,
            endTime: formData.endTime,
            location: formData.location,
            address: formData.address,
            city: formData.city,
            availableServices: formData.availableServices,
            contactDetails: formData.contactDetails,
            registrationLimit: Number(formData.registrationLimit) || 100,
            registrationRequired: formData.registrationRequired ? 1 : 0,
          }),
        });
        setSuccessMsg('Medical camp updated successfully!');
      } else {
        await apiFetch('/api/doctor/community-camps', {
          method: 'POST',
          body: JSON.stringify({
            titleEn: formData.titleEn,
            specialization: formData.specialization,
            description: formData.description,
            serviceDate: formData.serviceDate,
            startTime: formData.startTime,
            endTime: formData.endTime,
            location: formData.location,
            address: formData.address,
            city: formData.city,
            availableServices: formData.availableServices,
            contactDetails: formData.contactDetails,
            registrationLimit: Number(formData.registrationLimit) || 100,
            registrationRequired: formData.registrationRequired ? 1 : 0,
            campImage: formData.campImage,
          }),
        });
        setSuccessMsg('Free medical camp published successfully!');
      }

      setTimeout(() => {
        onCampSaved();
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save medical camp. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl overflow-hidden border border-sky-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-sky-600 to-[#0284C7] text-white flex items-center justify-between shrink-0">
          <div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 text-white inline-block mb-1">
              {isEditing ? 'Update Camp' : 'New Free Camp Initiative'}
            </span>
            <h2 className="text-xl font-bold">
              {isEditing ? 'Edit Medical Camp' : 'Publish Free Medical Camp'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Alerts */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2 shrink-0">
            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs text-slate-700">
          {/* Camp Title */}
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              Medical Camp Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="titleEn"
              value={formData.titleEn}
              onChange={handleChange}
              placeholder="e.g. Free Rural Orthopedic Screening & Diabetes Camp"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
              required
            />
          </div>

          {/* Doctor Name (Auto-filled) & Specialization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Doctor Name (Auto-filled)
              </label>
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 font-medium">
                <Stethoscope className="w-4 h-4 text-[#0284C7]" />
                <span>{doctorName}</span>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Medical Specialization <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="specialization"
                value={formData.specialization}
                onChange={handleChange}
                placeholder="e.g. Orthopedics / General Medicine"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                required
              />
            </div>
          </div>

          {/* Date, Start Time, End Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Camp Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  name="serviceDate"
                  value={formData.serviceDate}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Start Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="startTime"
                value={formData.startTime}
                onChange={handleChange}
                placeholder="e.g. 09:30 AM"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                End Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="endTime"
                value={formData.endTime}
                onChange={handleChange}
                placeholder="e.g. 02:00 PM"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                required
              />
            </div>
          </div>

          {/* Venue Name, City, Full Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Hospital/Clinic or Venue Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="e.g. Melur Panchayat Community Center"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                City / Area <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="e.g. Melur, Madurai Rural"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-800 mb-1">
              Full Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              placeholder="e.g. Main Bus Stand Road, Near Post Office, Melur"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
              required
            />
          </div>

          {/* Camp Description */}
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              Camp Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe the medical camp purpose, target groups, and instructions for patients..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm resize-none"
              required
            />
          </div>

          {/* Services Offered */}
          <div>
            <label className="block font-bold text-slate-800 mb-1">
              Services Offered <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="availableServices"
              value={formData.availableServices}
              onChange={handleChange}
              placeholder="e.g. Free BP & Blood Sugar Screening, Orthopedic Consultation, Free Medicines"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
              required
            />
          </div>

          {/* Contact Information & Registration Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Contact Information / Phone <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="contactDetails"
                value={formData.contactDetails}
                onChange={handleChange}
                placeholder="e.g. +91-94431-22001 / +91-1800-425-6336"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-800 mb-1">
                Available Patient Slots
              </label>
              <input
                type="number"
                name="registrationLimit"
                min="1"
                max="1000"
                value={formData.registrationLimit}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0284C7] focus:border-transparent text-sm"
              />
            </div>
          </div>

          {/* Registration Requirement Toggle */}
          <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 flex items-center justify-between">
            <div>
              <div className="font-bold text-slate-900 text-sm">Prior Registration Required</div>
              <div className="text-slate-500 text-[11px]">
                If disabled, patients can walk in freely without reserving a slot online.
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                name="registrationRequired"
                checked={formData.registrationRequired}
                onChange={handleChange}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0284C7]"></div>
            </label>
          </div>

          {/* Footer Submit Button */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] transition-all shadow-md shadow-sky-500/20 cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? 'Processing...'
                : isEditing
                ? 'Save Changes'
                : 'Publish Medical Camp'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
