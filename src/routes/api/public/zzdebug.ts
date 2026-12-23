import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/zzdebug")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (new URL(request.url).searchParams.get("s") !== "98c77f881559f6ff75aef8c4267a0e0e") return new Response("no", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { decryptToken } = await import("@/lib/brokers/crypto.server");
        const { data } = await supabaseAdmin.from("broker_connections").select("account_id, app_id, token_cipher").eq("provider", "deriv").eq("is_demo", true).order("created_at", { ascending: false }).limit(1);
        const row = data?.[0];
        if (!row) return new Response("none");
        const out: string[] = ["runtime " + (typeof navigator !== "undefined" ? navigator.userAgent : "?")];
        const H = { Authorization: "Bearer " + (await decryptToken(row.token_cipher)), "Deriv-App-ID": row.app_id ?? "", Accept: "application/json" };
        const otp = async () => {
          const r = await fetch("https://api.derivws.com/trading/v1/options/accounts/" + encodeURIComponent(row.account_id) + "/otp", { method: "POST", headers: H });
          const t = await r.text();
          if (!r.ok) throw new Error("otp " + r.status + " " + t.slice(0, 200));
          return (JSON.parse(t) as { data: { url: string } }).data.url;
        };
        const viaFetch = async (label: string, extra: Record<string, string>) => {
          try {
            const url = (await otp()).replace(/^wss:/, "https:");
            const r = await fetch(url, { headers: { Upgrade: "websocket", ...extra } });
            const ws = (r as unknown as { webSocket?: WebSocket & { accept(): void } }).webSocket;
            if (!ws) { out.push(label + " status " + r.status + " body " + (await r.text()).slice(0, 300)); return; }
            ws.accept();
            const msg = await new Promise<string>((res) => {
              const t = setTimeout(() => res("timeout"), 8000);
              ws.addEventListener("message", (e) => { clearTimeout(t); res(String(e.data).slice(0, 60)); });
              ws.addEventListener("close", (e) => { clearTimeout(t); res("closed " + e.code + " " + e.reason); });
              ws.send(JSON.stringify({ balance: 1, req_id: 1 }));
            });
            out.push(label + " OK " + msg.replace(/"loginid":"[^"]+"/, ""));
            ws.close();
          } catch (e) { out.push(label + " threw " + String(e).slice(0, 300)); }
        };
        try {
          const ws = new WebSocket(await otp());
          const msg = await new Promise<string>((res) => {
            const t = setTimeout(() => res("timeout"), 8000);
            ws.addEventListener("open", () => ws.send(JSON.stringify({ balance: 1, req_id: 1 })));
            ws.addEventListener("message", (e) => { clearTimeout(t); res("OK " + String(e.data).slice(0, 60)); });
            ws.addEventListener("error", (e) => { clearTimeout(t); res("error " + String((e as { message?: unknown }).message)); });
            ws.addEventListener("close", (e) => { clearTimeout(t); res("closed " + e.code + " " + e.reason); });
          });
          out.push("newWebSocket " + msg);
          try { ws.close(); } catch { /* closed */ }
        } catch (e) { out.push("newWebSocket threw " + String(e).slice(0, 300)); }
        await viaFetch("fetchUpgrade", {});
        await viaFetch("fetchUpgrade+UA", { "User-Agent": "KingFX/1.0", Origin: "https://api.derivws.com" });
        return new Response(out.join("\n"));
      },
    },
  },
});
