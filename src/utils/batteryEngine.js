import { normalizeHeader, isServiceAffectingYes } from './solverEngine.js';

const VALID_TECHS = new Set(['M', 'N', 'G', 'L', 'C']);

/**
 * Auto-detect columns for the Battery / Power Tickets sheet.
 */
export function detectBatteryColumns(headers = []) {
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
    siteCol: findCol([
      /^physicalsiteid$/,
      /physical.?site.?id/,
      /^sitelogical$/,
      /site.?logical/,
      /^sitecode$/,
      /^siteid$/,
      /^nename$/,
      /^site$/,
      /site.?name/,
      /logical/
    ]),
    serviceAffectingCol: findCol([
      /^sa$/,
      /^serviceaffecting$/,
      /service.?affect/,
      /affecting/
    ]),
    tier1Col: findCol([
      /^resolutioncategorizationtier1$/,
      /resolution.?categorization.?tier.?1/,
      /resolution.?tier.?1/,
      /categorization.?tier.?1/,
      /^tier1$/,
      /tier.?1/
    ]),
    faultTimeCol: findCol([
      /^actualfaulttime$/,
      /actual.?fault.?time/,
      /fault.?time/,
      /outage.?start/,
      /start.?time/,
      /occurrence.?time/,
      /alarm.?time/
    ]),
    clearTimeCol: findCol([
      /^actualresolutiontime$/,
      /actual.?resolution.?time/,
      /^cleartime$/,
      /clear.?time/,
      /restore.?time/,
      /resolution.?time/,
      /end.?time/,
      /close.?time/
    ]),
    ticketIdCol: findCol([
      /^incidentid\*\+?$/,
      /^incidentid$/,
      /incident.?id/,
      /^ticketid$/,
      /ticket.?id/,
      /^tt$/,
      /^id$/
    ]),
    techCol: findCol([/^assetid$/, /asset.?id/, /^technology$/, /^tech$/, /^band$/]),
    governorateCol: findCol([
      /^nfmsreg$/,
      /nfm.?s\.?reg/,
      /^governorate$/,
      /^gov$/,
      /^region$/,
      /^area$/,
      /^city$/,
      /^zone$/,
      /^cluster$/,
      /محافظ/
    ])
  };
}

/**
 * Extracts Base Site Code (with optional leading 'D') and Technology (M, N, G, L, C).
 */
export function extractBaseSiteAndTech(rawSite, explicitTech = '') {
  const original = String(rawSite || '').trim();
  const upper = original.toUpperCase();
  const expTechUpper = String(explicitTech || '').trim().toUpperCase();
  let fallbackTech = VALID_TECHS.has(expTechUpper) ? expTechUpper : '';
  if (!fallbackTech && expTechUpper) {
    const expDirect = expTechUpper.match(/^(?:D?\d{3,6})[\s_-]*([MNGLC])(?:\d*)$/i);
    const expEmbedded = expTechUpper.match(/(?:^|[^A-Z0-9])(?:D?\d{3,6})[\s_-]*([MNGLC])(?:[^A-Z]|$)/i);
    const expPrefix = expTechUpper.match(/^([MNGLC])[\s_-]+D?\d{3,6}/);
    fallbackTech = (expDirect && expDirect[1]) || (expEmbedded && expEmbedded[1]) || (expPrefix && expPrefix[1]) || '';
  }

  if (!upper) {
    return { baseSite: '', tech: fallbackTech || 'Unknown', rawSite: original };
  }

  // 1. Direct match: optional D + digits + optional separator + [MNGLC] + optional digits/sector
  const directMatch = upper.match(/^(D?\d{3,6})[\s_-]*([MNGLC])(?:\d*)$/i);
  if (directMatch) {
    return {
      baseSite: directMatch[1],
      tech: directMatch[2],
      rawSite: original
    };
  }

  // 2. Embedded site code + tech letter (e.g. D3520_L18, 4G_5797_G, D7206-C1)
  const embeddedMatch = upper.match(/(?:^|[^A-Z0-9])(D?\d{3,6})[\s_-]*([MNGLC])(?:[^A-Z]|$)/i);
  if (embeddedMatch) {
    return {
      baseSite: embeddedMatch[1],
      tech: embeddedMatch[2],
      rawSite: original
    };
  }

  // 3. Site code only (e.g. D3520 or 5797) + optional tech elsewhere or explicit column
  const codeOnly = upper.match(/(?:^|[^A-Z0-9])(D?\d{3,6})(?:[^0-9]|$)/);
  if (codeOnly) {
    let detectedTech = fallbackTech;
    if (!detectedTech) {
      const prefixTech = upper.match(/^([MNGLC])[\s_-]+D?\d{3,6}/);
      if (prefixTech) detectedTech = prefixTech[1];
    }
    return {
      baseSite: codeOnly[1],
      tech: detectedTech || 'Unknown',
      rawSite: original
    };
  }

  return {
    baseSite: upper.replace(/[\s_-]+/g, ''),
    tech: fallbackTech || 'Unknown',
    rawSite: original
  };
}

/**
 * Checks if Resolution Categorization Tier 1 equals "Power" or "Generator" (case-insensitive).
 */
export function isPowerOrGeneratorTier1(val) {
  if (val === null || val === undefined) return false;
  const s = String(val).trim().toLowerCase();
  return s === 'power' || s.includes('power') || s === 'generator' || s.includes('generator');
}

export const isPowerTier1 = isPowerOrGeneratorTier1;

/**
 * Checks if Service Affecting is explicitly No (NSA).
 */
export function isServiceAffectingNo(val) {
  if (val === null || val === undefined) return false;
  const s = String(val).trim().toLowerCase();
  return s === 'no' || s === 'n' || s === 'false' || s === '0' || s === 'لا' || s === 'nsa';
}

/**
 * Scans all date strings in a column to determine whether slash/dash dates are DMY or MDY
 * across the entire sheet (prevents mixed DD/MM vs MM/DD parsing errors).
 */
export function detectDateOrder(rows, colName) {
  if (!colName || !rows.length) return 'DMY';
  let dmyEvidence = 0;
  let mdyEvidence = 0;

  for (let i = 0; i < Math.min(rows.length, 500); i++) {
    const raw = rows[i][colName];
    if (!raw || raw instanceof Date || typeof raw === 'number') continue;
    const str = String(raw).trim();
    const m = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (!m) continue;
    const first = Number(m[1]);
    const second = Number(m[2]);
    if (first > 12 && second <= 12) dmyEvidence++;
    else if (second > 12 && first <= 12) mdyEvidence++;
  }

  if (mdyEvidence > dmyEvidence) return 'MDY';
  return 'DMY';
}

/**
 * Parses Actual Fault Time from JS Date, Excel serial number, or date/time strings.
 */
export function parseFaultTime(raw, dateOrder = 'DMY') {
  if (raw === null || raw === undefined || raw === '') return null;

  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }

  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw > 20000 && raw < 90000) {
      const utcDays = raw - 25569;
      const ms = Math.round(utcDays * 86400 * 1000);
      const d = new Date(ms);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  const str = String(raw).trim();
  if (!str) return null;

  // ISO YYYY-MM-DD HH:mm:ss
  const isoMatch = str.match(
    /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (isoMatch) {
    const d = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
      Number(isoMatch[4] || 0),
      Number(isoMatch[5] || 0),
      Number(isoMatch[6] || 0)
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // DD/MM/YYYY or MM/DD/YYYY with optional HH:mm(:ss) AM/PM
  const dmyMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?$/i
  );
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += 2000;

    let day;
    let month;
    if (first > 12) {
      day = first;
      month = second;
    } else if (second > 12) {
      month = first;
      day = second;
    } else if (dateOrder === 'MDY') {
      month = first;
      day = second;
    } else {
      day = first;
      month = second;
    }

    let hour = Number(dmyMatch[4] || 0);
    const min = Number(dmyMatch[5] || 0);
    const sec = Number(dmyMatch[6] || 0);
    const ampm = (dmyMatch[7] || '').toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;

    const d = new Date(year, month - 1, day, hour, min, sec);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDurationMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '-';
  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatDateTime(d) {
  if (!d || !(d instanceof Date) || Number.isNaN(d.getTime())) return '-';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function classifyBatteryHealth(durationMinutes) {
  if (durationMinutes === null || durationMinutes === undefined) return 'none';
  if (durationMinutes < 2) return 'instant_drop'; // < 2 min (likely no battery / immediate fail)
  if (durationMinutes < 60) return 'weak';        // 2 - 59 min
  if (durationMinutes < 180) return 'moderate';   // 1 - 3 hours
  return 'healthy';                               // >= 3 hours
}

/**
 * Main Battery Backup / Power Outage Analyzer with Solver Calibration
 * - maxWindowHours: max hours between NSA (Power) and first SA=Yes to be considered the same outage (default 24h)
 * - nsaClusterGapHours: max gap between consecutive NSA tickets to belong to the same outage episode (default 4h)
 * - minValidMinutes: minimum minutes threshold for "Clean" average (default 2 min to filter 0-sec instant drops)
 */
export function runBatteryAnalysis({
  rows = [],
  mapping = {},
  maxWindowHours = 24,
  nsaClusterGapHours = 4,
  minValidMinutes = 2
}) {
  const {
    siteCol,
    serviceAffectingCol,
    tier1Col,
    faultTimeCol,
    clearTimeCol,
    ticketIdCol,
    techCol,
    governorateCol
  } = mapping;

  if (!siteCol || !serviceAffectingCol || !tier1Col || !faultTimeCol) {
    throw new Error(
      'يرجى تحديد أعمدة السايت و Service Affecting و Resolution Categorization Tier 1 و Actual Fault Time.'
    );
  }

  const maxWindowMs = Math.max(1, Number(maxWindowHours) || 24) * 3600 * 1000;
  const nsaClusterGapMs = Math.max(0.5, Number(nsaClusterGapHours) || 4) * 3600 * 1000;
  const dateOrder = detectDateOrder(rows, faultTimeCol);

  let totalRawTickets = 0;
  let powerNsaTicketsCount = 0;
  let saTicketsCount = 0;
  let invalidTimeCount = 0;
  const siteGroups = new Map();
  const filteredPowerTickets = [];
  const seenTicketKeys = new Set();

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx];
    const rawSite = row[siteCol];
    if (rawSite === null || rawSite === undefined || String(rawSite).trim() === '') continue;
    totalRawTickets++;

    const saRaw = row[serviceAffectingCol];
    const isSA = isServiceAffectingYes(saRaw);
    const isNSA = !isSA && isServiceAffectingNo(saRaw);
    if (!isSA && !isNSA) continue;

    // Rule: SA=No MUST have Resolution Categorization Tier 1 = Power or Generator.
    //       SA=Yes is accepted in ANY Resolution Categorization Tier 1.
    const tier1Raw = String(row[tier1Col] ?? '').trim();
    if (isNSA && !isPowerOrGeneratorTier1(tier1Raw)) continue;

    const faultDate = parseFaultTime(row[faultTimeCol], dateOrder);
    if (!faultDate) {
      invalidTimeCount++;
      continue;
    }

    const clearDate = clearTimeCol ? parseFaultTime(row[clearTimeCol], dateOrder) : null;
    const explicitTech = techCol ? row[techCol] : '';
    const { baseSite, tech } = extractBaseSiteAndTech(rawSite, explicitTech);
    const ticketId = ticketIdCol ? String(row[ticketIdCol] ?? '').trim() : `TT-${idx + 1}`;

    // Deduplicate identical ticket rows (same ticketId + rawSite + faultTimestamp + SA)
    const dedupKey = `${ticketId}|${String(rawSite).trim()}|${faultDate.getTime()}|${isSA ? '1' : '0'}`;
    if (seenTicketKeys.has(dedupKey)) continue;
    seenTicketKeys.add(dedupKey);

    if (isNSA) powerNsaTicketsCount++;
    if (isSA) saTicketsCount++;

    const governorate = governorateCol
      ? String(row[governorateCol] ?? '').trim() || '-'
      : '-';

    const ticket = {
      ticketId,
      rawSite: String(rawSite).trim(),
      baseSite,
      governorate,
      tech,
      saStatus: isSA ? 'Yes' : 'No',
      isSA,
      tier1: tier1Raw || '-',
      faultTime: faultDate,
      faultTimeFormatted: formatDateTime(faultDate),
      faultTimestamp: faultDate.getTime(),
      clearTimestamp: clearDate ? clearDate.getTime() : null
    };

    filteredPowerTickets.push(ticket);

    if (!siteGroups.has(baseSite)) {
      siteGroups.set(baseSite, { governorate, tickets: [] });
    }
    const group = siteGroups.get(baseSite);
    if (group.governorate === '-' && governorate !== '-') {
      group.governorate = governorate;
    }
    group.tickets.push(ticket);
  }

  const results = [];
  let staleNsaPreventedCount = 0;

  for (const [baseSite, group] of siteGroups.entries()) {
    const { governorate, tickets } = group;
    const sorted = [...tickets].sort((a, b) => a.faultTimestamp - b.faultTimestamp);

    let currentNsa = null;
    let lastNsaTime = null;
    let episodesForSite = 0;
    let inOutageAfterSa = false;
    let lastSaTime = null;

    const pushNsaOnly = (nsaTicket) => {
      episodesForSite++;
      results.push({
        id: `${baseSite}-${episodesForSite}`,
        baseSite,
        governorate,
        episode: episodesForSite,
        status: 'nsa_only',
        healthClass: 'none',
        statusLabelAr: 'لم يحدث SA (البطارية صمدت)',
        statusLabelEn: 'No SA Outage (Batteries Held)',
        nsaTicketId: nsaTicket.ticketId,
        nsaRawSite: nsaTicket.rawSite,
        nsaTech: nsaTicket.tech,
        nsaTier1: nsaTicket.tier1,
        nsaTime: nsaTicket.faultTime,
        nsaTimeFormatted: nsaTicket.faultTimeFormatted,
        saTicketId: '-',
        saRawSite: '-',
        saTech: '-',
        saTier1: '-',
        saTime: null,
        saTimeFormatted: '-',
        durationMs: null,
        durationMinutes: null,
        durationHours: null,
        durationFormatted: '-',
        allTickets: sorted
      });
    };

    for (const t of sorted) {
      if (!t.isSA) {
        // SA = No (Power)
        inOutageAfterSa = false;
        lastSaTime = null;

        if (currentNsa) {
          // If this NSA is far apart from the previous NSA (> nsaClusterGapMs) OR previous NSA already cleared,
          // close the old NSA as "Batteries Held" and start a fresh episode!
          const gapFromLastNsa = t.faultTimestamp - (lastNsaTime || currentNsa.faultTimestamp);
          const prevAlreadyCleared =
            currentNsa.clearTimestamp !== null && currentNsa.clearTimestamp < t.faultTimestamp;

          if (gapFromLastNsa > nsaClusterGapMs || prevAlreadyCleared) {
            pushNsaOnly(currentNsa);
            currentNsa = t;
            lastNsaTime = t.faultTimestamp;
          } else {
            lastNsaTime = t.faultTimestamp;
          }
        } else {
          currentNsa = t;
          lastNsaTime = t.faultTimestamp;
        }
      } else {
        // SA = Yes (any Tier 1)
        if (currentNsa) {
          const durationMs = t.faultTimestamp - currentNsa.faultTimestamp;
          const prevAlreadyCleared =
            currentNsa.clearTimestamp !== null && currentNsa.clearTimestamp < t.faultTimestamp;

          // Solver Guard: if gap > maxWindowMs OR the NSA ticket already cleared before SA started,
          // do NOT falsely pair them! Close the old NSA and mark this SA as "مفيش NSA".
          if (durationMs > maxWindowMs || prevAlreadyCleared) {
            staleNsaPreventedCount++;
            pushNsaOnly(currentNsa);
            currentNsa = null;
            lastNsaTime = null;

            episodesForSite++;
            results.push({
              id: `${baseSite}-${episodesForSite}`,
              baseSite,
              governorate,
              episode: episodesForSite,
              status: 'no_nsa',
              healthClass: 'none',
              statusLabelAr: 'مفيش NSA',
              statusLabelEn: 'No NSA (Direct SA)',
              nsaTicketId: '-',
              nsaRawSite: '-',
              nsaTech: '-',
              nsaTier1: '-',
              nsaTime: null,
              nsaTimeFormatted: 'مفيش NSA',
              saTicketId: t.ticketId,
              saRawSite: t.rawSite,
              saTech: t.tech,
              saTier1: t.tier1,
              saTime: t.faultTime,
              saTimeFormatted: t.faultTimeFormatted,
              durationMs: null,
              durationMinutes: null,
              durationHours: null,
              durationFormatted: 'مفيش NSA',
              allTickets: sorted
            });
            inOutageAfterSa = true;
            lastSaTime = t.faultTimestamp;
          } else {
            const durationMinutes = durationMs / 60000;
            const healthClass = classifyBatteryHealth(durationMinutes);
            episodesForSite++;
            results.push({
              id: `${baseSite}-${episodesForSite}`,
              baseSite,
              governorate,
              episode: episodesForSite,
              status: 'battery_measured',
              healthClass,
              statusLabelAr:
                healthClass === 'instant_drop'
                  ? 'فصل فوري (< 2 د)'
                  : 'تم حساب مدة البطارية',
              statusLabelEn:
                healthClass === 'instant_drop' ? 'Instant Drop (< 2m)' : 'Battery Measured',
              nsaTicketId: currentNsa.ticketId,
              nsaRawSite: currentNsa.rawSite,
              nsaTech: currentNsa.tech,
              nsaTier1: currentNsa.tier1,
              nsaTime: currentNsa.faultTime,
              nsaTimeFormatted: currentNsa.faultTimeFormatted,
              saTicketId: t.ticketId,
              saRawSite: t.rawSite,
              saTech: t.tech,
              saTier1: t.tier1,
              saTime: t.faultTime,
              saTimeFormatted: t.faultTimeFormatted,
              durationMs,
              durationMinutes,
              durationHours: durationMinutes / 60,
              durationFormatted: formatDurationMs(durationMs),
              allTickets: sorted
            });
            currentNsa = null;
            lastNsaTime = null;
            inOutageAfterSa = true;
            lastSaTime = t.faultTimestamp;
          }
        } else {
          // No open NSA. If this SA=Yes is far (> nsaClusterGapMs) from last SA=Yes, it's a new Direct SA ("مفيش NSA").
          const isNewOutage =
            !inOutageAfterSa ||
            (lastSaTime !== null && t.faultTimestamp - lastSaTime > nsaClusterGapMs);

          if (isNewOutage) {
            episodesForSite++;
            results.push({
              id: `${baseSite}-${episodesForSite}`,
              baseSite,
              governorate,
              episode: episodesForSite,
              status: 'no_nsa',
              healthClass: 'none',
              statusLabelAr: 'مفيش NSA',
              statusLabelEn: 'No NSA (Direct SA)',
              nsaTicketId: '-',
              nsaRawSite: '-',
              nsaTech: '-',
              nsaTier1: '-',
              nsaTime: null,
              nsaTimeFormatted: 'مفيش NSA',
              saTicketId: t.ticketId,
              saRawSite: t.rawSite,
              saTech: t.tech,
              saTier1: t.tier1,
              saTime: t.faultTime,
              saTimeFormatted: t.faultTimeFormatted,
              durationMs: null,
              durationMinutes: null,
              durationHours: null,
              durationFormatted: 'مفيش NSA',
              allTickets: sorted
            });
            inOutageAfterSa = true;
            lastSaTime = t.faultTimestamp;
          }
        }
      }
    }

    if (currentNsa) {
      pushNsaOnly(currentNsa);
    }
  }

  // Sort: measured shortest batteries first, then no_nsa, then nsa_only
  results.sort((a, b) => {
    const order = { battery_measured: 0, no_nsa: 1, nsa_only: 2 };
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    if (a.status === 'battery_measured' && b.status === 'battery_measured') {
      return a.durationMs - b.durationMs;
    }
    return a.baseSite.localeCompare(b.baseSite);
  });

  const measured = results.filter((r) => r.status === 'battery_measured');
  const cleanMeasured = measured.filter((r) => r.durationMinutes >= minValidMinutes);
  const instantDropCount = measured.filter((r) => r.healthClass === 'instant_drop').length;
  const noNsaList = results.filter((r) => r.status === 'no_nsa');
  const nsaOnlyList = results.filter((r) => r.status === 'nsa_only');

  const governorates = [...new Set(results.map((r) => r.governorate).filter((g) => g && g !== '-'))].sort();

  const avgDurationMs =
    measured.length > 0
      ? measured.reduce((acc, r) => acc + r.durationMs, 0) / measured.length
      : 0;

  const cleanAvgDurationMs =
    cleanMeasured.length > 0
      ? cleanMeasured.reduce((acc, r) => acc + r.durationMs, 0) / cleanMeasured.length
      : avgDurationMs;

  const medianDurationMs = (() => {
    const arr = cleanMeasured.length > 0 ? cleanMeasured : measured;
    if (!arr.length) return 0;
    const mid = Math.floor(arr.length / 2);
    return arr.length % 2 === 0
      ? (arr[mid - 1].durationMs + arr[mid].durationMs) / 2
      : arr[mid].durationMs;
  })();

  const minDurationMs = measured.length > 0 ? measured[0].durationMs : 0;
  const maxDurationMs = measured.length > 0 ? measured[measured.length - 1].durationMs : 0;
  const weakBatteriesCount = measured.filter((r) => r.durationMinutes < 60).length;

  return {
    calibration: {
      dateOrder,
      maxWindowHours: Number(maxWindowHours) || 24,
      nsaClusterGapHours: Number(nsaClusterGapHours) || 4,
      minValidMinutes: Number(minValidMinutes) || 2,
      staleNsaPreventedCount,
      instantDropCount
    },
    stats: {
      totalRawTickets,
      powerTicketsCount: powerNsaTicketsCount + saTicketsCount,
      powerNsaTicketsCount,
      saTicketsCount,
      validPowerTicketsCount: filteredPowerTickets.length,
      invalidTimeCount,
      uniqueSitesCount: siteGroups.size,
      totalEpisodes: results.length,
      measuredCount: measured.length,
      cleanMeasuredCount: cleanMeasured.length,
      instantDropCount,
      noNsaCount: noNsaList.length,
      nsaOnlyCount: nsaOnlyList.length,
      weakBatteriesCount,
      avgDurationMs,
      cleanAvgDurationMs,
      medianDurationMs,
      avgDurationFormatted: measured.length > 0 ? formatDurationMs(avgDurationMs) : '-',
      cleanAvgDurationFormatted:
        cleanMeasured.length > 0 ? formatDurationMs(cleanAvgDurationMs) : '-',
      medianDurationFormatted: measured.length > 0 ? formatDurationMs(medianDurationMs) : '-',
      minDurationFormatted: measured.length > 0 ? formatDurationMs(minDurationMs) : '-',
      maxDurationFormatted: measured.length > 0 ? formatDurationMs(maxDurationMs) : '-'
    },
    governorates,
    results,
    filteredPowerTickets
  };
}
