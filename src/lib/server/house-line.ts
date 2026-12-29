/* THE LINE TO THE HOUSE'S OWN MACHINES on Modal, with the account's own token (services/voice, services/pictures). */

/** the two steps of one call: start it, then wait for it (tests bring their own) */
export interface HouseLine {
  start(app: string, cls: string, method: string, ask: unknown): Promise<{ wait(ms: number): Promise<unknown>; stop(): Promise<unknown> }>;
}

type Client = InstanceType<(typeof import("modal"))["ModalClient"]>;
let client: Client | null = null;
type Machine = Awaited<ReturnType<Awaited<ReturnType<Client["cls"]["fromName"]>>["instance"]>>;
const known = new Map<string, Promise<Machine>>();

const modalLine: HouseLine = {
  async start(app, cls, method, ask) {
    if (!client) {
      const { ModalClient } = await import("modal");
      client = new ModalClient({ tokenId: process.env.MODAL_TOKEN_ID?.trim(), tokenSecret: process.env.MODAL_TOKEN_SECRET?.trim(), timeoutMs: 15_000, maxRetries: 1 });
    }
    /* a machine once found is remembered: one trip less on every word */
    const name = `${app}/${cls}`;
    let it = known.get(name);
    if (!it) {
      it = client.cls.fromName(app, cls).then((c) => c.instance());
      known.set(name, it);
      it.catch(() => known.delete(name));
    }
    const call = await (await it).method(method).spawn([ask]).catch((err: unknown) => {
      known.delete(name);
      throw err;
    });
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

/** THE FIRST TO ANSWER (founder, 2026-12-29): after a quiet hour a graphics card can take minutes to be free, and a visitor's words were
    lost meanwhile. The quick machine is asked first; when it has not answered within `headStart`, or fails, its standby without a card
    is asked too, and the first answer is taken. The quick one is left to finish waking, for the next phrase. */
export async function askEither(
  ask: { app: string; quick: string; near: string; method: string; words: unknown; headStart: number; patience: number },
  line: HouseLine = modalLine
): Promise<{ value: unknown; nearSeconds: number }> {
  const until = Date.now() + ask.patience;
  let began = 0;
  let nearCall: Awaited<ReturnType<HouseLine["start"]>> | null = null;
  let won = false;
  const quick = askHouse(ask.app, ask.quick, ask.method, ask.words, ask.patience, line, true);
  const standby = (async () => {
    /* begins at the end of the head start, or the moment the quick one fails */
    await Promise.race([new Promise<void>((r) => setTimeout(r, ask.headStart)), quick.then(() => undefined, () => undefined)]);
    if (won) throw new Error("not needed");
    began = Date.now();
    nearCall = await line.start(ask.app, ask.near, ask.method, ask.words);
    if (won) {
      await nearCall.stop().catch(() => undefined);
      throw new Error("not needed");
    }
    return nearCall.wait(Math.max(1, until - Date.now()));
  })();
  const seconds = () => (began ? (Date.now() - began) / 1000 : 0);
  const first = await Promise.any([quick.then((value) => { won = true; return { value, quick: true }; }), standby.then((value) => { won = true; return { value, quick: false }; })]).catch((err: AggregateError) => {
    throw err.errors?.[1] ?? err;
  });
  if (first.quick && nearCall) void (nearCall as Awaited<ReturnType<HouseLine["start"]>>).stop().catch(() => undefined);
  return { value: first.value, nearSeconds: seconds() };
}
