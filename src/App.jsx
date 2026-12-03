import React, { useEffect, useMemo, useState } from 'react';
import {
  Zap,
  Download,
  RefreshCw,
  Globe,
  MapPin,
  AlertTriangle,
  Ticket,
  Layers,
  Sparkles,
  CheckCircle2,
  TrendingDown,
  Radio,
  BatteryCharging
} from 'lucide-react';

import DualSheetUploader from './components/DualSheetUploader';
import ColumnMapperModal from './components/ColumnMapperModal';
import KpiSummaryBar from './components/KpiSummaryBar';
import SolverInsightsView from './components/SolverInsightsView';
import GovernoratesAndSitesView from './components/GovernoratesAndSitesView';
import TicketsComparisonView from './components/TicketsComparisonView';
import LossesAnalysisView from './components/LossesAnalysisView';
import HoiGenSitesView from './components/HoiGenSitesView';
import BatteryAnalysisView from './components/BatteryAnalysisView';

import { parseWorkbookFile, exportSolverWorkbook } from './utils/excelIO';
import {
  detectAvailabilityColumns,
  detectTicketColumns,
  runAvailabilitySolver,
  HOI_GEN_SITE_CODES
} from './utils/solverEngine';
import { buildDemoDataset } from './utils/demoData';

const AVAIL_PREFS_KEY = 'solver_avail_mapping_prefs';
const TICKET_PREFS_KEY = 'solver_ticket_mapping_prefs';

function mergeSavedMapping(detected, headers, storageKey, isTicket = false) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return detected;
    const saved = JSON.parse(raw);
    const headerSet = new Set(headers);
    const merged = { ...detected };
    for (const [k, v] of Object.entries(saved)) {
      if (typeof v === 'string' && v && headerSet.has(v)) {
        merged[k] = v;
      } else if (v === '' && (k === 'descriptionCol' || k === 'explicitPhysicalCol' || k === 'techCol' || k === 'governorateCol')) {
        merged[k] = '';
      }
    }
    if (isTicket) {
      merged.assignedGroupLabel = merged.assignedGroupCol || 'Assigned Group';
      merged.hasDescriptionColumn = Boolean(merged.descriptionCol);
    }
    return merged;
  } catch {
    return detected;
  }
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('solver_lang') || 'ar');
  const [appMode, setAppMode] = useState('availability'); // 'availability' | 'battery'
  const [threshold, setThreshold] = useState(99.8);
  const [activeTab, setActiveTab] = useState('solver');
  const [isMapperOpen, setIsMapperOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Workbook states
  const [availWorkbook, setAvailWorkbook] = useState(null);
  const [availSheetName, setAvailSheetName] = useState('');
  const [availMapping, setAvailMapping] = useState({});

  const [ticketWorkbook, setTicketWorkbook] = useState(null);
  const [ticketSheetName, setTicketSheetName] = useState('');
  const [ticketMapping, setTicketMapping] = useState({});
  const [hoiGenCodes, setHoiGenCodes] = useState(HOI_GEN_SITE_CODES);

  useEffect(() => {
    localStorage.setItem('solver_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const activeAvailSheet = useMemo(() => {
    if (!availWorkbook || !availSheetName) return null;
    return availWorkbook.sheets[availSheetName] || null;
  }, [availWorkbook, availSheetName]);

  const activeTicketSheet = useMemo(() => {
    if (!ticketWorkbook || !ticketSheetName) return null;
    return ticketWorkbook.sheets[ticketSheetName] || null;
  }, [ticketWorkbook, ticketSheetName]);

  const handleUploadAvail = async (file) => {
    try {
      setErrorMsg('');
      const parsed = await parseWorkbookFile(file);
      const firstSheet = parsed.sheetNames[0];
      setAvailWorkbook(parsed);
      setAvailSheetName(firstSheet);
      const headers = parsed.sheets[firstSheet]?.headers || [];
      setAvailMapping(mergeSavedMapping(detectAvailabilityColumns(headers), headers, AVAIL_PREFS_KEY));
    } catch (err) {
      setErrorMsg(err.message || 'Failed to read Availability file');
    }
  };

  const handleAvailSheetChange = (sheetName) => {
    setAvailSheetName(sheetName);
    const headers = availWorkbook?.sheets[sheetName]?.headers || [];
    setAvailMapping(mergeSavedMapping(detectAvailabilityColumns(headers), headers, AVAIL_PREFS_KEY));
  };

  const handleUploadTicket = async (file) => {
    try {
      setErrorMsg('');
      const parsed = await parseWorkbookFile(file);
      // If multi-sheet workbook, smartly pick a sheet whose name looks like tickets if present
      const preferredSheet =
        parsed.sheetNames.find((n) => /ticket|logical|fault|inc/i.test(n)) ||
        parsed.sheetNames[0];
      setTicketWorkbook(parsed);
      setTicketSheetName(preferredSheet);
      const headers = parsed.sheets[preferredSheet]?.headers || [];
      setTicketMapping(mergeSavedMapping(detectTicketColumns(headers), headers, TICKET_PREFS_KEY, true));
    } catch (err) {
      setErrorMsg(err.message || 'Failed to read Tickets file');
    }
  };

  const handleTicketSheetChange = (sheetName) => {
    setTicketSheetName(sheetName);
    const headers = ticketWorkbook?.sheets[sheetName]?.headers || [];
    setTicketMapping(mergeSavedMapping(detectTicketColumns(headers), headers, TICKET_PREFS_KEY, true));
  };

  const handleLoadDemo = (includeDescription = true) => {
    setErrorMsg('');
    const demo = buildDemoDataset(includeDescription);
    setAvailWorkbook({
      fileName: demo.availFileName,
      sheetNames: ['Availability'],
      sheets: {
        Availability: {
          sheetName: 'Availability',
          headers: demo.availHeaders,
          rows: demo.availRows
        }
      }
    });
    setAvailSheetName('Availability');
    setAvailMapping(detectAvailabilityColumns(demo.availHeaders));

    setTicketWorkbook({
      fileName: demo.ticketFileName,
      sheetNames: ['Logical_Tickets'],
      sheets: {
        Logical_Tickets: {
          sheetName: 'Logical_Tickets',
          headers: demo.ticketHeaders,
          rows: demo.ticketRows
        }
      }
    });
    setTicketSheetName('Logical_Tickets');
    setTicketMapping(detectTicketColumns(demo.ticketHeaders));
  };

  const handleReset = () => {
    setAvailWorkbook(null);
    setAvailSheetName('');
    setAvailMapping({});
    setTicketWorkbook(null);
    setTicketSheetName('');
    setTicketMapping({});
    setErrorMsg('');
  };

  const handleAvailMappingChange = (key, value) => {
    setAvailMapping((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem(AVAIL_PREFS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleTicketMappingChange = (key, value, isGroup = false, isDesc = false) => {
    setTicketMapping((prev) => {
      const next = { ...prev, [key]: value };
      if (isGroup) {
        next.assignedGroupLabel = value || 'Assigned Group';
      }
      if (isDesc) {
        next.hasDescriptionColumn = Boolean(value);
      }
      try {
        localStorage.setItem(TICKET_PREFS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Run solver automatically whenever sheets, mappings, or threshold change
  const solverOutput = useMemo(() => {
    if (!activeAvailSheet || !activeAvailSheet.rows.length) {
      return { result: null, error: '' };
    }
    try {
      const result = runAvailabilitySolver({
        availRows: activeAvailSheet.rows,
        availMapping,
        ticketRows: activeTicketSheet ? activeTicketSheet.rows : [],
        ticketMapping,
        threshold,
        hoiGenSiteCodes: hoiGenCodes
      });
      return { result, error: '' };
    } catch (err) {
      return { result: null, error: err.message || 'Solver processing error' };
    }
  }, [activeAvailSheet, availMapping, activeTicketSheet, ticketMapping, threshold, hoiGenCodes]);

  const solverResult = solverOutput.result;
  const effectiveError = errorMsg || solverOutput.error;

  const handleExport = () => {
    if (!solverResult) return;
    const timestamp = new Date().toISOString().slice(0, 10);
    exportSolverWorkbook(solverResult, `Availability_Solver_Report_${timestamp}.xlsx`);
  };

  const tabs = [
    {
      id: 'solver',
      label: lang === 'ar' ? 'نتائج الـ Solver والنصائح' : 'Solver & Advice',
      icon: Zap
    },
    {
      id: 'governorates',
      label: lang === 'ar' ? 'المحافظات (مع Delta)' : 'Governorates (Delta)',
      icon: MapPin
    },
    {
      id: 'hoiGen',
      label: 'Hoi Gen sites',
      icon: Radio,
      badge: solverResult?.hoiGenSitesSummary
        ? `${solverResult.hoiGenSitesSummary.foundCount}/${solverResult.hoiGenSitesSummary.requestedCount}`
        : null
    },
    {
      id: 'losses',
      label: lang === 'ar' ? 'حساب الـ Losses' : 'Losses Analysis',
      icon: TrendingDown
    },
    {
      id: 'failing',
      label: lang === 'ar' ? `المواقع < ${threshold}%` : `Failing < ${threshold}%`,
      icon: AlertTriangle,
      badge: solverResult ? solverResult.stats.failingSitesCount : 0
    },
    {
      id: 'tickets',
      label: lang === 'ar' ? 'مقارنة التيكتات (SA=Yes)' : 'Tickets Comparison',
      icon: Ticket,
      badge: solverResult?.stats?.hasTicketsSheet ? solverResult.stats.matchedTicketsCount : null
    },
    {
      id: 'allSites',
      label: lang === 'ar' ? 'كل المواقع (Active)' : 'All Sites Sheet',
      icon: Layers
    }
  ];

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black text-slate-100 pb-14">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 via-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <Zap className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                <span>Availability Solver Pro</span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  {lang === 'ar' ? 'الإصدار الذكي' : 'NOC Optimizer'}
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                {lang === 'ar'
                  ? 'حساب متوسط الإتاحة (Active Cells) + مقارنة التيكتات + خطة تحسين المحافظات'
                  : 'Active-Cell Availability + SA Ticket Root-Cause + Governorate Optimization'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition"
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>{lang === 'ar' ? 'English' : 'عربي'}</span>
            </button>

            {solverResult && (
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/20 transition active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {lang === 'ar' ? 'تصدير التقرير الشامل (كل الشيتات)' : 'Export Complete Workbook'}
                </span>
              </button>
            )}

            {(availWorkbook || ticketWorkbook) && (
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{lang === 'ar' ? 'إعادة ضبط' : 'Reset'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top-Level Module Switcher */}
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-1.5 inline-flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setAppMode('availability')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              appMode === 'availability'
                ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>{lang === 'ar' ? 'محلل الإتاحة والـ Solver' : 'Availability & Ticket Solver'}</span>
          </button>

          <button
            onClick={() => setAppMode('battery')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              appMode === 'battery'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <BatteryCharging className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تحليل مدة البطاريات (Power)' : 'Battery Duration (Power)'}</span>
          </button>
        </div>

        {appMode === 'battery' ? (
          <BatteryAnalysisView lang={lang} />
        ) : (
          <>
        {/* Rule Pills Banner */}
        <div className="bg-slate-900/50 border border-slate-800/80 rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
          <span className="font-extrabold text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {lang === 'ar' ? 'قواعد التشغيل:' : 'Active Rules:'}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700/70">
            {lang === 'ar'
              ? '1. حساب Active فقط (استبعاد Under Integration)'
              : '1. Active Only (Exclude Under Integration)'}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700/70">
            {lang === 'ar' ? `2. استخراج أقل من ${threshold}% + Delta` : `2. Extract < ${threshold}% + Delta`}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700/70">
            {lang === 'ar' ? '3. حساب جميع الـ Losses' : '3. Full Losses Sheet'}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700/70">
            {lang === 'ar' ? '4. ربط Physical ↔ Logical + SA = Yes' : '4. Physical ↔ Logical + SA = Yes'}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700/70">
            {lang === 'ar' ? '5. تصدير شيت لكل جزئية' : '5. Per-Section Excel Export'}
          </span>
        </div>

        {/* Uploader */}
        <DualSheetUploader
          availWorkbook={availWorkbook}
          availSheetName={availSheetName}
          onAvailSheetChange={handleAvailSheetChange}
          onUploadAvail={handleUploadAvail}
          onClearAvail={() => {
            setAvailWorkbook(null);
            setAvailSheetName('');
            setAvailMapping({});
          }}
          ticketWorkbook={ticketWorkbook}
          ticketSheetName={ticketSheetName}
          onTicketSheetChange={handleTicketSheetChange}
          onUploadTicket={handleUploadTicket}
          onClearTicket={() => {
            setTicketWorkbook(null);
            setTicketSheetName('');
            setTicketMapping({});
          }}
          onOpenMapper={() => setIsMapperOpen(true)}
          onLoadDemo={handleLoadDemo}
          threshold={threshold}
          onThresholdChange={setThreshold}
          ticketMapping={ticketMapping}
          lang={lang}
        />

        {effectiveError && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 text-rose-300 text-xs flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
            <div>
              <div className="font-extrabold">
                {lang === 'ar' ? 'تنبيه في معالجة البيانات' : 'Processing Notice'}
              </div>
              <div className="mt-0.5">{effectiveError}</div>
            </div>
          </div>
        )}

        {/* Empty welcome prompt */}
        {!solverResult && !effectiveError && (
          <div className="bg-slate-900/40 border border-slate-800/70 rounded-3xl p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
              <Sparkles className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black text-white">
              {lang === 'ar'
                ? 'ابدأ برفع شيت الـ Availability وشيت التيكتات'
                : 'Upload Your Availability & Tickets Sheets to Start'}
            </h2>
            <p className="text-xs text-slate-400 max-w-xl mx-auto leading-relaxed">
              {lang === 'ar'
                ? 'سيقوم البرنامج تلقائياً بحساب متوسط كل سايت (للخلايا الـ Active فقط)، وحساب متوسط كل محافظة، واستخراج المواقع الأقل من 99.8%، ومقارنتها بتيكتات Service Affecting = Yes وتقديم خطة Solver جاهزة للتحسين.'
                : 'The solver automatically computes Active-cell site averages, governorate averages, extracts sites < 99.8%, matches Service Affecting = Yes tickets, and generates an optimization plan.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                onClick={() => handleLoadDemo(true)}
                className="px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition"
              >
                {lang === 'ar' ? 'تجربة ببيانات شاملة (بها Description)' : 'Demo With Description'}
              </button>
              <button
                onClick={() => handleLoadDemo(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition"
              >
                {lang === 'ar' ? 'تجربة بدون عمود Description' : 'Demo Without Description'}
              </button>
            </div>
          </div>
        )}

        {/* Results Dashboard */}
        {solverResult && (
          <div className="space-y-6">
            <KpiSummaryBar result={solverResult} lang={lang} />

            {/* Tabs Navigation */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-2 flex flex-wrap items-center gap-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold transition ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20'
                        : 'bg-slate-950/60 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge !== null && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          isActive
                            ? 'bg-slate-950/20 text-slate-950'
                            : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === 'solver' && (
              <SolverInsightsView result={solverResult} lang={lang} />
            )}

            {activeTab === 'governorates' && (
              <GovernoratesAndSitesView result={solverResult} mode="governorates" lang={lang} />
            )}

            {activeTab === 'hoiGen' && (
              <HoiGenSitesView
                result={solverResult}
                hoiGenCodes={hoiGenCodes}
                onHoiGenCodesChange={setHoiGenCodes}
                lang={lang}
              />
            )}

            {activeTab === 'losses' && (
              <LossesAnalysisView result={solverResult} lang={lang} />
            )}

            {activeTab === 'failing' && (
              <GovernoratesAndSitesView result={solverResult} mode="failing" lang={lang} />
            )}

            {activeTab === 'tickets' && (
              <TicketsComparisonView result={solverResult} lang={lang} />
            )}

            {activeTab === 'allSites' && (
              <GovernoratesAndSitesView result={solverResult} mode="all" lang={lang} />
            )}
          </div>
        )}
          </>
        )}
      </main>

      <ColumnMapperModal
        isOpen={isMapperOpen}
        onClose={() => setIsMapperOpen(false)}
        availHeaders={activeAvailSheet?.headers || []}
        availMapping={availMapping}
        onAvailMappingChange={handleAvailMappingChange}
        ticketHeaders={activeTicketSheet?.headers || []}
        ticketMapping={ticketMapping}
        onTicketMappingChange={handleTicketMappingChange}
        lang={lang}
      />
    </div>
  );
}
