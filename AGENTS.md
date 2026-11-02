<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- The financial engine is an external FastAPI service (ENGINE_BASE_URL + ENGINE_API_KEY secrets, called only from server functions in src/lib/engine.functions.ts); the app never computes valuation figures — it validates and displays engine output.
- Engine responses are validated with zod (src/lib/solar-schema.ts); non-conforming responses are stored as engine errors, never rendered as results.
- Every valuation run stores its input snapshot and assumptions_version so stale results are detectable.
