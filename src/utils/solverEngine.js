/**
 * Availability & Ticket Root-Cause Solver Engine
 * ---------------------------------------------
 * 1. Parses Sheet 1 (Cell Availability):
 *    - Filters CELL_STATUS to Active cells only (alerts on non-active cells).
 *    - Computes per-SITE_PHYSICAL average availability across Active cells.
 *    - Aggregates Governorate averages (mean of site averages per governorate).
 *    - Extracts all failing sites below threshold (default 99.8%).
 * 2. Parses Sheet 2 (Logical Sites & Tickets):
 *    - Smart matches SITE_PHYSICAL <-> SITE_LOGICAL (or explicit join column).
 *    - Filters tickets to Service Affecting = Yes.
 *    - Extracts Fault Category, Last Assigned Group / Assigned Group (dynamic),
 *      and Description ONLY if present in the uploaded sheet.
 * 3. Runs Optimization / What-If Solver:
 *    - Ranks sites by Governorate Availability Recovery Gain.
 *    - Finds minimum Top-K sites per failing governorate to cross >= 99.8%.
 *    - Ranks Fault Categories and Assigned Groups by Pareto impact.
 */

export function normalizeHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_.-]+/g, '');
}

/**
 * Auto-detect columns for Sheet 1 (Availability Sheet)
 */
export function detectAvailabilityColumns(headers = []) {
  const findCol = (patterns, excludePatterns = []) => {
    for (const p of patterns) {
      const match = headers.find((h) => {
        const norm = normalizeHeader(h);
        if (excludePatterns.some((ex) => norm.includes(ex))) return false;
        return p.test(norm) || p.test(String(h).toLowerCase());
      });
      if (match) return match;
    }
    return '';
  };

  return {
    sitePhysicalCol: findCol([
      /^sitephysical$/,
      /site.?physical/,
      /physical.?site/,
      /^siteid$/,
      /^sitecode$/,
      /^site$/
    ]),
    cellCol: findCol([/^cell$/, /^cellname$/, /^cellid$/, /cell/], ['status', 'avail']),
    availabilityCol: findCol([
      /^availabilityactive$/,
      /availability.?active/,
      /^availability$/,
      /cellavailability/,
      /avail/,
      /uptime/
    ]),
    cellStatusCol: findCol([
      /^cellstatus$/,
      /cell.?status/,
      /adminstate/,
      /operationalstate/,
      /status/,
      /state/
    ]),
    governorateCol: findCol([
      /^governorate$/,
      /^gov$/,
      /^region$/,
      /^area$/,
      /^city$/,
      /^zone$/,
      /^cluster$/,
      /محافظ/
    ]),
    techCol: findCol([
      /^network$/,
      /^technology$/,
      /^tech$/,
      /^rat$/,
      /^system$/,
      /^band$/,
      /^layer$/
    ])
  };
}

/**
 * Auto-detect columns for Sheet 2 (Logical Sites & Tickets Sheet)
 */
export function detectTicketColumns(headers = []) {
  const findCol = (patterns, excludePatterns = []) => {
    for (const p of patterns) {
      const match = headers.find((h) => {
        const norm = normalizeHeader(h);
        if (excludePatterns.some((ex) => norm.includes(ex))) return false;
        return p.test(norm) || p.test(String(h).toLowerCase());
      });
      if (match) return match;
    }
    return '';
  };

  const lastAssignedCol = findCol([
    /^lastassignedgroup$/,
    /last.?assigned.?group/,
    /last.?group/
  ]);
  const assignedCol = findCol(
    [/^assignedgroup\*\+?$/, /^assignedgroup$/, /assigned.?group/, /^group$/, /^team$/, /^owner$/],
    ['last']
  );

  // Dynamically prefer Last Assigned Group if present, else Assigned Group
  const assignedGroupCol = lastAssignedCol || assignedCol || '';
  const assignedGroupLabel = lastAssignedCol
    ? lastAssignedCol
    : assignedCol || 'Assigned Group';

  const descriptionCol = findCol([
    /^description\*?$/,
    /^description$/,
    /^descraption$/,
    /descr[ai]ption/,
    /ticket.?desc/,
    /fault.?desc/,
    /problem.?desc/,
    /^details$/,
    /^remarks$/,
    /^notes$/
  ]);

  const explicitPhysicalCol = findCol([
    /^physicalsiteid$/,
    /^sitephysical$/,
    /physical.?site.?id/,
    /site.?physical/,
    /physical.?site/
  ]);

  return {
    siteLogicalCol: findCol([
      /^assetid$/,
      /^sitelogical$/,
      /asset.?id/,
      /site.?logical/,
      /logical.?site/,
      /nename/,
      /^siteid$/,
      /^site$/
    ]),
    explicitPhysicalCol,
    serviceAffectingCol: findCol([
      /^sa$/,
      /^serviceaffecting$/,
      /service.?affect/,
      /affecting/
    ]),
    faultCategoryCol: findCol([
      /^rootcausetier1$/,
      /root.?cause.?tier.?1/,
      /^faultcategory$/,
      /fault.?cat/,
      /^category$/,
      /root.?cause/,
      /alarm.?cat/,
      /cause/
    ]),
    assignedGroupCol,
    assignedGroupLabel,
    hasLastAssignedGroup: Boolean(lastAssignedCol),
    descriptionCol: descriptionCol || '',
    hasDescriptionColumn: Boolean(descriptionCol),
    ticketIdCol: findCol([
      /^incidentid\*\+?$/,
      /^incidentid$/,
      /^ticketid$/,
      /incident.?id/,
      /ticket.?id/,
      /^tt$/,
      /^id$/
    ])
  };
}

/**
 * Detects 2G / 3G / 4G / 5G technology from an explicit Technology column or Cell name.
 */
export function detectCellTechnology(rawTech, cellName) {
  const check = (val) => {
    const s = String(val || '').trim().toUpperCase();
    if (!s) return null;
    if (/(^|[^0-9A-Z])(5G|NR|N78|N3500|N2600|N28|N41)([^0-9A-Z]|$)/.test(s) || /^N\d{2,4}$/.test(s)) {
      return '5G';
    }
    if (/(^|[^0-9A-Z])(4G|LTE|FDD|TDD|L800|L900|L1800|L2100|L2600|L18|L21|L26|L8)([^0-9A-Z]|$)/.test(s) || /^L\d{1,4}$/.test(s)) {
      return '4G';
    }
    if (/(^|[^0-9A-Z])(3G|UMTS|WCDMA|U900|U2100|U9|U21)([^0-9A-Z]|$)/.test(s) || /^U\d{1,4}$/.test(s)) {
      return '3G';
    }
    if (/(^|[^0-9A-Z])(2G|GSM|DCS|G900|G1800|G9|G18)([^0-9A-Z]|$)/.test(s) || /^G\d{1,4}$/.test(s)) {
      return '2G';
    }
    return null;
  };

  const fromExplicit = check(rawTech);
  if (fromExplicit) return fromExplicit;

  const fromCell = check(cellName);
  if (fromCell) return fromCell;

  // Fallback: trailing single tech letter before sector digit in cell name (e.g. D3520G1, D3520_L_1, D3520U2)
  const cellUpper = String(cellName || '').trim().toUpperCase();
  const suffixMatch = cellUpper.match(/[_-]([GULN])(?:[_-]?\d+)?$/);
  if (suffixMatch) {
    const map = { G: '2G', U: '3G', L: '4G', N: '5G' };
    return map[suffixMatch[1]] || 'Other';
  }

  return 'Other';
}

/**
 * Checks if CELL_STATUS represents an active cell.
 * Explicitly excludes "Under Integration", "Inactive", "Locked", etc.
 */
export function isCellActive(statusVal) {
  if (statusVal === null || statusVal === undefined) return false;
  const s = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (!s) return false;
  if (
    s.includes('under integration') ||
    s.includes('integration') ||
    s.includes('pre active') ||
    s.includes('preactive') ||
    s.includes('not active') ||
    s.includes('non active') ||
    s.includes('inactive') ||
    s.includes('deactiv') ||
    s.includes('planned') ||
    s.includes('commission') ||
    s.includes('standby') ||
    s.includes('lock') ||
    s.includes('disable') ||
    s.includes('down') ||
    s.includes('halt') ||
    s.includes('off') ||
    s === '0' ||
    s === 'no' ||
    s === 'n'
  ) {
    return false;
  }
  return (
    s === 'active' ||
    s === 'activated' ||
    s === 'on air' ||
    s === 'onair' ||
    s === 'up' ||
    s === 'enabled' ||
    s === '1' ||
    s === 'yes' ||
    s === 'نشط'
  );
}

/**
 * Checks if CELL_STATUS indicates Under Integration
 */
export function isCellUnderIntegration(statusVal) {
  if (statusVal === null || statusVal === undefined) return false;
  const s = String(statusVal).trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return s.includes('under integration') || s.includes('integration');
}

/**
 * Checks if Service Affecting is Yes.
 */
export function isServiceAffectingYes(val) {
  if (val === null || val === undefined) return false;
  const s = String(val).trim().toLowerCase();
  return s === 'yes' || s === 'y' || s === 'true' || s === '1' || s === 'نعم' || s === 'sa';
}

/**
 * Parses availability number. Supports 99.85, "99.85%", or fractional 0.9985 when scale <= 1.
 */
export function parseAvailabilityValue(raw, treatFractionAsPercent = false) {
  if (raw === null || raw === undefined || raw === '') return null;
  let str = String(raw).trim();
  const hasPercentSign = str.includes('%');
  str = str.replace('%', '').replace(',', '.').trim();
  const num = Number(str);
  if (!Number.isFinite(num)) return null;

  let val = num;
  if (!hasPercentSign && treatFractionAsPercent && val >= 0 && val <= 1) {
    val = val * 100;
  }
  if (val < 0) val = 0;
  if (val > 100) val = 100;
  return val;
}

/**
 * Detects whether a numeric availability column is stored as 0..1 fractions (e.g. 0.9985)
 * rather than 0..100 percentages (e.g. 99.85).
 */
export function detectFractionalScale(rows, availCol) {
  if (!availCol || !rows.length) return false;
  let numericCount = 0;
  let leOneCount = 0;
  let gtOneCount = 0;

  for (let i = 0; i < Math.min(rows.length, 300); i++) {
    const raw = rows[i][availCol];
    if (raw === null || raw === undefined || raw === '') continue;
    const str = String(raw).trim();
    if (str.includes('%')) continue;
    const n = Number(str.replace(',', '.'));
    if (!Number.isFinite(n)) continue;
    numericCount++;
    if (n > 0 && n <= 1) leOneCount++;
    else if (n > 1) gtOneCount++;
  }
  if (numericCount === 0) return false;
  return leOneCount > gtOneCount && leOneCount >= numericCount * 0.7;
}

/**
 * Clean Governorate string while preserving recognizable names.
 */
export function normalizeGovernorate(raw) {
  if (raw === null || raw === undefined) return 'Unknown';
  const trimmed = String(raw).trim();
  if (!trimmed) return 'Unknown';
  return trimmed;
}

/**
 * Smart Site Code Normalization & Extraction for matching SITE_PHYSICAL <-> SITE_LOGICAL
 */
export function extractSiteTokens(rawSite) {
  const original = String(rawSite || '').trim();
  const upper = original.toUpperCase();
  const compact = upper.replace(/[\s_-]+/g, '');

  const codeMatches = upper.match(/[A-Z]{2,6}[\s_-]?\d{2,6}|\d{3,6}[A-Z]{2,5}/g) || [];
  const normalizedCodes = codeMatches.map((c) => c.replace(/[\s_-]+/g, ''));

  const stripped = upper
    .replace(/^(2G|3G|4G|5G|LTE|UMTS|GSM|NR)[_-]+/g, '')
    .replace(/[_-]+(2G|3G|4G|5G|L\d{2,4}|U\d{2,4}|G\d{2,4}|LTE|UMTS|GSM|NR|LOG|LOGICAL|PHY|PHYSICAL|\d)$/g, '')
    .replace(/[\s_-]+/g, '');

  return {
    original,
    upper,
    compact,
    stripped,
    codes: normalizedCodes
  };
}

/**
 * Matches a ticket's site identifier against indexed physical sites.
 * Returns { sitePhysical, matchType } or null.
 */
export function matchTicketToPhysicalSite(ticketRow, ticketMapping, physicalSiteIndex) {
  if (ticketMapping.explicitPhysicalCol) {
    const expVal = String(ticketRow[ticketMapping.explicitPhysicalCol] || '').trim();
    if (expVal) {
      const expCompact = expVal.toUpperCase().replace(/[\s_-]+/g, '');
      if (physicalSiteIndex.byCompact.has(expCompact)) {
        return {
          sitePhysical: physicalSiteIndex.byCompact.get(expCompact),
          matchType: 'Explicit Column'
        };
      }
    }
  }

  const logicalRaw = String(ticketRow[ticketMapping.siteLogicalCol] || '').trim();
  if (!logicalRaw) return null;

  const tTokens = extractSiteTokens(logicalRaw);

  if (physicalSiteIndex.byCompact.has(tTokens.compact)) {
    return {
      sitePhysical: physicalSiteIndex.byCompact.get(tTokens.compact),
      matchType: 'Exact Match'
    };
  }

  if (tTokens.stripped && physicalSiteIndex.byCompact.has(tTokens.stripped)) {
    return {
      sitePhysical: physicalSiteIndex.byCompact.get(tTokens.stripped),
      matchType: 'Normalized Match'
    };
  }

  for (const code of tTokens.codes) {
    if (physicalSiteIndex.byCode.has(code)) {
      const candidates = physicalSiteIndex.byCode.get(code);
      if (candidates.length === 1) {
        return {
          sitePhysical: candidates[0],
          matchType: 'Site Code Match'
        };
      }
    }
  }

  for (const entry of physicalSiteIndex.list) {
    if (entry.compact.length >= 4 && tTokens.compact.includes(entry.compact)) {
      return {
        sitePhysical: entry.sitePhysical,
        matchType: 'Code Containment'
      };
    }
    if (tTokens.stripped.length >= 4 && entry.compact.includes(tTokens.stripped)) {
      return {
        sitePhysical: entry.sitePhysical,
        matchType: 'Code Containment'
      };
    }
  }

  return null;
}

export const HOI_GEN_SITE_CODES = [
  'D7206',
  'D3520',
  'D3348',
  'D3336',
  'D3812',
  '5797',
  'D3802',
  'D3815',
  'D7639',
  'D3345',
  'D3820',
  'D3349',
  'D3824',
  'D3823',
  'D3825',
  'D7032',
  'D3596',
  'D3333',
  'D3589',
  'D7122',
  'D3827',
  'D7640'
];

function matchSiteCodeToEntry(targetCode, siteEntries) {
  const codeTrimmed = String(targetCode || '').trim();
  if (!codeTrimmed) return null;
  const codeUpper = codeTrimmed.toUpperCase();
  const codeCompact = codeUpper.replace(/[\s_-]+/g, '');

  // 1. Exact compact match (e.g. D7206 === D7206)
  for (const entry of siteEntries) {
    if (entry.compact === codeCompact) {
      return { site: entry.site, matchType: 'Exact' };
    }
  }

  // 2. Extracted code token match (e.g. D7206 inside D7206_L18)
  for (const entry of siteEntries) {
    if (entry.codes.includes(codeCompact)) {
      return { site: entry.site, matchType: 'Code Token' };
    }
  }

  // 3. Boundary/suffix match (e.g. 5797 matching D5797 or SHQ5797, avoiding 57971)
  const escaped = codeCompact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const boundaryRe = /^\d+$/.test(codeCompact)
    ? new RegExp(`(^|[^0-9])${escaped}([^0-9]|$)`)
    : new RegExp(`(^|[^A-Z0-9])${escaped}([^A-Z0-9]|$)`);

  for (const entry of siteEntries) {
    if (boundaryRe.test(entry.upper)) {
      return { site: entry.site, matchType: 'Pattern Match' };
    }
  }

  return null;
}

function buildHoiGenSitesSummary(allSites, sitesAllInactive, targetCodes, targetThreshold) {
  const uniqueCodes = [];
  const seen = new Set();
  for (const raw of targetCodes || []) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueCodes.push(clean);
  }

  const indexList = (sites) =>
    sites.map((site) => {
      const tokens = extractSiteTokens(site.sitePhysical);
      return {
        site,
        upper: tokens.upper,
        compact: tokens.compact,
        codes: tokens.codes
      };
    });

  const activeIndexed = indexList(allSites);
  const inactiveIndexed = indexList(sitesAllInactive);

  const entries = uniqueCodes.map((code, idx) => {
    const activeMatch = matchSiteCodeToEntry(code, activeIndexed);
    if (activeMatch) {
      const s = activeMatch.site;
      return {
        order: idx + 1,
        requestedCode: code,
        found: true,
        status: s.isAchieving ? 'achieved' : 'failing',
        matchType: activeMatch.matchType,
        sitePhysical: s.sitePhysical,
        governorate: s.governorate,
        totalCells: s.totalCells,
        activeCells: s.activeCells,
        inactiveCells: s.inactiveCells,
        underIntegrationCells: s.underIntegrationCells || 0,
        inactiveSummary: s.inactiveSummary || '',
        avgAvailability: s.avgAvailability,
        lossFrom100: s.lossFrom100,
        deficit: s.deficit,
        isAchieving: s.isAchieving,
        ticketCount: s.ticketCount || 0,
        faultCategories: s.faultCategories || [],
        assignedGroups: s.assignedGroups || [],
        descriptions: s.descriptions || [],
        cells: s.cells || []
      };
    }

    const inactiveMatch = matchSiteCodeToEntry(code, inactiveIndexed);
    if (inactiveMatch) {
      const s = inactiveMatch.site;
      return {
        order: idx + 1,
        requestedCode: code,
        found: true,
        status: 'all_inactive',
        matchType: inactiveMatch.matchType,
        sitePhysical: s.sitePhysical,
        governorate: s.governorate,
        totalCells: s.totalCells,
        activeCells: 0,
        inactiveCells: s.inactiveCells,
        underIntegrationCells: s.underIntegrationCells || 0,
        inactiveSummary: s.inactiveSummary || '',
        avgAvailability: null,
        lossFrom100: null,
        deficit: null,
        isAchieving: false,
        ticketCount: 0,
        faultCategories: [],
        assignedGroups: [],
        descriptions: [],
        cells: s.cells || []
      };
    }

    return {
      order: idx + 1,
      requestedCode: code,
      found: false,
      status: 'not_found',
      matchType: '-',
      sitePhysical: code,
      governorate: '-',
      totalCells: 0,
      activeCells: 0,
      inactiveCells: 0,
      underIntegrationCells: 0,
      inactiveSummary: '',
      avgAvailability: null,
      lossFrom100: null,
      deficit: null,
      isAchieving: false,
      ticketCount: 0,
      faultCategories: [],
      assignedGroups: [],
      descriptions: [],
      cells: []
    };
  });

  const evaluated = entries.filter((e) => e.avgAvailability !== null);
  const evaluatedCount = evaluated.length;
  const achievingCount = evaluated.filter((e) => e.isAchieving).length;
  const failingCount = evaluatedCount - achievingCount;
  const allInactiveCount = entries.filter((e) => e.status === 'all_inactive').length;
  const notFoundCount = entries.filter((e) => e.status === 'not_found').length;
  const avgAvailability =
    evaluatedCount > 0
      ? evaluated.reduce((acc, e) => acc + e.avgAvailability, 0) / evaluatedCount
      : 0;
  const lossFrom100 = evaluatedCount > 0 ? Math.max(0, 100 - avgAvailability) : 0;
  const gapToTarget = evaluatedCount > 0 ? Math.max(0, targetThreshold - avgAvailability) : 0;

  return {
    requestedCount: entries.length,
    foundCount: entries.length - notFoundCount,
    evaluatedCount,
    achievingCount,
    failingCount,
    allInactiveCount,
    notFoundCount,
    complianceRate: evaluatedCount > 0 ? (achievingCount / evaluatedCount) * 100 : 0,
    avgAvailability,
    lossFrom100,
    gapToTarget,
    isAchieving: evaluatedCount > 0 && avgAvailability >= targetThreshold,
    entries
  };
}

/**
 * Main Solver Runner
 */
export function runAvailabilitySolver({
  availRows = [],
  availMapping = {},
  ticketRows = [],
  ticketMapping = {},
  threshold = 99.8,
  hoiGenSiteCodes = HOI_GEN_SITE_CODES
}) {
  const targetThreshold = Number(threshold) > 0 ? Number(threshold) : 99.8;
  const {
    sitePhysicalCol,
    cellCol,
    availabilityCol,
    cellStatusCol,
    governorateCol,
    techCol
  } = availMapping;

  if (!sitePhysicalCol || !availabilityCol || !cellStatusCol) {
    throw new Error('يرجى تحديد أعمدة SITE_PHYSICAL و Availability و CELL_STATUS على الأقل من شيت الـ Availability.');
  }

  const treatFraction = detectFractionalScale(availRows, availabilityCol);

  // Step 1: Group cells by SITE_PHYSICAL and track Active-cell Tech Pivot (2G/3G/4G/5G)
  const siteMap = new Map();
  const govTechMap = new Map();
  const makeTechBucket = () => ({
    '2G': { sum: 0, count: 0 },
    '3G': { sum: 0, count: 0 },
    '4G': { sum: 0, count: 0 },
    '5G': { sum: 0, count: 0 },
    all: { sum: 0, count: 0 }
  });
  const globalTechBucket = makeTechBucket();

  let totalRawCells = 0;
  let totalActiveCells = 0;
  let totalInactiveCells = 0;
  let totalUnderIntegrationCells = 0;

  for (const row of availRows) {
    const rawSite = row[sitePhysicalCol];
    if (rawSite === null || rawSite === undefined || String(rawSite).trim() === '') continue;
    const sitePhysical = String(rawSite).trim();
    const cellName = cellCol ? String(row[cellCol] ?? '').trim() : `Cell-${totalRawCells + 1}`;
    const rawStatus = row[cellStatusCol];
    const active = isCellActive(rawStatus);
    const underIntegration = !active && isCellUnderIntegration(rawStatus);
    const availVal = parseAvailabilityValue(row[availabilityCol], treatFraction);
    const gov = governorateCol ? normalizeGovernorate(row[governorateCol]) : 'All Sites';
    const cellTech = detectCellTechnology(techCol ? row[techCol] : '', cellName);

    totalRawCells++;

    if (active && availVal !== null) {
      if (!govTechMap.has(gov)) govTechMap.set(gov, makeTechBucket());
      const gb = govTechMap.get(gov);
      if (gb[cellTech]) {
        gb[cellTech].sum += availVal;
        gb[cellTech].count++;
        globalTechBucket[cellTech].sum += availVal;
        globalTechBucket[cellTech].count++;
      }
      gb.all.sum += availVal;
      gb.all.count++;
      globalTechBucket.all.sum += availVal;
      globalTechBucket.all.count++;
    }

    if (!siteMap.has(sitePhysical)) {
      siteMap.set(sitePhysical, {
        sitePhysical,
        governorate: gov,
        totalCells: 0,
        activeCells: 0,
        inactiveCells: 0,
        underIntegrationCells: 0,
        inactiveStatusBreakdown: {},
        activeAvailSum: 0,
        validActiveAvailCount: 0,
        cells: []
      });
    }

    const siteObj = siteMap.get(sitePhysical);
    if (siteObj.governorate === 'Unknown' && gov !== 'Unknown') {
      siteObj.governorate = gov;
    }

    siteObj.totalCells++;
    if (active) {
      totalActiveCells++;
      siteObj.activeCells++;
      if (availVal !== null) {
        siteObj.activeAvailSum += availVal;
        siteObj.validActiveAvailCount++;
      }
    } else {
      totalInactiveCells++;
      siteObj.inactiveCells++;
      if (underIntegration) {
        totalUnderIntegrationCells++;
        siteObj.underIntegrationCells++;
      }
      const statusLabel = String(rawStatus || 'Inactive').trim() || 'Inactive';
      siteObj.inactiveStatusBreakdown[statusLabel] =
        (siteObj.inactiveStatusBreakdown[statusLabel] || 0) + 1;
    }

    siteObj.cells.push({
      cell: cellName,
      status: String(rawStatus ?? ''),
      active,
      underIntegration,
      availability: availVal
    });
  }

  // Step 2: Calculate per-site average availability (from Active cells only)
  const allSites = [];
  const sitesAllInactive = [];

  for (const site of siteMap.values()) {
    const hasInactiveCells = site.inactiveCells > 0;
    const inactiveSummary = Object.entries(site.inactiveStatusBreakdown)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');

    if (site.validActiveAvailCount === 0) {
      sitesAllInactive.push({
        ...site,
        avgAvailability: null,
        hasInactiveCells,
        inactiveSummary,
        isAchieving: false,
        allInactive: true,
        deficit: targetThreshold,
        lossFrom100: 100
      });
      continue;
    }

    const avgAvailability = site.activeAvailSum / site.validActiveAvailCount;
    const isAchieving = avgAvailability >= targetThreshold;
    const deficit = isAchieving ? 0 : Math.max(0, targetThreshold - avgAvailability);
    const lossFrom100 = Math.max(0, 100 - avgAvailability);

    allSites.push({
      sitePhysical: site.sitePhysical,
      governorate: site.governorate,
      totalCells: site.totalCells,
      activeCells: site.activeCells,
      inactiveCells: site.inactiveCells,
      underIntegrationCells: site.underIntegrationCells,
      hasInactiveCells,
      inactiveSummary,
      avgAvailability,
      avgAvailabilityFormatted: avgAvailability.toFixed(3),
      isAchieving,
      allInactive: false,
      deficit,
      lossFrom100,
      cells: site.cells
    });
  }

  allSites.sort((a, b) => a.avgAvailability - b.avgAvailability);
  const failingSites = allSites.filter((s) => !s.isAchieving);

  // Step 3: Aggregate by Governorate (average of site averages in each governorate)
  const govMap = new Map();
  for (const site of allSites) {
    if (!govMap.has(site.governorate)) {
      govMap.set(site.governorate, {
        governorate: site.governorate,
        sites: [],
        failingSites: [],
        achievingCount: 0,
        failingCount: 0,
        inactiveAlertSites: 0,
        siteAvgSum: 0
      });
    }
    const g = govMap.get(site.governorate);
    g.sites.push(site);
    g.siteAvgSum += site.avgAvailability;
    if (site.isAchieving) g.achievingCount++;
    else {
      g.failingCount++;
      g.failingSites.push(site);
    }
    if (site.hasInactiveCells) g.inactiveAlertSites++;
  }

  const governorateSummary = [];
  for (const g of govMap.values()) {
    const totalSites = g.sites.length;
    const govAvg = totalSites > 0 ? g.siteAvgSum / totalSites : 0;
    const isAchieving = govAvg >= targetThreshold;
    const gapToTarget = isAchieving ? 0 : targetThreshold - govAvg;
    const complianceRate = totalSites > 0 ? (g.achievingCount / totalSites) * 100 : 0;

    const siteImpacts = g.failingSites
      .map((s) => {
        const gainTo100 = (100 - s.avgAvailability) / totalSites;
        const gainToTarget = Math.max(0, (targetThreshold - s.avgAvailability) / totalSites);
        return {
          ...s,
          govGainIf100: gainTo100,
          govGainIfTarget: gainToTarget
        };
      })
      .sort((a, b) => b.govGainIf100 - a.govGainIf100);

    let simulatedSum = g.siteAvgSum;
    let minSitesToCrossTarget = 0;
    const prioritySiteIds = [];
    for (const s of siteImpacts) {
      if (simulatedSum / totalSites >= targetThreshold) break;
      simulatedSum += 100 - s.avgAvailability;
      minSitesToCrossTarget++;
      prioritySiteIds.push(s.sitePhysical);
    }

    governorateSummary.push({
      governorate: g.governorate,
      totalSites,
      achievingCount: g.achievingCount,
      failingCount: g.failingCount,
      inactiveAlertSites: g.inactiveAlertSites,
      complianceRate,
      avgAvailability: govAvg,
      isAchieving,
      gapToTarget,
      minSitesToCrossTarget: isAchieving ? 0 : minSitesToCrossTarget,
      achievableWithTopK: simulatedSum / totalSites >= targetThreshold,
      projectedAvgAfterTopK: totalSites > 0 ? simulatedSum / totalSites : 0,
      prioritySiteIds,
      siteImpacts
    });
  }

  governorateSummary.sort((a, b) => a.avgAvailability - b.avgAvailability);

  const totalEvaluatedSites = allSites.length;
  const overallSiteAvg =
    totalEvaluatedSites > 0
      ? allSites.reduce((acc, s) => acc + s.avgAvailability, 0) / totalEvaluatedSites
      : 0;
  const totalDeltaLossFrom100 = Math.max(0, 100 - overallSiteAvg);
  const totalDeltaSlaGap = Math.max(0, targetThreshold - overallSiteAvg);
  const meanOfGovernoratesAvg =
    governorateSummary.length > 0
      ? governorateSummary.reduce((acc, g) => acc + g.avgAvailability, 0) / governorateSummary.length
      : 0;

  // Enrich each site with Governorate & Delta loss contributions
  const govSiteCountMap = new Map(governorateSummary.map((g) => [g.governorate, g.totalSites]));
  for (const s of allSites) {
    const govCount = govSiteCountMap.get(s.governorate) || 1;
    s.govLossContribution = s.lossFrom100 / govCount;
    s.deltaLossContribution = totalEvaluatedSites > 0 ? s.lossFrom100 / totalEvaluatedSites : 0;
    s.deltaLossSharePercent =
      totalDeltaLossFrom100 > 0 ? (s.deltaLossContribution / totalDeltaLossFrom100) * 100 : 0;
  }

  // Enrich each governorate with its loss metrics
  for (const g of governorateSummary) {
    const govSites = allSites.filter((s) => s.governorate === g.governorate);
    g.lossFrom100 = Math.max(0, 100 - g.avgAvailability);
    g.deltaLossContribution = govSites.reduce((acc, s) => acc + s.deltaLossContribution, 0);
    g.deltaLossSharePercent =
      totalDeltaLossFrom100 > 0 ? (g.deltaLossContribution / totalDeltaLossFrom100) * 100 : 0;
  }

  // Step 4: Cross-reference Failing Sites with Sheet 2 (Logical Sites & Service Affecting = Yes Tickets)
  const hasTicketsSheet = Array.isArray(ticketRows) && ticketRows.length > 0 && Boolean(ticketMapping.siteLogicalCol);
  const hasDescriptionColumn = Boolean(ticketMapping.hasDescriptionColumn && ticketMapping.descriptionCol);
  const groupColumnLabel = ticketMapping.assignedGroupLabel || ticketMapping.assignedGroupCol || 'Assigned Group';

  const failingPhysicalIndex = {
    byCompact: new Map(),
    byCode: new Map(),
    list: []
  };

  const failingSiteLookup = new Map();
  for (const s of failingSites) {
    failingSiteLookup.set(s.sitePhysical, s);
    const tokens = extractSiteTokens(s.sitePhysical);
    failingPhysicalIndex.byCompact.set(tokens.compact, s.sitePhysical);
    failingPhysicalIndex.list.push({
      sitePhysical: s.sitePhysical,
      compact: tokens.compact
    });
    for (const code of tokens.codes) {
      if (!failingPhysicalIndex.byCode.has(code)) {
        failingPhysicalIndex.byCode.set(code, []);
      }
      failingPhysicalIndex.byCode.get(code).push(s.sitePhysical);
    }
  }

  const matchedTickets = [];
  const totalRawTickets = ticketRows ? ticketRows.length : 0;
  let totalServiceAffectingTickets = 0;
  const ticketsByPhysicalSite = new Map();

  if (hasTicketsSheet) {
    for (const row of ticketRows) {
      const saRaw = ticketMapping.serviceAffectingCol
        ? row[ticketMapping.serviceAffectingCol]
        : 'Yes';
      if (ticketMapping.serviceAffectingCol && !isServiceAffectingYes(saRaw)) {
        continue;
      }
      totalServiceAffectingTickets++;

      const match = matchTicketToPhysicalSite(row, ticketMapping, failingPhysicalIndex);
      if (!match) continue;

      const siteInfo = failingSiteLookup.get(match.sitePhysical);
      if (!siteInfo) continue;

      const faultCategory = ticketMapping.faultCategoryCol
        ? String(row[ticketMapping.faultCategoryCol] ?? '').trim() || 'Uncategorized'
        : 'Uncategorized';

      const assignedGroup = ticketMapping.assignedGroupCol
        ? String(row[ticketMapping.assignedGroupCol] ?? '').trim() || 'Unassigned'
        : 'Unassigned';

      const ticketId = ticketMapping.ticketIdCol
        ? String(row[ticketMapping.ticketIdCol] ?? '').trim()
        : '';

      const siteLogical = String(row[ticketMapping.siteLogicalCol] ?? '').trim();

      const record = {
        ticketId,
        sitePhysical: siteInfo.sitePhysical,
        siteLogical,
        governorate: siteInfo.governorate,
        siteAvgAvailability: siteInfo.avgAvailability,
        deficit: siteInfo.deficit,
        lossFrom100: siteInfo.lossFrom100,
        deltaLossContribution: siteInfo.deltaLossContribution,
        matchType: match.matchType,
        serviceAffecting: String(saRaw ?? 'Yes').trim() || 'Yes',
        faultCategory,
        assignedGroup
      };

      if (hasDescriptionColumn) {
        record.description = String(row[ticketMapping.descriptionCol] ?? '').trim();
      }

      matchedTickets.push(record);

      if (!ticketsByPhysicalSite.has(siteInfo.sitePhysical)) {
        ticketsByPhysicalSite.set(siteInfo.sitePhysical, []);
      }
      ticketsByPhysicalSite.get(siteInfo.sitePhysical).push(record);
    }
  }

  // Enrich ALL sites with matched ticket metadata (useful for Losses table too)
  for (const s of allSites) {
    const siteTickets = ticketsByPhysicalSite.get(s.sitePhysical) || [];
    s.ticketCount = siteTickets.length;
    s.hasServiceAffectingTicket = siteTickets.length > 0;
    s.faultCategories = [...new Set(siteTickets.map((t) => t.faultCategory))];
    s.assignedGroups = [...new Set(siteTickets.map((t) => t.assignedGroup))];
    s.logicalNames = [...new Set(siteTickets.map((t) => t.siteLogical))];
  }

  const enrichedFailingSites = failingSites.map((s) => {
    const govObj = governorateSummary.find((g) => g.governorate === s.governorate);
    const govSitesCount = govObj ? govObj.totalSites : totalEvaluatedSites;
    const govGainIf100 = govSitesCount > 0 ? (100 - s.avgAvailability) / govSitesCount : 0;

    return {
      ...s,
      govGainIf100,
      isTopPriorityForGov: govObj ? govObj.prioritySiteIds.includes(s.sitePhysical) : false
    };
  });

  const failingSitesWithTickets = enrichedFailingSites.filter((s) => s.hasServiceAffectingTicket);
  const failingSitesWithoutTickets = enrichedFailingSites.filter((s) => !s.hasServiceAffectingTicket);

  // Step 5: Pareto Root-Cause & Loss Analysis by Fault Category & Assigned Group
  const categoryStatsMap = new Map();
  const groupStatsMap = new Map();

  for (const t of matchedTickets) {
    if (!categoryStatsMap.has(t.faultCategory)) {
      categoryStatsMap.set(t.faultCategory, {
        faultCategory: t.faultCategory,
        ticketCount: 0,
        uniqueSites: new Set(),
        governorates: new Set(),
        groups: new Set(),
        totalDeficitSum: 0,
        deltaLossSum: 0
      });
    }
    const c = categoryStatsMap.get(t.faultCategory);
    c.ticketCount++;
    if (!c.uniqueSites.has(t.sitePhysical)) {
      c.uniqueSites.add(t.sitePhysical);
      c.totalDeficitSum += t.deficit;
      c.deltaLossSum += t.deltaLossContribution || 0;
    }
    c.governorates.add(t.governorate);
    c.groups.add(t.assignedGroup);

    if (!groupStatsMap.has(t.assignedGroup)) {
      groupStatsMap.set(t.assignedGroup, {
        assignedGroup: t.assignedGroup,
        ticketCount: 0,
        uniqueSites: new Set(),
        governorates: new Set(),
        categories: new Set(),
        totalDeficitSum: 0,
        deltaLossSum: 0
      });
    }
    const gr = groupStatsMap.get(t.assignedGroup);
    gr.ticketCount++;
    if (!gr.uniqueSites.has(t.sitePhysical)) {
      gr.uniqueSites.add(t.sitePhysical);
      gr.totalDeficitSum += t.deficit;
      gr.deltaLossSum += t.deltaLossContribution || 0;
    }
    gr.governorates.add(t.governorate);
    gr.categories.add(t.faultCategory);
  }

  const faultCategoryBreakdown = [...categoryStatsMap.values()]
    .map((c) => ({
      faultCategory: c.faultCategory,
      ticketCount: c.ticketCount,
      affectedSitesCount: c.uniqueSites.size,
      affectedSitesList: [...c.uniqueSites],
      governorates: [...c.governorates],
      groups: [...c.groups],
      totalDeficitSum: c.totalDeficitSum,
      deltaLossContribution: c.deltaLossSum,
      deltaLossSharePercent:
        totalDeltaLossFrom100 > 0 ? (c.deltaLossSum / totalDeltaLossFrom100) * 100 : 0,
      sharePercent:
        matchedTickets.length > 0 ? (c.ticketCount / matchedTickets.length) * 100 : 0
    }))
    .sort((a, b) => b.deltaLossContribution - a.deltaLossContribution || b.affectedSitesCount - a.affectedSitesCount);

  const assignedGroupBreakdown = [...groupStatsMap.values()]
    .map((gr) => ({
      assignedGroup: gr.assignedGroup,
      ticketCount: gr.ticketCount,
      affectedSitesCount: gr.uniqueSites.size,
      affectedSitesList: [...gr.uniqueSites],
      governorates: [...gr.governorates],
      categories: [...gr.categories],
      totalDeficitSum: gr.totalDeficitSum,
      deltaLossContribution: gr.deltaLossSum,
      deltaLossSharePercent:
        totalDeltaLossFrom100 > 0 ? (gr.deltaLossSum / totalDeltaLossFrom100) * 100 : 0,
      sharePercent:
        matchedTickets.length > 0 ? (gr.ticketCount / matchedTickets.length) * 100 : 0
    }))
    .sort((a, b) => b.deltaLossContribution - a.deltaLossContribution || b.affectedSitesCount - a.affectedSitesCount);

  const failingGovernorates = governorateSummary.filter((g) => !g.isAchieving);
  const achievingGovernorates = governorateSummary.filter((g) => g.isAchieving);

  const globalSiteImpacts = [...enrichedFailingSites].sort(
    (a, b) => b.deficit - a.deficit
  );

  let networkSimulatedSum = allSites.reduce((acc, s) => acc + s.avgAvailability, 0);
  let minNetworkSitesToCrossTarget = 0;
  const globalPrioritySiteIds = [];
  for (const s of globalSiteImpacts) {
    if (totalEvaluatedSites === 0 || networkSimulatedSum / totalEvaluatedSites >= targetThreshold) {
      break;
    }
    networkSimulatedSum += 100 - s.avgAvailability;
    minNetworkSitesToCrossTarget++;
    globalPrioritySiteIds.push(s.sitePhysical);
  }

  // Delta Grand Total Row for Governorate Summary & Losses
  const achievingSitesCount = totalEvaluatedSites - failingSites.length;
  const deltaSummary = {
    governorate: 'Delta',
    totalSites: totalEvaluatedSites,
    achievingCount: achievingSitesCount,
    failingCount: failingSites.length,
    inactiveAlertSites: allSites.filter((s) => s.hasInactiveCells).length,
    complianceRate: totalEvaluatedSites > 0 ? (achievingSitesCount / totalEvaluatedSites) * 100 : 0,
    avgAvailability: overallSiteAvg,
    meanOfGovernoratesAvg,
    isAchieving: overallSiteAvg >= targetThreshold,
    gapToTarget: totalDeltaSlaGap,
    lossFrom100: totalDeltaLossFrom100,
    deltaLossContribution: totalDeltaLossFrom100,
    deltaLossSharePercent: 100,
    minSitesToCrossTarget: overallSiteAvg >= targetThreshold ? 0 : minNetworkSitesToCrossTarget,
    projectedAvgAfterTopK: totalEvaluatedSites > 0 ? networkSimulatedSum / totalEvaluatedSites : 0,
    prioritySiteIds: globalPrioritySiteIds
  };

  // Dedicated Losses Analysis object
  const siteLosses = [...allSites]
    .filter((s) => s.lossFrom100 > 0)
    .sort((a, b) => b.lossFrom100 - a.lossFrom100);
  const governorateLosses = [...governorateSummary].sort(
    (a, b) => b.deltaLossContribution - a.deltaLossContribution
  );
  const failingSitesDeltaLossSum = failingSites.reduce(
    (acc, s) => acc + (s.deltaLossContribution || 0),
    0
  );
  const achievingSitesDeltaLossSum = Math.max(0, totalDeltaLossFrom100 - failingSitesDeltaLossSum);

  const lossesAnalysis = {
    totalDeltaLossFrom100,
    totalDeltaSlaGap,
    failingSitesDeltaLossSum,
    achievingSitesDeltaLossSum,
    failingSitesLossSharePercent:
      totalDeltaLossFrom100 > 0 ? (failingSitesDeltaLossSum / totalDeltaLossFrom100) * 100 : 0,
    governorateLosses,
    siteLosses,
    categoryLosses: faultCategoryBreakdown,
    groupLosses: assignedGroupBreakdown,
    deltaSummary
  };

  const formatTechRow = (govName, bucket) => {
    const avgOf = (b) => (b && b.count > 0 ? b.sum / b.count : null);
    return {
      governorate: govName,
      '2G': avgOf(bucket['2G']),
      '3G': avgOf(bucket['3G']),
      '4G': avgOf(bucket['4G']),
      '5G': avgOf(bucket['5G']),
      grandTotal: avgOf(bucket.all),
      counts: {
        '2G': bucket['2G'].count,
        '3G': bucket['3G'].count,
        '4G': bucket['4G'].count,
        '5G': bucket['5G'].count,
        all: bucket.all.count
      }
    };
  };

  const techPivotSummary = {
    technologies: ['2G', '3G', '4G', '5G'],
    rows: [...govTechMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([govName, bucket]) => formatTechRow(govName, bucket)),
    grandTotal: formatTechRow('Grand Total', globalTechBucket)
  };

  const hoiGenSitesSummary = buildHoiGenSitesSummary(
    allSites,
    sitesAllInactive,
    hoiGenSiteCodes,
    targetThreshold
  );

  const recommendations = buildRecommendations({
    targetThreshold,
    overallSiteAvg,
    totalEvaluatedSites,
    totalDeltaLossFrom100,
    failingSites: enrichedFailingSites,
    failingGovernorates,
    governorateLosses,
    faultCategoryBreakdown,
    assignedGroupBreakdown,
    failingSitesWithoutTickets,
    sitesAllInactive,
    totalUnderIntegrationCells,
    hasTicketsSheet,
    groupColumnLabel,
    minNetworkSitesToCrossTarget,
    globalPrioritySiteIds,
    projectedDeltaAfterTopK: deltaSummary.projectedAvgAfterTopK
  });

  return {
    threshold: targetThreshold,
    stats: {
      totalRawCells,
      totalActiveCells,
      totalInactiveCells,
      totalUnderIntegrationCells,
      totalEvaluatedSites,
      sitesAllInactiveCount: sitesAllInactive.length,
      achievingSitesCount,
      failingSitesCount: failingSites.length,
      sitesWithInactiveCellsCount: allSites.filter((s) => s.hasInactiveCells).length,
      overallSiteAvg,
      meanOfGovernoratesAvg,
      totalDeltaLossFrom100,
      totalDeltaSlaGap,
      isNetworkAchieving: overallSiteAvg >= targetThreshold,
      totalGovernorates: governorateSummary.length,
      failingGovernoratesCount: failingGovernorates.length,
      achievingGovernoratesCount: achievingGovernorates.length,
      hasTicketsSheet,
      totalRawTickets,
      totalServiceAffectingTickets,
      matchedTicketsCount: matchedTickets.length,
      failingSitesWithTicketsCount: failingSitesWithTickets.length,
      failingSitesWithoutTicketsCount: failingSitesWithoutTickets.length,
      hasDescriptionColumn,
      groupColumnLabel,
      minNetworkSitesToCrossTarget
    },
    deltaSummary,
    governorateSummary,
    techPivotSummary,
    allSites,
    sitesAllInactive,
    failingSites: enrichedFailingSites,
    matchedTickets,
    faultCategoryBreakdown,
    assignedGroupBreakdown,
    failingSitesWithoutTickets,
    lossesAnalysis,
    hoiGenSitesSummary,
    recommendations
  };
}

function buildRecommendations({
  targetThreshold,
  overallSiteAvg,
  totalEvaluatedSites,
  totalDeltaLossFrom100,
  failingSites,
  failingGovernorates,
  governorateLosses,
  faultCategoryBreakdown,
  assignedGroupBreakdown,
  failingSitesWithoutTickets,
  sitesAllInactive,
  totalUnderIntegrationCells,
  hasTicketsSheet,
  groupColumnLabel,
  minNetworkSitesToCrossTarget,
  globalPrioritySiteIds,
  projectedDeltaAfterTopK
}) {
  const items = [];

  // 1. Clear Delta Status & Fastest Solver Route
  if (totalEvaluatedSites > 0) {
    if (overallSiteAvg < targetThreshold && minNetworkSitesToCrossTarget > 0) {
      const topNames = globalPrioritySiteIds.slice(0, 5).join('، ');
      items.push({
        id: 'delta-solver-plan',
        priority: 'critical',
        stepNumber: 1,
        titleAr: `خطة الـ Solver لإنقاذ Delta: ابدأ بـ ${minNetworkSitesToCrossTarget} موقع فقط لتخطي ${targetThreshold}%`,
        titleEn: `Delta Rescue Plan: Fix Just ${minNetworkSitesToCrossTarget} Sites to Exceed ${targetThreshold}%`,
        adviceAr: `ابدأ فوراً بهذه المواقع الأعلى تأثيراً: ${topNames}${globalPrioritySiteIds.length > 5 ? ' ...' : ''}.`,
        adviceEn: `Start immediately with highest-impact sites: ${globalPrioritySiteIds.slice(0, 5).join(', ')}.`,
        detailAr: `متوسط Delta الحالي هو ${overallSiteAvg.toFixed(3)}% (إجمالي الـ Losses: ${totalDeltaLossFrom100.toFixed(3)}%). معالجة هذه المواقع الـ ${minNetworkSitesToCrossTarget} من أصل ${failingSites.length} موقع غير محقق يرفع متوسط Delta بالكامل إلى ${projectedDeltaAfterTopK.toFixed(3)}%.`,
        detailEn: `Current Delta average is ${overallSiteAvg.toFixed(3)}% (Total Loss: ${totalDeltaLossFrom100.toFixed(3)}%). Fixing those ${minNetworkSitesToCrossTarget} sites out of ${failingSites.length} raises Delta to ${projectedDeltaAfterTopK.toFixed(3)}%.`
      });
    } else {
      items.push({
        id: 'delta-healthy',
        priority: 'success',
        stepNumber: 1,
        titleAr: `متوسط Delta العام محقق للتارجت (${overallSiteAvg.toFixed(3)}% >= ${targetThreshold}%)`,
        titleEn: `Overall Delta Achieves Target (${overallSiteAvg.toFixed(3)}% >= ${targetThreshold}%)`,
        adviceAr:
          failingSites.length > 0
            ? `نصيحة الـ Solver: ركّز على تحسين الـ ${failingSites.length} مواقع الفردية الأقل من ${targetThreshold}% لتقليل إجمالي الـ Losses (${totalDeltaLossFrom100.toFixed(3)}%).`
            : 'الأداء ممتاز؛ حافظ على استقرار المواقع الحالية.',
        adviceEn:
          failingSites.length > 0
            ? `Advisor Tip: Stabilize the ${failingSites.length} individual sites below ${targetThreshold}% to cut remaining Delta losses (${totalDeltaLossFrom100.toFixed(3)}%).`
            : 'All sites meet target; maintain stability.',
        detailAr: `إجمالي الخسارة (Losses) على مستوى Delta حالياً ${totalDeltaLossFrom100.toFixed(3)}%.`,
        detailEn: `Total Delta availability loss is currently ${totalDeltaLossFrom100.toFixed(3)}%.`
      });
    }
  }

  // 2. Governorate Focus & Exact Site Priority
  if (failingGovernorates.length > 0) {
    const worstGov = failingGovernorates[0];
    const biggestLossGov = governorateLosses[0] || worstGov;
    const topGovSites = worstGov.prioritySiteIds.slice(0, 4).join('، ');
    items.push({
      id: 'gov-focus',
      priority: 'high',
      stepNumber: 2,
      titleAr: `ركّز على محافظة "${worstGov.governorate}" (${worstGov.avgAvailability.toFixed(3)}%) — أكبر فجوة عن التارجت`,
      titleEn: `Focus on "${worstGov.governorate}" (${worstGov.avgAvailability.toFixed(3)}%) — Largest Target Gap`,
      adviceAr: `نصيحة الـ Solver: اعطِ أولوية قصوى لمواقع [${topGovSites}] في ${worstGov.governorate} (إصلاح ${worstGov.minSitesToCrossTarget} موقع يرفعها من ${worstGov.avgAvailability.toFixed(2)}% إلى ${worstGov.projectedAvgAfterTopK.toFixed(2)}%).`,
      adviceEn: `Advisor Tip: Prioritize [${worstGov.prioritySiteIds.slice(0, 4).join(', ')}] in ${worstGov.governorate} (fixing ${worstGov.minSitesToCrossTarget} sites lifts it to ${worstGov.projectedAvgAfterTopK.toFixed(2)}%).`,
      detailAr: `يوجد ${failingGovernorates.length} محافظات أقل من ${targetThreshold}%. كما تساهم "${biggestLossGov.governorate}" بـ ${biggestLossGov.deltaLossSharePercent.toFixed(1)}% من إجمالي خسائر (Losses) Delta.`,
      detailEn: `${failingGovernorates.length} governorates are below ${targetThreshold}%. "${biggestLossGov.governorate}" contributes ${biggestLossGov.deltaLossSharePercent.toFixed(1)}% of total Delta losses.`
    });
  }

  // 3. Top Loss-Driving Fault Category
  if (hasTicketsSheet && faultCategoryBreakdown.length > 0) {
    const topCat = faultCategoryBreakdown[0];
    items.push({
      id: 'top-category-loss',
      priority: 'high',
      stepNumber: 3,
      titleAr: `أكبر سبب للخسائر (Fault Category): "${topCat.faultCategory}" (${topCat.deltaLossSharePercent.toFixed(1)}% من خسائر Delta)`,
      titleEn: `Top Loss Driver (Fault Category): "${topCat.faultCategory}" (${topCat.deltaLossSharePercent.toFixed(1)}% of Delta Loss)`,
      adviceAr: `نصيحة الـ Solver: عالج سبب "${topCat.faultCategory}" أولاً في [${topCat.affectedSitesList.slice(0, 4).join('، ')}] — حل هذا التصنيف وحده يزيل ${topCat.deltaLossSharePercent.toFixed(1)}% من خسارة الشبكة.`,
      adviceEn: `Advisor Tip: Resolve "${topCat.faultCategory}" first on [${topCat.affectedSitesList.slice(0, 4).join(', ')}] to eliminate ${topCat.deltaLossSharePercent.toFixed(1)}% of Delta loss.`,
      detailAr: `يؤثر على ${topCat.affectedSitesCount} موقع غير محقق بـ ${topCat.ticketCount} تيكت Service Affecting = Yes في محافظات: ${topCat.governorates.join('، ')}.`,
      detailEn: `Affects ${topCat.affectedSitesCount} failing sites across ${topCat.ticketCount} SA=Yes tickets in: ${topCat.governorates.join(', ')}.`
    });
  }

  // 4. Team Bottleneck (Assigned Group / Last Assigned Group)
  if (hasTicketsSheet && assignedGroupBreakdown.length > 0) {
    const topGrp = assignedGroupBreakdown[0];
    items.push({
      id: 'top-group-action',
      priority: 'medium',
      stepNumber: 4,
      titleAr: `التنسيق والتصعيد لـ ${groupColumnLabel}: فريق "${topGrp.assignedGroup}"`,
      titleEn: `Escalate to ${groupColumnLabel}: "${topGrp.assignedGroup}"`,
      adviceAr: `نصيحة الـ Solver: وجّه متابعة يومية وأولوية إغلاق لفريق "${topGrp.assignedGroup}" لإنهاء تيكتات مواقع: ${topGrp.affectedSitesList.slice(0, 4).join('، ')}.`,
      adviceEn: `Advisor Tip: Prioritize daily follow-up with "${topGrp.assignedGroup}" on sites: ${topGrp.affectedSitesList.slice(0, 4).join(', ')}.`,
      detailAr: `الفريق مسؤول عن ${topGrp.ticketCount} تيكت على ${topGrp.affectedSitesCount} موقع تمثل ${topGrp.deltaLossSharePercent.toFixed(1)}% من خسارة Delta (أعطال: ${topGrp.categories.join('، ')}).`,
      detailEn: `Owns ${topGrp.ticketCount} tickets across ${topGrp.affectedSitesCount} sites representing ${topGrp.deltaLossSharePercent.toFixed(1)}% of Delta loss.`
    });
  }

  // 5. Silent Failing Sites (No SA = Yes ticket)
  if (hasTicketsSheet && failingSitesWithoutTickets.length > 0) {
    const silentNames = failingSitesWithoutTickets.slice(0, 5).map((s) => s.sitePhysical).join('، ');
    items.push({
      id: 'silent-failures',
      priority: 'warning',
      stepNumber: 5,
      titleAr: `مراجعة ${failingSitesWithoutTickets.length} موقع غير محقق بدون تيكتات Service Affecting = Yes`,
      titleEn: `Audit ${failingSitesWithoutTickets.length} Failing Sites With Zero SA=Yes Tickets`,
      adviceAr: `نصيحة الـ Solver: افحص مواقع [${silentNames}] للتأكد من عدم وجود تيكت مصنف خطأً كـ Non-SA أو سيل مفصول صامتاً أو اختلاف اسم SITE_LOGICAL.`,
      adviceEn: `Advisor Tip: Inspect [${silentNames}] for misclassified Non-SA tickets, silent cell outages, or SITE_LOGICAL naming mismatches.`,
      detailAr: `هذه المواقع تقلل متوسط Delta رغم عدم ظهورها في تيكتات Service Affecting = Yes.`,
      detailEn: `These sites reduce Delta availability without appearing in Service Affecting = Yes tickets.`
    });
  }

  // 6. Active-Only Rule & Under Integration Exclusion Confirmation
  if (totalUnderIntegrationCells > 0 || sitesAllInactive.length > 0) {
    items.push({
      id: 'active-filter-audit',
      priority: 'info',
      stepNumber: 6,
      titleAr: `تطبيق فلتر Active فقط (استبعاد ${totalUnderIntegrationCells} خلية Under Integration)`,
      titleEn: `Strict Active-Only Filter (${totalUnderIntegrationCells} Under Integration Cells Excluded)`,
      adviceAr: `نصيحة الـ Solver: تم استبعاد خلايا Under Integration وباقي الحالات غير الـ Active بالكامل حتى لا تشوه متوسط المواقع أو Delta.`,
      adviceEn: `Advisor Tip: Under Integration and all non-Active cells were excluded so pre-launch integration does not distort site or Delta KPIs.`,
      detailAr: `تم عزل ${sitesAllInactive.length} موقع لعدم احتوائه على أي خلية Active حتى الآن.`,
      detailEn: `${sitesAllInactive.length} sites were separated because they currently have zero Active cells.`
    });
  }

  return items;
}
