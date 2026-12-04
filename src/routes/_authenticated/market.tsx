import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { annual, quarterly, exposure } from "@/lib/market-data";

export const Route = createFileRoute("/_authenticated/market")({
  head: () => ({meta:[{title:"German Power Market — CFO AI"},{name:"description",content:"Published German electricity market indicators, EEG rules and revenue exposure."}]}),
  component: MarketPage,
});

const number = (n: number, digits = 2) => new Intl.NumberFormat("en-GB",{maximumFractionDigits:digits}).format(n);
const euro = (n: number) => new Intl.NumberFormat("en-GB",{style:"currency",currency:"EUR",maximumFractionDigits:0}).format(n);
const annualSource = "https://www.bundesnetzagentur.de/1043444";
const annual2025 = "https://www.smard.de/page/en/topic-article/217400/219038";
const tso = "https://www.netztransparenz.de/en/Renewable-energies-and-levies/EEG/Transparency-requirements/Market-premium/Negative-spot-market-price-overview-tables";
const law = "https://www.gesetze-im-internet.de/eeg_2014/";
function Source({href, children}:{href:string;children:string}) {
  return <a className="text-sm text-primary underline underline-offset-2" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
function MarketPage() {
  const [production,setProduction] = useState("10000");
  const [share,setShare] = useState("10");
  const [support,setSupport] = useState("80");
  const [replacement,setReplacement] = useState("0");
  const inputs = [production,share,support,replacement];
  const risk = inputs.some(v => v.trim() === "") ? null : exposure(Number(production),Number(share),Number(support),Number(replacement));
  const previous = quarterly.reduce((n,q)=>n+q.previous,0)/4;
  const current = quarterly.reduce((n,q)=>n+q.current,0)/4;
  const change = (current/previous-1)*100;
  return <div className="space-y-6 p-8">
    <header>
      <p className="text-xs font-semibold uppercase tracking-wide text-primary">Germany / Luxembourg · Day-ahead</p>
      <h1 className="mt-1 text-2xl font-semibold">German Power Market</h1>
      <p className="mt-2 text-sm text-muted-foreground">Published historical indicators and regulatory references for project-finance due diligence. Data snapshot reviewed 4 December 2026; latest included quarter Q3 2026. Not a live feed.</p>
    </header>
    <div className="grid gap-3 md:grid-cols-3">
      {[{label:"Negative hours · 2025",value:number(573)+" h",note:"Full-year headline indicator"},
        {label:"Negative duration · Jan–Sep 2026",value:number(current)+" h eq.",note:"Versus "+number(previous)+" h eq. in 2025 ("+number(change,1)+"%)"},
        {label:"Average day-ahead price · 2025",value:"€89.32/MWh",note:"Annual wholesale average, not solar capture price"}].map(k=><div key={k.label} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{k.label}</p><p className="mt-2 text-2xl font-semibold">{k.value}</p><p className="mt-1 text-xs text-muted-foreground">{k.note}</p></div>)}
    </div>
    <section className="rounded-lg border bg-card p-5">
      <h2 className="font-semibold">Annual market trends</h2>
      <div className="mt-4 space-y-3">{annual.map(y=><div key={y.year} className="grid grid-cols-[48px_1fr_90px] items-center gap-3 text-sm"><span>{y.year}</span><div className="h-5 rounded bg-muted" role="img" aria-label={y.hours+" negative hours"}><div className="h-5 rounded bg-primary" style={{width:(y.hours/600*100)+"%"}} /></div><span className="text-right font-medium">{number(y.hours)} h</span></div>)}</div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted text-left"><tr><th className="p-2">Year</th><th className="p-2 text-right">Negative hours</th><th className="p-2 text-right">Share of year</th><th className="p-2 text-right">Average €/MWh</th></tr></thead><tbody>{annual.map(y=><tr key={y.year} className="border-t"><td className="p-2">{y.year}</td><td className="p-2 text-right">{y.hours}</td><td className="p-2 text-right">{number(y.hours/y.total*100)}%</td><td className="p-2 text-right">{number(y.price)}</td></tr>)}</tbody></table></div>
      <p className="mt-3 text-xs text-muted-foreground">Annual headline counts as published. The quarter-hour series below measures equivalent duration and should not be combined with the headline annual counts.</p>
      <div className="mt-2 flex flex-wrap gap-3"><Source href={annualSource}>Bundesnetzagentur | 2024 & 2023</Source><Source href={annual2025}>Bundesnetzagentur | SMARD.de · 2025</Source></div>
    </section>
    <section className="rounded-lg border bg-card p-5">
      <h2 className="font-semibold">2026 versus 2025 — quarterly exposure</h2>
      <p className="mt-1 text-xs text-muted-foreground">Negative 15-minute periods divided by four; this is duration, not a count of hours with a negative hourly average.</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted text-left"><tr><th className="p-2">Quarter</th><th className="p-2 text-right">2025 h eq.</th><th className="p-2 text-right">2026 h eq.</th><th className="p-2 text-right">2026 time share</th><th className="p-2">Source</th></tr></thead><tbody>{quarterly.map(q=><tr key={q.period} className="border-t"><td className="p-2">{q.period}</td><td className="p-2 text-right">{number(q.previous/4)}</td><td className="p-2 text-right">{number(q.current/4)}</td><td className="p-2 text-right">{number(q.current/q.total*100)}%</td><td className="p-2"><Source href={q.source}>SMARD.de</Source></td></tr>)}<tr className="border-t font-semibold"><td className="p-2">Jan–Sep</td><td className="p-2 text-right">{number(previous)}</td><td className="p-2 text-right">{number(current)}</td><td className="p-2 text-right">{number(current/(quarterly.reduce((n,q)=>n+q.total,0)/4)*100)}%</td><td /></tr></tbody></table></div>
    </section>
    <section className="rounded-lg border bg-card p-5">
      <h2 className="font-semibold">EEG & electricity market rules</h2>
      <p className="mt-1 text-xs text-muted-foreground">Legal reference, not a project-specific eligibility decision. Checked 4 December 2026.</p>
      <div className="mt-4 space-y-4 text-sm">
        <div><h3 className="font-medium">§ 51 EEG — negative spot prices</h3><p className="mt-1 text-muted-foreground">Under the current rule, the applicable EEG support value falls to zero in negative spot-price periods. Exceptions include certain installations below 100 kW without smart metering and certain installations below 2 kW. Verify capacity aggregation, commissioning date and award date.</p><Source href={law+"__51.html"}>Current § 51</Source></div>
        <div><h3 className="font-medium">§ 100 — transitional provisions</h3><p className="mt-1 text-muted-foreground">Earlier regimes may apply to older assets and tender awards. In particular, § 100(46) retains the pre-25 February 2025 version for specified assets or tender dates. Under § 100(45), from 1 October 2025 the arithmetic mean of four quarter-hour spot prices determines negativity for hourly legacy rules.</p><Source href={law+"__100.html"}>Current § 100</Source></div>
        <div><h3 className="font-medium">Legacy consecutive-hour rules</h3><div className="mt-2 overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted text-left"><tr><th className="p-2">Applicable legal regime</th><th className="p-2">Trigger</th></tr></thead><tbody><tr className="border-t"><td className="p-2">EEG 2017 (where applicable)</td><td className="p-2">6 consecutive negative hours</td></tr><tr className="border-t"><td className="p-2">EEG 2021 (where applicable)</td><td className="p-2">4 consecutive negative hours</td></tr><tr className="border-t"><td className="p-2">EEG 2023 before 25 February 2025, retained under transitional rules</td><td className="p-2">2023: 4 h; 2024–25: 3 h; 2026: 2 h; from 2027: 1 h</td></tr><tr className="border-t"><td className="p-2">Current § 51 (where applicable)</td><td className="p-2">Each negative settlement interval (15 min since October 2025)</td></tr></tbody></table></div><p className="mt-2 text-muted-foreground">For consecutive-hour rules, the whole qualifying negative-price sequence is affected, not only the hours after the threshold. Capacity, metering, award date, commissioning date and transitional exceptions matter.</p><Source href="https://www.clearingstelle-eeg-kwkg.de/haeufige-rechtsfrage/264">Clearingstelle EEG | KWKG — applicability guidance</Source></div>
        <div><h3 className="font-medium">§ 51a — extension of support period</h3><p className="mt-1 text-muted-foreground">Eligible support periods are extended based on the qualifying negative-price periods. The current solar provision uses a 0.5 factor and a monthly full-load quarter-hour schedule. This is not immediate cash compensation; transitional rules apply.</p><Source href={law+"__51a.html"}>Current § 51a</Source></div>
        <div><h3 className="font-medium">Day-ahead, intraday and PPA risk</h3><p className="mt-1 text-muted-foreground">Day-ahead trading uses 15-minute delivery products from October 2025. Intraday trades adjust positions closer to delivery; imbalance settlement is distinct. A fixed-price PPA does not necessarily remove negative-price exposure: check contractual suspension, floor and curtailment clauses.</p><Source href="https://www.netztransparenz.de/en/Renewable-energies-and-levies/EEG/Transparency-requirements/Market-premium/Negative-spot-market-price-overview-tables">TSO market premium reference</Source></div>
      </div>
      <h3 className="mt-5 text-sm font-semibold">TSO published remuneration suspension statistics — § 51a(4)</h3>
      <div className="mt-2 overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted text-left"><tr><th className="p-2">Year</th><th className="p-2">Former § 51 version at 24 Feb 2025 (h)</th><th className="p-2">Former § 51 version at 31 Dec 2022 (h)</th></tr></thead><tbody>{[[2023,260,260],[2024,425,389],[2025,557,518]].map(([y,b,c])=><tr key={y} className="border-t"><td className="p-2">{y}</td><td className="p-2">{b}</td><td className="p-2">{c}</td></tr>)}</tbody></table></div>
      <p className="mt-2 text-xs text-muted-foreground">For 2025, the TSO also reports 199 quarter-hours under § 51a(4) no. 1a. This separately reported statutory figure is not the full-year wholesale negative-duration count. Use the applicable official table and asset regime, not the general price count, for settlement.</p><div className="mt-2"><Source href={tso}>Netztransparenz · official TSO tables</Source></div>
    </section>
    <section className="rounded-lg border bg-card p-5">
      <h2 className="font-semibold">Revenue sensitivity — negative price exposure</h2>
      <p className="mt-1 text-sm text-muted-foreground">Illustrative scenario, not a settlement calculation. Use the share of actual or forecast generation in affected intervals, not the share of calendar hours. Replacement revenue is the net realised price in affected intervals; it can be negative. No automatic change to saved projects.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {[{label:"Annual generation (MWh)",value:production,set:setProduction,min:0},{label:"Generation exposed (%)",value:share,set:setShare,min:0,max:100},{label:"Baseline realised price (€/MWh)",value:support,set:setSupport,min:0},{label:"Affected realised price (€/MWh)",value:replacement,set:setReplacement}].map(f=><label key={f.label} className="text-xs font-medium">{f.label}<input className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm" type="number" step="any" min={f.min} max={f.max} value={f.value} onChange={e=>f.set(e.target.value)}/></label>)}
      </div>
      {risk ? <div className="mt-4 grid gap-3 md:grid-cols-3">{[{label:"Affected generation",value:number(risk.exposedMwh)+" MWh"},{label:"Revenue reduction (negative = gain)",value:euro(risk.delta)},{label:"Scenario revenue",value:euro(risk.remaining)}].map(k=><div key={k.label} className="rounded border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">{k.label}</p><p className="mt-1 text-lg font-semibold">{k.value}</p></div>)}</div> : <p className="mt-3 text-sm text-destructive">Enter valid numeric assumptions and a production share between 0 and 100%.</p>}
      <p className="mt-3 text-xs text-muted-foreground">Does not model EEG eligibility, § 51a extension, profile-weighted capture prices, balancing costs, DSCR or PPA clauses. Evaluate these separately using asset-specific contracts and generation data.</p>
    </section>
    <footer className="text-xs text-muted-foreground">Data attribution: Bundesnetzagentur | SMARD.de (CC BY 4.0); Netztransparenz; Gesetze im Internet. <Source href="https://www.smard.de/en/datennutzung">SMARD data-use terms</Source></footer>
  </div>;
}
