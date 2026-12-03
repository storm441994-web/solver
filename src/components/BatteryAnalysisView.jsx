import React, { useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  UploadCloud,
  Download,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Trash2,
  Sparkles,
  ZapOff
} from 'lucide-react';
import { parseWorkbookFile, exportBatteryAnalysisSheet } from '../utils/excelIO';
import { detectBatteryColumns, runBatteryAnalysis } from '../utils/batteryEngine';
import { buildBatteryDemoDataset } from '../utils/demoData';

const BATTERY_PREFS_KEY = 'solver_battery_mapping_prefs';

function mergeSavedBatteryMapping(detected, headers) {
  try {
    const raw = localStorage.getItem(BATTERY_PREFS_KEY);
    if (!raw) return detected;
    const saved = JSON.parse(raw);
    const headerSet = new Set(headers);
    const merged = { ...detected };
    for (const [k, v] of Object.entries(saved)) {
      if (typeof v === 'string' && v && headerSet.has(v)) {
        merged[k] = v;
      } else if (v === '' && (k === 'clearTimeCol' || k === 'governorateCol' || k === 'ticketIdCol' || k === 'techCol')) {
        merged[k] = '';
      }
    }
    return merged;
  } catch {
    return detected;
  }
}

export default function BatteryAnalysisView({ lang }) {
  const fileInputRef = useRef(null);
  const [workbook, setWorkbook] = useState(null);
  const [sheetName, setSheetName] = useState('');
  const [mapping, setMapping] = useState({});
  const [showMapper, setShowMapper] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedGov, setSelectedGov] = useState('ALL');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  // Solver calibration controls
  const [maxWindowHours, setMaxWindowHours] = useState(24);
  const [nsaClusterGapHours, setNsaClusterGapHours] = useState(4);
  const [excludeInstantDrops, setExcludeInstantDrops] = useState(true);

  const activeSheet = useMemo(() => {
    if (!workbook || !sheetName) return null;
    return workbook.sheets[sheetName] || null;
  }, [workbook, sheetName]);

  const handleUpload = async (file) => {
    if (!file) return;
    try {
      setUploadError('');
      const parsed = await parseWorkbookFile(file);
      const preferred =
        parsed.sheetNames.find((n) => /power|ticket|battery|fault|inc/i.test(n)) ||
        parsed.sheetNames[0];
      setWorkbook(parsed);
      setSheetName(preferred);
      const headers = parsed.sheets[preferred]?.headers || [];
      setMapping(mergeSavedBatteryMapping(detectBatteryColumns(headers), headers));
    } catch (err) {
      setUploadError(err.message || 'Failed to read file');
    }
  };

  const handleSheetChange = (name) => {
    setSheetName(name);
    const headers = workbook?.sheets[name]?.headers || [];
    setMapping(mergeSavedBatteryMapping(detectBatteryColumns(headers), headers));
  };

  const handleLoadDemo = () => {
    setUploadError('');
    const demo = buildBatteryDemoDataset();
    setWorkbook({
      fileName: demo.fileName,
      sheetNames: ['Power_Tickets'],
      sheets: {
        Power_Tickets: {
          sheetName: 'Power_Tickets',
          headers: demo.headers,
          rows: demo.rows
        }
      }
    });
    setSheetName('Power_Tickets');
    setMapping(detectBatteryColumns(demo.headers));
  };

  const handleClear = () => {
    setWorkbook(null);
    setSheetName('');
    setMapping({});
    setUploadError('');
  };

  const analysisOutput = useMemo(() => {
    if (!activeSheet || !activeSheet.rows.length) {
      return { data: null, error: '' };
    }
    try {
      const data = runBatteryAnalysis({
        rows: activeSheet.rows,
        mapping,
        maxWindowHours,
        nsaClusterGapHours,
        minValidMinutes: excludeInstantDrops ? 2 : 0
      });
      return { data, error: '' };
    } catch (err) {
      return { data: null, error: err.message || 'Analysis error' };
    }
  }, [activeSheet, mapping, maxWindowHours, nsaClusterGapHours, excludeInstantDrops]);

  const batteryResult = analysisOutput.data;
  const effectiveError = uploadError || analysisOutput.error;

  const filteredResults = useMemo(() => {
    if (!batteryResult) return [];
    const q = search.trim().toLowerCase();
    return batteryResult.results.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (selectedGov !== 'ALL' && r.governorate !== selectedGov) return false;
      if (!q) return true;
      return (
        r.baseSite.toLowerCase().includes(q) ||
        (r.governorate || '').toLowerCase().includes(q) ||
        r.nsaRawSite.toLowerCase().includes(q) ||
        r.saRawSite.toLowerCase().includes(q) ||
        r.nsaTicketId.toLowerCase().includes(q) ||
        r.saTicketId.toLowerCase().includes(q) ||
        r.nsaTech.toLowerCase().includes(q) ||
        r.saTech.toLowerCase().includes(q) ||
        (r.saTier1 || '').toLowerCase().includes(q)
      );
    });
  }, [batteryResult, statusFilter, selectedGov, search]);

  const durationColor = (mins) => {
    if (mins === null || mins === undefined) return 'text-slate-400';
    if (mins < 60) return 'text-rose-400';
    if (mins < 180) return 'text-amber-300';
    return 'text-emerald-400';
  };

  return (
    <div className="space-y-6">
      {/* Upload & Controls Card */}
      <section className="bg-slate-900/75 border border-amber-500/30 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center text-slate-950 shrink-0 shadow-lg shadow-amber-500/20">
              <BatteryCharging className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">
                {lang === 'ar'
                  ? 'محلل مدة البطاريات (SA = No ↔ أول SA = Yes | Power / Generator)'
                  : 'Battery Backup Duration Analyzer (Power / Generator Tier 1)'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {lang === 'ar'
                  ? 'يعرض رقم السايت لوحده (بدون التكنولوجي) والمحافظة، ويقارن SA=No (بشرط Tier 1 = Power أو Generator) مع أول تكنولوجي SA=Yes (في أي Tier 1)، ويطرح Actual Fault Time لحساب مدة البطاريات مع توضيح "مفيش NSA".'
                  : 'Displays standalone Site Code (without tech) & Governorate, pairs SA=No (Tier 1 = Power or Generator) with first SA=Yes (any Tier 1), subtracts Actual Fault Time, and flags "No NSA".'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleLoadDemo}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تجربة ببيانات البطاريات' : 'Load Battery Demo'}</span>
            </button>

            {workbook && (
              <>
                <button
                  onClick={() => setShowMapper((p) => !p)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 transition"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                  <span>{lang === 'ar' ? 'ربط الأعمدة' : 'Map Columns'}</span>
                </button>
                <button
                  onClick={handleClear}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-950 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'مسح' : 'Clear'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) handleUpload(file);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-700 hover:border-amber-500/60 bg-slate-950/60 hover:bg-slate-900/60 rounded-2xl p-5 text-center cursor-pointer transition"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file);
              e.target.value = '';
            }}
          />
          <UploadCloud className="w-8 h-8 text-amber-400 mx-auto mb-2" />
          {workbook ? (
            <div className="space-y-1">
              <div className="text-xs font-black text-emerald-300">
                {workbook.fileName} — ({activeSheet?.rows?.length || 0}{' '}
                {lang === 'ar' ? 'صف' : 'rows'})
              </div>
              <div className="text-[11px] text-slate-400">
                {lang === 'ar' ? 'اضغط أو اسحب ملفاً جديداً للاستبدال' : 'Click or drop a new file to replace'}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-slate-200">
                {lang === 'ar'
                  ? 'اضغط لرفع شيت تيكتات الباور (SA=Yes & SA=No) أو اسحب الملف هنا'
                  : 'Click or drag & drop your Power Tickets Excel/CSV sheet here'}
              </div>
              <div className="text-[11px] text-slate-400">
                {lang === 'ar'
                  ? 'يدعم Excel (.xlsx / .xls) و CSV — يحتوي على SITE_LOGICAL، Service Affecting، Resolution Categorization Tier 1، Actual Fault Time'
                  : 'Supports .xlsx, .xls, .csv with Site, Service Affecting, Resolution Categorization Tier 1, Actual Fault Time'}
              </div>
            </div>
          )}
        </div>

        {/* Sheet Selector */}
        {workbook && workbook.sheetNames.length > 1 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-400">
              {lang === 'ar' ? 'اختر الشيت:' : 'Select Sheet:'}
            </span>
            <select
              value={sheetName}
              onChange={(e) => handleSheetChange(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-100"
            >
              {workbook.sheetNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Column Mapper Drawer */}
        {workbook && showMapper && (
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {[
              { key: 'siteCol', label: lang === 'ar' ? 'عمود السايت / التكنولوجي *' : 'Site / NE Column *' },
              { key: 'serviceAffectingCol', label: 'Service Affecting *' },
              { key: 'tier1Col', label: 'Resolution Categorization Tier 1 *' },
              { key: 'faultTimeCol', label: 'Actual Fault Time *' },
              { key: 'clearTimeCol', label: lang === 'ar' ? 'عمود Clear Time (اختياري)' : 'Clear / Restore Time (Optional)' },
              { key: 'governorateCol', label: lang === 'ar' ? 'عمود المحافظة (Governorate)' : 'Governorate (Optional)' },
              { key: 'ticketIdCol', label: lang === 'ar' ? 'عمود Ticket ID (اختياري)' : 'Ticket ID (Optional)' },
              { key: 'techCol', label: lang === 'ar' ? 'عمود Technology (اختياري)' : 'Technology Col (Optional)' }
            ].map((field) => (
              <div key={field.key} className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300 block">{field.label}</label>
                <select
                  value={mapping[field.key] || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMapping((prev) => {
                      const next = { ...prev, [field.key]: val };
                      try {
                        localStorage.setItem(BATTERY_PREFS_KEY, JSON.stringify(next));
                      } catch {}
                      return next;
                    });
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="">{lang === 'ar' ? '-- غير محدد --' : '-- Not Selected --'}</option>
                  {(activeSheet?.headers || []).map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </section>

      {effectiveError && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 text-rose-300 text-xs flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 text-rose-400" />
          <div>{effectiveError}</div>
        </div>
      )}

      {/* Results Dashboard */}
      {batteryResult && (
        <div className="space-y-5">
          {/* Solver Calibration & Accuracy Bar */}
          <section className="bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/30 border border-amber-500/35 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="font-black text-amber-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>
                  {lang === 'ar'
                    ? 'معايرة الـ Solver لضبط دقة أوقات البطاريات'
                    : 'Battery Solver Accuracy Calibration'}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  {lang === 'ar' ? 'تنسيق التاريخ المكتشف:' : 'Detected Date Format:'}{' '}
                  <strong className="text-white">{batteryResult.calibration.dateOrder}</strong>
                </span>
                <span>
                  {lang === 'ar' ? 'تيكتات قديمة تم منع ربطها الخاطئ:' : 'Stale NSA Pairings Prevented:'}{' '}
                  <strong className="text-emerald-300">
                    {batteryResult.calibration.staleNsaPreventedCount}
                  </strong>
                </span>
                <span>
                  {lang === 'ar' ? 'حالات فصل فوري (< 2 د):' : 'Instant Drops (< 2m):'}{' '}
                  <strong className="text-rose-300">
                    {batteryResult.calibration.instantDropCount}
                  </strong>
                </span>
                <span>
                  {lang === 'ar' ? 'الوسيط (Median):' : 'Median Duration:'}{' '}
                  <strong className="text-cyan-300 font-mono" dir="ltr">
                    {batteryResult.stats.medianDurationFormatted}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
              <label className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200">
                <span>{lang === 'ar' ? 'أقصى مدة ربط:' : 'Max Window:'}</span>
                <select
                  value={maxWindowHours}
                  onChange={(e) => setMaxWindowHours(Number(e.target.value))}
                  className="bg-transparent font-black text-amber-300 focus:outline-none"
                >
                  <option value={12} className="bg-slate-900">12h</option>
                  <option value={24} className="bg-slate-900">24h</option>
                  <option value={36} className="bg-slate-900">36h</option>
                  <option value={48} className="bg-slate-900">48h</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200">
                <span>{lang === 'ar' ? 'فصل الحوادث:' : 'Outage Gap:'}</span>
                <select
                  value={nsaClusterGapHours}
                  onChange={(e) => setNsaClusterGapHours(Number(e.target.value))}
                  className="bg-transparent font-black text-cyan-300 focus:outline-none"
                >
                  <option value={2} className="bg-slate-900">2h</option>
                  <option value={4} className="bg-slate-900">4h</option>
                  <option value={6} className="bg-slate-900">6h</option>
                  <option value={12} className="bg-slate-900">12h</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 bg-slate-950/80 border border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeInstantDrops}
                  onChange={(e) => setExcludeInstantDrops(e.target.checked)}
                  className="accent-amber-500"
                />
                <span>{lang === 'ar' ? 'استبعاد (< 2 د) من المتوسط' : 'Exclude < 2m from Avg'}</span>
              </label>
            </div>
          </section>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-400">
                {lang === 'ar' ? 'تيكتات Power / Generator' : 'Power / Generator Tickets'}
              </div>
              <div className="text-2xl font-black text-white mt-1">
                {batteryResult.stats.validPowerTicketsCount}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {lang === 'ar'
                  ? `من إجمالي ${batteryResult.stats.totalRawTickets} تيكت (${batteryResult.stats.uniqueSitesCount} سايت)`
                  : `Out of ${batteryResult.stats.totalRawTickets} total (${batteryResult.stats.uniqueSitesCount} sites)`}
              </div>
            </div>

            <div className="bg-slate-900/75 border border-emerald-500/30 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-400">
                {lang === 'ar' ? 'حالات تم حساب بطاريتها' : 'Measured Battery Episodes'}
              </div>
              <div className="text-2xl font-black text-emerald-400 mt-1">
                {batteryResult.stats.measuredCount}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {lang === 'ar' ? 'NSA متبوعة بـ SA=Yes' : 'NSA followed by SA=Yes'}
              </div>
            </div>

            <div className="bg-slate-900/75 border border-amber-500/35 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-400">
                {excludeInstantDrops
                  ? lang === 'ar'
                    ? 'متوسط البطاريات (الصافي)'
                    : 'Clean Avg Battery'
                  : lang === 'ar'
                  ? 'متوسط مدة البطاريات'
                  : 'Avg Battery Duration'}
              </div>
              <div className="text-2xl font-black text-amber-300 mt-1 font-mono" dir="ltr">
                {excludeInstantDrops
                  ? batteryResult.stats.cleanAvgDurationFormatted
                  : batteryResult.stats.avgDurationFormatted}
              </div>
              <div className="text-[11px] text-slate-400 mt-1" dir="ltr">
                Median: {batteryResult.stats.medianDurationFormatted} | Max: {batteryResult.stats.maxDurationFormatted}
              </div>
            </div>

            <div className="bg-slate-900/75 border border-rose-500/35 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-400">
                {lang === 'ar' ? 'حالات "مفيش NSA"' : '"No NSA" (Direct SA)'}
              </div>
              <div className="text-2xl font-black text-rose-400 mt-1">
                {batteryResult.stats.noNsaCount}
              </div>
              <div className="text-[11px] text-rose-300/80 mt-1">
                {lang === 'ar' ? 'فتح SA=Yes مباشرة بدون NSA' : 'Opened SA=Yes with no prior NSA'}
              </div>
            </div>

            <div className="bg-slate-900/75 border border-orange-500/30 rounded-2xl p-4">
              <div className="text-[11px] font-bold text-slate-400">
                {lang === 'ar' ? 'بطاريات ضعيفة (< 60 دقيقة)' : 'Weak Batteries (< 60m)'}
              </div>
              <div className="text-2xl font-black text-orange-400 mt-1">
                {batteryResult.stats.weakBatteriesCount}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {lang === 'ar'
                  ? `صمدت بدون SA: ${batteryResult.stats.nsaOnlyCount}`
                  : `Held without SA: ${batteryResult.stats.nsaOnlyCount}`}
              </div>
            </div>
          </div>

          {/* Results Table Card */}
          <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    id: 'all',
                    label: lang === 'ar' ? `الكل (${batteryResult.results.length})` : `All (${batteryResult.results.length})`
                  },
                  {
                    id: 'battery_measured',
                    label:
                      lang === 'ar'
                        ? `محسوبة المدة (${batteryResult.stats.measuredCount})`
                        : `Measured (${batteryResult.stats.measuredCount})`
                  },
                  {
                    id: 'no_nsa',
                    label:
                      lang === 'ar'
                        ? `مفيش NSA (${batteryResult.stats.noNsaCount})`
                        : `No NSA (${batteryResult.stats.noNsaCount})`
                  },
                  {
                    id: 'nsa_only',
                    label:
                      lang === 'ar'
                        ? `لم يحدث SA (${batteryResult.stats.nsaOnlyCount})`
                        : `NSA Only (${batteryResult.stats.nsaOnlyCount})`
                  }
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                      statusFilter === f.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-950/70 text-slate-300 border border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {batteryResult.governorates.length > 0 && (
                  <select
                    value={selectedGov}
                    onChange={(e) => setSelectedGov(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="ALL">{lang === 'ar' ? 'كل المحافظات' : 'All Governorates'}</option>
                    {batteryResult.governorates.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={lang === 'ar' ? 'بحث بالسايت أو التكنولوجي...' : 'Search site or tech...'}
                    className="bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500 w-52"
                  />
                </div>

                <button
                  onClick={() => exportBatteryAnalysisSheet(batteryResult)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/20 transition active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تصدير شيت البطاريات' : 'Export Battery Sheet'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                    <th className="py-3 px-3 font-extrabold">
                      {lang === 'ar' ? 'رقم السايت (بدون تكنولوجي)' : 'Site Code'}
                    </th>
                    <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                    <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'حالة البطارية' : 'Status'}</th>
                    <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'بداية NSA (Power / Gen)' : 'NSA Tech / Site'}</th>
                    <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'وقت بداية NSA' : 'NSA Fault Time'}</th>
                    <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'أول SA=Yes (أي Tier 1)' : 'First SA (Any Tier 1)'}</th>
                    <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'وقت أول SA=Yes' : 'First SA Fault Time'}</th>
                    <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'مدة البطاريات' : 'Battery Duration'}</th>
                    <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'بالدقائق' : 'Minutes'}</th>
                    <th className="py-3 px-2 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredResults.map((r) => {
                    const isExpanded = expandedId === r.id;
                    return (
                      <React.Fragment key={r.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : r.id)}
                          className="hover:bg-slate-800/40 cursor-pointer transition"
                        >
                          <td className="py-3 px-3 font-black text-white">
                            {r.baseSite}
                            {r.episode > 1 && (
                              <span className="mr-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                #{r.episode}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-300 font-semibold">
                            {r.governorate || '—'}
                          </td>
                          <td className="py-3 px-3">
                            {r.status === 'battery_measured' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                                <Clock className="w-3 h-3" />
                                {lang === 'ar' ? 'تم القياس' : 'Measured'}
                              </span>
                            )}
                            {r.status === 'no_nsa' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px] font-black">
                                <ZapOff className="w-3 h-3" />
                                {lang === 'ar' ? 'مفيش NSA' : 'No NSA'}
                              </span>
                            )}
                            {r.status === 'nsa_only' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                {lang === 'ar' ? 'صمدت بدون SA' : 'Batteries Held'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {r.status === 'no_nsa' ? (
                              <span className="text-rose-300 font-black">مفيش NSA</span>
                            ) : (
                              <span className="text-slate-200 font-bold">
                                {r.nsaRawSite}{' '}
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 text-[10px]">
                                  {r.nsaTech}
                                </span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-300" dir="ltr">
                            {r.nsaTimeFormatted}
                          </td>
                          <td className="py-3 px-3">
                            {r.status === 'nsa_only' ? (
                              <span className="text-slate-500">—</span>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="text-slate-200 font-bold">
                                  {r.saRawSite}{' '}
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
                                    {r.saTech}
                                  </span>
                                </span>
                                {r.saTier1 && (
                                  <div className="text-[10px] text-slate-400">
                                    Tier 1: <span className="text-slate-200 font-semibold">{r.saTier1}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-300" dir="ltr">
                            {r.saTimeFormatted}
                          </td>
                          <td
                            className={`py-3 px-3 text-center font-black font-mono text-sm ${durationColor(
                              r.durationMinutes
                            )}`}
                            dir="ltr"
                          >
                            {r.status === 'no_nsa' ? (
                              <span className="text-rose-300 font-sans text-xs font-black">مفيش NSA</span>
                            ) : (
                              r.durationFormatted
                            )}
                          </td>
                          <td className={`py-3 px-3 text-center font-bold ${durationColor(r.durationMinutes)}`}>
                            {r.durationMinutes !== null
                              ? `${r.durationMinutes.toFixed(1)} ${lang === 'ar' ? 'د' : 'm'}`
                              : r.status === 'no_nsa'
                              ? 'مفيش NSA'
                              : '—'}
                          </td>
                          <td className="py-3 px-2 text-center text-slate-400">
                            {isExpanded ? <ChevronUp className="w-4 h-4 inline" /> : <ChevronDown className="w-4 h-4 inline" />}
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-950/90">
                            <td colSpan={10} className="p-4">
                              <div className="text-[11px] font-bold text-amber-300 mb-2">
                                {lang === 'ar'
                                  ? `التسلسل الزمني لتيكتات الباور على السايت ${r.baseSite}:`
                                  : `Chronological Power tickets for ${r.baseSite}:`}
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                                {r.allTickets.map((t, idx) => (
                                  <div
                                    key={`${t.ticketId}-${idx}`}
                                    className={`px-3 py-2 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                                      t.isSA
                                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                                        : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
                                    }`}
                                  >
                                    <div>
                                      <div className="font-black">
                                        {t.rawSite} ({t.tech}) — SA={t.saStatus}
                                      </div>
                                      <div className="text-[10px] opacity-80">{t.ticketId}</div>
                                    </div>
                                    <div className="font-mono text-[10px] shrink-0" dir="ltr">
                                      {t.faultTimeFormatted}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
