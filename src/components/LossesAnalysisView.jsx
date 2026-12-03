import React, { useMemo, useState } from 'react';
import {
  TrendingDown,
  Download,
  Search,
  MapPin,
  AlertTriangle,
  Flame
} from 'lucide-react';
import { exportLossesSheet } from '../utils/excelIO';

export default function LossesAnalysisView({ result, lang }) {
  const { lossesAnalysis, governorateSummary, stats, threshold } = result;
  const [selectedGov, setSelectedGov] = useState('ALL');
  const [search, setSearch] = useState('');
  const [onlyFailing, setOnlyFailing] = useState(false);

  const filteredSiteLosses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lossesAnalysis.siteLosses.filter((s) => {
      if (selectedGov !== 'ALL' && s.governorate !== selectedGov) return false;
      if (onlyFailing && s.isAchieving) return false;
      if (!q) return true;
      return (
        s.sitePhysical.toLowerCase().includes(q) ||
        s.governorate.toLowerCase().includes(q) ||
        (s.faultCategories || []).some((c) => c.toLowerCase().includes(q)) ||
        (s.assignedGroups || []).some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [lossesAnalysis.siteLosses, selectedGov, onlyFailing, search]);

  const biggestLossGov = lossesAnalysis.governorateLosses[0];

  return (
    <div className="space-y-6">
      {/* Header + Export Button */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-rose-400" />
              <span>
                {lang === 'ar'
                  ? 'حساب جميع الخسائر (Availability Losses Analysis)'
                  : 'Complete Availability Losses Analysis'}
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'حساب الخسارة من 100%، وفجوة التارجت، ونسبة مساهمة كل موقع وكل محافظة في خسائر Delta'
                : 'Tracks loss from 100%, SLA gap below target, and exact contribution of every site and governorate to Delta losses'}
            </p>
          </div>

          <button
            onClick={() => exportLossesSheet(result)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20 transition active:scale-95 self-start md:self-auto"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تصدير شيت الـ Losses' : 'Export Losses Sheet'}</span>
          </button>
        </div>

        {/* Loss KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4">
            <div className="text-[11px] font-bold text-rose-300">
              {lang === 'ar' ? 'إجمالي خسائر Delta (من 100%)' : 'Total Delta Loss (from 100%)'}
            </div>
            <div className="text-2xl font-black text-white mt-1.5">
              {lossesAnalysis.totalDeltaLossFrom100.toFixed(3)}%
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {lang === 'ar'
                ? `متوسط Delta الحالي: ${stats.overallSiteAvg.toFixed(3)}%`
                : `Current Delta Avg: ${stats.overallSiteAvg.toFixed(3)}%`}
            </div>
          </div>

          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4">
            <div className="text-[11px] font-bold text-amber-300">
              {lang === 'ar' ? `فجوة Delta عن التارجت (${threshold}%)` : `Delta Gap Below Target (${threshold}%)`}
            </div>
            <div className="text-2xl font-black text-white mt-1.5">
              {lossesAnalysis.totalDeltaSlaGap > 0
                ? `-${lossesAnalysis.totalDeltaSlaGap.toFixed(3)}%`
                : '0.000%'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {lossesAnalysis.totalDeltaSlaGap > 0
                ? lang === 'ar'
                  ? 'خسارة تحتاج استرداد للوصول للتارجت'
                  : 'Loss needed to recover target'
                : lang === 'ar'
                ? 'Delta محققة للتارجت'
                : 'Delta meets target'}
            </div>
          </div>

          <div className="bg-orange-500/10 border border-orange-500/30 rounded-2xl p-4">
            <div className="text-[11px] font-bold text-orange-300">
              {lang === 'ar' ? `نسبة خسائر المواقع < ${threshold}%` : `Failing Sites Loss Share`}
            </div>
            <div className="text-2xl font-black text-white mt-1.5">
              {lossesAnalysis.failingSitesLossSharePercent.toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {lang === 'ar'
                ? `من إجمالي خسائر Delta (${stats.failingSitesCount} موقع)`
                : `of total Delta loss (${stats.failingSitesCount} failing sites)`}
            </div>
          </div>

          <div className="bg-indigo-500/10 border border-indigo-500/30 rounded-2xl p-4">
            <div className="text-[11px] font-bold text-indigo-300">
              {lang === 'ar' ? 'أعلى محافظة مسببة للخسائر' : 'Biggest Loss Governorate'}
            </div>
            <div className="text-xl font-black text-white mt-1.5 truncate">
              {biggestLossGov ? biggestLossGov.governorate : '—'}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {biggestLossGov
                ? lang === 'ar'
                  ? `تستحوذ على ${biggestLossGov.deltaLossSharePercent.toFixed(1)}% من خسائر Delta`
                  : `Accounts for ${biggestLossGov.deltaLossSharePercent.toFixed(1)}% of Delta loss`
                : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Governorate Losses Table + Delta Row */}
      <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <MapPin className="w-4 h-4 text-rose-400" />
            <span>
              {lang === 'ar'
                ? 'توزيع الخسائر (Losses) على المحافظات وإجمالي Delta'
                : 'Governorate Loss Breakdown & Delta Total'}
            </span>
          </h4>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'المواقع' : 'Sites'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'المتوسط (%)' : 'Avg (%)'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'خسارة المحافظة (من 100%)' : 'Gov Loss (from 100%)'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? `فجوة التارجت (${threshold}%)` : 'Target Gap'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'تأثيرها على خسائر Delta' : 'Impact on Delta Loss'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'نسبتها من إجمالي الخسائر' : '% of Total Delta Loss'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {lossesAnalysis.governorateLosses.map((g) => (
                <tr key={g.governorate} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-3 font-extrabold text-white">{g.governorate}</td>
                  <td className="py-3 px-3 text-center text-slate-300 font-bold">{g.totalSites}</td>
                  <td
                    className={`py-3 px-3 text-center font-black ${
                      g.isAchieving ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {g.avgAvailability.toFixed(3)}%
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-rose-300">
                    -{g.lossFrom100.toFixed(3)}%
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-amber-300">
                    {g.gapToTarget > 0 ? `-${g.gapToTarget.toFixed(3)}%` : '0.000%'}
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-orange-300">
                    -{g.deltaLossContribution.toFixed(4)}%
                  </td>
                  <td className="py-3 px-3 text-center">
                    <div className="inline-flex items-center gap-2 min-w-[110px]">
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full"
                          style={{ width: `${Math.max(4, g.deltaLossSharePercent)}%` }}
                        />
                      </div>
                      <span className="font-black text-slate-200 w-12 text-left">
                        {g.deltaLossSharePercent.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            {lossesAnalysis.deltaSummary && (
              <tfoot>
                <tr className="bg-amber-500/15 border-t-2 border-amber-500/50 font-black text-white">
                  <td className="py-3.5 px-3 text-amber-300 text-sm">Delta</td>
                  <td className="py-3.5 px-3 text-center">{lossesAnalysis.deltaSummary.totalSites}</td>
                  <td
                    className={`py-3.5 px-3 text-center text-sm ${
                      lossesAnalysis.deltaSummary.isAchieving ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {lossesAnalysis.deltaSummary.avgAvailability.toFixed(3)}%
                  </td>
                  <td className="py-3.5 px-3 text-center text-rose-300">
                    -{lossesAnalysis.deltaSummary.lossFrom100.toFixed(3)}%
                  </td>
                  <td className="py-3.5 px-3 text-center text-amber-300">
                    {lossesAnalysis.deltaSummary.gapToTarget > 0
                      ? `-${lossesAnalysis.deltaSummary.gapToTarget.toFixed(3)}%`
                      : '0.000%'}
                  </td>
                  <td className="py-3.5 px-3 text-center text-orange-300">
                    -{lossesAnalysis.deltaSummary.deltaLossContribution.toFixed(4)}%
                  </td>
                  <td className="py-3.5 px-3 text-center text-amber-300">100.0%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Per-Site Losses Table */}
      <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Flame className="w-4 h-4 text-orange-400" />
              <span>
                {lang === 'ar'
                  ? 'تفاصيل خسائر كل سايت (مرتبة من الأعلى خسارة إلى الأقل)'
                  : 'Per-Site Losses Breakdown (Highest Loss First)'}
              </span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'ar'
                ? `عرض ${filteredSiteLosses.length} موقع لديهم نسبة خسارة > 0%`
                : `Showing ${filteredSiteLosses.length} sites with loss > 0%`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFailing}
                onChange={(e) => setOnlyFailing(e.target.checked)}
                className="accent-rose-500"
              />
              <span>{lang === 'ar' ? `أقل من ${threshold}% فقط` : `Only < ${threshold}%`}</span>
            </label>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'بحث بالسايت أو السبب...' : 'Search site or fault...'}
                className="bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-rose-500 w-48"
              />
            </div>

            <select
              value={selectedGov}
              onChange={(e) => setSelectedGov(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100"
            >
              <option value="ALL">{lang === 'ar' ? 'كل المحافظات' : 'All Governorates'}</option>
              {governorateSummary.map((g) => (
                <option key={g.governorate} value={g.governorate}>
                  {g.governorate}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                <th className="py-3 px-3 font-extrabold">SITE_PHYSICAL</th>
                <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الإتاحة (%)' : 'Avail (%)'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الخسارة (من 100%)' : 'Site Loss (%)'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'فجوة التارجت' : 'SLA Deficit'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'تأثيره على المحافظة' : 'Gov Loss Impact'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'نسبته من خسائر Delta' : 'Delta Loss Share'}</th>
                {stats.hasTicketsSheet && (
                  <>
                    <th className="py-3 px-3 font-extrabold">Fault Category</th>
                    <th className="py-3 px-3 font-extrabold">{stats.groupColumnLabel}</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSiteLosses.map((s) => (
                <tr key={s.sitePhysical} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-3 font-black text-white flex items-center gap-1.5">
                    {!s.isAchieving && <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                    <span>{s.sitePhysical}</span>
                  </td>
                  <td className="py-3 px-3 text-slate-300 font-semibold">{s.governorate}</td>
                  <td
                    className={`py-3 px-3 text-center font-black ${
                      s.isAchieving ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {s.avgAvailability.toFixed(3)}%
                  </td>
                  <td className="py-3 px-3 text-center font-black text-rose-300">
                    -{s.lossFrom100.toFixed(3)}%
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-amber-300">
                    {s.deficit > 0 ? `-${s.deficit.toFixed(3)}%` : '0.000%'}
                  </td>
                  <td className="py-3 px-3 text-center text-orange-300 font-bold">
                    -{(s.govLossContribution || 0).toFixed(4)}%
                  </td>
                  <td className="py-3 px-3 text-center font-black text-slate-200">
                    {(s.deltaLossSharePercent || 0).toFixed(2)}%
                  </td>
                  {stats.hasTicketsSheet && (
                    <>
                      <td className="py-3 px-3 text-amber-200 max-w-[180px] truncate">
                        {s.faultCategories?.length ? s.faultCategories.join(' | ') : '—'}
                      </td>
                      <td className="py-3 px-3 text-cyan-300 max-w-[180px] truncate">
                        {s.assignedGroups?.length ? s.assignedGroups.join(' | ') : '—'}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {filteredSiteLosses.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              {lang === 'ar' ? 'لا توجد خسائر مطابقة للبحث.' : 'No matching site losses found.'}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
