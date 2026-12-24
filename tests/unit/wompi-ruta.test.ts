import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/pagos/wompi/[tienda]/route";

/** La ruta que recibe los avisos: qué responde y qué le pide a la base. */
const { rpc, storeKeys, dispatch, report } = vi.hoisted(() => ({
  rpc: vi.fn(),
  storeKeys: vi.fn(),
  dispatch: vi.fn(),
  report: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (f: () => void) => f(),
}));
vi.mock("@/lib/supabase/anon", () => ({ createAnonClient: () => ({ rpc }) }));
vi.mock("@/lib/payments/account", () => ({ storeKeys }));
vi.mock("@/lib/webhooks/dispatch", () => ({ dispatchPending: dispatch }));
vi.mock("@/lib/webhooks/secret", () => ({ workerSecret: () => "secreto" }));
vi.mock("@/lib/alerts", () => ({ reportError: report }));

const STORE = "00000000-0000-4000-8000-000000000001";
const SECRET = "prod_events_abcdefgh";
const send = (o: { link?: string | null; secret?: string; store?: string } = {}) => {
  const transaction = {
    id: "tx1",
    status: "APPROVED",
    amount_in_cents: 5300000,
    currency: "COP",
    payment_link_id: o.link === undefined ? "3Z0Cfi" : o.link,
  };
  const checksum = createHash("sha256")
    .update(`tx1APPROVED53000001700000000${o.secret ?? SECRET}`)
    .digest("hex");
  const properties = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
  const body = {
    event: "transaction.updated",
    data: { transaction },
    signature: { properties, checksum },
    timestamp: 1700000000,
  };
  const store = o.store ?? STORE;
  return POST(new Request(`https://x.co/api/pagos/wompi/${store}`, { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ tienda: store }),
  });
};

describe("avisos de Wompi", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    storeKeys.mockResolvedValue({ publicKey: "pub_prod_abcdefgh", privateKey: "x", eventsSecret: SECRET });
    rpc.mockResolvedValue({ data: "aprobado", error: null });
  });
  it("pasa a la base los datos firmados y el ambiente, y envía los avisos pendientes", async () => {
    expect((await send()).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("confirm_payment", {
      p_secret: "secreto",
      p_store_id: STORE,
      p_link_id: "3Z0Cfi",
      p_transaction_id: "tx1",
      p_status: "APPROVED",
      p_amount_cents: 5300000,
      p_currency: "COP",
      p_live: true,
    });
    expect(dispatch).toHaveBeenCalledOnce();
  });
  it("una firma falsa o una tienda sin Wompi no llegan a la base", async () => {
    expect((await send({ secret: "otro" })).status).toBe(401);
    expect((await send({ store: "no-es-uuid" })).status).toBe(404);
    storeKeys.mockResolvedValue(null);
    expect((await send()).status).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("una venta de Wompi sin link nuestro se acepta sin hacer nada", async () => {
    expect((await send({ link: null })).status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("si la base falla responde 500, para que Wompi lo intente de nuevo", async () => {
    rpc.mockResolvedValue({ data: null, error: new Error("caída") });
    expect((await send()).status).toBe(500);
    expect(report).toHaveBeenCalledOnce();
  });
});
