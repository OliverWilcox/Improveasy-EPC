const BASE_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html, body { height: auto !important; }
body { font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif; background: #0E1C59; color: #fff; }

.header { padding: 20px 20px 14px; }
.guide-title { font-size: 20px; font-weight: 900; color: #fff; line-height: 1.3; margin-bottom: 8px; }
.guide-desc { font-size: 13px; color: rgba(255,255,255,0.5); line-height: 1.65; margin-bottom: 10px; }
.guide-meta { font-size: 12px; color: rgba(255,255,255,0.35); }

.sections { padding: 0 16px 16px; display: flex; flex-direction: column; gap: 10px; }

.section { border-radius: 14px; border: 1px solid rgba(255,255,255,0.1); overflow: hidden; background: rgba(255,255,255,0.03); }
.section-header { display: flex; align-items: center; gap: 12px; padding: 16px; cursor: pointer; -webkit-user-select: none; user-select: none; }
.section-num { width: 34px; height: 34px; border-radius: 50%; background: #E3FE00; display: flex; align-items: center; justify-content: center; font-size: 15px; font-weight: 900; color: #0E1C59; flex-shrink: 0; }
.section-label { flex: 1; }
.section-title { font-size: 15px; font-weight: 700; color: #fff; }
.section-sub { font-size: 11px; color: rgba(255,255,255,0.4); margin-top: 2px; }
.section-arrow { font-size: 13px; color: rgba(255,255,255,0.35); display: inline-block; transition: transform 0.2s; }
.section-arrow.open { transform: rotate(180deg); }
.section-body { display: none; padding-bottom: 4px; }
.section-body.open { display: block; }

/* Cards */
.s-card { margin: 0 12px 10px; border-radius: 10px; padding: 14px 16px; }
.s-card-green { background: rgba(227,254,0,0.07); border: 1px solid rgba(227,254,0,0.18); }
.s-card-dark { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.07); }
.s-card-blue { background: rgba(100,149,237,0.07); border: 1px solid rgba(100,149,237,0.15); }
.s-card-warn { background: rgba(251,191,36,0.07); border: 1px solid rgba(251,191,36,0.18); }
.s-card-icon-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.s-card-icon { font-size: 18px; }
.s-card-title-lime { font-size: 13px; font-weight: 700; color: #E3FE00; }
.s-card-title-white { font-size: 13px; font-weight: 700; color: #fff; }
.s-card-title-blue { font-size: 13px; font-weight: 700; color: #93c5fd; }
.s-card-title-warn { font-size: 13px; font-weight: 700; color: #fbbf24; }
.s-card-body { font-size: 12px; color: rgba(255,255,255,0.62); line-height: 1.65; }
.tip-inline { display: inline; }
.tip-inline strong { color: #E3FE00; font-weight: 700; }
.tip-box { margin-top: 8px; background: rgba(227,254,0,0.08); border-radius: 6px; padding: 8px 10px; font-size: 11px; color: rgba(255,255,255,0.65); line-height: 1.55; }
.tip-box strong { color: #E3FE00; }

/* Commission table */
.commission-table { margin: 0 12px 10px; border-radius: 10px; overflow: hidden; border: 1px solid rgba(255,255,255,0.08); }
.ct-header { display: flex; padding: 9px 14px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.07); }
.ct-h-measure { flex: 1; font-size: 9px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: rgba(255,255,255,0.3); }
.ct-h-commission { font-size: 9px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; color: rgba(255,255,255,0.3); }
.ct-row { display: flex; align-items: center; padding: 11px 14px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.ct-row:last-child { border-bottom: none; }
.ct-icon { font-size: 17px; margin-right: 10px; flex-shrink: 0; }
.ct-name { flex: 1; font-size: 13px; color: rgba(255,255,255,0.85); font-weight: 500; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.ct-badge { display: inline-block; padding: 2px 7px; background: rgba(227,254,0,0.12); border: 1px solid rgba(227,254,0,0.28); border-radius: 4px; font-size: 10px; font-weight: 700; color: #E3FE00; }
.ct-commission { font-size: 15px; font-weight: 800; color: #E3FE00; }

/* Calculator */
.calc-box { margin: 0 12px 10px; background: rgba(255,255,255,0.04); border-radius: 10px; border: 1px solid rgba(255,255,255,0.07); padding: 16px; }
.calc-label { font-size: 13px; color: rgba(255,255,255,0.55); margin-bottom: 16px; line-height: 1.5; }
.calc-label strong { color: #E3FE00; }
input[type=range] { width: 100%; height: 4px; -webkit-appearance: none; appearance: none; background: rgba(255,255,255,0.15); border-radius: 2px; outline: none; margin-bottom: 14px; cursor: pointer; }
input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; border-radius: 50%; background: #E3FE00; cursor: pointer; box-shadow: 0 2px 8px rgba(0,0,0,0.4); }
.calc-result { text-align: center; padding-top: 4px; }
.calc-amount { font-size: 30px; font-weight: 900; color: #fff; line-height: 1; }
.calc-sub { font-size: 11px; color: rgba(255,255,255,0.4); margin-top: 5px; line-height: 1.4; }

/* Steps */
.steps { padding: 0 12px 10px; display: flex; flex-direction: column; gap: 10px; }
.step-row { display: flex; gap: 12px; align-items: flex-start; }
.step-num-c { width: 28px; height: 28px; border-radius: 50%; background: #E3FE00; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 900; color: #0E1C59; flex-shrink: 0; margin-top: 1px; }
.step-title { font-size: 13px; font-weight: 700; color: #fff; margin-bottom: 3px; }
.step-desc { font-size: 12px; color: rgba(255,255,255,0.55); line-height: 1.55; }

/* Tick list */
.tick-list { padding: 0 12px 10px; display: flex; flex-direction: column; gap: 10px; }
.tick-row { display: flex; gap: 10px; align-items: flex-start; }
.tick-circle { width: 22px; height: 22px; border-radius: 50%; background: rgba(227,254,0,0.12); border: 1.5px solid rgba(227,254,0,0.5); display: flex; align-items: center; justify-content: center; font-size: 11px; color: #E3FE00; flex-shrink: 0; margin-top: 1px; font-weight: 700; }
.tick-title { font-size: 13px; font-weight: 700; color: #fff; margin-bottom: 2px; }
.tick-desc { font-size: 12px; color: rgba(255,255,255,0.55); line-height: 1.55; }

</style>
</head>
<body>

<div class="header">
  <div class="guide-title">How to use the app and earn the most commission</div>
  <div class="guide-desc">Everything you need to know to start earning from day one. Read this before your first property visit.</div>
  <div class="guide-meta">&#128336; 3&#8211;4 minute read</div>
</div>

<div class="sections">

  <!-- 1. How commission works -->
  <div class="section">
    <div class="section-header" onclick="toggle('s1')">
      <div class="section-num">1</div>
      <div class="section-label">
        <div class="section-title">How commission works</div>
        <div class="section-sub">When you get paid and how much</div>
      </div>
      <span class="section-arrow" id="arr-s1">&#9660;</span>
    </div>
    <div class="section-body" id="body-s1">
      <div class="s-card s-card-green">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128176;</span><span class="s-card-title-lime">The simple version</span></div>
        <div class="s-card-body">You visit a property, register it in the app, recommend improvements, and book a free energy advisor call. If the resident goes ahead with any installation, you earn commission. It&#8217;s that simple.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128336;</span><span class="s-card-title-white">When does commission get paid?</span></div>
        <div class="s-card-body">Commission is released once an installation has been completed at the property. You&#8217;ll receive a push notification and inbox message the moment your commission is released. Payment goes directly to the bank account you&#8217;ve added in Account Settings.</div>
        <div class="tip-box"><strong>Tip:</strong> Make sure your bank details are added before your first job completes so there&#8217;s no delay in receiving payment.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128179;</span><span class="s-card-title-white">How is it tracked?</span></div>
        <div class="s-card-body">Every job is tied to your unique referrer code. This code is automatically attached to every property you register, so every completed installation is attributed to you. You can track every job and its commission status in the Jobs section of the app.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#9993;</span><span class="s-card-title-white">Your referrer code also saves your client money</span></div>
        <div class="s-card-body">When your referrer code is applied at the booking stage, your client receives 10% off their installation. This makes it easier for them to say yes &#8212; which means more completed jobs and more commission for you.</div>
      </div>
      <div class="calc-box">
        <div class="calc-label"><strong>&#127919; How many properties do you plan to register this month?</strong></div>
        <input type="range" min="1" max="20" value="5" id="calc-slider" oninput="updateCalc(this.value)">
        <div class="calc-result">
          <div class="calc-amount" id="calc-amount">&#163;3,000</div>
          <div class="calc-sub" id="calc-sub">Potential commission from 5 properties &#8212; based on typical measure mix</div>
        </div>
      </div>
    </div>
  </div>

  <!-- 2. Commission rates -->
  <div class="section">
    <div class="section-header" onclick="toggle('s2')">
      <div class="section-num">2</div>
      <div class="section-label">
        <div class="section-title">Commission rates per measure</div>
        <div class="section-sub">Which measures earn the most</div>
      </div>
      <span class="section-arrow" id="arr-s2">&#9660;</span>
    </div>
    <div class="section-body" id="body-s2">
      <div class="s-card s-card-green">
        <div class="s-card-icon-row"><span class="s-card-icon">&#127775;</span><span class="s-card-title-lime">Did you know?</span></div>
        <div class="s-card-body">Improveasy will cover the cost of the EPC assessment, up to &#163;100, for customers who choose to proceed with the recommended improvements through the app. To qualify, the EPC assessment should be completed by an assessor registered on the Improveasy app.</div>
      </div>
      <div class="s-card s-card-green">
        <div class="s-card-icon-row"><span class="s-card-icon">&#9889;</span><span class="s-card-title-lime">Focus on high value measures</span></div>
        <div class="s-card-body">Solar PV and Air Source Heat Pumps each pay &#163;500 commission. Prioritising these during your EPC visits will significantly increase your monthly earnings.</div>
      </div>
      <div class="commission-table">
        <div class="ct-header"><span class="ct-h-measure">Measure</span><span class="ct-h-commission">Commission</span></div>
        <div class="ct-row"><span class="ct-icon">&#9728;&#65039;</span><span class="ct-name">Solar PV<span class="ct-badge">Top earner</span></span><span class="ct-commission">&#163;500</span></div>
        <div class="ct-row"><span class="ct-icon">&#128293;</span><span class="ct-name">Air Source Heat Pump<span class="ct-badge">Top earner</span></span><span class="ct-commission">&#163;500</span></div>
        <div class="ct-row"><span class="ct-icon">&#128293;</span><span class="ct-name">New Gas Boiler</span><span class="ct-commission">&#163;100</span></div>
        <div class="ct-row"><span class="ct-icon">&#128267;</span><span class="ct-name">Battery Storage</span><span class="ct-commission">&#163;100</span></div>
        <div class="ct-row"><span class="ct-icon">&#127968;</span><span class="ct-name">Cavity Wall Insulation</span><span class="ct-commission">&#163;50</span></div>
        <div class="ct-row"><span class="ct-icon">&#127968;</span><span class="ct-name">Loft Insulation</span><span class="ct-commission">&#163;30</span></div>
      </div>
      <div class="s-card s-card-blue">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128161;</span><span class="s-card-title-blue">As an Improveasy-onboarded member</span></div>
        <div class="s-card-body">You earn an additional 10% on top of the standard commission rate across all energy saving measures. This bonus is applied automatically to every job you submit.</div>
      </div>
    </div>
  </div>

  <!-- 3. Spotting a good opportunity -->
  <div class="section">
    <div class="section-header" onclick="toggle('s3')">
      <div class="section-num">3</div>
      <div class="section-label">
        <div class="section-title">Spotting a good opportunity</div>
        <div class="section-sub">What to look for during an EPC visit</div>
      </div>
      <span class="section-arrow" id="arr-s3">&#9660;</span>
    </div>
    <div class="section-body" id="body-s3">
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#127968;</span><span class="s-card-title-white">Check the heating system</span></div>
        <div class="s-card-body">Properties with older gas boilers or electric heating are strong candidates for Air Source Heat Pumps &#8212; your highest earning measure at &#163;500 commission.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#9728;&#65039;</span><span class="s-card-title-white">Look at roof orientation</span></div>
        <div class="s-card-body">South or south-west facing roofs with minimal shading are ideal for Solar PV. This is the other &#163;500 commission measure &#8212; worth identifying at every visit.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#127978;</span><span class="s-card-title-white">Check insulation levels</span></div>
        <div class="s-card-body">Homes built before 1990 often have inadequate loft or wall insulation. Even if commission is lower, these are quick wins that help the resident and build trust in your recommendation.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#127873;</span><span class="s-card-title-white">Consider grant eligibility</span></div>
        <div class="s-card-body">Properties where residents receive benefits or are on lower incomes may qualify for ECO4 or other government schemes. The app flags potential grant eligibility automatically &#8212; always worth mentioning to the resident.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128200;</span><span class="s-card-title-white">EPC Band D, E, F, G properties</span></div>
        <div class="s-card-body">Lower rated properties have the most room for improvement and the most potential measures to recommend. These are your best opportunities for multiple measures in a single registration.</div>
      </div>
      <div class="s-card s-card-green">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128161;</span><span class="s-card-title-lime">Pro tip</span></div>
        <div class="s-card-body">Register all relevant measures even if the resident isn&#8217;t sure. Improveasy will discuss each one during the free energy advisor call. More measures registered means more potential commission for you.</div>
      </div>
    </div>
  </div>

  <!-- 4. What happens after you submit -->
  <div class="section">
    <div class="section-header" onclick="toggle('s4')">
      <div class="section-num">4</div>
      <div class="section-label">
        <div class="section-title">What happens after you submit</div>
        <div class="section-sub">The journey from registration to commission</div>
      </div>
      <span class="section-arrow" id="arr-s4">&#9660;</span>
    </div>
    <div class="section-body" id="body-s4">
      <div class="steps">
        <div class="step-row"><div class="step-num-c">1</div><div><div class="step-title">You register the property</div><div class="step-desc">Enter the client details, search the EPC register, select improvements, and send the free energy guide. The job is created in your pipeline immediately.</div></div></div>
        <div class="step-row"><div class="step-num-c">2</div><div><div class="step-title">Free energy guide is sent</div><div class="step-desc">The resident receives a personalised free energy guide by email. It includes your referrer code, details of recommended improvements, and grant eligibility information.</div></div></div>
        <div class="step-row"><div class="step-num-c">3</div><div><div class="step-title">Free energy advisor call is booked</div><div class="step-desc">You book a free call on the resident&#8217;s behalf before leaving the property. Alternatively Improveasy will contact them within 24 hours if no booking is made.</div></div></div>
        <div class="step-row"><div class="step-num-c">4</div><div><div class="step-title">Improveasy contacts the resident</div><div class="step-desc">Our energy advisors discuss the report findings, check grant eligibility, and arrange a free property survey if the resident wishes to proceed.</div></div></div>
        <div class="step-row"><div class="step-num-c">5</div><div><div class="step-title">Survey and installation</div><div class="step-desc">A qualified surveyor visits the property. Once approved, installations are carried out by our certified team.</div></div></div>
        <div class="step-row"><div class="step-num-c">6</div><div><div class="step-title">Commission released to you</div><div class="step-desc">Once installation is complete your commission is released and paid directly to your bank account. You&#8217;ll receive a push notification and inbox message confirming the amount.</div></div></div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128336;</span><span class="s-card-title-white">Track every job in real time</span></div>
        <div class="s-card-body">Every job progresses through these statuses in your Jobs Board: Lead Created &#8594; Call Booked &#8594; Install Booked &#8594; Completed &#8594; Commission Released. You can see exactly where every job stands at any time.</div>
      </div>
    </div>
  </div>

  <!-- 5. Getting resident consent -->
  <div class="section">
    <div class="section-header" onclick="toggle('s5')">
      <div class="section-num">5</div>
      <div class="section-label">
        <div class="section-title">Getting resident consent smoothly</div>
        <div class="section-sub">How to introduce Improveasy naturally</div>
      </div>
      <span class="section-arrow" id="arr-s5">&#9660;</span>
    </div>
    <div class="section-body" id="body-s5">
      <div class="s-card s-card-warn">
        <div class="s-card-icon-row"><span class="s-card-icon">&#9888;&#65039;</span><span class="s-card-title-warn">Important &#8212; consent is your responsibility</span></div>
        <div class="s-card-body">By submitting a resident&#8217;s details through the app you are confirming they have given verbal permission to be contacted by Improveasy. Always obtain this before submitting.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128172;</span><span class="s-card-title-white">Keep it simple and benefit-led</span></div>
        <div class="s-card-body">Try something like: &#8220;Based on what I&#8217;ve seen today, there are a couple of improvements that could reduce your energy bills. Would you be happy for our team to send you a free energy report and give you a call to discuss your options? There&#8217;s no obligation at all.&#8221;</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#127873;</span><span class="s-card-title-white">Mention the free elements</span></div>
        <div class="s-card-body">The energy report is free, the advisor call is free, the property survey is free, and there may be government grants available. Lead with what the resident gets for free &#8212; it removes hesitation immediately.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128176;</span><span class="s-card-title-white">Use the discount code as a hook</span></div>
        <div class="s-card-body">&#8220;If you do decide to go ahead with any improvements, I can give you 10% off the installation cost using my referrer code.&#8221; A tangible saving makes the conversation feel immediately worthwhile.</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128222;</span><span class="s-card-title-white">Reassure them about the call</span></div>
        <div class="s-card-body">Some residents are wary of sales calls. Reassure them: &#8220;It&#8217;s a free information call &#8212; they&#8217;ll go through the report with you, answer any questions, and check if you qualify for any grants. No pressure to commit to anything.&#8221;</div>
      </div>
      <div class="s-card s-card-dark">
        <div class="s-card-icon-row"><span class="s-card-icon">&#128203;</span><span class="s-card-title-white">Book the call before you leave</span></div>
        <div class="s-card-body">Conversion rates are significantly higher when the call is booked on the spot rather than left for Improveasy to follow up. Use the calendar in the app to book a specific date and time before you leave the property.</div>
      </div>
    </div>
  </div>

  <!-- 6. Quick tips -->
  <div class="section">
    <div class="section-header" onclick="toggle('s6')">
      <div class="section-num">6</div>
      <div class="section-label">
        <div class="section-title">Quick tips to maximise earnings</div>
        <div class="section-sub">Small habits that make a big difference</div>
      </div>
      <span class="section-arrow" id="arr-s6">&#9660;</span>
    </div>
    <div class="section-body" id="body-s6">
      <div class="tick-list">
        <div class="tick-row"><div class="tick-circle">&#10003;</div><div><div class="tick-title">Always select all eligible measures</div><div class="tick-desc">Don&#8217;t pre-judge which measures the resident will accept. Select everything relevant and let Improveasy&#8217;s advisor discuss the options. More measures = more commission potential.</div></div></div>
        <div class="tick-row"><div class="tick-circle">&#10003;</div><div><div class="tick-title">Add your bank details before your first visit</div><div class="tick-desc">Commission can&#8217;t be paid until your bank details are in the system. Set this up in Account Settings before you start registering properties.</div></div></div>
        <div class="tick-row"><div class="tick-circle">&#10003;</div><div><div class="tick-title">Book the call on the spot</div><div class="tick-desc">Jobs where a call is booked immediately have a significantly higher chance of converting to an installation. Always try to book before leaving the property.</div></div></div>
        <div class="tick-row"><div class="tick-circle">&#10003;</div><div><div class="tick-title">Check your Jobs Board regularly</div><div class="tick-desc">Monitor your pipeline daily. If a job shows No Response, consider following up with the resident directly &#8212; you have an existing relationship with them that Improveasy doesn&#8217;t have.</div></div></div>
        <div class="tick-row"><div class="tick-circle">&#10003;</div><div><div class="tick-title">Enable push notifications</div><div class="tick-desc">Make sure push notifications are enabled so you get instant alerts when commission is released, jobs are updated, or Improveasy sends you a message.</div></div></div>
        <div class="tick-row"><div class="tick-circle">&#10003;</div><div><div class="tick-title">Upload your business logo</div><div class="tick-desc">Your logo appears on the free energy guide sent to residents. It makes the report look professional and personal &#8212; residents are more likely to engage with a report that feels like it came from someone they met.</div></div></div>
      </div>
    </div>
  </div>

</div>

<script>
function toggle(id) {
  var body = document.getElementById('body-' + id);
  var arr = document.getElementById('arr-' + id);
  var isOpen = body.classList.contains('open');
  body.classList.toggle('open', !isOpen);
  arr.classList.toggle('open', !isOpen);
  setTimeout(sendH, 60);
  setTimeout(sendH, 350);
}

function updateCalc(val) {
  val = parseInt(val, 10);
  var amt = val * 600;
  document.getElementById('calc-amount').textContent = '£' + amt.toLocaleString();
  document.getElementById('calc-sub').textContent = 'Potential commission from ' + val + ' propert' + (val === 1 ? 'y' : 'ies') + ' — based on typical measure mix';
  sendH();
}

function sendH() {
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(String(Math.ceil(document.body.offsetHeight)));
  }
}

document.addEventListener('DOMContentLoaded', function() {
  setTimeout(sendH, 200);
});
setTimeout(sendH, 400);
</script>
</body>
</html>`;

export default BASE_HTML;
