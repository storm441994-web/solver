import XLSX from 'xlsx-js-style';

/**
 * Reads an Excel/CSV file and returns all sheets with their headers and raw rows.
 */
export async function parseWorkbookFile(file) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });

  const sheets = {};
  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const jsonRows = XLSX.utils.sheet_to_json(ws, { defval: '' });
    const headers =
      jsonRows.length > 0
        ? Object.keys(jsonRows[0])
        : (XLSX.utils.sheet_to_json(ws, { header: 1 })[0] || []).map(String);

    sheets[sheetName] = {
      sheetName,
      headers,
      rows: jsonRows
    };
  }

  return {
    fileName: file.name,
    sheetNames: wb.SheetNames,
    sheets
  };
}

/**
 * Helper to apply styling to an xlsx-js-style worksheet.
 * If highlightLastRow is true, styles the final row (e.g. Delta) as a bold summary row.
 */
function styleSheet(ws, colWidths = [], headerFill = '1E293B', highlightLastRow = false) {
  if (!ws['!ref']) return ws;
  const range = XLSX.utils.decode_range(ws['!ref']);

  for (let R = range.s.r; R <= range.e.r; R++) {
    const isLast = highlightLastRow && R === range.e.r && R > 0;
    for (let C = range.s.c; C <= range.e.c; C++) {
      const cellRef = XLSX.utils.encode_cell({ r: R, c: C });
      if (!ws[cellRef]) continue;

      if (R === 0) {
        ws[cellRef].s = {
          font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 11 },
          fill: { fgColor: { rgb: headerFill } },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          border: {
            top: { style: 'thin', color: { rgb: '334155' } },
            bottom: { style: 'thin', color: { rgb: '334155' } },
            left: { style: 'thin', color: { rgb: '334155' } },
            right: { style: 'thin', color: { rgb: '334155' } }
          }
        };
      } else if (isLast) {
        ws[cellRef].s = {
          font: { bold: true, color: { rgb: '0F172A' }, sz: 11 },
          fill: { fgColor: { rgb: 'FEF3C7' } },
          alignment: { vertical: 'center', wrapText: true },
          border: {
            top: { style: 'medium', color: { rgb: 'D97706' } },
            bottom: { style: 'medium', color: { rgb: 'D97706' } },
            left: { style: 'thin', color: { rgb: 'D97706' } },
            right: { style: 'thin', color: { rgb: 'D97706' } }
          }
        };
      } else {
        ws[cellRef].s = {
          font: { color: { rgb: '0F172A' }, sz: 10 },
          fill: { fgColor: { rgb: R % 2 === 0 ? 'F8FAFC' : 'FFFFFF' } },
          alignment: { vertical: 'center', wrapText: true },
          border: {
            top: { style: 'thin', color: { rgb: 'E2E8F0' } },
            bottom: { style: 'thin', color: { rgb: 'E2E8F0' } },
            left: { style: 'thin', color: { rgb: 'E2E8F0' } },
            right: { style: 'thin', color: { rgb: 'E2E8F0' } }
          }
        };
      }
    }
  }

  if (colWidths.length) {
    ws['!cols'] = colWidths.map((wch) => ({ wch }));
  }
  return ws;
}

function buildGovernorateWorksheet(result) {
  const govRows = result.governorateSummary.map((g) => ({
    Governorate: g.governorate,
    'Total Sites': g.totalSites,
    'Achieving Sites': g.achievingCount,
    'Failing Sites (< Target)': g.failingCount,
    'Compliance Rate (%)': Number(g.complianceRate.toFixed(2)),
    'Avg Availability (%)': Number(g.avgAvailability.toFixed(3)),
    'Loss From 100% (%)': Number(g.lossFrom100.toFixed(3)),
    'Gap To Target (%)': Number(g.gapToTarget.toFixed(3)),
    Status: g.isAchieving ? `Achieved (>= ${result.threshold}%)` : `Not Achieved (< ${result.threshold}%)`,
    'Min Sites To Fix (Solver)': g.minSitesToCrossTarget,
    'Projected Avg After Fix (%)': Number(g.projectedAvgAfterTopK.toFixed(3)),
    'Sites With Non-Active Cells': g.inactiveAlertSites
  }));

  if (result.deltaSummary) {
    const d = result.deltaSummary;
    govRows.push({
      Governorate: 'Delta',
      'Total Sites': d.totalSites,
      'Achieving Sites': d.achievingCount,
      'Failing Sites (< Target)': d.failingCount,
      'Compliance Rate (%)': Number(d.complianceRate.toFixed(2)),
      'Avg Availability (%)': Number(d.avgAvailability.toFixed(3)),
      'Loss From 100% (%)': Number(d.lossFrom100.toFixed(3)),
      'Gap To Target (%)': Number(d.gapToTarget.toFixed(3)),
      Status: d.isAchieving ? `Achieved (>= ${result.threshold}%)` : `Not Achieved (< ${result.threshold}%)`,
      'Min Sites To Fix (Solver)': d.minSitesToCrossTarget,
      'Projected Avg After Fix (%)': Number(d.projectedAvgAfterTopK.toFixed(3)),
      'Sites With Non-Active Cells': d.inactiveAlertSites
    });
  }

  const ws = XLSX.utils.json_to_sheet(govRows);
  return styleSheet(
    ws,
    [18, 12, 15, 20, 18, 22, 18, 18, 22, 22, 24, 24],
    '0F172A',
    Boolean(result.deltaSummary)
  );
}

function buildAllSitesWorksheet(result) {
  const rows = result.allSites.map((s) => ({
    SITE_PHYSICAL: s.sitePhysical,
    Governorate: s.governorate,
    'Total Cells': s.totalCells,
    'Active Cells': s.activeCells,
    'Under Integration Cells': s.underIntegrationCells || 0,
    'Other Non-Active Cells': Math.max(0, s.inactiveCells - (s.underIntegrationCells || 0)),
    'Excluded Statuses': s.inactiveSummary || '-',
    'Site Avg Availability (%)': Number(s.avgAvailability.toFixed(3)),
    'Loss From 100% (%)': Number(s.lossFrom100.toFixed(3)),
    Status: s.isAchieving ? 'Achieved' : 'Not Achieved'
  }));
  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'No active sites evaluated.' }]
  );
  return styleSheet(ws, [18, 18, 12, 12, 22, 22, 26, 24, 18, 16], '1E3A8A');
}

function buildFailingSitesWorksheet(result) {
  const groupColName = result.stats.groupColumnLabel || 'Assigned Group';
  const rows = result.failingSites.map((s) => ({
    SITE_PHYSICAL: s.sitePhysical,
    Governorate: s.governorate,
    'Active Cells': s.activeCells,
    'Excluded Non-Active': s.inactiveCells,
    'Site Avg Availability (%)': Number(s.avgAvailability.toFixed(3)),
    'Deficit Below Target (%)': Number(s.deficit.toFixed(3)),
    'Loss From 100% (%)': Number(s.lossFrom100.toFixed(3)),
    'Gov Gain If Fixed (%)': Number(s.govGainIf100.toFixed(4)),
    'Delta Loss Share (%)': Number((s.deltaLossSharePercent || 0).toFixed(2)),
    'Solver Top Priority': s.isTopPriorityForGov ? 'YES - Priority' : 'No',
    'SA Tickets Count': s.ticketCount || 0,
    'Fault Categories': (s.faultCategories || []).join(' | ') || '-',
    [groupColName]: (s.assignedGroups || []).join(' | ') || '-'
  }));
  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'All sites meet target threshold.' }]
  );
  return styleSheet(ws, [18, 18, 12, 18, 22, 22, 18, 20, 20, 18, 16, 28, 28], '9F1239');
}

function buildTicketsWorksheet(result) {
  const groupColName = result.stats.groupColumnLabel || 'Assigned Group';
  const rows = result.matchedTickets.map((t) => {
    const base = {
      SITE_PHYSICAL: t.sitePhysical,
      SITE_LOGICAL: t.siteLogical,
      Governorate: t.governorate,
      'Site Avg Availability (%)': Number(t.siteAvgAvailability.toFixed(3)),
      'Site Loss (%)': Number((t.lossFrom100 || 0).toFixed(3)),
      'Service Affecting': t.serviceAffecting,
      'Fault Category': t.faultCategory,
      [groupColName]: t.assignedGroup,
      'Match Method': t.matchType
    };
    if (result.stats.hasDescriptionColumn) {
      base.Description = t.description || '';
    }
    return base;
  });

  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'No Service Affecting = Yes tickets matched failing sites.' }]
  );
  const widths = result.stats.hasDescriptionColumn
    ? [18, 22, 16, 22, 15, 16, 24, 24, 18, 42]
    : [18, 22, 16, 22, 15, 16, 24, 24, 18];
  return styleSheet(ws, widths, '312E81');
}

function buildSolverWorksheet(result) {
  const groupColName = result.stats.groupColumnLabel || 'Assigned Group';
  const rows = [
    ...result.recommendations.map((r) => ({
      Section: `Step ${r.stepNumber || '-'} - Solver Advice`,
      Name: r.titleAr,
      Advice: r.adviceAr,
      Details: r.detailAr,
      'SA Tickets': '-',
      'Sites Affected': '-',
      'Delta Loss Share (%)': '-'
    })),
    ...result.faultCategoryBreakdown.map((c) => ({
      Section: 'Fault Category Loss Impact',
      Name: c.faultCategory,
      Advice: `Sites: ${c.affectedSitesList.join(', ')}`,
      Details: `Govs: ${c.governorates.join(', ')}`,
      'SA Tickets': c.ticketCount,
      'Sites Affected': c.affectedSitesCount,
      'Delta Loss Share (%)': Number((c.deltaLossSharePercent || 0).toFixed(2))
    })),
    ...result.assignedGroupBreakdown.map((g) => ({
      Section: `${groupColName} Bottleneck`,
      Name: g.assignedGroup,
      Advice: `Sites: ${g.affectedSitesList.join(', ')}`,
      Details: `Categories: ${g.categories.join(', ')}`,
      'SA Tickets': g.ticketCount,
      'Sites Affected': g.affectedSitesCount,
      'Delta Loss Share (%)': Number((g.deltaLossSharePercent || 0).toFixed(2))
    }))
  ];
  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'No solver recommendations available.' }]
  );
  return styleSheet(ws, [26, 36, 46, 46, 12, 16, 20], '065F46');
}

function buildLossesGovWorksheet(result) {
  const { lossesAnalysis } = result;
  const rows = lossesAnalysis.governorateLosses.map((g) => ({
    Governorate: g.governorate,
    'Evaluated Sites': g.totalSites,
    'Avg Availability (%)': Number(g.avgAvailability.toFixed(3)),
    'Gov Loss From 100% (%)': Number(g.lossFrom100.toFixed(3)),
    'Gap Below Target (%)': Number(g.gapToTarget.toFixed(3)),
    'Impact on Delta Loss (%)': Number(g.deltaLossContribution.toFixed(4)),
    'Share of Total Delta Loss (%)': Number(g.deltaLossSharePercent.toFixed(2))
  }));

  if (lossesAnalysis.deltaSummary) {
    const d = lossesAnalysis.deltaSummary;
    rows.push({
      Governorate: 'Delta',
      'Evaluated Sites': d.totalSites,
      'Avg Availability (%)': Number(d.avgAvailability.toFixed(3)),
      'Gov Loss From 100% (%)': Number(d.lossFrom100.toFixed(3)),
      'Gap Below Target (%)': Number(d.gapToTarget.toFixed(3)),
      'Impact on Delta Loss (%)': Number(d.deltaLossContribution.toFixed(4)),
      'Share of Total Delta Loss (%)': 100
    });
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  return styleSheet(ws, [18, 16, 20, 22, 20, 24, 26], '7F1D1D', true);
}

function buildSiteLossesWorksheet(result) {
  const groupColName = result.stats.groupColumnLabel || 'Assigned Group';
  const rows = result.lossesAnalysis.siteLosses.map((s) => ({
    SITE_PHYSICAL: s.sitePhysical,
    Governorate: s.governorate,
    'Active Cells': s.activeCells,
    'Excluded Non-Active': s.inactiveCells,
    'Site Avg Availability (%)': Number(s.avgAvailability.toFixed(3)),
    'Site Loss From 100% (%)': Number(s.lossFrom100.toFixed(3)),
    'SLA Gap Below Target (%)': Number(s.deficit.toFixed(3)),
    'Impact on Gov Loss (%)': Number((s.govLossContribution || 0).toFixed(4)),
    'Impact on Delta Loss (%)': Number((s.deltaLossContribution || 0).toFixed(4)),
    'Share of Total Delta Loss (%)': Number((s.deltaLossSharePercent || 0).toFixed(2)),
    'Status (< Target)': s.isAchieving ? 'Achieved' : 'Failing',
    'Fault Categories': (s.faultCategories || []).join(' | ') || '-',
    [groupColName]: (s.assignedGroups || []).join(' | ') || '-'
  }));

  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'Zero availability losses detected (100% across all sites).' }]
  );
  return styleSheet(ws, [18, 16, 12, 18, 22, 22, 22, 22, 22, 24, 16, 28, 28], '881337');
}

function buildHoiGenSitesWorksheet(result) {
  const hoi = result.hoiGenSitesSummary;
  const groupColName = result.stats.groupColumnLabel || 'Assigned Group';
  const rows = (hoi?.entries || []).map((e) => ({
    '#': e.order,
    'Target Site Code': e.requestedCode,
    'Matched SITE_PHYSICAL': e.found ? e.sitePhysical : 'Not Found in Sheet',
    Governorate: e.governorate || '-',
    'Active Cells': e.activeCells,
    'Under Integration': e.underIntegrationCells || 0,
    'Other Non-Active': Math.max(0, (e.inactiveCells || 0) - (e.underIntegrationCells || 0)),
    'Avg Availability (%)': e.avgAvailability !== null ? Number(e.avgAvailability.toFixed(3)) : '-',
    'Loss From 100% (%)': e.lossFrom100 !== null ? Number(e.lossFrom100.toFixed(3)) : '-',
    'Deficit Below Target (%)': e.deficit !== null ? Number(e.deficit.toFixed(3)) : '-',
    Status:
      e.status === 'achieved'
        ? `Achieved (>= ${result.threshold}%)`
        : e.status === 'failing'
        ? `Not Achieved (< ${result.threshold}%)`
        : e.status === 'all_inactive'
        ? 'All Cells Non-Active'
        : 'Not Found in Sheet',
    'SA Tickets': e.ticketCount || 0,
    'Fault Categories': (e.faultCategories || []).join(' | ') || '-',
    [groupColName]: (e.assignedGroups || []).join(' | ') || '-'
  }));

  if (hoi && hoi.evaluatedCount > 0) {
    rows.push({
      '#': 'Delta',
      'Target Site Code': `${hoi.evaluatedCount}/${hoi.requestedCount} Evaluated`,
      'Matched SITE_PHYSICAL': `Found: ${hoi.foundCount} | Missing: ${hoi.notFoundCount}`,
      Governorate: 'Hoi Gen Total',
      'Active Cells': hoi.entries.reduce((a, e) => a + (e.activeCells || 0), 0),
      'Under Integration': hoi.entries.reduce((a, e) => a + (e.underIntegrationCells || 0), 0),
      'Other Non-Active': hoi.entries.reduce(
        (a, e) => a + Math.max(0, (e.inactiveCells || 0) - (e.underIntegrationCells || 0)),
        0
      ),
      'Avg Availability (%)': Number(hoi.avgAvailability.toFixed(3)),
      'Loss From 100% (%)': Number(hoi.lossFrom100.toFixed(3)),
      'Deficit Below Target (%)': Number(hoi.gapToTarget.toFixed(3)),
      Status: hoi.isAchieving ? `Achieved (>= ${result.threshold}%)` : `Not Achieved (< ${result.threshold}%)`,
      'SA Tickets': hoi.entries.reduce((a, e) => a + (e.ticketCount || 0), 0),
      'Fault Categories': `Achieving: ${hoi.achievingCount} | Failing: ${hoi.failingCount}`,
      [groupColName]: `Compliance: ${hoi.complianceRate.toFixed(1)}%`
    });
  }

  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'No Hoi Gen sites configured.' }]
  );
  return styleSheet(
    ws,
    [8, 18, 22, 16, 12, 16, 16, 20, 18, 20, 24, 12, 28, 28],
    '0E7490',
    Boolean(hoi && hoi.evaluatedCount > 0)
  );
}

function buildTechPivotWorksheet(result) {
  const pivot = result.techPivotSummary;
  const formatVal = (v) => (v !== null && v !== undefined ? Number(v.toFixed(6)) : '-');
  const rows = (pivot?.rows || []).map((r) => ({
    'Average of Availability_Active': r.governorate,
    '2G': formatVal(r['2G']),
    '3G': formatVal(r['3G']),
    '4G': formatVal(r['4G']),
    '5G': formatVal(r['5G']),
    'Grand Total': formatVal(r.grandTotal)
  }));

  if (pivot?.grandTotal) {
    const gt = pivot.grandTotal;
    rows.push({
      'Average of Availability_Active': 'Grand Total',
      '2G': formatVal(gt['2G']),
      '3G': formatVal(gt['3G']),
      '4G': formatVal(gt['4G']),
      '5G': formatVal(gt['5G']),
      'Grand Total': formatVal(gt.grandTotal)
    });
  }

  const ws = XLSX.utils.json_to_sheet(
    rows.length ? rows : [{ Notice: 'No active technology data available.' }]
  );
  return styleSheet(ws, [28, 16, 16, 16, 16, 18], '1E3A8A', Boolean(pivot?.grandTotal));
}

/**
 * Exports all solver outputs into a styled multi-sheet Excel workbook.
 */
export function exportSolverWorkbook(result, fileName = 'Availability_Solver_Complete_Report.xlsx') {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildGovernorateWorksheet(result), 'Governorate_Summary');
  XLSX.utils.book_append_sheet(wb, buildTechPivotWorksheet(result), 'Tech_Pivot_2G_3G_4G_5G');
  XLSX.utils.book_append_sheet(wb, buildHoiGenSitesWorksheet(result), 'Hoi Gen sites');
  XLSX.utils.book_append_sheet(wb, buildLossesGovWorksheet(result), 'Delta_Gov_Losses');
  XLSX.utils.book_append_sheet(wb, buildSiteLossesWorksheet(result), 'Site_Losses_Detail');
  XLSX.utils.book_append_sheet(wb, buildFailingSitesWorksheet(result), 'Failing_Sites_Below_Target');
  XLSX.utils.book_append_sheet(wb, buildAllSitesWorksheet(result), 'All_Sites_Active_Only');
  if (result.stats.hasTicketsSheet) {
    XLSX.utils.book_append_sheet(wb, buildTicketsWorksheet(result), 'Tickets_Comparison');
  }
  XLSX.utils.book_append_sheet(wb, buildSolverWorksheet(result), 'Solver_Action_Plan');
  XLSX.writeFile(wb, fileName);
}

/**
 * Individual per-section Excel exporters ("في كل جزئيه اني اطلع ليها شيت")
 */
export function exportGovernoratesSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildGovernorateWorksheet(result), 'Governorate_Delta_Summary');
  XLSX.utils.book_append_sheet(wb, buildTechPivotWorksheet(result), 'Tech_Pivot_2G_3G_4G_5G');
  XLSX.writeFile(wb, `Governorates_Delta_Summary_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportTechPivotSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildTechPivotWorksheet(result), 'Avg_Availability_Active_Tech');
  XLSX.writeFile(wb, `Availability_Tech_Pivot_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportAllSitesSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildAllSitesWorksheet(result), 'All_Sites_Active_Only');
  XLSX.writeFile(wb, `All_Sites_Active_Availability_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportFailingSitesSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildFailingSitesWorksheet(result), 'Failing_Sites_Below_Target');
  XLSX.writeFile(wb, `Failing_Sites_Below_${result.threshold}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportTicketsComparisonSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildTicketsWorksheet(result), 'Tickets_SA_Comparison');
  XLSX.writeFile(wb, `Tickets_SA_Comparison_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportSolverAnalysisSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildSolverWorksheet(result), 'Solver_Recommendations');
  XLSX.writeFile(wb, `Solver_Recommendations_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportLossesSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildLossesGovWorksheet(result), 'Delta_Gov_Losses');
  XLSX.utils.book_append_sheet(wb, buildSiteLossesWorksheet(result), 'Site_Losses_Detail');
  XLSX.writeFile(wb, `Availability_Losses_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportHoiGenSitesSheet(result) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, buildHoiGenSitesWorksheet(result), 'Hoi Gen sites');
  XLSX.writeFile(wb, `Hoi_Gen_Sites_Availability_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportBatteryAnalysisSheet(batteryResult) {
  const summaryRows = (batteryResult?.results || []).map((r) => ({
    'رقم السايت (Site Code)': r.baseSite,
    Governorate: r.governorate || '-',
    'Episode #': r.episode,
    Status: r.statusLabelAr,
    'NSA Ticket ID': r.nsaTicketId,
    'NSA Site/NE': r.nsaRawSite,
    'NSA Tech': r.nsaTech,
    'NSA Tier 1': r.nsaTier1 || '-',
    'NSA Actual Fault Time': r.nsaTimeFormatted,
    'First SA Ticket ID': r.saTicketId,
    'First SA Site/NE': r.saRawSite,
    'First SA Tech': r.saTech,
    'First SA Tier 1': r.saTier1 || '-',
    'First SA Actual Fault Time': r.saTimeFormatted,
    'Battery Duration (HH:MM:SS)': r.durationFormatted,
    'Battery Duration (Minutes)':
      r.durationMinutes !== null ? Number(r.durationMinutes.toFixed(1)) : r.status === 'no_nsa' ? 'مفيش NSA' : '-'
  }));

  const ticketRows = (batteryResult?.filteredPowerTickets || []).map((t) => ({
    'Ticket ID': t.ticketId,
    'رقم السايت (Site Code)': t.baseSite,
    Governorate: t.governorate || '-',
    'Raw Site / NE': t.rawSite,
    Technology: t.tech,
    'Service Affecting': t.saStatus,
    'Resolution Tier 1': t.tier1,
    'Actual Fault Time': t.faultTimeFormatted
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(
    summaryRows.length ? summaryRows : [{ Notice: 'No Power tickets analyzed.' }]
  );
  styleSheet(wsSummary, [20, 16, 10, 24, 15, 16, 10, 14, 22, 16, 16, 12, 18, 22, 24, 22], 'B45309');

  const wsTickets = XLSX.utils.json_to_sheet(
    ticketRows.length ? ticketRows : [{ Notice: 'No Power tickets found.' }]
  );
  styleSheet(wsTickets, [16, 20, 16, 18, 12, 18, 22, 22], '1E293B');

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Battery_Duration');
  XLSX.utils.book_append_sheet(wb, wsTickets, 'Filtered_Tickets');
  XLSX.writeFile(wb, `Battery_Backup_Analysis_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
