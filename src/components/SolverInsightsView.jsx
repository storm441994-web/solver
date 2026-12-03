import React, { useMemo, useState } from 'react';
import {
  Zap,
  Target,
  AlertOctagon,
  TrendingUp,
  CheckCircle2,
  Wrench,
  Users,
  AlertTriangle,
  Info,
  Sliders,
  Download,
  Lightbulb,
  ArrowUpRight
} from 'lucide-react';
import { exportSolverAnalysisSheet } from '../utils/excelIO';

export default function SolverInsightsView({ result, lang }) {
  const {
    governorateSummary,
    deltaSummary,
    failingSites,
    faultCategoryBreakdown,
    assignedGroupBreakdown,
    recommendations,
    threshold,
    stats
  } = result;

  const [simScope, setSimScope] = useState(() => {
    const firstFailing = governorateSummary.find((g) => !g.isAchieving);
    return firstFailing ? firstFailing.governorate : 'ALL';
  });

  const scopeData = useMemo(() => {
    if (simScope === 'ALL') {
      const totalSites = result.allSites.length;
      const baseSum = result.allSites.reduce((a, s) => a + s.avgAvailability, 0);
      const sortedFailing = [...failingSites].sort((a, b) => b.deficit - a.deficit);
      return {
        label: lang === 'ar' ? 'Delta (الشبكة بالكامل)' : 'Delta (All Network)',
        totalSites,
        baseSum,
        currentAvg: totalSites > 0 ? baseSum / totalSites : 0,
        sortedFailing
      };
    }
    const gov = governorateSummary.find((g) => g.governorate === simScope);
    if (!gov) {
      return {
        label: simScope,
        totalSites: 0,
        baseSum: 0,
        currentAvg: 0,
        sortedFailing: []
      };
    }
    const govFailing = failingSites
      .filter((s) => s.governorate === simScope)
      .sort((a, b) => b.govGainIf100 - a.govGainIf100);
    const govAllSites = result.allSites.filter((s) => s.governorate === simScope);
    const baseSum = govAllSites.reduce((a, s) => a + s.avgAvailability, 0);
    return {
      label: gov.governorate,
      totalSites: gov.totalSites,
      baseSum,
      currentAvg: gov.avgAvailability,
      sortedFailing: govFailing
    };
  }, [simScope, result, governorateSummary, failingSites, lang]);

  const [fixCount, setFixCount] = useState(3);
  const [targetRecoveryVal, setTargetRecoveryVal] = useState(100);

  const effectiveFixCount = Math.min(fixCount, scopeData.sortedFailing.length);

  const simulation = useMemo(() => {
    const sitesToFix = scopeData.sortedFailing.slice(0, effectiveFixCount);
    let addedGainSum = 0;
    for (const s of sitesToFix) {
      if (targetRecoveryVal > s.avgAvailability) {
        addedGainSum += targetRecoveryVal - s.avgAvailability;
      }
    }
    const projectedAvg =
      scopeData.totalSites > 0
        ? (scopeData.baseSum + addedGainSum) / scopeData.totalSites
        : 0;
    const delta = projectedAvg - scopeData.currentAvg;
    const reachesTarget = projectedAvg >= threshold;

    return {
      sitesToFix,
      projectedAvg,
      delta,
      reachesTarget
    };
  }, [scopeData, effectiveFixCount, targetRecoveryVal, threshold]);

  const priorityStyles = {
    critical: 'border-rose-500/40 bg-rose-500/10 text-rose-100',
    high: 'border-amber-500/40 bg-amber-500/10 text-amber-100',
    medium: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-100',
    warning: 'border-orange-500/40 bg-orange-500/10 text-orange-100',
    info: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-100',
    success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100'
  };

  const priorityIcons = {
    critical: AlertOctagon,
    high: Zap,
    medium: Users,
    warning: AlertTriangle,
    info: Info,
    success: CheckCircle2
  };

  const failingGovs = governorateSummary.filter((g) => !g.isAchieving);

  return (
    <div className="space-y-6">
      {/* 1. Executive Solver Verdict & Export */}
      <section className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/60 border border-indigo-500/30 rounded-3xl p-5 shadow-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-extrabold">
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'مستشار الـ Solver الذكي' : 'Smart Solver Advisor'}</span>
            </div>
            <h3 className="text-lg font-black text-white pt-1">
              {stats.isNetworkAchieving
                ? lang === 'ar'
                  ? `Delta محققة للتارجت (${stats.overallSiteAvg.toFixed(3)}% >= ${threshold}%) — ركز على تقليل الخسائر المتبقية`
                  : `Delta Meets Target (${stats.overallSiteAvg.toFixed(3)}% >= ${threshold}%)`
                : lang === 'ar'
                ? `لإنقاذ Delta (${stats.overallSiteAvg.toFixed(3)}% → ${threshold}%): ركّز على ${stats.minNetworkSitesToCrossTarget} مواقع فقط أولاً`
                : `Rescue Delta (${stats.overallSiteAvg.toFixed(3)}% → ${threshold}%): Focus on ${stats.minNetworkSitesToCrossTarget} Priority Sites`}
            </h3>
            <p className="text-xs text-slate-300">
              {lang === 'ar'
                ? `إجمالي خسائر Delta الحالية: ${stats.totalDeltaLossFrom100.toFixed(3)}% | عدد المحافظات غير المحققة: ${stats.failingGovernoratesCount} | عدد المواقع الأقل من التارجت: ${stats.failingSitesCount}`
                : `Total Delta Loss: ${stats.totalDeltaLossFrom100.toFixed(3)}% | Failing Governorates: ${stats.failingGovernoratesCount} | Failing Sites: ${stats.failingSitesCount}`}
            </p>
          </div>

          <button
            onClick={() => exportSolverAnalysisSheet(result)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20 transition active:scale-95 self-start lg:self-auto shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تصدير شيت الـ Solver والنصائح' : 'Export Solver Sheet'}</span>
          </button>
        </div>

        {/* Numbered Step-by-Step Solver Advice Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {recommendations.map((rec) => {
            const Icon = priorityIcons[rec.priority] || Info;
            return (
              <div
                key={rec.id}
                className={`rounded-2xl border p-4 space-y-2 ${priorityStyles[rec.priority] || priorityStyles.info}`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-slate-950/60 border border-white/15 flex items-center justify-center font-black text-xs shrink-0">
                    {rec.stepNumber || <Icon className="w-4 h-4" />}
                  </div>
                  <div className="font-extrabold text-xs sm:text-sm leading-snug">
                    {lang === 'ar' ? rec.titleAr : rec.titleEn}
                  </div>
                </div>

                {(rec.adviceAr || rec.adviceEn) && (
                  <div className="bg-slate-950/55 border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-amber-200 flex items-start gap-2">
                    <ArrowUpRight className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                    <span>{lang === 'ar' ? rec.adviceAr : rec.adviceEn}</span>
                  </div>
                )}

                <p className="text-[11px] opacity-85 leading-relaxed">
                  {lang === 'ar' ? rec.detailAr : rec.detailEn}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Per-Failing Governorate Action Cards */}
      {failingGovs.length > 0 && (
        <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Target className="w-4 h-4 text-rose-400" />
            <span>
              {lang === 'ar'
                ? 'خطة الإنقاذ المباشرة لكل محافظة غير محققة (تعمل على أي مواقع تبدأ بها)'
                : 'Direct Rescue Blueprint per Failing Governorate'}
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {failingGovs.map((g) => (
              <div
                key={g.governorate}
                className="bg-slate-950/75 border border-rose-500/30 rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-sm text-white">{g.governorate}</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-black text-xs">
                    {g.avgAvailability.toFixed(3)}%
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>
                    {lang === 'ar' ? `الفجوة: -${g.gapToTarget.toFixed(3)}%` : `Gap: -${g.gapToTarget.toFixed(3)}%`}
                  </span>
                  <span className="text-orange-300 font-bold">
                    {lang === 'ar'
                      ? `${g.deltaLossSharePercent.toFixed(1)}% من خسائر Delta`
                      : `${g.deltaLossSharePercent.toFixed(1)}% of Delta loss`}
                  </span>
                </div>
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-2.5 text-[11px] text-emerald-200 space-y-1">
                  <div className="font-extrabold">
                    {lang === 'ar'
                      ? `الحل المقترح: أصلح ${g.minSitesToCrossTarget} موقع ← يرتفع لـ ${g.projectedAvgAfterTopK.toFixed(2)}%`
                      : `Fix ${g.minSitesToCrossTarget} sites → rises to ${g.projectedAvgAfterTopK.toFixed(2)}%`}
                  </div>
                  <div className="text-slate-300 font-semibold">
                    {lang === 'ar' ? 'ابدأ بـ: ' : 'Start with: '}
                    <span className="text-white font-black">
                      {g.prioritySiteIds.slice(0, 4).join(' ، ')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Interactive What-If Solver Simulator + Governorate Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-violet-400" />
                <span>
                  {lang === 'ar'
                    ? 'محاكي التحسين التفاعلي (What-If Solver)'
                    : 'Interactive Improvement Solver (What-If Simulator)'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {lang === 'ar'
                  ? 'اختبر أثر إصلاح أعلى K مواقع على متوسط المحافظة أو Delta بالكامل'
                  : 'Simulate fixing top K sites on governorate or Delta average'}
              </p>
            </div>

            <select
              value={simScope}
              onChange={(e) => {
                setSimScope(e.target.value);
                setFixCount(2);
              }}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-violet-500"
            >
              <option value="ALL">
                {lang === 'ar' ? 'Delta (كل الشبكة)' : 'Delta (All Network)'}
              </option>
              {governorateSummary.map((g) => (
                <option key={g.governorate} value={g.governorate}>
                  {g.governorate} ({g.avgAvailability.toFixed(2)}% | {g.failingCount}{' '}
                  {lang === 'ar' ? 'غير محقق' : 'failing'})
                </option>
              ))}
            </select>
          </div>

          {scopeData.sortedFailing.length === 0 ? (
            <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>
                {lang === 'ar'
                  ? `نطاق "${scopeData.label}" لا يحتوي على مواقع أقل من ${threshold}% — الأداء محقق بالكامل!`
                  : `"${scopeData.label}" has zero failing sites below ${threshold}%!`}
              </span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
                  <div className="text-[11px] text-slate-400">
                    {lang === 'ar' ? 'المتوسط الحالي' : 'Current Avg'}
                  </div>
                  <div
                    className={`text-xl font-black mt-1 ${
                      scopeData.currentAvg >= threshold ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {scopeData.currentAvg.toFixed(3)}%
                  </div>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
                  <div className="text-[11px] text-slate-400">
                    {lang === 'ar' ? 'المتوسط المتوقع بعد التحسين' : 'Projected Avg'}
                  </div>
                  <div
                    className={`text-xl font-black mt-1 ${
                      simulation.reachesTarget ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {simulation.projectedAvg.toFixed(3)}%
                  </div>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5">
                  <div className="text-[11px] text-slate-400">
                    {lang === 'ar' ? 'صافي التحسن المتوقع' : 'Expected Gain'}
                  </div>
                  <div className="text-xl font-black text-cyan-400 mt-1">
                    +{simulation.delta.toFixed(3)}%
                  </div>
                </div>
              </div>

              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-200">
                    {lang === 'ar'
                      ? `عدد المواقع المستهدفة للحل: ${effectiveFixCount} من ${scopeData.sortedFailing.length}`
                      : `Sites to Fix: ${effectiveFixCount} of ${scopeData.sortedFailing.length}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      {lang === 'ar' ? 'رفع السايت إلى:' : 'Restore site to:'}
                    </span>
                    <select
                      value={targetRecoveryVal}
                      onChange={(e) => setTargetRecoveryVal(Number(e.target.value))}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-emerald-300"
                    >
                      <option value={100}>100%</option>
                      <option value={99.9}>99.9%</option>
                      <option value={threshold}>{threshold}%</option>
                    </select>
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={scopeData.sortedFailing.length}
                  value={effectiveFixCount}
                  onChange={(e) => setFixCount(Number(e.target.value))}
                  className="w-full accent-violet-500 cursor-pointer"
                />

                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`font-bold px-2.5 py-1 rounded-full border ${
                      simulation.reachesTarget
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {simulation.reachesTarget
                      ? lang === 'ar'
                        ? `يحقق التارجت (>= ${threshold}%)`
                        : `Crosses Target (>= ${threshold}%)`
                      : lang === 'ar'
                      ? `يحتاج مواقع إضافية للوصول إلى ${threshold}%`
                      : `Needs more sites to reach ${threshold}%`}
                  </span>
                  <span className="text-slate-400">
                    {lang === 'ar' ? 'مرتبة حسب أعلى تأثير على المتوسط' : 'Ranked by highest impact'}
                  </span>
                </div>
              </div>

              {simulation.sitesToFix.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-300">
                    {lang === 'ar'
                      ? `أعلى ${simulation.sitesToFix.length} مواقع يُنصح بالبدء بها فوراً:`
                      : `Top ${simulation.sitesToFix.length} Priority Sites to Resolve First:`}
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                    {simulation.sitesToFix.map((s, idx) => (
                      <div
                        key={s.sitePhysical}
                        className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-violet-500/20 text-violet-300 font-black flex items-center justify-center text-[11px]">
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="font-extrabold text-white">{s.sitePhysical}</div>
                            <div className="text-[11px] text-slate-400">
                              {s.governorate} • {s.faultCategories?.join(', ') || (lang === 'ar' ? 'بدون تيكت SA' : 'No SA ticket')}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          {s.assignedGroups?.length > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">
                              {s.assignedGroups[0]}
                            </span>
                          )}
                          <div className="text-left">
                            <div className="font-black text-rose-400">
                              {s.avgAvailability.toFixed(2)}%
                            </div>
                            <div className="text-[10px] text-emerald-400 font-bold">
                              +{s.govGainIf100.toFixed(3)}% gov
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Governorate & Delta Performance Visual Comparison */}
        <section className="xl:col-span-5 bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400" />
              <span>
                {lang === 'ar'
                  ? `أداء المحافظات + Delta مقارنة بالتارجت (${threshold}%)`
                  : `Governorates & Delta vs Target (${threshold}%)`}
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {lang === 'ar'
                ? 'المحافظات باللون الأحمر لم تحقق التارجت وتحتاج تدخل'
                : 'Red bars indicate governorates below target threshold'}
            </p>
          </div>

          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {[...governorateSummary, ...(deltaSummary ? [deltaSummary] : [])].map((g) => {
              const isDeltaRow = g.governorate === 'Delta';
              const minScale = 94;
              const pct = Math.max(
                4,
                Math.min(100, ((g.avgAvailability - minScale) / (100 - minScale)) * 100)
              );
              const targetMarkerPct = Math.max(
                0,
                Math.min(100, ((threshold - minScale) / (100 - minScale)) * 100)
              );

              return (
                <div
                  key={g.governorate}
                  className={`rounded-2xl p-3 space-y-2 border ${
                    isDeltaRow
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`font-black ${isDeltaRow ? 'text-amber-300' : 'text-white'}`}>
                        {g.governorate}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        ({g.failingCount}/{g.totalSites} {lang === 'ar' ? 'أقل من التارجت' : 'failing'})
                      </span>
                    </div>
                    <span
                      className={`font-black ${
                        g.isAchieving ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {g.avgAvailability.toFixed(3)}%
                    </span>
                  </div>

                  <div className="relative h-3 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        g.isAchieving
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-400'
                          : 'bg-gradient-to-r from-rose-600 to-amber-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                    <div
                      title={`Target ${threshold}%`}
                      className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow"
                      style={{ left: `${targetMarkerPct}%` }}
                    />
                  </div>

                  {!g.isAchieving && (
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {lang === 'ar'
                          ? `الفجوة: -${g.gapToTarget.toFixed(3)}%`
                          : `Gap: -${g.gapToTarget.toFixed(3)}%`}
                      </span>
                      <span className="text-violet-300 font-bold">
                        {lang === 'ar'
                          ? `حل ${g.minSitesToCrossTarget} موقع يرفعها لـ ${g.projectedAvgAfterTopK.toFixed(2)}%`
                          : `Fix ${g.minSitesToCrossTarget} sites -> ${g.projectedAvgAfterTopK.toFixed(2)}%`}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 4. Root-Cause Pareto: Fault Category & Assigned Group (ranked by Delta Loss impact) */}
      {stats.hasTicketsSheet && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-400" />
                <span>
                  {lang === 'ar'
                    ? 'أكبر أسباب الخسائر (Fault Category)'
                    : 'Top Loss-Driving Fault Categories'}
                </span>
              </h3>
              <span className="text-[11px] font-bold text-slate-400">
                {faultCategoryBreakdown.length} {lang === 'ar' ? 'تصنيف' : 'categories'}
              </span>
            </div>

            {faultCategoryBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {lang === 'ar'
                  ? 'لا توجد تيكتات Service Affecting = Yes مطابقة للمواقع غير المحققة.'
                  : 'No Service Affecting = Yes tickets matched failing sites.'}
              </p>
            ) : (
              <div className="space-y-3">
                {faultCategoryBreakdown.map((item) => (
                  <div
                    key={item.faultCategory}
                    className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-slate-100 truncate">
                        {item.faultCategory}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 font-bold text-[11px]">
                          {item.affectedSitesCount} {lang === 'ar' ? 'موقع' : 'sites'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-bold text-[11px]">
                          {(item.deltaLossSharePercent || 0).toFixed(1)}% {lang === 'ar' ? 'خسارة' : 'loss'}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full"
                        style={{ width: `${Math.max(5, item.deltaLossSharePercent || item.sharePercent)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {item.affectedSitesList.join('، ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-slate-900/70 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <span>
                  {lang === 'ar'
                    ? `عبء الخسائر على الفرق (${stats.groupColumnLabel})`
                    : `Team Loss Ownership (${stats.groupColumnLabel})`}
                </span>
              </h3>
              <span className="text-[11px] font-bold text-slate-400">
                {assignedGroupBreakdown.length} {lang === 'ar' ? 'فريق' : 'groups'}
              </span>
            </div>

            {assignedGroupBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {lang === 'ar'
                  ? 'لا توجد بيانات فرق مطابقة للمواقع غير المحققة.'
                  : 'No assigned group data matched failing sites.'}
              </p>
            ) : (
              <div className="space-y-3">
                {assignedGroupBreakdown.map((item) => (
                  <div
                    key={item.assignedGroup}
                    className="bg-slate-950/60 border border-slate-800 rounded-2xl p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-slate-100 truncate">
                        {item.assignedGroup}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 font-bold text-[11px]">
                          {item.affectedSitesCount} {lang === 'ar' ? 'موقع' : 'sites'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 font-bold text-[11px]">
                          {(item.deltaLossSharePercent || 0).toFixed(1)}% {lang === 'ar' ? 'خسارة' : 'loss'}
                        </span>
                      </div>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 rounded-full"
                        style={{ width: `${Math.max(5, item.deltaLossSharePercent || item.sharePercent)}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {item.affectedSitesList.join('، ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
