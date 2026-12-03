import React, { useMemo, useState } from 'react';
import { Ticket, Search, AlertCircle, CheckCircle2, Download } from 'lucide-react';
import { exportTicketsComparisonSheet } from '../utils/excelIO';

export default function TicketsComparisonView({ result, lang }) {
  const { matchedTickets, failingSitesWithoutTickets, stats } = result;
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedGroup, setSelectedGroup] = useState('ALL');

  const categories = useMemo(
    () => [...new Set(matchedTickets.map((t) => t.faultCategory))],
    [matchedTickets]
  );
  const groups = useMemo(
    () => [...new Set(matchedTickets.map((t) => t.assignedGroup))],
    [matchedTickets]
  );

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matchedTickets.filter((t) => {
      if (selectedCategory !== 'ALL' && t.faultCategory !== selectedCategory) return false;
      if (selectedGroup !== 'ALL' && t.assignedGroup !== selectedGroup) return false;
      if (!q) return true;
      return (
        t.sitePhysical.toLowerCase().includes(q) ||
        t.siteLogical.toLowerCase().includes(q) ||
        t.faultCategory.toLowerCase().includes(q) ||
        t.assignedGroup.toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      );
    });
  }, [matchedTickets, selectedCategory, selectedGroup, search]);

  if (!stats.hasTicketsSheet) {
    return (
      <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-10 text-center space-y-2">
        <Ticket className="w-10 h-10 text-cyan-400 mx-auto opacity-80" />
        <h3 className="text-sm font-black text-white">
          {lang === 'ar' ? 'شيت السايت اللوجيكال والتيكتات غير مرفوع بعد' : 'Tickets Sheet Not Loaded Yet'}
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {lang === 'ar'
            ? 'ارفع الشيت الثاني بالأعلى لمقارنة المواقع غير المحققة مع تيكتات Service Affecting = Yes واستخراج Fault Category و Assigned Group.'
            : 'Upload Sheet 2 above to cross-reference failing sites against Service Affecting = Yes tickets.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Ticket className="w-4 h-4 text-cyan-400" />
                <span>
                  {lang === 'ar'
                    ? 'مقارنة المواقع غير المحققة مع تيكتات Service Affecting = Yes'
                    : 'Failing Sites Matched with Service Affecting = Yes Tickets'}
                </span>
              </h3>
              <span
                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                  stats.hasDescriptionColumn
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {stats.hasDescriptionColumn
                  ? lang === 'ar'
                    ? 'عمود Description مضاف (موجود بالشيت)'
                    : 'Description Included (Detected)'
                  : lang === 'ar'
                  ? 'عمود Description غير موجود (مخفي)'
                  : 'Description Omitted (Not in Sheet)'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {lang === 'ar'
                ? `إجمالي تيكتات SA = Yes في الشيت: ${stats.totalServiceAffectingTickets} | المطابق للمواقع غير المحققة: ${matchedTickets.length}`
                : `Total SA = Yes tickets: ${stats.totalServiceAffectingTickets} | Matched to failing sites: ${matchedTickets.length}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'بحث...' : 'Search...'}
                className="bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 w-48"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100"
            >
              <option value="ALL">{lang === 'ar' ? 'كل Fault Categories' : 'All Fault Categories'}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100"
            >
              <option value="ALL">
                {lang === 'ar' ? `كل ${stats.groupColumnLabel}` : `All ${stats.groupColumnLabel}`}
              </option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <button
              onClick={() => exportTicketsComparisonSheet(result)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/20 transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تصدير شيت التيكتات' : 'Export Tickets Sheet'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                <th className="py-3 px-3 font-extrabold">SITE_PHYSICAL</th>
                <th className="py-3 px-3 font-extrabold">SITE_LOGICAL</th>
                <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الإتاحة' : 'Avail (%)'}</th>
                <th className="py-3 px-3 font-extrabold text-center">Service Affecting</th>
                <th className="py-3 px-3 font-extrabold">Fault Category</th>
                <th className="py-3 px-3 font-extrabold">{stats.groupColumnLabel}</th>
                {stats.hasDescriptionColumn && (
                  <th className="py-3 px-3 font-extrabold">Description</th>
                )}
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'طريقة الربط' : 'Match'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredTickets.map((t, idx) => (
                <tr key={idx} className="hover:bg-slate-800/40 transition">
                  <td className="py-3 px-3 font-black text-white">{t.sitePhysical}</td>
                  <td className="py-3 px-3 font-bold text-cyan-300">{t.siteLogical}</td>
                  <td className="py-3 px-3 text-slate-300">{t.governorate}</td>
                  <td className="py-3 px-3 text-center font-black text-rose-400">
                    {t.siteAvgAvailability.toFixed(3)}%
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                      <CheckCircle2 className="w-3 h-3" />
                      {t.serviceAffecting}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-bold text-amber-300">{t.faultCategory}</td>
                  <td className="py-3 px-3 font-bold text-indigo-300">{t.assignedGroup}</td>
                  {stats.hasDescriptionColumn && (
                    <td className="py-3 px-3 text-slate-300 max-w-xs leading-relaxed">
                      {t.description || '—'}
                    </td>
                  )}
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 text-[10px] font-semibold">
                      {t.matchType}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredTickets.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-500">
              {lang === 'ar' ? 'لا توجد تيكتات مطابقة للبحث.' : 'No matching tickets found.'}
            </div>
          )}
        </div>
      </section>

      {/* Silent Failing Sites (No Service Affecting = Yes Ticket) */}
      {failingSitesWithoutTickets.length > 0 && (
        <section className="bg-orange-500/10 border border-orange-500/30 rounded-3xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-orange-300 font-extrabold text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'ar'
                ? `مواقع أقل من ${result.threshold}% ولم يرتبط بها تيكت Service Affecting = Yes (${failingSitesWithoutTickets.length} موقع):`
                : `Failing sites with zero Service Affecting = Yes tickets (${failingSitesWithoutTickets.length}):`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {failingSitesWithoutTickets.map((s) => (
              <span
                key={s.sitePhysical}
                className="px-3 py-1 rounded-xl bg-slate-950/70 border border-orange-500/30 text-xs text-orange-200 font-bold"
              >
                {s.sitePhysical} ({s.governorate}) — {s.avgAvailability.toFixed(2)}%
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
