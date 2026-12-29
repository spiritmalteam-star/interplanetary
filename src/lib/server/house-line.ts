/* THE LINE TO THE HOUSE'S OWN MACHINES on Modal, with the account's own token (services/voice, services/pictures). */

/** the two steps of one call: start it, then wait for it (tests bring their own) */
export interface HouseLine {
  start(app: string, cls: string, method: string, ask: unknown): Promise<{ wait(ms: number): Promise<unknown>; stop(): Promise<unknown> }>;
}

type Client = InstanceType<(typeof import("modal"))["ModalClient"]>;
let client: Client | null = null;

const modalLine: HouseLine = {
  async start(app, cls, method, ask) {
    if (!client) {
      const { ModalClient } = await import("modal");
      client = new ModalClient({ tokenId: process.env.MODAL_TOKEN_ID?.trim(), tokenSecret: process.env.MODAL_TOKEN_SECRET?.trim(), timeoutMs: 15_000, maxRetries: 1 });
    }
    const it = await (await client.cls.fromName(app, cls)).instance();
    const call = await it.method(method).spawn([ask]);
    return { wait: (timeoutMs) => call.get({ timeoutMs }), stop: () => call.cancel() };
  },
};

/** on only when its switch is "on" and both Modal keys are placed */
export const houseOn = (name: "MODAL_VOICE" | "MODAL_PICTURES"): boolean =>
  process.env[name]?.trim().toLowerCase() === "on" && !!process.env.MODAL_TOKEN_ID?.trim() && !!process.env.MODAL_TOKEN_SECRET?.trim();

/** ask and wait. When nobody waits any more the call is stopped, unless `letFinish`: stopping the only call of a machine that is
    still waking stops the waking too, and then the next visitor waits just as long (seen live on 29 Dec 2026). */
export async function askHouse(app: string, cls: string, method: string, ask: unknown, patience: number, line: HouseLine = modalLine, letFinish = false): Promise<unknown> {
  const until = Date.now() + patience;
  let bell: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => (bell = setTimeout(() => no(new Error("Modal did not answer")), Math.min(20_000, patience))));
  const call = await Promise.race([line.start(app, cls, method, ask), late]).finally(() => clearTimeout(bell));
  try {
    return await call.wait(Math.max(1, until - Date.now()));
  } catch (err) {
    if (!letFinish) await call.stop().catch(() => undefined);
    throw err;
  }
}
