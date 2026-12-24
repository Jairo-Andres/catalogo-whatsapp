import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAccount } from "@/lib/actions/account";
import { reportStore } from "@/lib/actions/report";
import { REPORT_REASONS } from "@/lib/reports";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  anonRpc: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  list: vi.fn(),
  remove: vi.fn(),
  session: vi.fn(),
  notify: vi.fn(),
  report: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: (f: () => void) => f() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
vi.mock("@/lib/supabase/anon", () => ({ createAnonClient: () => ({ rpc: m.anonRpc }) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: m.rpc,
    auth: { signInWithPassword: m.signIn, signOut: m.signOut },
    storage: { from: () => ({ list: m.list, remove: m.remove }) },
  }),
  getSession: m.session,
}));
vi.mock("@/lib/alerts", () => ({ notifyAdmin: m.notify, reportError: m.report }));

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const STORE = "00000000-0000-4000-8000-0000000000a6";
const ok = { password: "clave", confirm: "eliminar" };

beforeEach(() => {
  vi.resetAllMocks();
  m.session.mockResolvedValue({ email: "a@example.test", role: "vendedor", store: { id: STORE } });
  m.signIn.mockResolvedValue({ error: null });
  m.rpc.mockResolvedValue({ error: null });
  m.anonRpc.mockResolvedValue({ error: null });
  m.list.mockResolvedValue({ data: [], error: null });
  m.remove.mockResolvedValue({ error: null });
});

describe("eliminar la cuenta", () => {
  it("sin la palabra o sin la clave correcta no borra nada", async () => {
    expect((await deleteAccount({}, form({ ...ok, confirm: "sí" }))).fields?.confirm).toBeTruthy();
    m.signIn.mockResolvedValue({ error: new Error("Invalid login credentials") });
    expect((await deleteAccount({}, form(ok))).fields?.password).toBeTruthy();
    expect(m.list).not.toHaveBeenCalled();
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("borra las fotos de las dos carpetas y después la cuenta", async () => {
    m.list
      .mockResolvedValueOnce({ data: [{ name: "1.webp" }], error: null })
      .mockResolvedValueOnce({ data: [{ name: "2.webp" }], error: null })
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({ data: [{ name: "logo.webp" }], error: null });
    await expect(deleteAccount({}, form(ok))).rejects.toThrow("redirect /login?cuenta=eliminada");
    expect(m.remove.mock.calls.flat(2)).toEqual([
      `${STORE}/productos/1.webp`,
      `${STORE}/productos/2.webp`,
      `${STORE}/marca/logo.webp`,
    ]);
    expect(m.rpc).toHaveBeenCalledExactlyOnceWith("delete_my_account");
    expect(m.remove.mock.invocationCallOrder.at(-1)).toBeLessThan(m.rpc.mock.invocationCallOrder[0]);
  });

  it("si las fotos no se pueden borrar, conserva la cuenta y avisa", async () => {
    m.list.mockResolvedValue({ data: [{ name: "1.webp" }], error: null });
    expect((await deleteAccount({}, form(ok))).error).toMatch(/No pudimos/);
    expect(m.rpc).not.toHaveBeenCalled();
    expect(m.report).toHaveBeenCalledOnce();
  });

  it("una cuenta de administración no llega a la base", async () => {
    m.session.mockResolvedValue({ email: "a@example.test", role: "admin", store: null });
    expect((await deleteAccount({}, form(ok))).error).toMatch(/administración/);
    expect(m.signIn).not.toHaveBeenCalled();
  });
});

describe("reportar una tienda", () => {
  const good = { store_id: STORE, reason: "Engaño o estafa", details: "" };

  it("envía el reporte sin sesión y avisa sin copiar lo que escribió la persona", async () => {
    const res = await reportStore({}, form({ ...good, details: "Me llamo Ana" }));
    expect(res.success).toBeTruthy();
    expect(m.anonRpc).toHaveBeenCalledWith("report_store", {
      p_store_id: STORE,
      p_product_id: null,
      p_reason: "Engaño o estafa",
      p_details: "Me llamo Ana",
    });
    expect(JSON.stringify(m.notify.mock.calls)).not.toContain("Ana");
  });

  it("pide motivo, y explicación si es “Otro motivo”", async () => {
    expect((await reportStore({}, form({ ...good, reason: "" }))).fields?.reason).toBe("Elige un motivo");
    const other = await reportStore({}, form({ ...good, reason: "Otro motivo" }));
    expect(other.fields?.details).toBe("Cuéntanos qué pasó");
    expect(m.anonRpc).not.toHaveBeenCalled();
  });

  it("al llegar al tope lo dice y conserva lo escrito", async () => {
    m.anonRpc.mockResolvedValue({ error: { code: "54000" } });
    const res = await reportStore({}, form({ ...good, details: "Detalle" }));
    expect(res.error).toMatch(/mañana/);
    expect(res.values?.details).toBe("Detalle");
    expect(m.report).not.toHaveBeenCalled();
  });

  it("los motivos del formulario son los que acepta la base", () => {
    const dir = "supabase/migrations/";
    const file = readdirSync(dir).find((f) => f.endsWith("reports_and_account.sql"));
    const list = readFileSync(dir + file, "utf8").match(/p_reason not in \(([^)]+)\)/)![1];
    expect([...list.matchAll(/'([^']+)'/g)].map((x) => x[1])).toEqual([...REPORT_REASONS]);
  });
});
