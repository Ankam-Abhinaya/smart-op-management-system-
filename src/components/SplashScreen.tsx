import React from 'react';
import { ArrowRight, CalendarCheck, Clock, Globe, ShieldCheck } from 'lucide-react';
import { LANGUAGES, t } from '../i18n';
import type { LanguageCode } from '../types';
import { BrandEmblem } from './BrandAndAvatar';

interface SplashScreenProps {
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onEnterPortal: () => void;
  onViewLiveQueue: () => void;
}

export function SplashScreen({
  language,
  onSelectLanguage,
  onEnterPortal,
  onViewLiveQueue,
}: SplashScreenProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Top 3-Zone Bar */}
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 shrink-0">
            <BrandEmblem size={36} />
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {t(language, 'appName')}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <span className="whitespace-nowrap">6 Specialty Departments</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap">Real-Time OP Tokens</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap">5 Regional Languages</span>
          </div>

          <button
            onClick={onEnterPortal}
            className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(language, 'signIn')}
          </button>
        </div>
      </header>

      {/* Main Welcome Hero */}
      <main className="flex-1 flex items-center px-6 lg:px-10 py-10">
        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-medium text-teal-700 tracking-wide">
                {t(language, 'appSubtitle')}
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] max-w-2xl"
                style={{ textWrap: 'balance' }}
              >
                {t(language, 'splashHeadline')}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {t(language, 'splashDesc')}
              </p>
            </div>

            {/* Language Selector */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 max-w-xl">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Globe className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{t(language, 'selectLanguage')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((lang) => {
                  const active = language === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => onSelectLanguage(lang.code)}
                      className={`px-3.5 py-2 text-sm rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white border-teal-700 font-medium'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lang.nativeLabel}
                      {lang.code !== 'en' ? ` (${lang.label})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onEnterPortal}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{t(language, 'enterPortal')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onViewLiveQueue}
                className="inline-flex items-center gap-2 px-5 py-3.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-medium text-sm rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <Clock className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{t(language, 'exploreLiveQueue')}</span>
              </button>
            </div>
          </div>

          {/* Right Hospital Atrium Visual */}
          <div className="lg:col-span-5 flex">
            <div className="relative w-full min-h-[320px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-200">
              <img
                src="/src/assets/images/hospital_hero_atrium_1796046522304.jpg"
                alt="PranaCare Multi-Specialty Outpatient Atrium"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
                <p className="text-xs font-medium text-teal-300">PranaCare Multi-Specialty Hospital</p>
                <p className="font-display text-lg font-semibold mt-1">
                  Connected Patient, Doctor & Admin OP Queue
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom 3-Column Capability Strip */}
      <footer className="bg-white border-t border-slate-200 px-6 lg:px-10 py-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="flex items-start gap-3">
            <CalendarCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">Instant OP Token & Slot Lock</p>
              <p className="text-slate-600 mt-0.5">Select department, doctor, and time slot with online payment receipt.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">Real-Time Queue & Wait Estimates</p>
              <p className="text-slate-600 mt-0.5">Live updates whenever doctors call the next token or complete visits.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-900">Unified Patient, Doctor & Admin Sync</p>
              <p className="text-slate-600 mt-0.5">Every booking, call-next action, and report updates the database live.</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
