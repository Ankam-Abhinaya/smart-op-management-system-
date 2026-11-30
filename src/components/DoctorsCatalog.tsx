import React, { useMemo, useState } from 'react';
import { Building2, Calendar, Clock, Search, Star, X } from 'lucide-react';
import { getNextDays } from '../api';
import { t } from '../i18n';
import type { Department, Doctor, LanguageCode } from '../types';
import { DoctorAvatar } from './BrandAndAvatar';

interface DoctorsCatalogProps {
  language: LanguageCode;
  departments: Department[];
  doctors: Doctor[];
  selectedDepartmentId: number | null;
  selectedDate: string;
  onSelectDepartmentId: (id: number | null) => void;
  onSelectDate: (date: string) => void;
  onBookDoctor: (doctor: Doctor, preselectedSlot?: string) => void;
}

export function DoctorsCatalog({
  language,
  departments,
  doctors,
  selectedDepartmentId,
  selectedDate,
  onSelectDepartmentId,
  onSelectDate,
  onBookDoctor,
}: DoctorsCatalogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [detailDoctor, setDetailDoctor] = useState<Doctor | null>(null);
  const nextDays = useMemo(() => getNextDays(7), []);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (selectedDepartmentId && doc.departmentId !== selectedDepartmentId) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.departmentName.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q) ||
        doc.qualification.toLowerCase().includes(q)
      );
    });
  }, [doctors, selectedDepartmentId, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {t(language, 'departments')} & {t(language, 'doctors')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Browse specialists by department, inspect live slot availability, and book your OP token.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor or specialty..."
              className="pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm w-60 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2">
            <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
            <select
              value={selectedDate}
              onChange={(e) => onSelectDate(e.target.value)}
              className="text-sm bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer"
            >
              {nextDays.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Department Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onSelectDepartmentId(null)}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedDepartmentId === null
              ? 'bg-teal-700 text-white border-teal-700'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Departments ({doctors.length})
        </button>
        {departments.map((dept) => {
          const active = selectedDepartmentId === dept.id;
          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => onSelectDepartmentId(dept.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {dept.name}
            </button>
          );
        })}
      </div>

      {/* Doctor Cards Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-slate-700 font-medium">No doctors matched your filter criteria.</p>
          <button
            type="button"
            onClick={() => {
              onSelectDepartmentId(null);
              setSearchQuery('');
            }}
            className="px-4 py-2 bg-teal-700 text-white text-sm font-medium rounded-lg cursor-pointer"
          >
            Show All Doctors
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredDoctors.map((doc) => {
            const availableSlots = doc.slots.filter((s) => !doc.bookedSlots.includes(s));
            return (
              <div
                key={doc.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-start gap-4">
                  <DoctorAvatar
                    name={doc.name}
                    photoUrl={doc.photoUrl}
                    departmentName={doc.departmentName}
                    sizeClass="w-20 h-20"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-bold text-slate-900">{doc.name}</h3>
                        <p className="text-xs font-semibold text-teal-700 mt-0.5">
                          {doc.departmentName} · {doc.specialization}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-base font-bold text-slate-900 shrink-0">
                        ₹{doc.consultationFee}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 mt-1">{doc.qualification}</p>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-2">
                      <span>{doc.experienceYears} years experience</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-800 font-medium">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {doc.rating} ({doc.reviewsCount} reviews)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={doc.isAvailable ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                        {doc.isAvailable ? 'Available' : 'On Leave'}
                      </span>
                    </div>

                    <div className="mt-3 text-xs text-slate-600 space-y-1">
                      <p className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {doc.hospitalName} ({doc.floorWing})
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{doc.timings}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Available Slots Preview */}
                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Available Slots ({availableSlots.length} open for {selectedDate})
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailDoctor(doc)}
                      className="text-teal-700 hover:text-teal-800 font-semibold cursor-pointer"
                    >
                      Doctor Profile
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {doc.slots.slice(0, 6).map((slot) => {
                      const isBooked = doc.bookedSlots.includes(slot);
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked || !doc.isAvailable}
                          onClick={() => onBookDoctor(doc, slot)}
                          className={`px-2.5 py-1.5 text-xs font-mono-tabular rounded-md border transition-colors ${
                            isBooked || !doc.isAvailable
                              ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-teal-600 hover:text-teal-800 cursor-pointer'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                    {doc.slots.length > 6 ? (
                      <button
                        type="button"
                        onClick={() => setDetailDoctor(doc)}
                        className="px-2.5 py-1.5 text-xs text-teal-700 font-medium hover:underline cursor-pointer"
                      >
                        +{doc.slots.length - 6} more
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-slate-500 font-mono-tabular">
                    Queue today: {doc.waitingCount} waiting · ~{doc.avgConsultMinutes}m/visit
                  </span>
                  <button
                    type="button"
                    disabled={!doc.isAvailable}
                    onClick={() => onBookDoctor(doc)}
                    className="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t(language, 'bookAppointment')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Doctor Details Modal */}
      {detailDoctor ? (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <DoctorAvatar
                  name={detailDoctor.name}
                  photoUrl={detailDoctor.photoUrl}
                  departmentName={detailDoctor.departmentName}
                  sizeClass="w-20 h-20"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">{detailDoctor.name}</h2>
                  <p className="text-sm text-teal-700 font-medium">
                    {detailDoctor.departmentName} · {detailDoctor.specialization}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">{detailDoctor.qualification}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailDoctor(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Experience</p>
                <p className="font-semibold text-slate-900">{detailDoctor.experienceYears} Years</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Rating</p>
                <p className="font-semibold text-slate-900">
                  {detailDoctor.rating} / 5 ({detailDoctor.reviewsCount})
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Fee</p>
                <p className="font-mono-tabular font-bold text-slate-900">₹{detailDoctor.consultationFee}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Avg. Consult</p>
                <p className="font-mono-tabular font-semibold text-slate-900">{detailDoctor.avgConsultMinutes} mins</p>
              </div>
            </div>

            <div className="text-sm text-slate-600 space-y-1">
              <p className="font-semibold text-slate-900">{detailDoctor.hospitalName}</p>
              <p>
                {detailDoctor.hospitalAddress} · {detailDoctor.floorWing}
              </p>
              <p>Timings: {detailDoctor.timings}</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-900">All Slots for {selectedDate}</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {detailDoctor.slots.map((slot) => {
                  const isBooked = detailDoctor.bookedSlots.includes(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={isBooked || !detailDoctor.isAvailable}
                      onClick={() => {
                        const d = detailDoctor;
                        setDetailDoctor(null);
                        onBookDoctor(d, slot);
                      }}
                      className={`py-2 px-3 text-xs font-mono-tabular rounded-lg border text-center transition-colors ${
                        isBooked || !detailDoctor.isAvailable
                          ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                          : 'bg-white text-slate-800 border-slate-300 hover:border-teal-600 hover:bg-teal-50 cursor-pointer'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
