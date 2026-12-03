import React, { useMemo, useState } from 'react';
import {
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Search,
  ChevronDown,
  ChevronUp,
  Layers,
  Download
} from 'lucide-react';
import {
  exportGovernoratesSheet,
  exportTechPivotSheet,
  exportFailingSitesSheet,
  exportAllSitesSheet
} from '../utils/excelIO';

export default function GovernoratesAndSitesView({ result, mode = 'failing', lang }) {
  const {
    governorateSummary,
    deltaSummary,
    techPivotSummary,
    allSites,
    failingSites,
    sitesAllInactive,
    threshold,
    stats
  } = result;
  const [selectedGov, setSelectedGov] = useState('ALL');
  const [search, setSearch] = useState('');
  const [expandedSite, setExpandedSite] = useState(null);

  const sourceSites = mode === 'failing' ? failingSites : allSites;

  const filteredSites = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sourceSites.filter((s) => {
      if (selectedGov !== 'ALL' && s.governorate !== selectedGov) return false;
      if (!q) return true;
      return (
        s.sitePhysical.toLowerCase().includes(q) ||
        s.governorate.toLowerCase().includes(q) ||
        (s.faultCategories || []).some((c) => c.toLowerCase().includes(q)) ||
        (s.assignedGroups || []).some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [sourceSites, selectedGov, search]);

  if (mode === 'governorates') {
    return (
      <div className="space-y-5">
        <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>
                  {lang === 'ar'
                    ? 'ملخص متوسط الـ Availability لكل محافظة + إجمالي Delta'
                    : 'Governorate Availability Summary + Delta Total'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'محسوب للخلايا الـ Active فقط (تم استبعاد Under Integration وغير النشط) مع صف Delta في النهاية'
                  : 'Calculated from Active cells only (Under Integration & non-Active excluded) with final Delta row'}
              </p>
            </div>

            <button
              onClick={() => exportGovernoratesSheet(result)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20 transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تصدير شيت المحافظات (Delta)' : 'Export Governorates Sheet'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                  <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'إجمالي المواقع' : 'Total Sites'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'مواقع محققة' : 'Achieving'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? `أقل من ${threshold}%` : `< ${threshold}%`}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'نسبة الالتزام' : 'Compliance'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'متوسط الإتاحة' : 'Gov Average'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'حل Solver (أقل عدد مواقع)' : 'Solver Min Sites'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {governorateSummary.map((g) => (
                  <tr key={g.governorate} className="hover:bg-slate-800/40 transition">
                    <td className="py-3 px-3 font-extrabold text-white">{g.governorate}</td>
                    <td className="py-3 px-3 text-center text-slate-300 font-bold">{g.totalSites}</td>
                    <td className="py-3 px-3 text-center text-emerald-400 font-bold">{g.achievingCount}</td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          g.failingCount > 0
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {g.failingCount}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center text-slate-300 font-semibold">
                      {g.complianceRate.toFixed(1)}%
                    </td>
                    <td
                      className={`py-3 px-3 text-center font-black text-sm ${
                        g.isAchieving ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {g.avgAvailability.toFixed(3)}%
                    </td>
                    <td className="py-3 px-3 text-center">
                      {g.isAchieving ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          {lang === 'ar' ? 'محققة' : 'Achieved'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          {lang === 'ar' ? `غير محققة (-${g.gapToTarget.toFixed(2)}%)` : `Below (-${g.gapToTarget.toFixed(2)}%)`}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {g.isAchieving ? (
                        <span className="text-slate-500">—</span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/30 font-bold">
                          {g.minSitesToCrossTarget} {lang === 'ar' ? 'موقع' : 'sites'} →{' '}
                          {g.projectedAvgAfterTopK.toFixed(2)}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              {deltaSummary && (
                <tfoot>
                  <tr className="bg-amber-500/15 border-t-2 border-amber-500/50 font-black">
                    <td className="py-3.5 px-3 text-amber-300 text-sm">Delta</td>
                    <td className="py-3.5 px-3 text-center text-white">{deltaSummary.totalSites}</td>
                    <td className="py-3.5 px-3 text-center text-emerald-300">{deltaSummary.achievingCount}</td>
                    <td className="py-3.5 px-3 text-center text-rose-300">{deltaSummary.failingCount}</td>
                    <td className="py-3.5 px-3 text-center text-slate-100">
                      {deltaSummary.complianceRate.toFixed(1)}%
                    </td>
                    <td
                      className={`py-3.5 px-3 text-center text-sm ${
                        deltaSummary.isAchieving ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {deltaSummary.avgAvailability.toFixed(3)}%
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      {deltaSummary.isAchieving ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 text-[11px]">
                          <CheckCircle2 className="w-3 h-3" />
                          {lang === 'ar' ? 'محقق' : 'Achieved'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/40 text-[11px]">
                          <AlertTriangle className="w-3 h-3" />
                          {lang === 'ar'
                            ? `غير محقق (-${deltaSummary.gapToTarget.toFixed(2)}%)`
                            : `Below (-${deltaSummary.gapToTarget.toFixed(2)}%)`}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      {deltaSummary.isAchieving ? (
                        <span className="text-emerald-300">—</span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-200 border border-violet-500/40">
                          {deltaSummary.minSitesToCrossTarget} {lang === 'ar' ? 'موقع' : 'sites'} →{' '}
                          {deltaSummary.projectedAvgAfterTopK.toFixed(2)}%
                        </span>
                      )}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>

        {/* Technology Pivot Table (2G / 3G / 4G / 5G / Grand Total) */}
        {techPivotSummary && techPivotSummary.rows.length > 0 && (
          <section className="bg-slate-900/70 border border-indigo-500/30 rounded-3xl p-5 shadow-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <span>
                    {lang === 'ar'
                      ? 'متوسط الإتاحة حسب التكنولوجي (2G / 3G / 4G / 5G + Grand Total)'
                      : 'Average of Availability_Active by Technology (2G / 3G / 4G / 5G)'}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {lang === 'ar'
                    ? 'متوسط الخلايا الـ Active لكل محافظة ولكل تكنولوجي مع الإجمالي العام (Grand Total)'
                    : 'Active-cell average per governorate & technology with Grand Total'}
                </p>
              </div>

              <button
                onClick={() => exportTechPivotSheet(result)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 transition active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تصدير جدول التكنولوجي (Pivot)' : 'Export Tech Pivot Sheet'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                    <th className="py-3 px-3 font-extrabold">Average of Availability_Active</th>
                    <th className="py-3 px-3 font-extrabold text-center">2G</th>
                    <th className="py-3 px-3 font-extrabold text-center">3G</th>
                    <th className="py-3 px-3 font-extrabold text-center">4G</th>
                    <th className="py-3 px-3 font-extrabold text-center">5G</th>
                    <th className="py-3 px-3 font-extrabold text-center text-amber-300">Grand Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {techPivotSummary.rows.map((r) => (
                    <tr key={r.governorate} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-3 font-extrabold text-white">{r.governorate}</td>
                      {['2G', '3G', '4G', '5G'].map((t) => {
                        const val = r[t];
                        return (
                          <td
                            key={t}
                            className={`py-3 px-3 text-center font-bold font-mono ${
                              val === null
                                ? 'text-slate-600'
                                : val >= threshold
                                ? 'text-emerald-400'
                                : 'text-rose-400'
                            }`}
                            dir="ltr"
                          >
                            {val !== null ? `${val.toFixed(4)}%` : '—'}
                          </td>
                        );
                      })}
                      <td
                        className={`py-3 px-3 text-center font-black font-mono text-sm ${
                          r.grandTotal !== null && r.grandTotal >= threshold
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }`}
                        dir="ltr"
                      >
                        {r.grandTotal !== null ? `${r.grandTotal.toFixed(4)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {techPivotSummary.grandTotal && (
                  <tfoot>
                    <tr className="bg-amber-500/15 border-t-2 border-amber-500/50 font-black">
                      <td className="py-3.5 px-3 text-amber-300 text-sm">Grand Total</td>
                      {['2G', '3G', '4G', '5G'].map((t) => {
                        const val = techPivotSummary.grandTotal[t];
                        return (
                          <td
                            key={t}
                            className={`py-3.5 px-3 text-center font-mono ${
                              val === null
                                ? 'text-slate-500'
                                : val >= threshold
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                            dir="ltr"
                          >
                            {val !== null ? `${val.toFixed(4)}%` : '—'}
                          </td>
                        );
                      })}
                      <td
                        className={`py-3.5 px-3 text-center font-mono text-sm ${
                          techPivotSummary.grandTotal.grandTotal !== null &&
                          techPivotSummary.grandTotal.grandTotal >= threshold
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }`}
                        dir="ltr"
                      >
                        {techPivotSummary.grandTotal.grandTotal !== null
                          ? `${techPivotSummary.grandTotal.grandTotal.toFixed(4)}%`
                          : '—'}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        )}

        {sitesAllInactive.length > 0 && (
          <section className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-amber-300 font-extrabold text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'ar'
                  ? `تنبيه: يوجد ${sitesAllInactive.length} موقع كل الخلايا (Cells) الخاصة به غير Active (مثل Under Integration) وتم استبعاده من المتوسط`
                  : `Alert: ${sitesAllInactive.length} sites have ZERO Active cells (e.g. Under Integration) and were excluded`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {sitesAllInactive.map((s) => (
                <span
                  key={s.sitePhysical}
                  className="px-2.5 py-1 rounded-lg bg-slate-950/70 border border-amber-500/30 text-[11px] text-amber-200 font-semibold"
                >
                  {s.sitePhysical} ({s.governorate}) — {s.inactiveSummary}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // Failing Sites or All Sites Table View
  return (
    <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            {mode === 'failing' ? (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            ) : (
              <Layers className="w-4 h-4 text-indigo-400" />
            )}
            <span>
              {mode === 'failing'
                ? lang === 'ar'
                  ? `المواقع غير المحققة (أقل من ${threshold}%)`
                  : `Failing Physical Sites (< ${threshold}%)`
                : lang === 'ar'
                ? 'شيت جميع المواقع وحساب المتوسط (Active Cells فقط)'
                : 'All Physical Sites Availability Sheet (Active Cells Only)'}
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {lang === 'ar'
              ? `عرض ${filteredSites.length} من ${sourceSites.length} موقع — اضغط على أي موقع لعرض تفاصيل الخلايا (Cells)`
              : `Showing ${filteredSites.length} of ${sourceSites.length} sites — click any row to inspect cell details`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث بالسايت أو السبب...' : 'Search site or category...'}
              className="bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 w-52"
            />
          </div>

          <select
            value={selectedGov}
            onChange={(e) => setSelectedGov(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">{lang === 'ar' ? 'كل المحافظات' : 'All Governorates'}</option>
            {governorateSummary.map((g) => (
              <option key={g.governorate} value={g.governorate}>
                {g.governorate}
              </option>
            ))}
          </select>

          <button
            onClick={() =>
              mode === 'failing' ? exportFailingSitesSheet(result) : exportAllSitesSheet(result)
            }
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold text-white shadow-lg transition active:scale-95 ${
              mode === 'failing'
                ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20'
                : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/20'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {mode === 'failing'
                ? lang === 'ar'
                  ? 'تصدير شيت غير المحققة'
                  : 'Export Failing Sheet'
                : lang === 'ar'
                ? 'تصدير شيت كل المواقع'
                : 'Export All Sites Sheet'}
            </span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-right border-collapse">
          <thead>
            <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
              <th className="py-3 px-3 font-extrabold">SITE_PHYSICAL</th>
              <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
              <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'سيلات Active' : 'Active Cells'}</th>
              <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'مستبعدة (Integration/Inactive)' : 'Excluded'}</th>
              <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'متوسط الإتاحة' : 'Site Avg (%)'}</th>
              {mode === 'failing' ? (
                <>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الفجوة' : 'Deficit'}</th>
                  <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'أولوية Solver' : 'Solver Priority'}</th>
                  {stats.hasTicketsSheet && (
                    <>
                      <th className="py-3 px-3 font-extrabold">Fault Category</th>
                      <th className="py-3 px-3 font-extrabold">{stats.groupColumnLabel}</th>
                    </>
                  )}
                </>
              ) : (
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              )}
              <th className="py-3 px-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredSites.map((s) => {
              const isExpanded = expandedSite === s.sitePhysical;
              return (
                <React.Fragment key={s.sitePhysical}>
                  <tr
                    onClick={() => setExpandedSite(isExpanded ? null : s.sitePhysical)}
                    className="hover:bg-slate-800/40 cursor-pointer transition"
                  >
                    <td className="py-3 px-3 font-black text-white">{s.sitePhysical}</td>
                    <td className="py-3 px-3 text-slate-300 font-semibold">{s.governorate}</td>
                    <td className="py-3 px-3 text-center text-emerald-400 font-bold">
                      {s.activeCells} / {s.totalCells}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {s.hasInactiveCells ? (
                        <span
                          title={s.inactiveSummary}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold text-[11px]"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          {s.inactiveCells}
                        </span>
                      ) : (
                        <span className="text-slate-500">0</span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-3 text-center font-black ${
                        s.isAchieving ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {s.avgAvailability.toFixed(3)}%
                    </td>
                    {mode === 'failing' ? (
                      <>
                        <td className="py-3 px-3 text-center text-rose-300 font-bold">
                          -{s.deficit.toFixed(3)}%
                        </td>
                        <td className="py-3 px-3 text-center">
                          {s.isTopPriorityForGov ? (
                            <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/40 font-bold text-[11px]">
                              {lang === 'ar' ? 'أولوية قصوى' : 'Top Priority'}
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[11px]">
                              +{s.govGainIf100?.toFixed(3)}%
                            </span>
                          )}
                        </td>
                        {stats.hasTicketsSheet && (
                          <>
                            <td className="py-3 px-3 text-slate-200 max-w-[180px] truncate">
                              {s.faultCategories?.length ? (
                                s.faultCategories.join(' | ')
                              ) : (
                                <span className="text-amber-400/80 text-[11px]">
                                  {lang === 'ar' ? 'بدون تيكت SA=Yes' : 'No SA=Yes Ticket'}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-cyan-300 max-w-[180px] truncate">
                              {s.assignedGroups?.length ? s.assignedGroups.join(' | ') : '—'}
                            </td>
                          </>
                        )}
                      </>
                    ) : (
                      <td className="py-3 px-3 text-center">
                        {s.isAchieving ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold text-[11px]">
                            {lang === 'ar' ? 'محقق' : 'Achieved'}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                            {lang === 'ar' ? 'غير محقق' : 'Failing'}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="py-3 px-2 text-slate-400">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-slate-950/90">
                      <td colSpan={10} className="p-4 border-b border-slate-800">
                        <div className="text-[11px] font-bold text-slate-300 mb-2">
                          {lang === 'ar'
                            ? `تفاصيل خلايا الموقع ${s.sitePhysical} (يتم حساب المتوسط من الـ Active فقط — مستبعد Under Integration وغير النشط):`
                            : `Cell Breakdown for ${s.sitePhysical} (Average calculated strictly from Active cells only):`}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                          {s.cells.map((c, idx) => (
                            <div
                              key={idx}
                              className={`rounded-xl border px-3 py-2 flex items-center justify-between text-[11px] ${
                                c.active
                                  ? 'bg-slate-900 border-slate-700 text-slate-200'
                                  : 'bg-amber-500/10 border-amber-500/30 text-amber-200 opacity-85'
                              }`}
                            >
                              <div>
                                <div className="font-bold">{c.cell}</div>
                                <div className="text-[10px] opacity-80">
                                  {c.status}{' '}
                                  {!c.active &&
                                    (c.underIntegration
                                      ? lang === 'ar'
                                        ? '(Under Integration - مستبعد)'
                                        : '(Under Integration - Excluded)'
                                      : lang === 'ar'
                                      ? '(مستبعد)'
                                      : '(Excluded)')}
                                </div>
                              </div>
                              <div className="font-black">
                                {c.availability !== null ? `${c.availability.toFixed(2)}%` : 'N/A'}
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

        {filteredSites.length === 0 && (
          <div className="py-10 text-center text-xs text-slate-500">
            {lang === 'ar' ? 'لا توجد مواقع مطابقة للفلتر الحالي.' : 'No matching sites found.'}
          </div>
        )}
      </div>
    </section>
  );
}
