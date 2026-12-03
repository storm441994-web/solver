/**
 * Generates realistic multi-sheet demo datasets so the user can test
 * the Availability & Ticket Solver immediately.
 */
export function buildDemoDataset(includeDescription = true) {
  const availabilityRows = [
    // Sharqia - failing governorate (mixed active/inactive cells + power & tx issues)
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0101', CELL: 'SHQ0101_L18_1', CELL_STATUS: 'Active', Availability: 99.95 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0101', CELL: 'SHQ0101_L18_2', CELL_STATUS: 'Active', Availability: 99.91 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0101', CELL: 'SHQ0101_U21_1', CELL_STATUS: 'Active', Availability: 99.89 },

    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0102', CELL: 'SHQ0102_L18_1', CELL_STATUS: 'Active', Availability: 97.40 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0102', CELL: 'SHQ0102_L18_2', CELL_STATUS: 'Active', Availability: 97.80 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0102', CELL: 'SHQ0102_U21_1', CELL_STATUS: 'Under Integration', Availability: 0 },

    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0103', CELL: 'SHQ0103_L18_1', CELL_STATUS: 'Active', Availability: 98.50 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0103', CELL: 'SHQ0103_L18_2', CELL_STATUS: 'Active', Availability: 98.70 },

    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0104', CELL: 'SHQ0104_G9_1', CELL_STATUS: 'Active', Availability: 99.20 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0104', CELL: 'SHQ0104_G9_2', CELL_STATUS: 'Active', Availability: 99.40 },

    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0105', CELL: 'SHQ0105_L18_1', CELL_STATUS: 'Active', Availability: 99.96 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0105', CELL: 'SHQ0105_L18_2', CELL_STATUS: 'Active', Availability: 99.94 },
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0105', CELL: 'SHQ0105_L26_1', CELL_STATUS: 'Under Integration', Availability: 10 },

    // Dakahlia - failing governorate
    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0201', CELL: 'DAK0201_L18_1', CELL_STATUS: 'Active', Availability: 96.80 },
    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0201', CELL: 'DAK0201_L18_2', CELL_STATUS: 'Active', Availability: 97.10 },
    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0201', CELL: 'DAK0201_U21_1', CELL_STATUS: 'Locked', Availability: 12.5 },

    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0202', CELL: 'DAK0202_L18_1', CELL_STATUS: 'Active', Availability: 99.10 },
    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0202', CELL: 'DAK0202_L18_2', CELL_STATUS: 'Active', Availability: 99.30 },

    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0203', CELL: 'DAK0203_L18_1', CELL_STATUS: 'Active', Availability: 99.92 },
    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0203', CELL: 'DAK0203_L18_2', CELL_STATUS: 'Active', Availability: 99.96 },

    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0204', CELL: 'DAK0204_L18_1', CELL_STATUS: 'Active', Availability: 99.88 },
    { Governorate: 'Dakahlia', SITE_PHYSICAL: 'DAK0204', CELL: 'DAK0204_L18_2', CELL_STATUS: 'Active', Availability: 99.85 },

    // Gharbia - healthy governorate overall, 1 minor failing site
    { Governorate: 'Gharbia', SITE_PHYSICAL: 'GHR0301', CELL: 'GHR0301_L18_1', CELL_STATUS: 'Active', Availability: 99.98 },
    { Governorate: 'Gharbia', SITE_PHYSICAL: 'GHR0301', CELL: 'GHR0301_L18_2', CELL_STATUS: 'Active', Availability: 99.96 },

    { Governorate: 'Gharbia', SITE_PHYSICAL: 'GHR0302', CELL: 'GHR0302_L18_1', CELL_STATUS: 'Active', Availability: 99.95 },
    { Governorate: 'Gharbia', SITE_PHYSICAL: 'GHR0302', CELL: 'GHR0302_L18_2', CELL_STATUS: 'Active', Availability: 99.94 },

    { Governorate: 'Gharbia', SITE_PHYSICAL: 'GHR0303', CELL: 'GHR0303_L18_1', CELL_STATUS: 'Active', Availability: 99.55 },
    { Governorate: 'Gharbia', SITE_PHYSICAL: 'GHR0303', CELL: 'GHR0303_L18_2', CELL_STATUS: 'Active', Availability: 99.65 },

    // Beheira - healthy governorate
    { Governorate: 'Beheira', SITE_PHYSICAL: 'BEH0401', CELL: 'BEH0401_L18_1', CELL_STATUS: 'Active', Availability: 99.97 },
    { Governorate: 'Beheira', SITE_PHYSICAL: 'BEH0401', CELL: 'BEH0401_L18_2', CELL_STATUS: 'Active', Availability: 99.92 },
    { Governorate: 'Beheira', SITE_PHYSICAL: 'BEH0402', CELL: 'BEH0402_L18_1', CELL_STATUS: 'Active', Availability: 99.89 },

    // Site with all cells Under Integration (edge case test)
    { Governorate: 'Sharqia', SITE_PHYSICAL: 'SHQ0999', CELL: 'SHQ0999_L18_1', CELL_STATUS: 'Under Integration', Availability: 0 }
  ];

  const baseTickets = [
    {
      'Ticket ID': 'INC0094101',
      SITE_LOGICAL: '4G_SHQ0102_LTE',
      'Service Affecting': 'Yes',
      'Fault Category': 'Commercial Power / Generator',
      'Last Assigned Group': 'NFM Delta East - Field',
      Description: 'Repeated commercial power outage and rectifier battery low voltage alarm.'
    },
    {
      'Ticket ID': 'INC0094102',
      SITE_LOGICAL: '4G_SHQ0102_LTE',
      'Service Affecting': 'Yes',
      'Fault Category': 'Commercial Power / Generator',
      'Last Assigned Group': 'NFM Delta East - Field',
      Description: 'DG fuel depletion overnight causing site down for 3.5 hours.'
    },
    {
      'Ticket ID': 'INC0094105',
      SITE_LOGICAL: 'L_SHQ0103',
      'Service Affecting': 'Yes',
      'Fault Category': 'Transmission / MW Link',
      'Last Assigned Group': 'TX Backhaul Team',
      Description: 'Microwave link RSL degradation and packet loss during peak hours.'
    },
    {
      'Ticket ID': 'INC0094110',
      SITE_LOGICAL: '2G_SHQ0104_G9',
      'Service Affecting': 'No',
      'Fault Category': 'Minor Alarm / VSWR',
      'Last Assigned Group': 'NFM Delta East - Field',
      Description: 'Non-service affecting VSWR warning on sector 2 (should be excluded).'
    },
    {
      'Ticket ID': 'INC0094201',
      SITE_LOGICAL: 'DAK0201_L18',
      'Service Affecting': 'Yes',
      'Fault Category': 'Hardware / BBU Fault',
      'Last Assigned Group': 'NFM Delta North - Field',
      Description: 'Main BBU board reset and RRU optical link down on sector 1 & 2.'
    },
    {
      'Ticket ID': 'INC0094204',
      SITE_LOGICAL: '3G_DAK0202_U21',
      'Service Affecting': 'Yes',
      'Fault Category': 'Commercial Power / Generator',
      'Last Assigned Group': 'Power Maintenance Team',
      Description: 'Main breaker tripped and ATS failover delayed.'
    },
    {
      'Ticket ID': 'INC0094301',
      SITE_LOGICAL: 'GHR0303_LTE',
      'Service Affecting': 'Yes',
      'Fault Category': 'Transmission / Fiber Cut',
      'Last Assigned Group': 'TX Fiber Team',
      Description: 'Fiber cut on regional aggregation ring affecting site backhaul.'
    }
  ];

  const ticketRows = includeDescription
    ? baseTickets
    : baseTickets.map(({ Description, ...rest }) => rest);

  return {
    availFileName: 'Demo_Delta_Availability.xlsx',
    availHeaders: Object.keys(availabilityRows[0]),
    availRows: availabilityRows,
    ticketFileName: includeDescription
      ? 'Demo_Logical_Tickets_With_Desc.xlsx'
      : 'Demo_Logical_Tickets_No_Desc.xlsx',
    ticketHeaders: Object.keys(ticketRows[0]),
    ticketRows
  };
}

export function buildBatteryDemoDataset() {
  const headers = [
    'Ticket ID',
    'Governorate',
    'SITE_LOGICAL',
    'Service Affecting',
    'Resolution Categorization Tier 1',
    'Actual Fault Time'
  ];

  const rows = [
    {
      'Ticket ID': 'INC001001',
      Governorate: 'Dakahlia',
      SITE_LOGICAL: 'D3520M',
      'Service Affecting': 'No',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 10:00:00'
    },
    {
      'Ticket ID': 'INC001002',
      Governorate: 'Dakahlia',
      SITE_LOGICAL: 'D3520L',
      'Service Affecting': 'No',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 10:02:00'
    },
    {
      'Ticket ID': 'INC001003',
      Governorate: 'Dakahlia',
      SITE_LOGICAL: 'D3520G',
      'Service Affecting': 'Yes',
      'Resolution Categorization Tier 1': 'Site Down',
      'Actual Fault Time': '2026-11-28 12:15:00'
    },
    {
      'Ticket ID': 'INC001004',
      Governorate: 'Dakahlia',
      SITE_LOGICAL: 'D3520L',
      'Service Affecting': 'Yes',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 12:20:00'
    },
    {
      'Ticket ID': 'INC001005',
      Governorate: 'Sharqia',
      SITE_LOGICAL: '5797N',
      'Service Affecting': 'No',
      'Resolution Categorization Tier 1': 'Generator',
      'Actual Fault Time': '2026-11-28 14:00:00'
    },
    {
      'Ticket ID': 'INC001006',
      Governorate: 'Sharqia',
      SITE_LOGICAL: '5797C',
      'Service Affecting': 'Yes',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 14:38:00'
    },
    {
      'Ticket ID': 'INC001007',
      Governorate: 'Gharbia',
      SITE_LOGICAL: 'D7206L',
      'Service Affecting': 'Yes',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 16:10:00'
    },
    {
      'Ticket ID': 'INC001008',
      Governorate: 'Gharbia',
      SITE_LOGICAL: 'D7206G',
      'Service Affecting': 'Yes',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 16:12:00'
    },
    {
      'Ticket ID': 'INC001009',
      Governorate: 'Beheira',
      SITE_LOGICAL: 'D3348M',
      'Service Affecting': 'No',
      'Resolution Categorization Tier 1': 'Power',
      'Actual Fault Time': '2026-11-28 18:00:00'
    },
    {
      'Ticket ID': 'INC001010',
      Governorate: 'Gharbia',
      SITE_LOGICAL: 'D7206M',
      'Service Affecting': 'No',
      'Resolution Categorization Tier 1': 'Transmission',
      'Actual Fault Time': '2026-11-28 15:00:00'
    }
  ];

  return {
    fileName: 'Demo_Power_Battery_Tickets.xlsx',
    headers,
    rows
  };
}
