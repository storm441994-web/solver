import React, { useMemo, useState } from 'react';
import {
  Radio,
  Download,
  Search,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  RotateCcw
} from 'lucide-react';
import { exportHoiGenSitesSheet } from '../utils/excelIO';
import { HOI_GEN_SITE_CODES } from '../utils/solverEngine';

export default function HoiGenSitesView({
  result,
  hoiGenCodes,
  onHoiGenCodesChange,
  lang
}) {
  const { hoiGenSitesSummary, threshold, stats } = result;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedKey, setExpandedKey] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [draftText, setDraftText] = useState(() => hoiGenCodes.join('\n'));

  const entries = hoiGenSitesSummary?.entries || [];

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.requestedCode.toLowerCase().includes(q) ||
        e.sitePhysical.toLowerCase().includes(q) ||
        (e.governorate || '').toLowerCase().includes(q) ||
        (e.faultCategories || []).some((c) => c.toLowerCase().includes(q)) ||
        (e.assignedGroups || []).some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [entries, statusFilter, search]);

  const handleApplyCodes = () => {
    const parsed = draftText
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onHoiGenCodesChange(parsed.length ? parsed : HOI_GEN_SITE_CODES);
    setShowEditor(false);
  };

  const handleResetDefault = () => {
    setDraftText(HOI_GEN_SITE_CODES.join('\n'));
    onHoiGenCodesChange(HOI_GEN_SITE_CODES);
  };

  const activeCellsTotal = entries.reduce((a, e) => a + (e.activeCells || 0), 0);
  const underIntTotal = entries.reduce((a, e) => a + (e.underIntegrationCells || 0), 0);
  const ticketsTotal = entries.reduce((a, e) => a + (e.ticketCount || 0), 0);

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-900/75 border border-cyan-500/30 rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400">
            {lang === 'ar' ? 'إجمالي مواقع Hoi Gen المطلوبة' : 'Hoi Gen Target Sites'}
          </div>
          <div className="text-2xl font-black text-white mt-1">
            {hoiGenSitesSummary.evaluatedCount}{' '}
            <span className="text-xs font-bold text-slate-400">
              / {hoiGenSitesSummary.requestedCount} {lang === 'ar' ? 'مُقيّم' : 'evaluated'}
            </span>
          </div>
          <div className="text-[11px] text-cyan-300 mt-1 font-semibold">
            {lang === 'ar'
              ? `موجود بالشيت: ${hoiGenSitesSummary.foundCount} | غير موجود: ${hoiGenSitesSummary.notFoundCount}`
              : `Found: ${hoiGenSitesSummary.foundCount} | Missing: ${hoiGenSitesSummary.notFoundCount}`}
          </div>
        </div>

        <div
          className={`bg-slate-900/75 border rounded-2xl p-4 ${
            hoiGenSitesSummary.isAchieving ? 'border-emerald-500/35' : 'border-rose-500/35'
          }`}
        >
          <div className="text-[11px] font-bold text-slate-400">
            {lang === 'ar' ? 'متوسط Hoi Gen sites (Delta)' : 'Hoi Gen Avg Availability'}
          </div>
          <div
            className={`text-2xl font-black mt-1 ${
              hoiGenSitesSummary.evaluatedCount === 0
                ? 'text-slate-400'
                : hoiGenSitesSummary.isAchieving
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {hoiGenSitesSummary.evaluatedCount > 0
              ? `${hoiGenSitesSummary.avgAvailability.toFixed(3)}%`
              : '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {hoiGenSitesSummary.evaluatedCount > 0
              ? lang === 'ar'
                ? `Loss من 100%: ${hoiGenSitesSummary.lossFrom100.toFixed(3)}%`
                : `Loss from 100%: ${hoiGenSitesSummary.lossFrom100.toFixed(3)}%`
              : lang === 'ar'
              ? 'لا توجد مواقع مطابقة في الشيت'
              : 'No matching sites in uploaded sheet'}
          </div>
        </div>

        <div className="bg-slate-900/75 border border-rose-500/30 rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400">
            {lang === 'ar' ? `أقل من التارجت (< ${threshold}%)` : `Failing (< ${threshold}%)`}
          </div>
          <div className="text-2xl font-black text-rose-400 mt-1">
            {hoiGenSitesSummary.failingCount}
          </div>
          <div className="text-[11px] text-emerald-300 mt-1 font-semibold">
            {lang === 'ar'
              ? `محقق للتارجت: ${hoiGenSitesSummary.achievingCount} (${hoiGenSitesSummary.complianceRate.toFixed(1)}%)`
              : `Achieving: ${hoiGenSitesSummary.achievingCount} (${hoiGenSitesSummary.complianceRate.toFixed(1)}%)`}
          </div>
        </div>

        <div className="bg-slate-900/75 border border-amber-500/30 rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400">
            {lang === 'ar' ? 'حالات خاصة / غير موجودة' : 'Missing / Non-Active'}
          </div>
          <div className="text-2xl font-black text-amber-300 mt-1">
            {hoiGenSitesSummary.notFoundCount + hoiGenSitesSummary.allInactiveCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {lang === 'ar'
              ? `غير موجود بالشيت: ${hoiGenSitesSummary.notFoundCount} | كل الخلايا غير Active: ${hoiGenSitesSummary.allInactiveCount}`
              : `Not in sheet: ${hoiGenSitesSummary.notFoundCount} | All non-active: ${hoiGenSitesSummary.allInactiveCount}`}
          </div>
        </div>
      </div>

      {/* Main Sheet Card */}
      <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-400" />
              <span>Hoi Gen sites — {lang === 'ar' ? 'شيت الإتاحة المخصص' : 'Dedicated Availability Sheet'}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'حساب متوسط الإتاحة (Active Cells فقط) للمواقع المحددة الـ 22 مع ربط التيكتات وصف Delta الإجمالي'
                : 'Active-cell availability for the 22 specified Hoi Gen sites with SA ticket linkage and Delta summary'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setDraftText(hoiGenCodes.join('\n'));
                setShowEditor((p) => !p);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
              <span>{lang === 'ar' ? 'تعديل قائمة المواقع' : 'Edit Site List'}</span>
            </button>

            <button
              onClick={() => exportHoiGenSitesSheet(result)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/20 transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تصدير شيت Hoi Gen sites' : 'Export Hoi Gen sites'}</span>
            </button>
          </div>
        </div>

        {/* Optional Editable List Drawer */}
        {showEditor && (
          <div className="bg-slate-950/80 border border-cyan-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-cyan-300">
                {lang === 'ar'
                  ? 'أكواد مواقع Hoi Gen (كود واحد في كل سطر أو مفصول بفاصلة):'
                  : 'Hoi Gen site codes (one per line or comma-separated):'}
              </div>
              <button
                onClick={handleResetDefault}
                className="flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:text-amber-200"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{lang === 'ar' ? 'استرجاع الـ 22 موقع الأساسيين' : 'Reset Default 22'}</span>
              </button>
            </div>
            <textarea
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              rows={5}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-500"
              dir="ltr"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowEditor(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                onClick={handleApplyCodes}
                className="px-4 py-1.5 rounded-xl text-xs font-extrabold bg-cyan-600 hover:bg-cyan-500 text-white"
              >
                {lang === 'ar' ? 'تطبيق وحساب الإتاحة' : 'Apply & Recalculate'}
              </button>
            </div>
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: lang === 'ar' ? `الكل (${entries.length})` : `All (${entries.length})` },
              {
                id: 'failing',
                label:
                  lang === 'ar'
                    ? `أقل من ${threshold}% (${hoiGenSitesSummary.failingCount})`
                    : `Failing (${hoiGenSitesSummary.failingCount})`
              },
              {
                id: 'achieved',
                label:
                  lang === 'ar'
                    ? `محقق (${hoiGenSitesSummary.achievingCount})`
                    : `Achieved (${hoiGenSitesSummary.achievingCount})`
              },
              {
                id: 'not_found',
                label:
                  lang === 'ar'
                    ? `غير موجود (${hoiGenSitesSummary.notFoundCount})`
                    : `Not Found (${hoiGenSitesSummary.notFoundCount})`
              }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  statusFilter === f.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-950/70 text-slate-300 border border-slate-800 hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'ar' ? 'بحث بالكود أو المحافظة...' : 'Search code or governorate...'}
              className="bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 w-56"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right border-collapse">
            <thead>
              <tr className="bg-slate-950 text-slate-300 border-b border-slate-800">
                <th className="py-3 px-2.5 font-extrabold text-center">#</th>
                <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'كود السايت' : 'Target Code'}</th>
                <th className="py-3 px-3 font-extrabold">SITE_PHYSICAL</th>
                <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</th>
                <th className="py-3 px-3 font-extrabold text-center">Active</th>
                <th className="py-3 px-3 font-extrabold text-center">
                  {lang === 'ar' ? 'مستبعد (Integration/Inactive)' : 'Excluded'}
                </th>
                <th className="py-3 px-3 font-extrabold text-center">Availability</th>
                <th className="py-3 px-3 font-extrabold text-center">Loss %</th>
                <th className="py-3 px-3 font-extrabold text-center">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-3 font-extrabold">{lang === 'ar' ? 'التيكتات والسبب' : 'SA Tickets & Cause'}</th>
                <th className="py-3 px-2 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredEntries.map((e) => {
                const rowKey = `${e.order}-${e.requestedCode}`;
                const isExpanded = expandedKey === rowKey;
                const canExpand = e.cells && e.cells.length > 0;
                return (
                  <React.Fragment key={rowKey}>
                    <tr
                      onClick={() => canExpand && setExpandedKey(isExpanded ? null : rowKey)}
                      className={`transition ${canExpand ? 'cursor-pointer hover:bg-slate-800/40' : 'opacity-75'}`}
                    >
                      <td className="py-3 px-2.5 text-center text-slate-400 font-bold">{e.order}</td>
                      <td className="py-3 px-3 font-black text-cyan-300">{e.requestedCode}</td>
                      <td className="py-3 px-3 font-bold text-white">
                        {e.found ? (
                          <span>
                            {e.sitePhysical}
                            {e.matchType !== 'Exact' && (
                              <span className="mr-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                {e.matchType}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-300 font-semibold">{e.governorate || '—'}</td>
                      <td className="py-3 px-3 text-center text-emerald-300 font-bold">
                        {e.found ? e.activeCells : '—'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {e.found && e.inactiveCells > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">
                            {e.inactiveCells}
                          </span>
                        ) : (
                          <span className="text-slate-500">0</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-3 text-center font-black text-sm ${
                          e.avgAvailability === null
                            ? 'text-slate-500'
                            : e.isAchieving
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {e.avgAvailability !== null ? `${e.avgAvailability.toFixed(3)}%` : '—'}
                      </td>
                      <td className="py-3 px-3 text-center text-orange-300 font-bold">
                        {e.lossFrom100 !== null ? `${e.lossFrom100.toFixed(3)}%` : '—'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {e.status === 'achieved' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            {lang === 'ar' ? 'محقق' : 'Achieved'}
                          </span>
                        )}
                        {e.status === 'failing' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            {lang === 'ar' ? 'أقل من التارجت' : 'Failing'}
                          </span>
                        )}
                        {e.status === 'all_inactive' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            {lang === 'ar' ? 'كل الخلايا غير Active' : 'All Non-Active'}
                          </span>
                        )}
                        {e.status === 'not_found' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700 text-[11px] font-bold">
                            <HelpCircle className="w-3 h-3" />
                            {lang === 'ar' ? 'غير موجود بالشيت' : 'Not Found'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-300">
                        {e.ticketCount > 0 ? (
                          <div className="space-y-0.5">
                            <span className="text-indigo-300 font-bold">
                              {e.ticketCount} {lang === 'ar' ? 'تيكت' : 'tickets'}
                            </span>
                            <div className="text-[11px] text-slate-400 truncate max-w-[220px]">
                              {(e.faultCategories || []).join(', ')}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-2 text-center text-slate-400">
                        {canExpand &&
                          (isExpanded ? (
                            <ChevronUp className="w-4 h-4 inline" />
                          ) : (
                            <ChevronDown className="w-4 h-4 inline" />
                          ))}
                      </td>
                    </tr>

                    {isExpanded && canExpand && (
                      <tr className="bg-slate-950/90">
                        <td colSpan={11} className="p-4">
                          <div className="text-[11px] font-bold text-slate-300 mb-2">
                            {lang === 'ar'
                              ? `تفاصيل الخلايا (Cells) للسايت ${e.sitePhysical} — يتم احتساب Active فقط:`
                              : `Cell breakdown for ${e.sitePhysical} — Active cells only:`}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {e.cells.map((c, idx) => (
                              <div
                                key={`${c.cell}-${idx}`}
                                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-[11px] ${
                                  c.active
                                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-100'
                                    : 'bg-amber-500/10 border-amber-500/25 text-amber-200'
                                }`}
                              >
                                <span className="font-bold truncate">{c.cell}</span>
                                <span className="font-semibold shrink-0">
                                  {c.status} |{' '}
                                  {c.active
                                    ? c.availability !== null
                                      ? `${c.availability.toFixed(2)}%`
                                      : 'N/A'
                                    : c.underIntegration
                                    ? lang === 'ar'
                                      ? 'Under Integration - مستبعد'
                                      : 'Under Integration - Excluded'
                                    : lang === 'ar'
                                    ? 'مستبعد'
                                    : 'Excluded'}
                                </span>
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
            {hoiGenSitesSummary.evaluatedCount > 0 && (
              <tfoot>
                <tr className="bg-amber-500/15 border-t-2 border-amber-500/50 font-black">
                  <td className="py-3.5 px-2.5 text-center text-amber-300">Delta</td>
                  <td className="py-3.5 px-3 text-amber-200">
                    {hoiGenSitesSummary.evaluatedCount} / {hoiGenSitesSummary.requestedCount}
                  </td>
                  <td className="py-3.5 px-3 text-white">Hoi Gen sites Avg</td>
                  <td className="py-3.5 px-3 text-slate-200">
                    {lang === 'ar' ? 'الإجمالي' : 'Total'}
                  </td>
                  <td className="py-3.5 px-3 text-center text-emerald-300">{activeCellsTotal}</td>
                  <td className="py-3.5 px-3 text-center text-amber-300">{underIntTotal}</td>
                  <td
                    className={`py-3.5 px-3 text-center text-sm ${
                      hoiGenSitesSummary.isAchieving ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {hoiGenSitesSummary.avgAvailability.toFixed(3)}%
                  </td>
                  <td className="py-3.5 px-3 text-center text-orange-300">
                    {hoiGenSitesSummary.lossFrom100.toFixed(3)}%
                  </td>
                  <td className="py-3.5 px-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] ${
                        hoiGenSitesSummary.isAchieving
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                          : 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                      }`}
                    >
                      {hoiGenSitesSummary.isAchieving
                        ? lang === 'ar'
                          ? 'محقق'
                          : 'Achieved'
                        : lang === 'ar'
                        ? `فجوة -${hoiGenSitesSummary.gapToTarget.toFixed(2)}%`
                        : `Gap -${hoiGenSitesSummary.gapToTarget.toFixed(2)}%`}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-indigo-300">
                    {ticketsTotal} {lang === 'ar' ? 'تيكت SA' : 'SA tickets'}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
