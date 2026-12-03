import React, { useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
  Layers,
  AlertCircle,
  X
} from 'lucide-react';

function SheetDropCard({
  title,
  subtitle,
  badge,
  accent,
  workbook,
  selectedSheet,
  onSelectSheet,
  onFileSelected,
  onClear,
  requiredSummary,
  lang
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files) => {
    if (files && files[0]) {
      onFileSelected(files[0]);
    }
  };

  const accentClasses =
    accent === 'emerald'
      ? {
          border: isDragging
            ? 'border-emerald-400 bg-emerald-500/10'
            : workbook
            ? 'border-emerald-500/50 bg-slate-900/90'
            : 'border-slate-700/80 bg-slate-900/70 hover:border-emerald-500/60',
          iconBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
          badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
          btn: 'bg-emerald-600 hover:bg-emerald-500 text-white'
        }
      : {
          border: isDragging
            ? 'border-cyan-400 bg-cyan-500/10'
            : workbook
            ? 'border-cyan-500/50 bg-slate-900/90'
            : 'border-slate-700/80 bg-slate-900/70 hover:border-cyan-500/60',
          iconBg: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
          badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
          btn: 'bg-cyan-600 hover:bg-cyan-500 text-white'
        };

  const activeSheetObj = workbook && selectedSheet ? workbook.sheets[selectedSheet] : null;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-2xl border-2 border-dashed p-5 transition-all duration-200 ${accentClasses.border}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${accentClasses.iconBg}`}>
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-white">{title}</h3>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${accentClasses.badge}`}>
                {badge}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
          </div>
        </div>

        {workbook && (
          <button
            onClick={onClear}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
            title={lang === 'ar' ? 'إزالة الشيت' : 'Remove sheet'}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!workbook ? (
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800/80">
          <p className="text-[11px] text-slate-400">{requiredSummary}</p>
          <button
            onClick={() => inputRef.current?.click()}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg transition active:scale-95 shrink-0 ${accentClasses.btn}`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'اختيار ملف Excel / CSV' : 'Choose Excel / CSV'}</span>
          </button>
        </div>
      ) : (
        <div className="mt-4 pt-3 border-t border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-bold text-slate-100 truncate max-w-[220px]">
                {workbook.fileName}
              </span>
              {activeSheetObj && (
                <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[11px] font-semibold">
                  {activeSheetObj.rows.length.toLocaleString()} {lang === 'ar' ? 'صف' : 'rows'}
                </span>
              )}
            </div>

            <button
              onClick={() => inputRef.current?.click()}
              className="text-[11px] font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg transition"
            >
              {lang === 'ar' ? 'تغيير الملف' : 'Replace File'}
            </button>
          </div>

          {workbook.sheetNames.length > 1 && (
            <div className="flex items-center gap-2 bg-slate-950/60 p-2 rounded-xl border border-slate-800">
              <Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-[11px] text-slate-400 shrink-0">
                {lang === 'ar' ? 'اختر الورقة (Sheet):' : 'Select Sheet:'}
              </span>
              <select
                value={selectedSheet}
                onChange={(e) => onSelectSheet(e.target.value)}
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                {workbook.sheetNames.map((name) => (
                  <option key={name} value={name}>
                    {name} ({workbook.sheets[name]?.rows?.length || 0} rows)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DualSheetUploader({
  availWorkbook,
  availSheetName,
  onAvailSheetChange,
  onUploadAvail,
  onClearAvail,
  ticketWorkbook,
  ticketSheetName,
  onTicketSheetChange,
  onUploadTicket,
  onClearTicket,
  onOpenMapper,
  onLoadDemo,
  threshold,
  onThresholdChange,
  ticketMapping,
  lang
}) {
  return (
    <section className="bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>
              {lang === 'ar'
                ? 'رفع وتحليل الشيتات في وقت واحد'
                : 'Multi-Sheet Upload & Configuration'}
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {lang === 'ar'
              ? 'ارفع شيت الـ Availability وشيت السايت اللوجيكال والتيكتات معاً (أو ملف واحد يحتوي على الشيتين).'
              : 'Upload Availability Sheet and Logical Sites & Tickets Sheet simultaneously (or two tabs from one workbook).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Target Threshold Control */}
          <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5">
            <span className="text-[11px] font-semibold text-slate-400">
              {lang === 'ar' ? 'التارجت (%):' : 'Target (%):'}
            </span>
            <input
              type="number"
              step="0.05"
              min="50"
              max="100"
              value={threshold}
              onChange={(e) => onThresholdChange(e.target.value)}
              className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-xs font-bold text-emerald-400 text-center focus:outline-none focus:border-emerald-500"
            />
          </div>

          {(availWorkbook || ticketWorkbook) && (
            <button
              onClick={onOpenMapper}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'ضبط الأعمدة' : 'Map Columns'}</span>
            </button>
          )}

          <button
            onClick={() => onLoadDemo(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تجربة ببيانات جاهزة' : 'Load Demo Data'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SheetDropCard
          title={lang === 'ar' ? '1. شيت الـ Availability' : '1. Availability Sheet'}
          subtitle={
            lang === 'ar'
              ? 'يحتوي على SITE_PHYSICAL، CELL، Availability، CELL_STATUS والمحافظة'
              : 'Contains SITE_PHYSICAL, CELL, Availability, CELL_STATUS, Governorate'
          }
          badge={lang === 'ar' ? 'إلزامي' : 'Required'}
          accent="emerald"
          workbook={availWorkbook}
          selectedSheet={availSheetName}
          onSelectSheet={onAvailSheetChange}
          onFileSelected={onUploadAvail}
          onClear={onClearAvail}
          requiredSummary={
            lang === 'ar'
              ? 'يحسب Active Cells فقط ويجيب متوسط السايتات والمحافظات < 99.8%'
              : 'Filters Active cells only & evaluates sites/governorates < 99.8%'
          }
          lang={lang}
        />

        <SheetDropCard
          title={lang === 'ar' ? '2. شيت السايت اللوجيكال والتيكتات' : '2. Logical Sites & Tickets Sheet'}
          subtitle={
            lang === 'ar'
              ? 'يحتوي على SITE_LOGICAL، Service Affecting، Fault Category، Group و Description (إن وجد)'
              : 'Contains SITE_LOGICAL, Service Affecting, Fault Category, Group & optional Description'
          }
          badge={lang === 'ar' ? 'مقارنة وحلول' : 'Root-Cause'}
          accent="cyan"
          workbook={ticketWorkbook}
          selectedSheet={ticketSheetName}
          onSelectSheet={onTicketSheetChange}
          onFileSelected={onUploadTicket}
          onClear={onClearTicket}
          requiredSummary={
            lang === 'ar'
              ? 'يقارن المواقع غير المحققة مع تيكتات Service Affecting = Yes'
              : 'Cross-references failing sites with Service Affecting = Yes tickets'
          }
          lang={lang}
        />
      </div>

      {ticketWorkbook && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] bg-slate-950/60 border border-slate-800/80 rounded-xl px-3.5 py-2">
          <AlertCircle className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="text-slate-300 font-semibold">
            {lang === 'ar' ? 'الأعمدة المكتشفة في شيت التيكتات:' : 'Detected Ticket Columns:'}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-800 text-cyan-300 font-bold">
            {ticketMapping.assignedGroupLabel || 'Assigned Group'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-md font-bold ${
              ticketMapping.hasDescriptionColumn
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {ticketMapping.hasDescriptionColumn
              ? lang === 'ar'
                ? `Description: موجود (${ticketMapping.descriptionCol})`
                : `Description: Present (${ticketMapping.descriptionCol})`
              : lang === 'ar'
              ? 'Description: غير موجود في الشيت (لن يُضاف للجدول)'
              : 'Description: Not in sheet (omitted)'}
          </span>
        </div>
      )}
    </section>
  );
}
