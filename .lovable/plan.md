# CFO AI — Solar & BESS: Phase 1 MVP (web app + connection to external engine)

## Scope
Build the Lovable web interface for Phase 1. All financial numbers come from the external Python FastAPI service (`keniasilverio/cfo-ai-solar-bess`, `POST /api/solar/valuation`, `X-API-Key`). No financial math is reimplemented in the app. Every later-phase area appears in the navigation, clearly labeled "Planned".

## What the user gets
- **Sign in / sign up** (email + password), each user sees only their own projects.
- **Projects**: create, list, edit, delete German solar PV projects (fictional sample project pre-filled as a template, not as results).
- **Solar assumptions form** (editable tables, grouped): location, capacity (kWp/MWp), COD, specific yield / annual production, degradation, CAPEX, OPEX lines (O&M, insurance, land lease, other), revenue (EEG FiT / PPA / merchant price, negative-price handling flag + regime version selector), inflation & escalation, tax & depreciation, lifetime, discount rate.
- **Run valuation** button → calls the engine through the app's server; shows a validation status badge (Not run / Running / Valid / Engine error / Stale since inputs changed).
- **Solar valuation dashboard**: KPI cards (Project IRR, NPV, LCOE, payback, total CAPEX), annual cash flow chart (revenue, OPEX, CFADS/free cash flow), production/degradation chart, annual projection table.
- **Run history**: every valuation is saved with its exact inputs, engine version and timestamp (model versioning + audit log), and can be reopened.
- **Excel export**: download the workbook with formulas. Preferred: engine returns the .xlsx; if the engine has no export endpoint yet, this button is labeled "Requires engine export endpoint" rather than faking it.
- **AI CFO Chat** (Phase 1 basic): chat with project context that can explain the latest saved results and assumptions; it never invents numbers — it can trigger a valuation run as a tool and quotes only engine output.
- **Placeholders labeled Planned**: Valuation (reverse price), Scenario Analysis, Model Auditor, Knowledge Base, Portfolio Dashboard, BESS, financing.
- **Language toggle** English / Portuguese; **light / dark mode**.

## Design
Institutional finance look: navy primary, white surfaces, restrained green accent for positive/valid states, serif-free tight typography (e.g. IBM Plex Sans + IBM Plex Mono for figures), left sidebar navigation, dense tables, tabular numbers.

## What I need from you (during build)
1. The deployed URL of the FastAPI service.
2. The API key (entered securely, stored server-side only).
3. Confirmation of the request/response JSON shape of `/api/solar/valuation` (or I read it from the repo's README/OpenAPI if public) and whether an Excel export endpoint exists.

## Technical details
- Lovable Cloud: auth, tables `projects`, `solar_assumptions` (jsonb, versioned), `valuation_runs` (inputs snapshot, outputs, engine version, status, created_by), `audit_log`, `chat_messages`; RLS scoped to owner; GRANTs per table.
- Server functions (authenticated) proxy to the engine with `ENGINE_BASE_URL` + `ENGINE_API_KEY` secrets; key never reaches the browser. Response validated with zod; non-conforming responses shown as engine errors, never rendered as results.
- AI chat via Lovable AI Gateway with tool calling (`get_latest_results`, `run_valuation`); system prompt forbids generating figures.
- Routes: `/auth`, `/_authenticated/{chat, projects, projects/$id, projects/$id/runs/$runId, models, valuation, scenarios, auditor, knowledge, portfolio}`.
- Charts with recharts; i18n with a small dictionary module.
- Tests (vitest): input validation rules, response schema parsing, stale-result detection, unit conversions (kWp/MWp).
- `AGENTS.md`: record "financial engine is external; app never computes valuation figures".
