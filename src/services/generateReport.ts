import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MailComposer from 'expo-mail-composer';
import * as FileSystem from 'expo-file-system/legacy';
import { EPCData } from './epcApi';

type Measure = {
  id: number;
  name: string;
  icon: string;
  saving: number;
  cashPrice: number;
  grantAmt: number;
  monthly: number;
  co2: number;
  grant: boolean;
  grantName: string | null;
  newRating: string;
  desc: string;
  category: string;
};

export type ReportInput = {
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  address: string;
  epcData: EPCData | null;
  measures: Measure[];
  assessorName?: string;
  assessorBusiness?: string;
  referrerCode?: string;
  logoUrl?: string;
  showLogo?: boolean;
};

// ─── Shared design tokens ────────────────────────────────────────────────────
const DN  = '#0d1b2e';   // dark navy
const DN2 = '#112038';   // slightly lighter navy
const LM  = '#c8f000';   // lime
const DG  = '#0f2010';   // dark green (savings/grant boxes)
const DG2 = '#1a4010';   // inner dark green
const LGT = '#7aaa4a';   // light green text on dark green
const WH  = '#ffffff';
const BG  = '#f0f2f5';
const CB  = '#f8f9fa';   // card background
const BD  = '#e8eaed';   // border
const GM  = '#8ba3bc';   // grey muted
const TX  = '#0d1b2e';   // body text

const LOGO_SVG = `<svg width="22" height="22" viewBox="0 0 479 479" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="ic"><path d="M0 150C0 67.1573 67.1573 0 150 0H479V329C479 411.843 411.843 479 329 479H0V150Z"/></clipPath></defs><g clip-path="url(#ic)"><path d="M0 150C0 67.1573 67.1573 0 150 0H479V329C479 411.843 411.843 479 329 479H0V150Z" fill="${LM}"/><path d="M224.003 307.225L96.4931 476.321C87.8499 487.783 102.977 501.998 113.88 492.66L134.5 475L419.275 223.809C427.676 216.398 422.24 202.537 411.04 202.814L266.035 206.394C256.051 206.641 250.152 195.296 256.089 187.265L391.812 3.66014C399.711 -7.02537 386.962 -20.7223 375.738 -13.6088L359.856 -3.54226C359.286 -3.1814 358.748 -2.77319 358.247 -2.32199L59.2154 267.085C51.0468 274.444 56.2528 288 67.2475 288H214.422C224.325 288 229.965 299.318 224.003 307.225Z" fill="#0a1520"/></g></svg>`;

// ─── PDF / WebView HTML ───────────────────────────────────────────────────────
function buildHtml(input: ReportInput): string {
  const { clientName, address, epcData, measures, assessorName, assessorBusiness, referrerCode, logoUrl, showLogo } = input;

  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const firstName = clientName.split(' ')[0] || clientName;
  const totalCo2   = measures.reduce((s, m) => s + m.co2,    0);
  const totalSaving = measures.reduce((s, m) => s + m.saving, 0);
  const grantMeasures = measures.filter(m => m.grant && m.grantAmt > 0);
  const initials = assessorName
    ? assessorName.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : 'IA';
  const showAssessorLogo = showLogo !== false && !!logoUrl;

  // Property details grid
  const propItems: Array<{ label: string; value: string }> = [
    { label: 'Address', value: address },
    ...(epcData?.propertyType    ? [{ label: 'Property type',        value: epcData.propertyType }] : []),
    ...(epcData?.floorArea       ? [{ label: 'Floor area',           value: `${epcData.floorArea}m²` }] : []),
    ...(epcData?.constructionAge ? [{ label: 'Built',                value: epcData.constructionAge }] : []),
    ...(epcData?.energyCostCurrent && epcData.energyCostCurrent !== '0'
      ? [{ label: 'Current energy cost', value: `£${parseInt(epcData.energyCostCurrent).toLocaleString()}/yr` }] : []),
    ...(epcData?.localAuthority  ? [{ label: 'Local authority',      value: epcData.localAuthority }] : []),
    ...(epcData?.tenure          ? [{ label: 'Tenure',               value: epcData.tenure }] : []),
  ];

  const propGrid = propItems.map(p => `
    <div class="prop-item">
      <div class="prop-label">${p.label}</div>
      <div class="prop-value">${p.value}</div>
    </div>`).join('');

  const measuresHtml = measures.map(m => {
    const hasGrant = m.grant && m.grantAmt > 0;
    return `
    <div class="imp-card">
      <div class="imp-header">
        <div class="imp-icon">${m.icon}</div>
        <div class="imp-title-block">
          <div class="imp-title">${m.name}</div>
          <div class="imp-cat">${m.category} &bull; Identified during your property assessment</div>
        </div>
      </div>
      <div class="imp-badges">
        ${hasGrant ? `<span class="badge badge-green">&#10003; ${m.grantName || 'Grant'} eligible</span>` : ''}
        <span class="badge badge-blue">Cost-effective</span>
        ${m.newRating ? `<span class="badge badge-amber">EPC ${m.newRating}</span>` : ''}
      </div>
      <p class="imp-desc">${m.desc}</p>
      <p class="imp-pricing">Pricing and detailed savings projections will be provided by Improveasy following your free energy advisor call.</p>
    </div>`;
  }).join('');

  const grantBox = grantMeasures.length > 0 ? `
    <div class="grant-box">
      <div class="grant-icon">&#127873;</div>
      <div>
        <div class="grant-title">Free Government Grant Potentially Available</div>
        <div class="grant-desc">Based on your property details, you may be eligible for a free Government Grant to cover the cost of energy improvements. Book a free call with an Improveasy energy advisor to check your eligibility for ECO4, BUS voucher, and other available schemes.</div>
      </div>
    </div>` : '';

  const codeStrip = referrerCode ? `
    <div class="code-strip">
      <div>
        <div class="code-label">Your discount code</div>
        <div class="code-value">${referrerCode}</div>
        <div class="code-desc">Quote this code when booking for 10% off any installation</div>
      </div>
      <div class="code-badge">10% OFF</div>
    </div>` : '';

  const assessorStrip = assessorName ? `
  <div class="assessor-strip">
    ${showAssessorLogo
      ? `<img src="${logoUrl}" alt="logo" class="assessor-logo" />`
      : `<div class="assessor-avatar">${initials}</div>`}
    <div>
      <div class="assessor-label">Prepared by your energy assessor</div>
      <div class="assessor-name">${assessorName}</div>
      <div class="assessor-company">${assessorBusiness ? `${assessorBusiness} &bull; ` : ''}Improveasy registered assessor</div>
    </div>
  </div>` : '';

  const rightStatVal   = `${totalCo2.toFixed(1)}t`;
  const rightStatLabel = 'CO&sup2; saved per year';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}
body{background:${BG};font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;color:${TX};font-size:13px;line-height:1.5;}
.wrap{max-width:600px;margin:0 auto;}

.header{background:${DN};border-radius:16px 16px 0 0;padding:24px 28px;display:flex;justify-content:space-between;align-items:flex-start;}
.logo-row{display:flex;align-items:center;gap:10px;}
.logo-icon{width:38px;height:38px;background:${LM};border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.logo-text{font-size:18px;font-weight:700;color:${WH};}
.logo-tag{font-size:11px;color:#5a7a9a;margin-top:2px;}
.contact-info{text-align:right;}
.contact-item{font-size:11px;color:#8ba3bc;margin-bottom:3px;}

.hero{background:${DN};padding:0 28px 24px;}
.hero-divider{height:1px;background:#1a2d45;margin-bottom:20px;}
.report-label{font-size:11px;font-weight:600;color:${LM};letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px;}
.report-title{font-size:22px;font-weight:700;color:${WH};line-height:1.2;margin-bottom:5px;}
.report-sub{font-size:13px;color:#5a7a9a;}

.assessor-strip{background:${DN2};border-top:1px solid #1a2d45;padding:12px 28px;display:flex;align-items:center;gap:12px;}
.assessor-avatar{width:36px;height:36px;border-radius:50%;background:${LM};display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#0a1520;flex-shrink:0;}
.assessor-logo{width:44px;height:44px;border-radius:8px;object-fit:contain;background:${WH};padding:2px;flex-shrink:0;}
.assessor-label{font-size:10px;color:#5a7a9a;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px;}
.assessor-name{font-size:13px;font-weight:600;color:${WH};}
.assessor-company{font-size:11px;color:#8ba3bc;}

.stats-bar{background:${LM};display:flex;}
.stat-item{flex:1;text-align:center;padding:14px 8px;}
.stat-item+.stat-item{border-left:1px solid rgba(10,21,32,.2);}
.stat-num{font-size:22px;font-weight:700;color:#0a1520;line-height:1;}
.stat-label{font-size:9px;font-weight:600;color:#2a4010;text-transform:uppercase;letter-spacing:.06em;margin-top:3px;}

.section{background:${WH};padding:20px 28px;border-left:1px solid ${BD};border-right:1px solid ${BD};}
.section-title{font-size:11px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.06em;margin-bottom:14px;}

.savings-box{background:${DG};border-radius:12px;padding:16px;}
.savings-title{font-size:11px;font-weight:600;color:${LM};text-transform:uppercase;letter-spacing:.06em;margin-bottom:12px;}
.savings-grid{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:0;}
.savings-stat{flex:1;min-width:42%;background:${DG2};border-radius:8px;padding:12px;text-align:center;}
.savings-val{font-size:20px;font-weight:700;color:${LM};line-height:1;}
.savings-lbl{font-size:10px;color:${LGT};margin-top:4px;line-height:1.4;}
.savings-desc{font-size:12px;color:${LGT};margin-top:10px;line-height:1.5;padding-top:10px;border-top:1px solid #1a3010;}

.prop-grid{display:flex;flex-wrap:wrap;gap:8px;}
.prop-item{flex:1;min-width:42%;background:${CB};border-radius:8px;padding:10px 12px;}
.prop-label{font-size:10px;color:${GM};font-weight:600;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px;}
.prop-value{font-size:14px;font-weight:500;color:${TX};}

.imp-card{background:${CB};border-radius:10px;padding:16px;margin-bottom:10px;border-left:3px solid ${LM};}
.imp-card:last-of-type{margin-bottom:0;}
.imp-header{display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;}
.imp-icon{width:42px;height:42px;border-radius:8px;background:${DN};display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;}
.imp-title{font-size:15px;font-weight:700;color:${TX};margin-bottom:2px;}
.imp-cat{font-size:11px;color:${GM};}
.imp-badges{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;}
.badge{font-size:11px;padding:3px 9px;border-radius:20px;font-weight:500;}
.badge-green{background:#e8f5e8;color:#166534;}
.badge-blue{background:#e6f1fb;color:#185fa5;}
.badge-amber{background:#faeeda;color:#854f0b;}
.imp-desc{font-size:12px;color:#4a5568;line-height:1.55;margin-bottom:8px;}
.imp-pricing{font-size:11px;color:${GM};font-style:italic;border-top:1px solid ${BD};padding-top:8px;}

.grant-box{background:${DG};border-radius:10px;padding:16px;margin-top:10px;display:flex;gap:12px;align-items:flex-start;}
.grant-icon{width:42px;height:42px;border-radius:8px;background:${DG2};display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;}
.grant-title{font-size:14px;font-weight:700;color:${LM};margin-bottom:4px;}
.grant-desc{font-size:12px;color:${LGT};line-height:1.5;}

.cta-section{background:${DN};padding:24px 28px;}
.cta-title{font-size:18px;font-weight:700;color:${WH};margin-bottom:6px;}
.cta-sub{font-size:12px;color:#8ba3bc;margin-bottom:14px;line-height:1.55;}
.fee-box{background:${DN2};border:1px solid #1a3a60;border-radius:8px;padding:12px 14px;margin-bottom:14px;display:flex;gap:10px;align-items:flex-start;}
.fee-icon-wrap{font-size:16px;flex-shrink:0;margin-top:1px;}
.fee-title{font-size:12px;font-weight:700;color:#7ab8f5;margin-bottom:2px;}
.fee-desc{font-size:11px;color:#5a88b5;line-height:1.5;}
.cta-buttons{display:flex;gap:8px;margin-bottom:14px;}
.btn-primary{flex:1;background:${LM};color:#0a1520;padding:12px 10px;border-radius:8px;font-size:13px;font-weight:700;text-align:center;}
.btn-secondary{flex:1;background:#1a2d45;color:${LM};padding:12px 10px;border-radius:8px;font-size:13px;font-weight:600;text-align:center;border:1px solid #2a4060;}
.code-strip{background:#1a2d10;border:1px solid #2a4a1a;border-radius:8px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:12px;}
.code-label{font-size:10px;color:${LGT};text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px;}
.code-value{font-size:18px;font-weight:700;color:${LM};letter-spacing:2px;}
.code-desc{font-size:11px;color:#5a8a3a;}
.code-badge{background:${LM};color:#0a1520;font-size:11px;font-weight:700;padding:5px 10px;border-radius:6px;white-space:nowrap;flex-shrink:0;}

.steps-section{background:${WH};padding:20px 28px;border-left:1px solid ${BD};border-right:1px solid ${BD};}
.step-row{display:flex;gap:12px;align-items:flex-start;margin-bottom:12px;}
.step-row:last-child{margin-bottom:0;}
.step-num{width:28px;height:28px;border-radius:50%;background:${DN};color:${LM};font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.step-title{font-size:13px;font-weight:700;color:${TX};margin-bottom:2px;}
.step-desc{font-size:12px;color:${GM};line-height:1.5;}

.footer{background:${DN};border-radius:0 0 16px 16px;padding:18px 28px;text-align:center;}
.footer-brand{font-size:15px;font-weight:700;color:${WH};margin-bottom:6px;}
.footer-text{font-size:11px;color:#3a5570;line-height:1.6;}
.footer-divider{height:1px;background:#1a2d45;margin:10px 0;}
</style>
</head>
<body>
<div class="wrap">

<div class="header">
  <div>
    <div class="logo-row">
      <div class="logo-icon">${LOGO_SVG}</div>
      <div>
        <div class="logo-text">Improveasy</div>
        <div class="logo-tag">Making energy efficiency simple</div>
      </div>
    </div>
  </div>
  <div class="contact-info">
    <div class="contact-item">&#128222; 0161 504 0204</div>
    <div class="contact-item">&#9993; app@improveasy.com</div>
    <div class="contact-item">&#127760; improveasy.com</div>
  </div>
</div>

<div class="hero">
  <div class="hero-divider"></div>
  <div class="report-label">&#9889; Free Energy Improvement Report</div>
  <div class="report-title">Your personalised energy report is ready, ${firstName}</div>
  <div class="report-sub">Prepared on your behalf &bull; ${today}</div>
</div>

${assessorStrip}

<div class="stats-bar">
  <div class="stat-item">
    <div class="stat-num">${measures.length}</div>
    <div class="stat-label">Recommended measures</div>
  </div>
  <div class="stat-item">
    <div class="stat-num">${rightStatVal}</div>
    <div class="stat-label">${rightStatLabel}</div>
  </div>
</div>

${totalSaving > 0 || totalCo2 > 0 ? `
<div class="section">
  <div class="section-title">&#127807; Your energy savings potential</div>
  <div class="savings-box">
    <div class="savings-title">&#9889; What these improvements could do for your home</div>
    <div class="savings-grid">
      ${totalCo2 > 0 ? `<div class="savings-stat"><div class="savings-val">${totalCo2.toFixed(1)}t</div><div class="savings-lbl">CO&sup2; reduced per year</div></div>` : ''}
      ${grantMeasures.length > 0 ? `<div class="savings-stat"><div class="savings-val">${grantMeasures.length}</div><div class="savings-lbl">Grant scheme${grantMeasures.length > 1 ? 's' : ''} available</div></div>` : `<div class="savings-stat"><div class="savings-val">${measures.length}</div><div class="savings-lbl">Improvement${measures.length !== 1 ? 's' : ''} recommended</div></div>`}
      <div class="savings-stat"><div class="savings-val">Free</div><div class="savings-lbl">Survey &amp; advisor call</div></div>
    </div>
    <div class="savings-desc">&#128161; Detailed savings projections and accurate pricing will be provided by your Improveasy energy advisor during your free call. Every property is different &mdash; your advisor will give you figures specific to your home.</div>
  </div>
</div>` : ''}

<div class="section">
  <div class="section-title">Property details</div>
  <div class="prop-grid">${propGrid}</div>
</div>

<div class="section">
  <div class="section-title">Recommended improvements</div>
  ${measuresHtml}
  ${grantBox}
</div>

<div class="cta-section">
  <div class="cta-title">Ready to take the next step?</div>
  <div class="cta-sub">Book a free call with an Improveasy energy advisor to discuss your report, check your grant eligibility, and get accurate pricing for your recommended improvements. No obligation &mdash; completely free.</div>
  <div class="fee-box">
    <div class="fee-icon-wrap">&#128176;</div>
    <div>
      <div class="fee-title">Free &pound;100 assessment fee</div>
      <div class="fee-desc">Should any improvements go ahead following your call, the &pound;100 assessment fee will be refunded in full to you. You have nothing to lose.</div>
    </div>
  </div>
  <div class="cta-buttons">
    <div class="btn-primary">&#128222; Book a free call &mdash; 0161 504 0204</div>
    <div class="btn-secondary">&#127760; improveasy.com</div>
  </div>
  ${codeStrip}
</div>

<div class="steps-section">
  <div class="section-title">What happens next</div>
  <div class="step-row"><div class="step-num">1</div><div><div class="step-title">Book your free energy advisor call</div><div class="step-desc">Call 0161 504 0204 or visit improveasy.com.${referrerCode ? ` Quote code ${referrerCode} for 10% off.` : ''}</div></div></div>
  <div class="step-row"><div class="step-num">2</div><div><div class="step-title">Check your grant eligibility</div><div class="step-desc">Our advisor will check whether you qualify for ECO4, BUS voucher, or other free government schemes.</div></div></div>
  <div class="step-row"><div class="step-num">3</div><div><div class="step-title">Get your free property survey</div><div class="step-desc">A fully qualified Improveasy surveyor will visit your property and provide accurate installation quotes.</div></div></div>
  <div class="step-row"><div class="step-num">4</div><div><div class="step-title">Installation and energy savings</div><div class="step-desc">Once approved, installations are carried out by our certified team. Your energy bills come down from day one.</div></div></div>
</div>

<div class="footer">
  <div class="footer-brand">Improveasy</div>
  <div class="footer-text">0161 504 0204 &bull; app@improveasy.com &bull; improveasy.com</div>
  <div class="footer-divider"></div>
  <div class="footer-text">This report was prepared by your energy assessor and sent on your behalf by Improveasy Ltd.<br/>This report is indicative. Actual savings and costs will vary. All installations subject to survey and eligibility.</div>
  <div style="margin-top:8px;font-size:10px;color:#2a4060;">&copy; ${new Date().getFullYear()} Improveasy Ltd. All rights reserved.</div>
</div>

</div>
</body>
</html>`;
}

// ─── Email HTML (table-based for email-client compatibility) ─────────────────
export function buildReportHtml(input: ReportInput): string {
  return buildHtml(input);
}

export function buildEmailHtml(input: ReportInput): string {
  const { clientName, address, epcData, measures, assessorName, assessorBusiness, referrerCode, logoUrl, showLogo } = input;
  const showAssessorLogo = showLogo !== false && !!logoUrl;

  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const firstName = clientName.split(' ')[0] || clientName;
  const totalCo2    = measures.reduce((s, m) => s + m.co2,    0);
  const totalSaving = measures.reduce((s, m) => s + m.saving, 0);
  const grantMeasures = measures.filter(m => m.grant && m.grantAmt > 0);
  const initials = assessorName
    ? assessorName.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : 'IA';

  const rightStatVal   = `${totalCo2.toFixed(1)}t`;
  const rightStatLabel = 'CO&#8322; SAVED PER YEAR';

  // Property details rows
  const propItems: Array<{ label: string; value: string }> = [
    { label: 'Address', value: address },
    ...(epcData?.propertyType    ? [{ label: 'Property type',        value: epcData.propertyType }] : []),
    ...(epcData?.floorArea       ? [{ label: 'Floor area',           value: `${epcData.floorArea}m&sup2;` }] : []),
    ...(epcData?.constructionAge ? [{ label: 'Built',                value: epcData.constructionAge }] : []),
    ...(epcData?.energyCostCurrent && epcData.energyCostCurrent !== '0'
      ? [{ label: 'Current energy cost', value: `&pound;${parseInt(epcData.energyCostCurrent).toLocaleString()}/yr` }] : []),
    ...(epcData?.localAuthority  ? [{ label: 'Local authority',      value: epcData.localAuthority }] : []),
    ...(epcData?.tenure          ? [{ label: 'Tenure',               value: epcData.tenure }] : []),
  ];

  // Pair up items into rows of 2
  const propRows: string[] = [];
  for (let i = 0; i < propItems.length; i += 2) {
    const a = propItems[i];
    const b = propItems[i + 1];
    propRows.push(`
      <tr>
        <td style="width:50%;padding-right:5px;padding-bottom:8px;vertical-align:top;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${CB}" style="background-color:${CB};border-radius:8px;">
            <tr><td style="padding:10px 12px;">
              <p style="margin:0 0 4px;font-size:10px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.05em;font-family:Arial,sans-serif;">${a.label}</p>
              <p style="margin:0;font-size:14px;font-weight:500;color:${TX};font-family:Arial,sans-serif;">${a.value}</p>
            </td></tr>
          </table>
        </td>
        ${b ? `<td style="width:50%;padding-left:5px;padding-bottom:8px;vertical-align:top;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${CB}" style="background-color:${CB};border-radius:8px;">
            <tr><td style="padding:10px 12px;">
              <p style="margin:0 0 4px;font-size:10px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.05em;font-family:Arial,sans-serif;">${b.label}</p>
              <p style="margin:0;font-size:14px;font-weight:500;color:${TX};font-family:Arial,sans-serif;">${b.value}</p>
            </td></tr>
          </table>
        </td>` : '<td style="width:50%;padding-left:5px;"></td>'}
      </tr>`);
  }

  // Measures
  const measuresHtml = measures.map(m => {
    const hasGrant = m.grant && m.grantAmt > 0;
    return `
    <tr><td style="padding-bottom:10px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${CB}" style="background-color:${CB};border-radius:10px;border-left:3px solid ${LM};">
        <tr><td style="padding:16px 18px;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:10px;">
            <tr>
              <td style="width:46px;vertical-align:top;">
                <table cellpadding="0" cellspacing="0" border="0"><tr>
                  <td bgcolor="${DN}" style="background-color:${DN};border-radius:8px;width:42px;height:42px;text-align:center;vertical-align:middle;font-size:20px;line-height:42px;">${m.icon}</td>
                </tr></table>
              </td>
              <td style="padding-left:10px;vertical-align:top;">
                <p style="margin:0 0 2px;font-size:15px;font-weight:700;color:${TX};font-family:Arial,sans-serif;">${m.name}</p>
                <p style="margin:0;font-size:11px;color:${GM};font-family:Arial,sans-serif;">${m.category} &bull; Identified during your property assessment</p>
              </td>
            </tr>
          </table>
          <table cellpadding="0" cellspacing="0" border="0" style="margin-bottom:8px;"><tr>
            ${hasGrant ? `<td style="padding-right:5px;"><span style="display:inline-block;padding:3px 9px;background-color:#e8f5e8;border-radius:20px;font-size:11px;font-weight:500;color:#166534;font-family:Arial,sans-serif;">&#10003; ${m.grantName || 'Grant'} eligible</span></td>` : ''}
            <td style="padding-right:5px;"><span style="display:inline-block;padding:3px 9px;background-color:#e6f1fb;border-radius:20px;font-size:11px;font-weight:500;color:#185fa5;font-family:Arial,sans-serif;">Cost-effective</span></td>
            ${m.newRating ? `<td><span style="display:inline-block;padding:3px 9px;background-color:#faeeda;border-radius:20px;font-size:11px;font-weight:500;color:#854f0b;font-family:Arial,sans-serif;">EPC ${m.newRating}</span></td>` : ''}
          </tr></table>
          <p style="margin:0 0 8px;font-size:12px;color:#4a5568;line-height:1.6;font-family:Arial,sans-serif;">${m.desc}</p>
          <p style="margin:0;font-size:11px;color:${GM};font-style:italic;border-top:1px solid ${BD};padding-top:8px;font-family:Arial,sans-serif;">Pricing and detailed savings projections will be provided by Improveasy following your free energy advisor call.</p>
        </td></tr>
      </table>
    </td></tr>`;
  }).join('');

  const grantSection = grantMeasures.length > 0 ? `
  <tr><td style="padding-bottom:0;">
    <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${DG}" style="background-color:${DG};border-radius:10px;">
      <tr><td style="padding:16px 18px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
          <td style="width:46px;vertical-align:top;">
            <table cellpadding="0" cellspacing="0" border="0"><tr>
              <td bgcolor="${DG2}" style="background-color:${DG2};border-radius:8px;width:42px;height:42px;text-align:center;vertical-align:middle;font-size:20px;line-height:42px;">&#127873;</td>
            </tr></table>
          </td>
          <td style="padding-left:12px;vertical-align:top;">
            <p style="margin:0 0 4px;font-size:14px;font-weight:700;color:${LM};font-family:Arial,sans-serif;">Free Government Grant Potentially Available</p>
            <p style="margin:0;font-size:12px;color:${LGT};line-height:1.55;font-family:Arial,sans-serif;">Based on your property details, you may be eligible for a free Government Grant. Book a free call with an Improveasy energy advisor to check your eligibility for ECO4, BUS voucher, and other available schemes.</p>
          </td>
        </tr></table>
      </td></tr>
    </table>
  </td></tr>` : '';

  const codeSection = referrerCode ? `
  <tr><td style="padding-top:12px;">
    <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#1a2d10" style="background-color:#1a2d10;border:1px solid #2a4a1a;border-radius:8px;">
      <tr><td style="padding:12px 16px;">
        <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
          <td style="vertical-align:middle;">
            <p style="margin:0 0 2px;font-size:10px;color:${LGT};text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">Your discount code</p>
            <p style="margin:0 0 2px;font-size:18px;font-weight:700;color:${LM};letter-spacing:2px;font-family:'Courier New',monospace;">${referrerCode}</p>
            <p style="margin:0;font-size:11px;color:#5a8a3a;font-family:Arial,sans-serif;">Quote this code when booking for 10% off any installation</p>
          </td>
          <td style="vertical-align:middle;text-align:right;width:80px;">
            <table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${LM}" style="background-color:${LM};border-radius:6px;padding:5px 10px;text-align:center;">
              <p style="margin:0;font-size:11px;font-weight:700;color:#0a1520;font-family:Arial,sans-serif;">10% OFF</p>
            </td></tr></table>
          </td>
        </tr></table>
      </td></tr>
    </table>
  </td></tr>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Your Free Energy Report from Improveasy</title>
</head>
<body style="margin:0;padding:0;background-color:${BG};font-family:Arial,Helvetica,sans-serif;">
<table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${BG}" style="background-color:${BG};padding:24px 0;">
<tr><td align="center">
<table cellpadding="0" cellspacing="0" border="0" width="600" style="max-width:600px;">

  <!-- HEADER -->
  <tr>
    <td bgcolor="${DN}" style="background-color:${DN};border-radius:16px 16px 0 0;padding:24px 28px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
        <td style="vertical-align:middle;">
          <table cellpadding="0" cellspacing="0" border="0"><tr>
            <td bgcolor="${LM}" style="background-color:${LM};border-radius:8px;width:38px;height:38px;text-align:center;vertical-align:middle;font-size:18px;line-height:38px;">&#9889;</td>
            <td style="padding-left:10px;vertical-align:middle;">
              <p style="margin:0;font-size:18px;font-weight:700;color:${WH};font-family:Arial,sans-serif;">Improveasy</p>
              <p style="margin:2px 0 0;font-size:11px;color:#5a7a9a;font-family:Arial,sans-serif;">Making energy efficiency simple</p>
            </td>
          </tr></table>
        </td>
        <td style="vertical-align:middle;text-align:right;">
          <p style="margin:0;font-size:11px;color:#8ba3bc;line-height:1.8;font-family:Arial,sans-serif;">&#128222; 0161 504 0204<br>&#9993; app@improveasy.com<br>&#127760; improveasy.com</p>
        </td>
      </tr></table>
    </td>
  </tr>

  <!-- HERO -->
  <tr>
    <td bgcolor="${DN}" style="background-color:${DN};padding:0 28px 24px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr><td style="height:1px;background-color:#1a2d45;padding:0;font-size:1px;">&nbsp;</td></tr>
      </table>
      <p style="margin:16px 0 6px;font-size:11px;font-weight:600;color:${LM};letter-spacing:.1em;text-transform:uppercase;font-family:Arial,sans-serif;">&#9889; Free Energy Improvement Report</p>
      <p style="margin:0 0 5px;font-size:22px;font-weight:700;color:${WH};line-height:1.2;font-family:Arial,sans-serif;">Your personalised energy report is ready, ${firstName}</p>
      <p style="margin:0;font-size:13px;color:#5a7a9a;font-family:Arial,sans-serif;">Prepared on your behalf &bull; ${today}</p>
    </td>
  </tr>

  ${assessorName ? `
  <!-- ASSESSOR STRIP -->
  <tr>
    <td bgcolor="${DN2}" style="background-color:${DN2};border-top:1px solid #1a2d45;padding:12px 28px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
        <td style="vertical-align:middle;width:50px;">
          ${showAssessorLogo
            ? `<img src="${logoUrl}" alt="logo" width="44" height="44" style="width:44px;height:44px;border-radius:8px;object-fit:contain;background:#ffffff;padding:2px;display:block;" />`
            : `<table cellpadding="0" cellspacing="0" border="0"><tr>
            <td bgcolor="${LM}" style="background-color:${LM};border-radius:50%;width:36px;height:36px;text-align:center;vertical-align:middle;">
              <p style="margin:0;font-size:13px;font-weight:700;color:#0a1520;line-height:36px;font-family:Arial,sans-serif;">${initials}</p>
            </td>
          </tr></table>`}
        </td>
        <td style="padding-left:12px;vertical-align:middle;">
          <p style="margin:0 0 2px;font-size:10px;color:#5a7a9a;text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">Prepared by your energy assessor</p>
          <p style="margin:0 0 1px;font-size:13px;font-weight:600;color:${WH};font-family:Arial,sans-serif;">${assessorName}</p>
          <p style="margin:0;font-size:11px;color:#8ba3bc;font-family:Arial,sans-serif;">${assessorBusiness ? `${assessorBusiness} &bull; ` : ''}Improveasy registered assessor</p>
        </td>
      </tr></table>
    </td>
  </tr>` : ''}

  <!-- STATS BAR -->
  <tr>
    <td bgcolor="${LM}" style="background-color:${LM};padding:0;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
        <td style="width:50%;padding:14px 0;text-align:center;border-right:1px solid rgba(10,21,32,.2);">
          <p style="margin:0;font-size:22px;font-weight:700;color:#0a1520;font-family:Arial,sans-serif;">${measures.length}</p>
          <p style="margin:3px 0 0;font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:#2a4010;font-family:Arial,sans-serif;">Recommended measures</p>
        </td>
        <td style="width:50%;padding:14px 0;text-align:center;">
          <p style="margin:0;font-size:22px;font-weight:700;color:#0a1520;font-family:Arial,sans-serif;">${rightStatVal}</p>
          <p style="margin:3px 0 0;font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:#2a4010;font-family:Arial,sans-serif;">${rightStatLabel}</p>
        </td>
      </tr></table>
    </td>
  </tr>

  ${totalSaving > 0 || totalCo2 > 0 ? `
  <!-- SAVINGS SECTION -->
  <tr>
    <td bgcolor="${WH}" style="background-color:${WH};padding:20px 28px;border-left:1px solid ${BD};border-right:1px solid ${BD};">
      <p style="margin:0 0 14px;font-size:11px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">&#127807; Your energy savings potential</p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${DG}" style="background-color:${DG};border-radius:12px;">
        <tr><td style="padding:16px;">
          <p style="margin:0 0 12px;font-size:11px;font-weight:600;color:${LM};text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">&#9889; What these improvements could do for your home</p>
          <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
            ${totalCo2 > 0 ? `<td style="width:50%;vertical-align:top;">
              <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${DG2}" style="background-color:${DG2};border-radius:8px;"><tr><td style="padding:12px;text-align:center;">
                <p style="margin:0;font-size:20px;font-weight:700;color:${LM};font-family:Arial,sans-serif;">${totalCo2.toFixed(1)}t</p>
                <p style="margin:4px 0 0;font-size:10px;color:${LGT};font-family:Arial,sans-serif;">CO&#8322; reduced per year</p>
              </td></tr></table>
            </td>` : ''}
          </tr></table>
          <p style="margin:10px 0 0;font-size:12px;color:${LGT};line-height:1.55;border-top:1px solid #1a3010;padding-top:10px;font-family:Arial,sans-serif;">&#128161; Detailed savings projections and accurate pricing will be provided by your Improveasy energy advisor during your free call.</p>
        </td></tr>
      </table>
    </td>
  </tr>` : ''}

  <!-- PROPERTY DETAILS -->
  <tr>
    <td bgcolor="${WH}" style="background-color:${WH};padding:20px 28px;border-left:1px solid ${BD};border-right:1px solid ${BD};">
      <p style="margin:0 0 14px;font-size:11px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">Property details</p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        ${propRows.join('')}
      </table>
    </td>
  </tr>

  <!-- IMPROVEMENTS -->
  <tr>
    <td bgcolor="${WH}" style="background-color:${WH};padding:20px 28px;border-left:1px solid ${BD};border-right:1px solid ${BD};">
      <p style="margin:0 0 14px;font-size:11px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">Recommended improvements</p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        ${measuresHtml}
        ${grantSection}
      </table>
    </td>
  </tr>

  <!-- CTA -->
  <tr>
    <td bgcolor="${DN}" style="background-color:${DN};padding:24px 28px;">
      <p style="margin:0 0 6px;font-size:18px;font-weight:700;color:${WH};font-family:Arial,sans-serif;">Ready to take the next step?</p>
      <p style="margin:0 0 14px;font-size:12px;color:#8ba3bc;line-height:1.55;font-family:Arial,sans-serif;">Book a free call with an Improveasy energy advisor to discuss your report, check your grant eligibility, and get accurate pricing. No obligation &mdash; completely free.</p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${DN2}" style="background-color:${DN2};border:1px solid #1a3a60;border-radius:8px;margin-bottom:14px;">
        <tr><td style="padding:12px 14px;">
          <table cellpadding="0" cellspacing="0" border="0"><tr>
            <td style="vertical-align:top;padding-right:10px;font-size:16px;width:26px;">&#128176;</td>
            <td style="vertical-align:top;">
              <p style="margin:0 0 2px;font-size:12px;font-weight:700;color:#7ab8f5;font-family:Arial,sans-serif;">Free &pound;100 assessment fee</p>
              <p style="margin:0;font-size:11px;color:#5a88b5;line-height:1.5;font-family:Arial,sans-serif;">Should any improvements go ahead following your call, the &pound;100 assessment fee will be refunded in full to you.</p>
            </td>
          </tr></table>
        </td></tr>
      </table>
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:14px;"><tr>
        <td style="width:50%;padding-right:5px;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
            <td bgcolor="${LM}" style="background-color:${LM};border-radius:8px;padding:12px;text-align:center;">
              <p style="margin:0;font-size:13px;font-weight:700;color:#0a1520;font-family:Arial,sans-serif;">&#128222; Book a free call</p>
              <p style="margin:3px 0 0;font-size:11px;color:#2a4010;font-family:Arial,sans-serif;">0161 504 0204</p>
            </td>
          </tr></table>
        </td>
        <td style="width:50%;padding-left:5px;">
          <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
            <td bgcolor="#1a2d45" style="background-color:#1a2d45;border-radius:8px;border:1px solid #2a4060;padding:12px;text-align:center;">
              <p style="margin:0;font-size:13px;font-weight:600;color:${LM};font-family:Arial,sans-serif;">&#127760; improveasy.com</p>
            </td>
          </tr></table>
        </td>
      </tr></table>
      <table cellpadding="0" cellspacing="0" border="0" width="100%">
        ${codeSection}
      </table>
    </td>
  </tr>

  <!-- NEXT STEPS -->
  <tr>
    <td bgcolor="${WH}" style="background-color:${WH};padding:20px 28px;border-left:1px solid ${BD};border-right:1px solid ${BD};">
      <p style="margin:0 0 14px;font-size:11px;font-weight:600;color:${GM};text-transform:uppercase;letter-spacing:.06em;font-family:Arial,sans-serif;">What happens next</p>
      ${[
        ['1', 'Book your free energy advisor call',   `Call 0161 504 0204 or visit improveasy.com.${referrerCode ? ` Quote code ${referrerCode} for 10% off.` : ''}`],
        ['2', 'Check your grant eligibility',         'Our advisor will check whether you qualify for ECO4, BUS voucher, or other free government schemes.'],
        ['3', 'Get your free property survey',        'A fully qualified Improveasy surveyor will visit your property and provide accurate installation quotes.'],
        ['4', 'Installation and energy savings',      'Once approved, installations are carried out by our certified team. Your energy bills come down from day one.'],
      ].map(([n, title, desc]) => `
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:12px;"><tr>
        <td style="vertical-align:top;width:36px;">
          <table cellpadding="0" cellspacing="0" border="0"><tr>
            <td bgcolor="${DN}" style="background-color:${DN};border-radius:50%;width:28px;height:28px;text-align:center;vertical-align:middle;">
              <p style="margin:0;font-size:13px;font-weight:700;color:${LM};line-height:28px;font-family:Arial,sans-serif;">${n}</p>
            </td>
          </tr></table>
        </td>
        <td style="vertical-align:top;padding-left:12px;">
          <p style="margin:0 0 2px;font-size:13px;font-weight:700;color:${TX};font-family:Arial,sans-serif;">${title}</p>
          <p style="margin:0;font-size:12px;color:${GM};line-height:1.5;font-family:Arial,sans-serif;">${desc}</p>
        </td>
      </tr></table>`).join('')}
    </td>
  </tr>

  <!-- FOOTER -->
  <tr>
    <td bgcolor="${DN}" style="background-color:${DN};border-radius:0 0 16px 16px;padding:18px 28px;text-align:center;">
      <p style="margin:0 0 6px;font-size:15px;font-weight:700;color:${WH};font-family:Arial,sans-serif;">Improveasy</p>
      <p style="margin:0 0 10px;font-size:11px;color:#3a5570;font-family:Arial,sans-serif;">0161 504 0204 &bull; app@improveasy.com &bull; improveasy.com</p>
      <table cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td style="height:1px;background-color:#1a2d45;padding:0;font-size:1px;">&nbsp;</td></tr></table>
      <p style="margin:10px 0 0;font-size:11px;color:#3a5570;line-height:1.6;font-family:Arial,sans-serif;">This report was prepared by your energy assessor and sent on your behalf by Improveasy Ltd.<br/>This report is indicative. Actual savings and costs will vary. All installations subject to survey.</p>
      <p style="margin:8px 0 0;font-size:10px;color:#2a4060;font-family:Arial,sans-serif;">&copy; ${new Date().getFullYear()} Improveasy Ltd. All rights reserved.</p>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}

export async function generatePdfBase64(input: ReportInput): Promise<string | null> {
  try {
    const html = buildHtml(input);
    const { uri } = await Print.printToFileAsync({ html, base64: false });
    return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  } catch {
    return null;
  }
}

export async function sendReport(input: ReportInput): Promise<void> {
  const html = buildHtml(input);
  const { uri } = await Print.printToFileAsync({ html, base64: false });

  const canMail = await MailComposer.isAvailableAsync();
  if (canMail && input.clientEmail) {
    await MailComposer.composeAsync({
      recipients: [input.clientEmail],
      subject: `Your Free Energy Report from Improveasy`,
      body: `Hi ${input.clientName},\n\nPlease find your personalised Free Energy Report attached.\n\nIf you have any questions or would like to book a free call or survey, please don't hesitate to get in touch.\n\nKind regards,\nThe Improveasy Team\n0161 504 0204 | improveasy.com`,
      attachments: [uri],
    });
  } else {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Share Free Energy Report',
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function downloadReport(input: ReportInput): Promise<void> {
  const html = buildHtml(input);
  const { uri } = await Print.printToFileAsync({ html, base64: false });

  const safeName = input.clientName.replace(/[^a-zA-Z0-9]/g, '_') || 'Client';
  const dest = `${FileSystem.documentDirectory}Improveasy_Report_${safeName}.pdf`;
  await FileSystem.copyAsync({ from: uri, to: dest });

  await Sharing.shareAsync(dest, {
    mimeType: 'application/pdf',
    dialogTitle: 'Save Energy Report',
    UTI: 'com.adobe.pdf',
  });
}
