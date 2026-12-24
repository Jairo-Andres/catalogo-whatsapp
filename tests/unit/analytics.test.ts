import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("las visitas se envían al esquema de la app, no al que la API usa por defecto", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_demo");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_SCHEMA", "mitiendaw");
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const { track } = await import("@/lib/analytics");
  await track("00000000-0000-4000-8000-000000000001", "visita_tienda");
  const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("https://demo.supabase.co/rest/v1/rpc/track_event");
  expect(init.headers).toMatchObject({ "Content-Profile": "mitiendaw" });
});
