import React from 'react';
import {
  Activity,
  AlertTriangle,
  MapPin,
  Cpu,
  Ticket,
  TrendingDown
} from 'lucide-react';

export default function KpiSummaryBar({ result, lang }) {
  const { stats, threshold } = result;

  const cards = [
    {
      label: lang === 'ar' ? 'متوسط Delta العام' : 'Delta Avg Availability',
      value: `${stats.overallSiteAvg.toFixed(3)}%`,
      sub: stats.isNetworkAchieving
        ? lang === 'ar'
          ? `محقق (>= ${threshold}%)`
          : `Achieving (>= ${threshold}%)`
        : lang === 'ar'
        ? `أقل من التارجت (${threshold}%)`
        : `Below Target (${threshold}%)`,
      icon: Activity,
      tone: stats.isNetworkAchieving
        ? 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30 text-emerald-400'
        : 'from-rose-500/20 to-orange-500/5 border-rose-500/30 text-rose-400'
    },
    {
      label: lang === 'ar' ? 'إجمالي خسائر Delta' : 'Total Delta Losses',
      value: `${(stats.totalDeltaLossFrom100 || 0).toFixed(3)}%`,
      sub:
        stats.totalDeltaSlaGap > 0
          ? lang === 'ar'
            ? `فجوة التارجت: -${stats.totalDeltaSlaGap.toFixed(3)}%`
            : `Target Gap: -${stats.totalDeltaSlaGap.toFixed(3)}%`
          : lang === 'ar'
          ? 'محقق للتارجت'
          : 'Target achieved',
      icon: TrendingDown,
      tone: 'from-rose-500/20 to-amber-500/5 border-rose-500/30 text-rose-400'
    },
    {
      label: lang === 'ar' ? 'حالة المحافظات' : 'Governorates Status',
      value: `${stats.achievingGovernoratesCount} / ${stats.totalGovernorates}`,
      sub:
        stats.failingGovernoratesCount > 0
          ? lang === 'ar'
            ? `${stats.failingGovernoratesCount} محافظة غير محققة`
            : `${stats.failingGovernoratesCount} failing governorates`
          : lang === 'ar'
          ? 'كل المحافظات محققة'
          : 'All governorates achieving',
      icon: MapPin,
      tone:
        stats.failingGovernoratesCount === 0
          ? 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30 text-emerald-400'
          : 'from-amber-500/20 to-orange-500/5 border-amber-500/30 text-amber-400'
    },
    {
      label: lang === 'ar' ? `مواقع أقل من ${threshold}%` : `Sites < ${threshold}%`,
      value: `${stats.failingSitesCount}`,
      sub:
        lang === 'ar'
          ? `من إجمالي ${stats.totalEvaluatedSites} موقع`
          : `out of ${stats.totalEvaluatedSites} evaluated sites`,
      icon: AlertTriangle,
      tone:
        stats.failingSitesCount === 0
          ? 'from-emerald-500/20 to-teal-500/5 border-emerald-500/30 text-emerald-400'
          : 'from-rose-500/20 to-pink-500/5 border-rose-500/30 text-rose-400'
    },
    {
      label: lang === 'ar' ? 'السيلات (Active فقط)' : 'Cells (Active Only)',
      value: `${stats.totalActiveCells.toLocaleString()}`,
      sub:
        stats.totalUnderIntegrationCells > 0
          ? lang === 'ar'
            ? `استبعاد ${stats.totalUnderIntegrationCells} Under Integration و ${stats.totalInactiveCells - stats.totalUnderIntegrationCells} أخرى`
            : `Excluded ${stats.totalUnderIntegrationCells} Under Integration & ${stats.totalInactiveCells - stats.totalUnderIntegrationCells} other`
          : stats.totalInactiveCells > 0
          ? lang === 'ar'
            ? `استبعاد ${stats.totalInactiveCells} خلية غير Active`
            : `${stats.totalInactiveCells} non-Active excluded`
          : lang === 'ar'
          ? 'كل السيلات Active'
          : '100% Active cells',
      icon: Cpu,
      tone: 'from-indigo-500/20 to-blue-500/5 border-indigo-500/30 text-indigo-400'
    },
    {
      label: lang === 'ar' ? 'تيكتات SA على مواقع فاشلة' : 'Matched SA=Yes Tickets',
      value: stats.hasTicketsSheet ? `${stats.matchedTicketsCount}` : '—',
      sub: stats.hasTicketsSheet
        ? lang === 'ar'
          ? `تغطي ${stats.failingSitesWithTicketsCount} موقع غير محقق`
          : `Covering ${stats.failingSitesWithTicketsCount} failing sites`
        : lang === 'ar'
        ? 'ارفع شيت التيكتات للمقارنة'
        : 'Upload Tickets sheet to match',
      icon: Ticket,
      tone: 'from-cyan-500/20 to-sky-500/5 border-cyan-500/30 text-cyan-400'
    }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
      {cards.map((c, idx) => {
        const Icon = c.icon;
        return (
          <div
            key={idx}
            className={`rounded-2xl border bg-gradient-to-br p-4 shadow-lg ${c.tone}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-300">{c.label}</span>
              <Icon className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-2xl font-black text-white mt-2 tracking-tight">
              {c.value}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 leading-snug">{c.sub}</div>
          </div>
        );
      })}
    </div>
  );
}
