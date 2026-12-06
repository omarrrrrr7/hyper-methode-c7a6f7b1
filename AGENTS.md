<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Brand chrome (logo, header, footer, loader) lives in src/components/brand and wraps <Outlet /> in __root.tsx — one place to change the brand.
- The app always renders in dark mode (`dark` class on <html>); brand colors are tokens in the .dark block of src/styles.css.
- Payments use Polar (sandbox until go-live) via @polar-sh/sdk in *.server.ts only; plan→product IDs and all limits live in src/lib/plans.ts — one config to edit.
- Purchases grant credits/plans only in the signed Polar webhook (src/routes/api/public/webhooks/polar.ts); polar_events + DB functions make every grant idempotent.
- Video exports run in the browser (ffmpeg.wasm single-thread, presets in src/lib/export-presets.ts); the server only counts/charges via record_export before download — no cloud processing.
- Admin checks use public.has_role on the server (user_roles table), never profile fields.
- Desktop app endpoints live under /api/public/desktop/*; contract documented in docs/desktop-api.md.
