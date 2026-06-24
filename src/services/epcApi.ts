const EPC_BEARER_TOKEN = 'n4pq7jSKGkeHSYAaQoj9ImJDo4MSH2ZjpszQrtlaIeIoS3SE7aEQTeotBa7XUiZu';
const EPC_BASE = 'https://api.get-energy-performance-data.communities.gov.uk';

function getAuth(): string {
  return `Bearer ${EPC_BEARER_TOKEN}`;
}

// The new EPC API returns many fields as {value: X, language: "en"} objects.
// val() unwraps these safely, falling back to plain values for backwards compat.
function val(v: any, fallback = ''): string {
  if (v == null) return fallback;
  if (typeof v === 'object' && 'value' in v) return v.value != null ? String(v.value) : fallback;
  return String(v);
}

function numVal(v: any, fallback = 0): number {
  if (v == null) return fallback;
  if (typeof v === 'object' && 'value' in v) return Number(v.value) || fallback;
  return Number(v) || fallback;
}

function ratingText(n: any): string {
  const num = typeof n === 'object' && n !== null && 'value' in n ? n.value : n;
  switch (Number(num)) {
    case 1: return 'Very Poor';
    case 2: return 'Poor';
    case 3: return 'Average';
    case 4: return 'Good';
    case 5: return 'Very Good';
    default: return 'N/A';
  }
}

function fuelText(code: number | undefined): string {
  switch (code) {
    case 1:  return 'Mains gas';
    case 2:  return 'LPG';
    case 4:  return 'Oil';
    case 7:  return 'Electricity';
    case 11: return 'Biomass';
    case 17: return 'LPG (special condition)';
    case 18: return 'Solid fuel';
    case 22: return 'Anthracite';
    case 36: return 'Electricity (tariff)';
    case 39: return 'Mains gas';
    case 40: return 'Bulk LPG';
    case 41: return 'Bottled LPG';
    case 42: return 'LPG';
    case 43: return 'Electricity (off-peak)';
    case 71: return 'Biomass (local)';
    case 72: return 'Wood chips';
    case 73: return 'Wood logs';
    case 74: return 'Wood pellets';
    default: return code != null ? String(code) : '';
  }
}

function builtFormText(v: any): string {
  const raw = val(v);
  switch (raw) {
    case '1': return 'Detached';
    case '2': return 'Semi-Detached';
    case '3': return 'End-Terrace';
    case '4': return 'Mid-Terrace';
    case '5': return 'Enclosed End-Terrace';
    case '6': return 'Enclosed Mid-Terrace';
    default: return raw;
  }
}

function tenureText(code: string | undefined): string {
  switch (code) {
    case 'O':  return 'Owner-occupied';
    case 'R':  return 'Rented (private)';
    case 'U':  return 'Rented (social)';
    case 'ND': return 'Not recorded';
    case 'owner-occupied': return 'Owner-occupied';
    case 'rental-private': return 'Rented (private)';
    case 'rental-social':  return 'Rented (social)';
    default: return code ? code.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Not recorded';
  }
}

export type EPCData = {
  // Identity
  lmkKey: string;
  address: string;
  postcode: string;
  lodgementDate: string;
  inspectionDate: string;
  transactionType: string;

  // Property overview
  propertyType: string;
  builtForm: string;
  constructionAge: string;
  floorArea: string;
  tenure: string;
  localAuthority: string;

  // EPC ratings
  currentScore: string;
  currentRating: string;
  potentialScore: string;
  potentialRating: string;

  // Fabric — walls & roof
  walls: string;
  wallsEnvEff: string;
  wallsCurrEff: string;
  roof: string;
  roofEnvEff: string;
  roofCurrEff: string;
  floor: string;
  floorEnvEff: string;
  floorCurrEff: string;
  glazing: string;
  glazingEnvEff: string;
  glazingCurrEff: string;

  // Heating & hot water
  mainHeat: string;
  mainHeatEnvEff: string;
  mainHeatCurrEff: string;
  mainHeatControl: string;
  mainHeatCtrlEnvEff: string;
  mainHeatCtrlCurrEff: string;
  hotWater: string;
  hotWaterEnvEff: string;
  hotWaterCurrEff: string;
  secondaryHeat: string;
  solarWaterHeating: string;
  solarWaterEnvEff: string;
  solarWaterCurrEff: string;

  // Renewables & low carbon
  solarPvInstalled: string;
  pvSupply: string;
  pvSystemSize: string;
  pvPanelCount: string;
  pvRoofOrientation: string;
  pvPitch: string;
  pvEnvEff: string;
  pvCurrEff: string;
  windTurbine: string;
  windTurbineCount: string;
  windTurbineEnvEff: string;
  windTurbineCurrEff: string;
  ashpInstalled: string;
  ashpSystemType: string;
  ashpEnvEff: string;
  ashpCurrEff: string;
  gshpInstalled: string;
  gshpSystemType: string;
  gshpEnvEff: string;
  gshpCurrEff: string;
  lowZeroCarbonFuel: string;
  biomassBoiler: string;
  communityHeatNetwork: string;
  microChp: string;
  batteryStorage: string;
  batteryCapacity: string;
  mechanicalVentilation: string;
  mvhrPresent: string;
  mvhrEfficiency: string;
  mainFuelType: string;
  mainsGasConnected: string;
  secondaryFuelType: string;
  rhiEligible: string;
  rhiScheme: string;

  // Lighting & energy costs
  lighting: string;
  lightingEnvEff: string;
  lightingCurrEff: string;
  energyCostCurrent: string;
  energyCostPotential: string;
  heatingCost: string;
  hotWaterCost: string;
  lightingCost: string;
  primaryEnergy: string;
  primaryEnergyPotential: string;
  co2: string;
  co2Potential: string;
};

function buildAddress(parts: (string | null | undefined)[], postcode: string): string {
  const filtered = parts.filter(Boolean) as string[];
  if (!filtered.find(p => p.toUpperCase().includes(postcode.replace(/\s/g, '').toUpperCase()))) {
    filtered.push(postcode);
  }
  return filtered.join(', ');
}

// Map a full /api/certificate response to EPCData
function mapCertificate(cert: Record<string, any>, summary: Partial<EPCData> = {}): EPCData {
  const walls = cert.walls?.[0];
  const roof = cert.roofs?.[0];
  const floor = cert.floors?.[0];
  const windows = cert.windows;
  const mainHeat = cert.main_heating?.[0];
  const mainHeatCtrl = cert.main_heating_controls?.[0];
  const hotWater = cert.hot_water;
  const secondaryHeat = cert.secondary_heating;
  const lighting = cert.lighting;
  const energySrc = cert.sap_energy_source ?? {};
  const sapHeating = cert.sap_heating ?? {};
  const mainFuelCode: number | undefined = sapHeating.main_heating_details?.[0]?.main_fuel_type;
  const buildingPart = cert.sap_building_parts?.[0];

  const hc = numVal(cert.heating_cost_current);
  const hwc = numVal(cert.hot_water_cost_current);
  const lc = numVal(cert.lighting_cost_current);
  const hcp = numVal(cert.heating_cost_potential);
  const hwcp = numVal(cert.hot_water_cost_potential);
  const lcp = numVal(cert.lighting_cost_potential);

  const postcode = val(cert.postcode) || (summary.postcode ?? '');
  const addr = buildAddress(
    [cert.address_line_1, cert.address_line_2, cert.address_line_3, cert.address_line_4, cert.post_town].map(v => val(v) || null),
    postcode,
  );

  const windCount = numVal(energySrc.wind_turbines_count);
  const pvSupply = numVal(cert.photovoltaic_supply);

  const constructionYear = buildingPart?.construction_year;
  const constructionAge = constructionYear
    ? val(constructionYear)
    : val(cert.construction_age_band);

  return {
    lmkKey: summary.lmkKey ?? '',
    address: addr || (summary.address ?? ''),
    postcode,
    lodgementDate: val(cert.registration_date) || (summary.lodgementDate ?? ''),
    inspectionDate: val(cert.inspection_date),
    transactionType: val(cert.transaction_type),

    propertyType: val(cert.dwelling_type),
    builtForm: builtFormText(cert.built_form),
    constructionAge,
    floorArea: val(cert.total_floor_area),
    tenure: tenureText(val(cert.tenure) || undefined),
    localAuthority: summary.localAuthority ?? '',

    currentScore: val(cert.energy_rating_current) || (summary.currentScore ?? ''),
    currentRating: val(cert.current_energy_efficiency_band) || (summary.currentRating ?? ''),
    potentialScore: val(cert.energy_rating_potential) || (summary.potentialScore ?? ''),
    potentialRating: val(cert.potential_energy_efficiency_band) || (summary.potentialRating ?? ''),

    walls: val(walls?.description),
    wallsEnvEff: ratingText(walls?.environmental_efficiency_rating),
    wallsCurrEff: ratingText(walls?.energy_efficiency_rating),
    roof: val(roof?.description),
    roofEnvEff: ratingText(roof?.environmental_efficiency_rating),
    roofCurrEff: ratingText(roof?.energy_efficiency_rating),
    floor: val(floor?.description),
    floorEnvEff: ratingText(floor?.environmental_efficiency_rating),
    floorCurrEff: ratingText(floor?.energy_efficiency_rating),
    glazing: val(windows?.description),
    glazingEnvEff: ratingText(windows?.environmental_efficiency_rating),
    glazingCurrEff: ratingText(windows?.energy_efficiency_rating),

    mainHeat: val(mainHeat?.description),
    mainHeatEnvEff: ratingText(mainHeat?.environmental_efficiency_rating),
    mainHeatCurrEff: ratingText(mainHeat?.energy_efficiency_rating),
    mainHeatControl: val(mainHeatCtrl?.description),
    mainHeatCtrlEnvEff: ratingText(mainHeatCtrl?.environmental_efficiency_rating),
    mainHeatCtrlCurrEff: ratingText(mainHeatCtrl?.energy_efficiency_rating),
    hotWater: val(hotWater?.description),
    hotWaterEnvEff: ratingText(hotWater?.environmental_efficiency_rating),
    hotWaterCurrEff: ratingText(hotWater?.energy_efficiency_rating),
    secondaryHeat: val(secondaryHeat?.description, 'None'),
    solarWaterHeating: val(cert.solar_water_heating_present, 'N'),
    solarWaterEnvEff: 'N/A',
    solarWaterCurrEff: 'N/A',

    solarPvInstalled: pvSupply > 0 ? 'Y' : 'N',
    pvSupply: String(pvSupply),
    pvSystemSize: String(numVal(cert.photovoltaic_system_size)),
    pvPanelCount: '',
    pvRoofOrientation: 'N/A',
    pvPitch: 'N/A',
    pvEnvEff: 'N/A',
    pvCurrEff: 'N/A',
    windTurbine: windCount > 0 ? 'Y' : 'N',
    windTurbineCount: String(windCount),
    windTurbineEnvEff: 'N/A',
    windTurbineCurrEff: 'N/A',
    ashpInstalled: val(cert.air_source_heat_pump, 'N'),
    ashpSystemType: 'N/A',
    ashpEnvEff: 'N/A',
    ashpCurrEff: 'N/A',
    gshpInstalled: val(cert.ground_source_heat_pump, 'N'),
    gshpSystemType: 'N/A',
    gshpEnvEff: 'N/A',
    gshpCurrEff: 'N/A',
    lowZeroCarbonFuel: 'None',
    biomassBoiler: 'N',
    communityHeatNetwork: 'N',
    microChp: 'N',
    batteryStorage: val(cert.battery_storage, 'N'),
    batteryCapacity: String(numVal(cert.battery_capacity_kwh)),
    mechanicalVentilation: val(cert.mechanical_ventilation, 'Natural'),
    mvhrPresent: 'N',
    mvhrEfficiency: 'N/A',
    mainFuelType: fuelText(mainFuelCode),
    mainsGasConnected: mainFuelCode === 1 ? 'Y' : 'N',
    secondaryFuelType: 'None',
    rhiEligible: cert.renewable_heat_incentive ? 'Y' : 'N',
    rhiScheme: 'N/A',

    lighting: val(lighting?.description),
    lightingEnvEff: ratingText(lighting?.environmental_efficiency_rating),
    lightingCurrEff: ratingText(lighting?.energy_efficiency_rating),
    energyCostCurrent: (hc + hwc + lc).toFixed(0),
    energyCostPotential: (hcp + hwcp + lcp).toFixed(0),
    heatingCost: String(hc),
    hotWaterCost: String(hwc),
    lightingCost: String(lc),
    primaryEnergy: val(cert.energy_consumption_current),
    primaryEnergyPotential: val(cert.energy_consumption_potential),
    co2: val(cert.co2_emissions_current),
    co2Potential: val(cert.co2_emissions_potential),
  };
}

export type EPCMeasureSuggestion = { saving: number; indicativeCost: string; summary: string };

// Maps SAP improvement_type codes to our measure IDs
// Based on SAP 10.2 improvement code appendix
const IMPROVEMENT_TYPE_MAP: Record<string, number> = {
  'A': 1,   // Loft insulation (uninsulated)
  'B': 1,   // Flat roof insulation
  'C': 2,   // Rafter insulation (partly insulated)
  'D': 3,   // Cavity wall insulation
  'E': 3,   // External wall insulation
  'F': 3,   // Internal wall insulation
  'J': 8,   // Programmer + room thermostat
  'K': 8,   // Programmer + TRVs + bypass
  'L': 8,   // Programmer + room thermostat + TRVs
  'M': 8,   // Time and temperature zone control
  'N': 9,   // Replace boiler with condensing gas
  'O': 9,   // Electric to gas condensing boiler
  'Q': 4,   // Solar water heating
  'R': 4,   // Solar photovoltaic panels
  'S': 4,   // Battery storage (solar related)
  'T': 6,   // Air source heat pump
  'U': 6,   // Ground source heat pump
  'X': 10,  // High heat retention storage heaters
  'Y': 10,  // Replace inefficient electric heater
};

function extractSuggestions(improvements: any[]): Record<number, EPCMeasureSuggestion> {
  const result: Record<number, EPCMeasureSuggestion> = {};
  for (const imp of improvements ?? []) {
    const measureId = IMPROVEMENT_TYPE_MAP[imp.improvement_type];
    if (!measureId || result[measureId]) continue;
    const saving = imp.typical_saving?.value ?? 0;
    if (saving <= 0) continue;
    result[measureId] = {
      saving,
      indicativeCost: imp.indicative_cost ?? '',
      summary: `Improvement type ${imp.improvement_type}`,
    };
  }
  return result;
}

export async function fetchEPCCertificate(
  certNumber: string,
  summary: Partial<EPCData> = {},
): Promise<{ epc: EPCData; suggestions: Record<number, EPCMeasureSuggestion> }> {
  const url = `${EPC_BASE}/api/certificate?certificate_number=${encodeURIComponent(certNumber)}`;
  const res = await fetch(url, {
    headers: { Authorization: getAuth(), Accept: 'application/json' },
  });

  if (!res.ok) throw new Error(`EPC_HTTP_${res.status}`);

  const json: { data: Record<string, any> } = await res.json();
  const cert = json.data;

  return {
    epc: mapCertificate(cert, summary),
    suggestions: extractSuggestions(cert.suggested_improvements),
  };
}

export async function searchEPCByPostcode(postcode: string): Promise<EPCData[]> {
  const clean = postcode.replace(/\s/g, '').toUpperCase();
  const outward = clean.slice(0, clean.length - 3);
  const inward = clean.slice(clean.length - 3);
  const url = `${EPC_BASE}/api/domestic/search?postcode=${outward}+${inward}&page_size=50`;
  const res = await fetch(url, {
    headers: { Authorization: getAuth(), Accept: 'application/json' },
  });

  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`EPC_HTTP_${res.status}`);

  const json: { data: any[]; pagination: any } = await res.json();
  const rows: any[] = Array.isArray(json.data) ? json.data : [];

  const byAddress: Record<string, EPCData> = {};

  for (const row of rows) {
    const addrParts = [row.addressLine1, row.addressLine2, row.addressLine3, row.addressLine4, row.postTown].filter(Boolean);
    const pc = row.postcode ?? '';
    if (!addrParts.find(p => (p as string).toUpperCase().includes(pc.replace(/\s/g, '').toUpperCase()))) {
      addrParts.push(pc);
    }
    const addr = addrParts.join(', ');

    const summary: EPCData = {
      lmkKey: row.certificateNumber ?? '',
      address: addr,
      postcode: pc,
      lodgementDate: row.registrationDate ?? '',
      inspectionDate: '',
      transactionType: '',
      propertyType: '',
      builtForm: '',
      constructionAge: '',
      floorArea: '',
      tenure: '',
      localAuthority: row.council ?? '',
      currentScore: '',
      currentRating: row.currentEnergyEfficiencyBand ?? '',
      potentialScore: '',
      potentialRating: '',
      walls: '', wallsEnvEff: 'N/A', wallsCurrEff: 'N/A',
      roof: '', roofEnvEff: 'N/A', roofCurrEff: 'N/A',
      floor: '', floorEnvEff: 'N/A', floorCurrEff: 'N/A',
      glazing: '', glazingEnvEff: 'N/A', glazingCurrEff: 'N/A',
      mainHeat: '', mainHeatEnvEff: 'N/A', mainHeatCurrEff: 'N/A',
      mainHeatControl: '', mainHeatCtrlEnvEff: 'N/A', mainHeatCtrlCurrEff: 'N/A',
      hotWater: '', hotWaterEnvEff: 'N/A', hotWaterCurrEff: 'N/A',
      secondaryHeat: 'None',
      solarWaterHeating: 'N', solarWaterEnvEff: 'N/A', solarWaterCurrEff: 'N/A',
      solarPvInstalled: 'N', pvSupply: '0', pvSystemSize: '0', pvPanelCount: '',
      pvRoofOrientation: 'N/A', pvPitch: 'N/A', pvEnvEff: 'N/A', pvCurrEff: 'N/A',
      windTurbine: 'N', windTurbineCount: '0', windTurbineEnvEff: 'N/A', windTurbineCurrEff: 'N/A',
      ashpInstalled: 'N', ashpSystemType: 'N/A', ashpEnvEff: 'N/A', ashpCurrEff: 'N/A',
      gshpInstalled: 'N', gshpSystemType: 'N/A', gshpEnvEff: 'N/A', gshpCurrEff: 'N/A',
      lowZeroCarbonFuel: 'None', biomassBoiler: 'N', communityHeatNetwork: 'N', microChp: 'N',
      batteryStorage: 'N', batteryCapacity: '0', mechanicalVentilation: 'Natural',
      mvhrPresent: 'N', mvhrEfficiency: 'N/A',
      mainFuelType: '', mainsGasConnected: 'N', secondaryFuelType: 'None',
      rhiEligible: 'N', rhiScheme: 'N/A',
      lighting: '', lightingEnvEff: 'N/A', lightingCurrEff: 'N/A',
      energyCostCurrent: '0', energyCostPotential: '0',
      heatingCost: '0', hotWaterCost: '0', lightingCost: '0',
      primaryEnergy: '', primaryEnergyPotential: '',
      co2: '', co2Potential: '',
    };

    const key = addr;
    const existing = byAddress[key];
    if (!existing || (row.registrationDate ?? '') > existing.lodgementDate) {
      byAddress[key] = summary;
    }
  }

  return Object.values(byAddress).sort((a, b) => a.address.localeCompare(b.address));
}
