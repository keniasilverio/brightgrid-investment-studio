# Brightgrid Investment Studio

Build CFO AI — Solar & Battery Energy Storage

1. Product vision
Build a professional AI-powered financial modeling and investment analysis platform called CFO AI — Solar & BESS.

The platform should act as an intelligent Head of Finance and Project Finance Analyst specialized in renewable energy investments, initially focusing on solar photovoltaic (PV) projects and Battery Energy Storage Systems (BESS) in Germany.

This is not a generic financial dashboard or chatbot. It must be a practical financial modeling workspace capable of creating, reading, analyzing, auditing, correcting, and exporting complex financial models.

The target users are renewable energy developers, investment funds, infrastructure investors, financial advisors, and project finance professionals.

The application must combine:
A conversational AI financial analyst.
A deterministic Python financial calculation engine.
An Excel modeling and auditing system.
A persistent knowledge and learning system.
A professional financial dashboard.

2. Main product experience
Create a modern, professional web application with a clean institutional finance design.
Use a layout similar to a combination of ChatGPT, Excel, and a professional investment analysis platform.
The main navigation should include:
AI CFO Chat — Talk to the AI and request financial analyses.
Projects — Create and manage renewable energy projects.
Financial Models — Build, import, edit, and export Excel models.
Valuation — Analyze project and equity valuations.
Scenario Analysis — Compare investment scenarios.
Model Auditor — Identify errors and propose corrections.
Knowledge Base — Manage methodologies, documents, and approved lessons.
Portfolio Dashboard — Consolidate project-level results.
Support English as the primary interface language, with Portuguese as an additional option.

3. Solar PV financial modeling
Allow users to create a solar project by entering:
Country and project location.
Installed capacity (kWp/MWp).
Commercial operation date (COD).
Expected annual electricity production.
Specific yield.
Annual degradation.
CAPEX and OPEX.
Insurance, maintenance, land lease, and other operating costs.
Feed-in tariff (FiT), PPA, and merchant electricity prices.
Inflation and escalation assumptions.
Taxes and depreciation.
Project lifetime.
For Germany, support the relevant EEG remuneration framework, including rules concerning negative electricity prices, applicable exemptions, and regulatory changes based on project characteristics and commissioning dates.
Regulatory rules must be versioned, source-backed, and configurable rather than hardcoded as universal assumptions.
Generate annual and, where relevant, monthly financial projections.

4. Battery Energy Storage modeling
Develop a dedicated BESS financial modeling engine supporting:
Standalone BESS.
PV+BESS co-location.
Behind-the-meter storage.
Grid-connected storage.
Different charging and dispatch strategies.
Battery power (MW) and energy capacity (MWh).
Battery duration.
Round-trip efficiency.
Cycling assumptions.
Capacity degradation.
Augmentation and replacement CAPEX.
Battery lifetime.
EMS, maintenance, insurance, and other OPEX.
Revenue streams from arbitrage, ancillary services, capacity mechanisms where applicable, and other eligible markets.
Grid constraints and charging restrictions.
Allow users to distinguish between PV-only, PV+BESS, and BESS standalone cash flows.
Support configurable operating strategies and avoid double-counting energy or revenue.
Advanced dispatch optimization should be designed as a separate future module.

5. Project Finance engine
Implement a professional project finance model including:
Sources and uses of funds.
Senior debt and subordinated debt.
Fixed and floating interest rates.
Drawdown schedules.
Construction-period interest.
Debt repayment schedules.
Sculpted amortization.
Debt service reserve accounts.
DSCR and LLCR.
Cash available for debt service (CFADS).
Cash waterfall.
Equity contributions and distributions.
Refinancing assumptions.
Debt sizing based on financial constraints.
Calculate:
Project IRR.
Equity IRR.
NPV.
Enterprise Value.
Equity Value.
LCOE and relevant storage metrics.
Payback period.
Minimum and average DSCR.
Loan-to-value and loan-to-cost ratios.
Financial calculations must be performed by a deterministic engine rather than relying on language model-generated numbers.

6. Investment valuation
Allow users to evaluate renewable energy acquisitions and disposals.
Include a reverse valuation feature:
Given an investor's target IRR, calculate the maximum acquisition price the investor can pay.
For example:
"Calculate the maximum acquisition price for this German PV+BESS project if the investor requires a 10% Equity IRR."
The platform must calculate the price using the underlying cash flows, financing assumptions, and investment structure.
Support valuations on both a debt-free and debt-assumed basis, with explicit treatment of net debt and transaction adjustments.
Provide sensitivity tables for:
Electricity prices.
Negative-price curtailment.
CAPEX and OPEX.
Battery revenues.
Interest rates.
Production degradation.
Discount rates.
Acquisition prices.

7. Excel creation, editing, and correction
This is one of the most important features.
Users must be able to upload an existing .xlsx financial model.
The AI should inspect:
Worksheets.
Formulas.
Cross-sheet dependencies.
Assumptions.
Named ranges.
Financial schedules.
Broken references.
Potential hardcoded values.
Inconsistent calculations.
Circular references.
Missing financial logic.
The AI must be able to propose and implement corrections.
Examples:
"Correct the negative-price assumptions for the applicable EEG regime."
"Split this solar project into two phases while preserving the formulas."
"Update the debt schedule and recalculate Equity IRR."
"Consolidate redundant worksheets without breaking financial dependencies."
Before changing any file:
Create a backup.
Identify the affected formulas and dependencies.
Generate a proposed change plan.
Require user approval for material corrections.
Apply changes to a working copy.
Run automated consistency checks.
Compare results before and after.
Produce a downloadable Excel file and a detailed change log.
Preserve original formatting wherever possible.
Do not silently overwrite assumptions or replace formulas with hardcoded values.
The system must clearly identify unsupported Excel features and cases where formula recalculation or validation requires a compatible spreadsheet calculation engine.

8. AI knowledge and continuous improvement
The AI should improve through a persistent, user-controlled knowledge base.
Allow users to upload:
Financial modeling methodology documents.
Regulatory reference documents.
Excel templates.
Financial model examples.
Approved calculation rules.
Lessons learned from previous model corrections.
Use retrieval-augmented generation (RAG) to consult this information.
When a user corrects the AI, allow the user to approve saving that correction as a reusable lesson.
Each saved lesson should include:
Original problem.
Corrected methodology.
Relevant project context.
Applicable jurisdiction.
Effective dates.
Supporting sources.
User approval status.
Distinguish project-specific assumptions from generally applicable financial rules.
Do not automatically treat every user correction as a universal rule.

9. Corporate Finance and portfolio analysis
Include a future-ready architecture for:
Income statements.
Balance sheets.
Cash flow statements.
Corporate forecasts.
Consolidation of project SPVs.
Portfolio-level valuations.
Debt and liquidity monitoring.
Budget versus actual analysis.
Scenario planning.
Allow users to consolidate multiple renewable energy projects and analyze their combined financial performance.

10. Technical architecture
Use:
Frontend: React, TypeScript, Tailwind CSS.
Backend: Python with FastAPI.
Financial engine: Python, NumPy, pandas, NumPy Financial.
Excel processing: openpyxl and appropriate spreadsheet calculation or validation tools.
Database: PostgreSQL.
Authentication and storage: Supabase where appropriate.
AI: A configurable language model API with tool calling.
Knowledge base: Document retrieval with embeddings and access controls.
Version control: GitHub.
Separate AI reasoning from financial calculation logic.
The frontend must communicate with real backend services. Do not present mocked financial results as actual calculations.
Keep API keys and confidential financial information secure. Never expose API keys in frontend code.
Implement user authentication, project-level access controls, model versioning, and audit logs.

11. Design requirements
Create an elegant financial technology interface.
Visual direction:
Professional investment banking and infrastructure finance aesthetic.
Clean typography.
Light and dark modes.
Navy, white, and restrained green accents.
Interactive charts.
Clear financial KPIs.
Editable assumptions tables.
Excel upload and download controls.
Chat interface with project context.
Side-by-side financial model and AI analysis.
Visible model validation status.
The interface should be suitable for professional finance teams, not look like a generic consumer chatbot.

12. MVP scope and implementation priority
Start with a realistic MVP focused on Germany.
Phase 1 — Functional foundation
User authentication.
Project creation.
Solar PV assumptions.
Deterministic solar cash flow model.
Project NPV and IRR.
Excel export with formulas.
Basic project dashboard.
Automated financial calculation tests.
Phase 2 — BESS and financing
BESS assumptions and cash flows.
PV+BESS scenario comparison.
Debt schedules.
DSCR and Equity IRR.
Acquisition price optimization.
Phase 3 — Intelligent Excel agent
Excel upload.
Workbook structure analysis.
Formula and dependency checks.
Proposed corrections.
User-approved modifications.
Before-and-after valuation comparisons.
Phase 4 — Knowledge and learning
Persistent knowledge base.
Retrieval of financial methodologies.
User-approved lessons.
Document-based regulatory reasoning.
AI-assisted model development.

13. Critical instructions
Do not build only a visual prototype.
Start by implementing a functional application with real calculations and a clean architecture.
Clearly label incomplete features as planned or under development.
Use fictional example projects and assumptions.
Never include proprietary corporate financial data.
Prioritize correctness, auditability, transparency, and financial modeling quality over unnecessary UI complexity.
Create a GitHub-ready codebase with clear documentation, environment configuration, and automated tests.
The ultimate objective is to create an AI financial analyst that can independently perform substantial financial modeling work while keeping financial decisions, material corrections, and final approvals under human control.
Begin by implementing the Phase 1 MVP, with a working solar valuation dashboard, project inputs, financial calculations, and Excel export.

Architecture decision: the Python financial engine lives outside Lovable in the GitHub repository keniasilverio/cfo-ai-solar-bess, exposed as a FastAPI service (POST /api/solar/valuation, protected by X-API-Key). Build the web interface and the connection to that service in Lovable; do not reimplement the financial engine inside Lovable.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://brightgrid-investment-studio.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4b6f7fda-b9db-4806-b567-8d483078d5f0).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
