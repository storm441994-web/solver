import React from 'react';
import { X, SlidersHorizontal, CheckCircle2 } from 'lucide-react';

function SelectField({ label, value, headers, onChange, optional = false, lang }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
        <span>{label}</span>
        {optional && (
          <span className="text-[10px] font-medium text-slate-500">
            {lang === 'ar' ? 'اختياري' : 'Optional'}
          </span>
        )}
      </label>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
      >
        <option value="">{lang === 'ar' ? '-- غير محدد --' : '-- None --'}</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function ColumnMapperModal({
  isOpen,
  onClose,
  availHeaders = [],
  availMapping = {},
  onAvailMappingChange,
  ticketHeaders = [],
  ticketMapping = {},
  onTicketMappingChange,
  lang
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-900/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">
                {lang === 'ar' ? 'ضبط وتخصيص أعمدة الشيتات' : 'Column Mapping Settings'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {lang === 'ar'
                  ? 'تأكد من تطابق الأعمدة المكتشفة تلقائياً مع أسماء الأعمدة في ملفاتك'
                  : 'Verify or adjust auto-detected columns from your Excel sheets'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Sheet 1 Mapping */}
          <div className="space-y-3 bg-slate-950/50 p-4 rounded-2xl border border-slate-800">
            <h4 className="text-xs font-black text-emerald-400 uppercase tracking-wider">
              {lang === 'ar' ? 'شيت 1: الـ Availability' : 'Sheet 1: Availability'}
            </h4>
            {availHeaders.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'لم يتم رفع شيت الـ Availability بعد.' : 'No Availability sheet loaded.'}
              </p>
            ) : (
              <>
                <SelectField
                  label="SITE_PHYSICAL"
                  value={availMapping.sitePhysicalCol}
                  headers={availHeaders}
                  onChange={(v) => onAvailMappingChange('sitePhysicalCol', v)}
                  lang={lang}
                />
                <SelectField
                  label="CELL"
                  value={availMapping.cellCol}
                  headers={availHeaders}
                  onChange={(v) => onAvailMappingChange('cellCol', v)}
                  optional
                  lang={lang}
                />
                <SelectField
                  label="Availability (%)"
                  value={availMapping.availabilityCol}
                  headers={availHeaders}
                  onChange={(v) => onAvailMappingChange('availabilityCol', v)}
                  lang={lang}
                />
                <SelectField
                  label="CELL_STATUS"
                  value={availMapping.cellStatusCol}
                  headers={availHeaders}
                  onChange={(v) => onAvailMappingChange('cellStatusCol', v)}
                  lang={lang}
                />
                <SelectField
                  label={lang === 'ar' ? 'المحافظة (Governorate / Region)' : 'Governorate / Region'}
                  value={availMapping.governorateCol}
                  headers={availHeaders}
                  onChange={(v) => onAvailMappingChange('governorateCol', v)}
                  optional
                  lang={lang}
                />
                <SelectField
                  label={lang === 'ar' ? 'التكنولوجي (2G/3G/4G/5G)' : 'Technology (2G/3G/4G/5G)'}
                  value={availMapping.techCol}
                  headers={availHeaders}
                  onChange={(v) => onAvailMappingChange('techCol', v)}
                  optional
                  lang={lang}
                />
              </>
            )}
          </div>

          {/* Sheet 2 Mapping */}
          <div className="space-y-3 bg-slate-950/50 p-4 rounded-2xl border border-slate-800">
            <h4 className="text-xs font-black text-cyan-400 uppercase tracking-wider">
              {lang === 'ar' ? 'شيت 2: اللوجيكال والتيكتات' : 'Sheet 2: Logical & Tickets'}
            </h4>
            {ticketHeaders.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'لم يتم رفع شيت التيكتات بعد.' : 'No Tickets sheet loaded.'}
              </p>
            ) : (
              <>
                <SelectField
                  label="SITE_LOGICAL"
                  value={ticketMapping.siteLogicalCol}
                  headers={ticketHeaders}
                  onChange={(v) => onTicketMappingChange('siteLogicalCol', v)}
                  lang={lang}
                />
                <SelectField
                  label={lang === 'ar' ? 'عمود SITE_PHYSICAL صريح (إن وجد للربط)' : 'Explicit SITE_PHYSICAL (if present)'}
                  value={ticketMapping.explicitPhysicalCol}
                  headers={ticketHeaders}
                  onChange={(v) => onTicketMappingChange('explicitPhysicalCol', v)}
                  optional
                  lang={lang}
                />
                <SelectField
                  label="Service Affecting"
                  value={ticketMapping.serviceAffectingCol}
                  headers={ticketHeaders}
                  onChange={(v) => onTicketMappingChange('serviceAffectingCol', v)}
                  lang={lang}
                />
                <SelectField
                  label="Fault Category"
                  value={ticketMapping.faultCategoryCol}
                  headers={ticketHeaders}
                  onChange={(v) => onTicketMappingChange('faultCategoryCol', v)}
                  lang={lang}
                />
                <SelectField
                  label="Last Assigned Group / Assigned Group"
                  value={ticketMapping.assignedGroupCol}
                  headers={ticketHeaders}
                  onChange={(v) => onTicketMappingChange('assignedGroupCol', v, true)}
                  lang={lang}
                />
                <SelectField
                  label={lang === 'ar' ? 'Description (يظهر فقط لو موجود)' : 'Description (only if present)'}
                  value={ticketMapping.descriptionCol}
                  headers={ticketHeaders}
                  onChange={(v) => onTicketMappingChange('descriptionCol', v, false, true)}
                  optional
                  lang={lang}
                />
              </>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{lang === 'ar' ? 'حفظ وتطبيق' : 'Save & Apply'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
