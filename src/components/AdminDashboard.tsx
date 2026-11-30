import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  CalendarClock,
  Download,
  Edit3,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { t } from '../i18n';
import type { AdminOverview, AppointmentStatus, LanguageCode } from '../types';
import { StatusText } from './BrandAndAvatar';

interface AdminDashboardProps {
  language: LanguageCode;
  token: string;
  liveRefreshTick: number;
  onCatalogChanged: () => void;
}

export function AdminDashboard({
  language,
  token,
  liveRefreshTick,
  onCatalogChanged,
}: AdminDashboardProps) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [subTab, setSubTab] = useState<'reports' | 'doctors' | 'departments' | 'patients' | 'queue'>('reports');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Doctor Modal State
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDocId, setEditingDocId] = useState<number | null>(null);
  const [docName, setDocName] = useState('');
  const [docDeptId, setDocDeptId] = useState<number>(1);
  const [docQual, setDocQual] = useState('MBBS, MD');
  const [docSpec, setDocSpec] = useState('');
  const [docExp, setDocExp] = useState('8');
  const [docFee, setDocFee] = useState('600');
  const [docTimings, setDocTimings] = useState('Mon – Sat · 09:00 AM – 05:00 PM');
  const [docEmail, setDocEmail] = useState('');
  const [docMobile, setDocMobile] = useState('');
  const [docPassword, setDocPassword] = useState('');
  const [docAvailable, setDocAvailable] = useState(true);

  // Department Modal State
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDeptId, setEditingDeptId] = useState<number | null>(null);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptWing, setDeptWing] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptActive, setDeptActive] = useState(true);

  // Patient Edit Modal State
  const [editingPatient, setEditingPatient] = useState<AdminOverview['patients'][number] | null>(null);
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('');
  const [pGender, setPGender] = useState('Female');
  const [pMobile, setPMobile] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pBlood, setPBlood] = useState('O+');
  const [pAddress, setPAddress] = useState('');

  // Hovered chart bar & UI filters
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<number | null>(null);
  const [patientSearch, setPatientSearch] = useState('');

  const loadAdmin = useCallback(async () => {
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview', {}, token);
      setData(res);
    } catch {
      // ignore transient
    }
  }, [token]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin, liveRefreshTick]);

  const openAddDoctor = () => {
    setEditingDocId(null);
    setDocName('');
    setDocDeptId(data?.departments[0]?.id || 1);
    setDocQual('MBBS, MD');
    setDocSpec('');
    setDocExp('8');
    setDocFee('600');
    setDocTimings('Mon – Sat · 09:00 AM – 05:00 PM');
    setDocEmail('');
    setDocMobile('');
    setDocPassword('');
    setDocAvailable(true);
    setError('');
    setShowDocModal(true);
  };

  const openEditDoctor = (doc: AdminOverview['doctors'][number]) => {
    setEditingDocId(doc.id);
    setDocName(doc.name);
    setDocDeptId(doc.department_id);
    setDocQual(doc.qualification);
    setDocSpec(doc.specialization);
    setDocExp(String(doc.experience_years));
    setDocFee(String(doc.consultation_fee));
    setDocTimings(doc.timings);
    setDocEmail(doc.email || '');
    setDocMobile(doc.mobile || '');
    setDocPassword('');
    setDocAvailable(Boolean(doc.is_available));
    setError('');
    setShowDocModal(true);
  };

  const saveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      if (editingDocId) {
        await apiFetch(
          `/api/admin/doctors/${editingDocId}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              name: docName,
              departmentId: docDeptId,
              qualification: docQual,
              specialization: docSpec,
              experienceYears: Number(docExp),
              consultationFee: Number(docFee),
              timings: docTimings,
              isAvailable: docAvailable,
              newPassword: docPassword || undefined,
            }),
          },
          token
        );
        setFeedback(`Updated ${docName}.`);
      } else {
        await apiFetch(
          '/api/admin/doctors',
          {
            method: 'POST',
            body: JSON.stringify({
              name: docName,
              departmentId: docDeptId,
              qualification: docQual,
              specialization: docSpec,
              experienceYears: Number(docExp),
              consultationFee: Number(docFee),
              timings: docTimings,
              email: docEmail,
              mobile: docMobile,
              password: docPassword,
            }),
          },
          token
        );
        setFeedback(`Added ${docName} to the hospital directory.`);
      }
      setShowDocModal(false);
      await loadAdmin();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save doctor.');
    }
  };

  const deleteDoctor = async (id: number, name: string) => {
    setFeedback('');
    try {
      await apiFetch(`/api/admin/doctors/${id}`, { method: 'DELETE' }, token);
      setFeedback(`Removed ${name} from directory.`);
      await loadAdmin();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete doctor.');
    }
  };

  const openAddDept = () => {
    setEditingDeptId(null);
    setDeptName('');
    setDeptCode('');
    setDeptWing('Block A · 1st Floor');
    setDeptDesc('');
    setDeptActive(true);
    setShowDeptModal(true);
  };

  const openEditDept = (dept: AdminOverview['departments'][number]) => {
    setEditingDeptId(dept.id);
    setDeptName(dept.name);
    setDeptCode(dept.code);
    setDeptWing(dept.floor_wing);
    setDeptDesc(dept.description);
    setDeptActive(Boolean(dept.is_active));
    setShowDeptModal(true);
  };

  const saveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingDeptId) {
        await apiFetch(
          `/api/admin/departments/${editingDeptId}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              name: deptName,
              code: deptCode,
              floorWing: deptWing,
              description: deptDesc,
              isActive: deptActive,
            }),
          },
          token
        );
        setFeedback(`Updated department ${deptName}.`);
      } else {
        await apiFetch(
          '/api/admin/departments',
          {
            method: 'POST',
            body: JSON.stringify({
              name: deptName,
              code: deptCode,
              floorWing: deptWing,
              description: deptDesc,
            }),
          },
          token
        );
        setFeedback(`Added department ${deptName}.`);
      }
      setShowDeptModal(false);
      await loadAdmin();
      onCatalogChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save department.');
    }
  };

  const openEditPatient = (p: AdminOverview['patients'][number]) => {
    setEditingPatient(p);
    setPName(p.name);
    setPAge(p.age ? String(p.age) : '');
    setPGender(p.gender || 'Other');
    setPMobile(p.mobile || '');
    setPEmail(p.email || '');
    setPBlood(p.blood_group || 'O+');
    setPAddress(p.address || '');
  };

  const savePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPatient) return;
    await apiFetch(
      `/api/admin/patients/${editingPatient.id}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          name: pName,
          age: pAge ? Number(pAge) : null,
          gender: pGender,
          mobile: pMobile,
          email: pEmail,
          bloodGroup: pBlood,
          address: pAddress,
        }),
      },
      token
    );
    setEditingPatient(null);
    setFeedback(`Updated patient record for ${pName}.`);
    await loadAdmin();
  };

  const updateAppointmentStatus = async (id: number, status: AppointmentStatus) => {
    await apiFetch(
      `/api/admin/appointments/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      token
    );
    setFeedback(`Updated appointment #${id} to ${status}.`);
    await loadAdmin();
  };

  const exportCsvReport = () => {
    if (!data) return;
    const rows = [
      ['Token', 'Date', 'Slot', 'Patient', 'Mobile', 'Doctor', 'Department', 'Status', 'Fee(INR)'],
      ...data.appointments.map((a) => [
        a.token_number,
        a.appointment_date,
        a.time_slot,
        a.patient_name,
        a.patient_mobile,
        a.doctorName || '',
        a.departmentName || '',
        a.status,
        String(a.paidAmount ?? 0),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pranaop-report-${data.today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredAppointments = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.appointments;
    return data.appointments.filter(
      (a) =>
        a.token_number.toLowerCase().includes(q) ||
        a.patient_name.toLowerCase().includes(q) ||
        (a.doctorName || '').toLowerCase().includes(q) ||
        (a.departmentName || '').toLowerCase().includes(q)
    );
  }, [data, search]);

  if (!data) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
        Loading Hospital Admin Console...
      </div>
    );
  }

  const maxDailyTotal = Math.max(1, ...data.analytics.dailyReport.map((d) => d.total));
  const maxDeptTotal = Math.max(1, ...data.analytics.departmentReport.map((d) => d.total));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Hospital Admin Console</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage doctors, departments, patients, live OP queues, and department-wise analytics.
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsvReport}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-xl cursor-pointer self-start md:self-auto"
        >
          <Download className="w-4 h-4 text-teal-700" />
          <span>Export CSV Report</span>
        </button>
      </div>

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['reports', t(language, 'reportsAnalytics'), BarChart3],
            ['doctors', t(language, 'manageDoctors'), Stethoscope],
            ['departments', t(language, 'manageDepartments'), Building2],
            ['patients', t(language, 'managePatients'), Users],
            ['queue', t(language, 'manageQueue'), CalendarClock],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === key
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {feedback ? (
        <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {feedback}
        </div>
      ) : null}
      {error ? (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      ) : null}

      {/* 1. REPORTS & ANALYTICS */}
      {subTab === 'reports' ? (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs text-slate-500">{t(language, 'totalAppointments')}</p>
              <p className="font-mono-tabular text-3xl font-bold text-slate-900 mt-1">
                {data.analytics.totalAppointments}
              </p>
              <p className="text-xs text-slate-500 mt-1">Today: {data.analytics.todayAppointments}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs text-slate-500">{t(language, 'completed')}</p>
              <p className="font-mono-tabular text-3xl font-bold text-emerald-700 mt-1">
                {data.analytics.completedAppointments}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.analytics.totalAppointments > 0
                  ? `${Math.round(
                      (data.analytics.completedAppointments / data.analytics.totalAppointments) * 100
                    )}% completion`
                  : '0%'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs text-slate-500">{t(language, 'pending')} / Active</p>
              <p className="font-mono-tabular text-3xl font-bold text-amber-700 mt-1">
                {data.analytics.pendingAppointments}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Cancelled: {data.analytics.cancelledAppointments}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs text-slate-500">{t(language, 'totalRevenue')}</p>
              <p className="font-mono-tabular text-3xl font-bold text-teal-700 mt-1">
                ₹{data.analytics.totalRevenue.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-slate-500 mt-1">Verified online payments</p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Daily 7-Day SVG Bar Chart */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Daily Appointment Volume (Last 7 Days)
                  </h2>
                  <p className="text-xs text-slate-500">Completed vs active/pending tokens per day</p>
                </div>
                {hoveredDayIdx !== null && data.analytics.dailyReport[hoveredDayIdx] ? (
                  <div className="text-right text-xs font-mono-tabular">
                    <span className="font-bold text-slate-900">
                      {data.analytics.dailyReport[hoveredDayIdx].date}
                    </span>
                    <span className="ml-2 text-teal-700">
                      {data.analytics.dailyReport[hoveredDayIdx].total} appts · ₹
                      {data.analytics.dailyReport[hoveredDayIdx].revenue}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="pt-2">
                <svg viewBox="0 0 560 210" className="w-full h-52 overflow-visible" role="img" aria-label="Daily Appointments Chart">
                  {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                    const y = 170 - frac * 140;
                    return (
                      <g key={idx}>
                        <line x1="36" x2="548" y1={y} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                        <text
                          x="28"
                          y={y + 4}
                          textAnchor="end"
                          className="fill-slate-400 text-[10px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {Math.round(frac * maxDailyTotal)}
                        </text>
                      </g>
                    );
                  })}

                  {data.analytics.dailyReport.map((day, idx) => {
                    const barW = 36;
                    const slotW = 72;
                    const x = 50 + idx * slotW;
                    const totalH = (day.total / maxDailyTotal) * 140;
                    const compH = (day.completed / maxDailyTotal) * 140;
                    return (
                      <g
                        key={day.date}
                        onMouseEnter={() => setHoveredDayIdx(idx)}
                        onMouseLeave={() => setHoveredDayIdx(null)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={x}
                          y={170 - totalH}
                          width={barW}
                          height={Math.max(2, totalH)}
                          rx="6"
                          fill="#CBD5E1"
                        />
                        <rect
                          x={x}
                          y={170 - compH}
                          width={barW}
                          height={Math.max(0, compH)}
                          rx="6"
                          fill="#0F766E"
                        />
                        <text
                          x={x + barW / 2}
                          y={164 - totalH}
                          textAnchor="middle"
                          className="fill-slate-700 text-[10px] font-semibold"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {day.total}
                        </text>
                        <text
                          x={x + barW / 2}
                          y="192"
                          textAnchor="middle"
                          className="fill-slate-500 text-[10px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {day.date.slice(5)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <div className="flex items-center gap-4 text-xs text-slate-600 mt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-teal-700 inline-block" /> Completed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" /> Pending / Cancelled
                  </span>
                </div>
              </div>
            </div>

            {/* Department-Wise Horizontal Chart */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">Department-Wise Distribution</h2>
                <p className="text-xs text-slate-500">Appointment share & revenue across hospital wings</p>
              </div>
              <div className="space-y-3.5">
                {data.analytics.departmentReport.map((dep) => {
                  const pct = Math.round((dep.total / maxDeptTotal) * 100);
                  return (
                    <div key={dep.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{dep.name}</span>
                        <span className="font-mono-tabular text-slate-600">
                          {dep.total} visits · ₹{dep.revenue.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-teal-700 rounded-full transition-all"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Daily & Department Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-slate-900">Daily Appointment Report</h3>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Done</th>
                    <th className="py-2.5 px-4 text-right">Pending</th>
                    <th className="py-2.5 px-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-tabular">
                  {data.analytics.dailyReport.map((d) => (
                    <tr key={d.date}>
                      <td className="py-2.5 px-4 text-slate-800">{d.date}</td>
                      <td className="py-2.5 px-4 text-right font-semibold">{d.total}</td>
                      <td className="py-2.5 px-4 text-right text-emerald-700">{d.completed}</td>
                      <td className="py-2.5 px-4 text-right text-amber-700">{d.pending}</td>
                      <td className="py-2.5 px-4 text-right text-slate-900">₹{d.revenue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 className="font-display text-base font-bold text-slate-900">Department-Wise Report</h3>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Done</th>
                    <th className="py-2.5 px-4 text-right">Pending</th>
                    <th className="py-2.5 px-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.analytics.departmentReport.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{d.name}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold">{d.total}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-emerald-700">{d.completed}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-amber-700">{d.pending}</td>
                      <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-900">₹{d.revenue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* 2. MANAGE DOCTORS */}
      {subTab === 'doctors' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Doctors Directory ({data.doctors.length})
            </h2>
            <button
              type="button"
              onClick={openAddDoctor}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Doctor</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4">Doctor</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Timings</th>
                  <th className="py-3 px-4 text-right">Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.doctors.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{doc.name}</p>
                      <p className="text-xs text-slate-500">
                        {doc.qualification} · {doc.experience_years}y exp
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{doc.departmentName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{doc.timings}</td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold">
                      ₹{doc.consultation_fee}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-medium ${
                          doc.is_available ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {doc.is_available ? 'Active' : 'Unavailable'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {confirmDeleteDocId === doc.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteDocId(null);
                              void deleteDoctor(doc.id, doc.name);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-md cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDocId(null)}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-md cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditDoctor(doc)}
                            className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                            title="Edit Doctor"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDocId(doc.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                            title="Delete Doctor"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* 3. MANAGE DEPARTMENTS */}
      {subTab === 'departments' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Hospital Departments ({data.departments.length})
            </h2>
            <button
              type="button"
              onClick={openAddDept}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Department</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.departments.map((dep) => (
              <div key={dep.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">{dep.name}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Code {dep.code} · {dep.floor_wing}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditDept(dep)}
                    className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm text-slate-600">{dep.description}</p>
                <p className={`text-xs font-medium ${dep.is_active ? 'text-emerald-700' : 'text-red-600'}`}>
                  {dep.is_active ? 'Active Wing' : 'Inactive'}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* 4. MANAGE PATIENTS */}
      {subTab === 'patients' ? (
        <div className="space-y-4">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search patient name, mobile, email..."
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4">Patient Name</th>
                  <th className="py-3 px-4">Age / Gender</th>
                  <th className="py-3 px-4">Mobile & Email</th>
                  <th className="py-3 px-4">Blood Group</th>
                  <th className="py-3 px-4 text-right">Visits</th>
                  <th className="py-3 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.patients
                  .filter((p) => {
                    const q = patientSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      p.name.toLowerCase().includes(q) ||
                      (p.mobile || '').toLowerCase().includes(q) ||
                      (p.email || '').toLowerCase().includes(q)
                    );
                  })
                  .map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{p.name}</td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {p.age ?? '-'}y · {p.gender || '-'}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-mono-tabular text-slate-800">{p.mobile}</p>
                        <p className="text-xs text-slate-500">{p.email || '-'}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-tabular">{p.blood_group || '-'}</td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold">
                        {p.appointmentCount}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditPatient(p)}
                          className="p-1.5 text-slate-600 hover:text-teal-700 hover:bg-teal-50 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* 5. MANAGE QUEUE & APPOINTMENTS */}
      {subTab === 'queue' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search token, patient, doctor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Date & Slot</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Doctor & Dept</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Update Queue Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono-tabular font-bold text-slate-900">{a.token_number}</td>
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-600">
                      {a.appointment_date} · {a.time_slot}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{a.patient_name}</p>
                      <p className="text-xs text-slate-500 font-mono-tabular">{a.patient_mobile}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{a.doctorName}</p>
                      <p className="text-xs text-slate-500">{a.departmentName}</p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={a.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={a.status}
                        onChange={(e) =>
                          void updateAppointmentStatus(a.id, e.target.value as AppointmentStatus)
                        }
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white cursor-pointer"
                      >
                        <option value="waiting">Waiting</option>
                        <option value="consulting">Consulting</option>
                        <option value="completed">Completed</option>
                        <option value="skipped">Skipped</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* ADD / EDIT DOCTOR MODAL */}
      {showDocModal ? (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingDocId ? 'Edit Doctor Details' : 'Add New Doctor'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDocModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={saveDoctor} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Doctor Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Dr. Vikram Rao"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department *</label>
                  <select
                    value={docDeptId}
                    onChange={(e) => setDocDeptId(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Qualification *</label>
                  <input
                    type="text"
                    required
                    value={docQual}
                    onChange={(e) => setDocQual(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Specialization *</label>
                  <input
                    type="text"
                    required
                    value={docSpec}
                    onChange={(e) => setDocSpec(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Experience (yrs)</label>
                  <input
                    type="number"
                    min={1}
                    value={docExp}
                    onChange={(e) => setDocExp(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fee (₹)</label>
                  <input
                    type="number"
                    min={100}
                    value={docFee}
                    onChange={(e) => setDocFee(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={docAvailable}
                      onChange={(e) => setDocAvailable(e.target.checked)}
                    />
                    <span>Available</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Consultation Timings</label>
                <input
                  type="text"
                  value={docTimings}
                  onChange={(e) => setDocTimings(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              {!editingDocId ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Login Email</label>
                    <input
                      type="email"
                      placeholder="doctor@pranaop.org"
                      value={docEmail}
                      onChange={(e) => setDocEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Login Mobile</label>
                    <input
                      type="tel"
                      placeholder="9848011099"
                      value={docMobile}
                      onChange={(e) => setDocMobile(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>
              ) : null}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {editingDocId ? 'Reset Portal Password (leave blank to keep unchanged)' : 'Initial Portal Password (optional)'}
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={docPassword}
                  onChange={(e) => setDocPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDocModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  {editingDocId ? 'Save Changes' : 'Create Doctor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* ADD / EDIT DEPARTMENT MODAL */}
      {showDeptModal ? (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingDeptId ? 'Edit Department' : 'Add Department'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDeptModal(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveDepartment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Token Code (3 chars) *</label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Floor / Wing *</label>
                  <input
                    type="text"
                    required
                    value={deptWing}
                    onChange={(e) => setDeptWing(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={deptDesc}
                  onChange={(e) => setDeptDesc(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              {editingDeptId ? (
                <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={deptActive}
                    onChange={(e) => setDeptActive(e.target.checked)}
                  />
                  <span>Department Active</span>
                </label>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Save Department
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* EDIT PATIENT MODAL */}
      {editingPatient ? (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">Edit Patient Details</h3>
              <button
                type="button"
                onClick={() => setEditingPatient(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={savePatient} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Age</label>
                  <input
                    type="number"
                    value={pAge}
                    onChange={(e) => setPAge(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                  <select
                    value={pGender}
                    onChange={(e) => setPGender(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Blood</label>
                  <input
                    type="text"
                    value={pBlood}
                    onChange={(e) => setPBlood(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mobile</label>
                  <input
                    type="tel"
                    value={pMobile}
                    onChange={(e) => setPMobile(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={pAddress}
                  onChange={(e) => setPAddress(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPatient(null)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Save Patient
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
