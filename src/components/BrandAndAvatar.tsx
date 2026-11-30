import React, { useState } from 'react';
import { t } from '../i18n';
import type { AppointmentStatus, LanguageCode } from '../types';

export function BrandEmblem({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" fill="#0F766E" />
      <path
        d="M8 21H13.5L16.5 13L21 27.5L24.5 18L27 21H32"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="21" r="2.2" fill="#5EEAD4" />
    </svg>
  );
}

export function DoctorAvatar({
  name,
  photoUrl,
  departmentName,
  sizeClass = 'w-16 h-16',
}: {
  name: string;
  photoUrl?: string | null;
  departmentName?: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-xl object-cover object-top border border-slate-200 bg-slate-100 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl border border-slate-200 bg-teal-50 text-teal-800 flex flex-col items-center justify-center shrink-0 select-none`}
      aria-label={name}
    >
      <span className="font-display font-bold text-base tracking-tight">{initials || 'DR'}</span>
      {departmentName ? (
        <span className="text-[10px] text-teal-700/80 font-medium truncate max-w-[90%] px-1">
          {departmentName.slice(0, 6)}
        </span>
      ) : null}
    </div>
  );
}

export function StatusText({
  status,
  language = 'en',
}: {
  status: AppointmentStatus | string;
  language?: LanguageCode;
}) {
  const colorMap: Record<string, string> = {
    consulting: 'text-teal-700 font-semibold',
    waiting: 'text-amber-700 font-medium',
    pending: 'text-amber-700 font-medium',
    completed: 'text-emerald-700 font-medium',
    cancelled: 'text-red-700 font-medium',
    skipped: 'text-slate-500 font-medium',
  };
  const key = `status_${status}`;
  const translated = t(language, key);
  const label = translated !== key ? translated : status;
  return (
    <span className={`text-xs whitespace-nowrap ${colorMap[status] || 'text-slate-700 font-medium'}`}>
      {label}
    </span>
  );
}
