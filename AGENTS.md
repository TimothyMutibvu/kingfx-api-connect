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
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The phone app lives in `expo/` (Expo Router, NativeWind); the root TanStack Start app is only its backend. Why: phone builds reach data only through one audited surface.
- Phone code reads and writes data only through generated operations in `expo/lib/api.gen.ts`, declared under `src/routes/api/public/` with `apiHandlers`. Why: installed builds depend on that contract.
- Broker calls (Deriv, MetaApi) that use a user's token run only on the server in `src/lib/brokers/*.server.ts`; tokens are stored encrypted with `BROKER_TOKEN_KEY` and never returned to the phone. Why: a token can move real money.
- Public market prices come straight from Deriv's public WebSocket in `expo/lib/market.ts`. Why: they need no credentials and must stream live.
- Trading limits live in `src/lib/trading-rules.ts` and are enforced in the order route, never only on the phone. Why: a modified app must not skip risk limits.
- Strategy logic stays pure in `expo/lib/strategy.ts` with `bun test`; rules in `src/lib/trading-rules.ts` are tested with vitest in `src/test/`. Why: both decide real orders.
- Owner (admin) rights come only from `public.user_roles` via `has_role`, granted by migration. Why: nobody may promote themselves.
- Who may enter the app is decided by `src/lib/license.ts` (pure, vitest) and applied by `readLicense`; the phone only shows the result through `components/kingfx/AppGate.tsx`. Why: key, device and block rules must not be skippable on the phone.
- A broker session failure answers 424 with `[Code] message`; a refused order answers 400. Only a 424 lets the phone open a Demo Simulation trade (`expo/lib/sim.ts`, kept on the device). Why: a simulated trade must never hide a real refusal.
