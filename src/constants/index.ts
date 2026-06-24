// Colors
export const COLORS = {
  NAVY: "#0E1C59",
  NAVM: "#1f2e7a",
  LIME: "#E3FE00",
  GREEN: "#276138",
  WHITE: "#ffffff",
  GRAY50: "#f8fafc",
  GRAY100: "#f1f5f9",
  GRAY200: "#e2e8f0",
  GRAY400: "#94a3b8",
  GRAY600: "#475569",
  GRAY900: "#0f172a",
  EPC: {
    A: "#00a651",
    B: "#69b531",
    C: "#c3d525",
    D: "#ffd500",
    E: "#fca428",
    F: "#f15a24",
    G: "#ed1c24"
  }
};

// Title case utility
export function toTitleCase(str: string | null | undefined): string {
  if (!str) return '';
  return str.replace(/\b\w/g, c => c.toUpperCase());
}

// EPC Rating function
export function getEPCRating(score: number): string {
  if (score >= 92) return "A";
  if (score >= 81) return "B";
  if (score >= 69) return "C";
  if (score >= 55) return "D";
  if (score >= 39) return "E";
  if (score >= 21) return "F";
  return "G";
}

// Status mappings
export const STATUS_MAP = {
  approved: { label: "Approved", color: COLORS.LIME, bg: `${COLORS.LIME}20` },
  pending: { label: "Pending", color: "#d97706", bg: "#fffbeb" },
  rejected: { label: "Rejected", color: "#dc2626", bg: "#fef2f2" },
  info_req: { label: "Info Requested", color: "#0891b2", bg: "#ecfeff" }
};

export const STAGES = [
  { key: "lead_created", label: "Lead Created", color: "#6366f1", bg: "#eef2ff" },
  { key: "booking_sent", label: "Call Booked", color: "#0891b2", bg: "#ecfeff" },
  { key: "install_booked", label: "Install Booked", color: "#0369a1", bg: "#e0f2fe" },
  { key: "no_response", label: "No Response", color: "#dc2626", bg: "#fef2f2" },
  { key: "completed", label: "Completed", color: COLORS.LIME, bg: `${COLORS.LIME}20` },
  { key: "comm_paid", label: "Commission Released", color: "#9333ea", bg: "#faf5ff" },
  { key: "closed", label: "Closed", color: "#dc2626", bg: "#fef2f2" }
];

// Measures — sourced from Improveasy Pricing Matrix
// netPrice = cashPrice - grantAmt  |  payback = netPrice / saving
export const MEASURES = [
  {
    id: 1,
    name: "Loft Insulation — Virgin (below 75mm)",
    icon: "🏠",
    saving: 380,
    cashPrice: 950,
    grantAmt: 0,
    monthly: 12,
    co2: 0.8,
    commission: 30,
    grant: false,
    grantName: null,
    newRating: "D",
    desc: "Install loft insulation to 270mm in a previously uninsulated loft. One of the most cost-effective improvements available — reduces heat loss through the roof by up to 25% and keeps your home warmer for longer.",
    category: "Insulation"
  },
  {
    id: 2,
    name: "Loft Insulation — Top Up (above 75mm)",
    icon: "🏠",
    saving: 340,
    cashPrice: 700,
    grantAmt: 0,
    monthly: 12,
    co2: 0.7,
    commission: 30,
    grant: false,
    grantName: null,
    newRating: "D",
    desc: "Top up existing loft insulation to a full 270mm depth. Even partially insulated lofts lose significant heat — topping up is quick, low-cost, and delivers an immediate improvement to energy efficiency.",
    category: "Insulation"
  },
  {
    id: 3,
    name: "Cavity Wall Insulation",
    icon: "🧱",
    saving: 420,
    cashPrice: 1450,
    grantAmt: 0,
    monthly: 24,
    co2: 1.2,
    commission: 50,
    grant: false,
    grantName: null,
    newRating: "D",
    desc: "Fill the gap between inner and outer walls with insulation material. Up to 35% of heat in an uninsulated home is lost through the walls — cavity wall insulation is a reliable, long-lasting fix with a strong payback.",
    category: "Insulation"
  },
  {
    id: 4,
    name: "Solar PV Panels (4.2kWp)",
    icon: "☀️",
    saving: 680,
    cashPrice: 6900,
    grantAmt: 0,
    monthly: 95,
    co2: 1.5,
    commission: 500,
    grant: false,
    grantName: null,
    newRating: "C",
    desc: "Install a 4.2kWp solar photovoltaic system generating approx 3,500 kWh/year of clean electricity. Reduces your grid electricity usage, lowers bills, and increases your EPC rating significantly.",
    category: "Renewables"
  },
  {
    id: 5,
    name: "Battery Storage System",
    icon: "🔋",
    saving: 380,
    cashPrice: 5000,
    grantAmt: 0,
    monthly: 80,
    co2: 0.9,
    commission: 100,
    grant: false,
    grantName: null,
    newRating: "C",
    desc: "Store surplus solar energy for use at night or during peak tariff periods. A battery system works alongside Solar PV to maximise self-consumption, reducing reliance on the grid and protecting against rising energy prices.",
    category: "Renewables"
  },
  {
    id: 6,
    name: "Air Source Heat Pump",
    icon: "♨️",
    saving: 850,
    cashPrice: 14000,
    grantAmt: 7500,
    monthly: 140,
    co2: 2.1,
    commission: 500,
    grant: true,
    grantName: "BUS Voucher",
    newRating: "B",
    desc: "Replace a gas boiler with a high-efficiency air source heat pump. ASHPs are 3–4x more efficient than gas boilers and produce significantly lower carbon emissions. Eligible for the Government's Boiler Upgrade Scheme (BUS) voucher worth £7,500.",
    category: "Renewables"
  },
  {
    id: 8,
    name: "Smart Thermostat",
    icon: "🌡️",
    saving: 60,
    cashPrice: 450,
    grantAmt: 0,
    monthly: 9,
    co2: 0.2,
    commission: 30,
    grant: false,
    grantName: null,
    newRating: "E",
    desc: "Install a smart learning thermostat with multi-zone control and app-based scheduling. Prevents heating empty rooms, learns your patterns, and can be controlled remotely — a quick win with minimal disruption.",
    category: "Controls"
  },
  {
    id: 9,
    name: "New Gas Boiler",
    icon: "🔥",
    saving: 80,
    cashPrice: 2300,
    grantAmt: 0,
    monthly: 18,
    co2: 0.4,
    commission: 100,
    grant: false,
    grantName: null,
    newRating: "D",
    desc: "Replace an ageing boiler with a modern A-rated condensing gas boiler. Today's boilers are up to 30% more efficient than those from 15+ years ago, offering improved reliability, lower running costs, and better temperature control.",
    category: "Heating"
  },
  {
    id: 10,
    name: "Electric Storage Heater (ESH) Upgrade",
    icon: "⚡",
    saving: 120,
    cashPrice: 3800,
    grantAmt: 0,
    monthly: 60,
    co2: 0.6,
    commission: 50,
    grant: false,
    grantName: null,
    newRating: "D",
    desc: "Upgrade old electric storage heaters to modern smart models with precise charge and output controls. New ESHs are far more controllable, retaining heat more effectively and reducing wasted energy — ideal for all-electric properties.",
    category: "Heating"
  },
];

