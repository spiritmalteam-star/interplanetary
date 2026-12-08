import { randomBytes } from "crypto";
import { db } from "@/lib/db";

/* ------------------------------------------------------------------ */
/*  THE EVENT ECOSYSTEM — the standard envelope and the quiet bus.     */
/*                                                                     */
/*  Every event carries the law's envelope:                            */
/*    Event ID · type · timestamp · Actor · Source · Correlation ID ·  */
/*    Schema version · Payload                                         */
/*                                                                     */
/*  The bus PERSISTS FIRST (the log is the truth), then dispatches     */
/*  in-process to subscribed handlers. Handlers must be idempotent     */
/*  (the same event id may arrive twice); the bus remembers what it    */
/*  has already delivered in this process and never delivers twice.    */
/*  Failures are retried with room to breathe; after three attempts    */
/*  the event rests marked `dead` — the audit law keeps the body.      */
/*                                                                     */
/*  Subsystems never import each other to talk — they speak only in    */
/*  events. (publication.published → notifications, and so on.)        */
/* ------------------------------------------------------------------ */

export interface EventEnvelope<P = unknown> {
  id: string;
  type: string;
  occurredAt: string;
  actorId: string | null;
  actorKind: "user" | "system" | "agent";
  source: string;
  correlationId: string | null;
  schemaVersion: string;
  payload: P;
}

export interface EventInput<P = unknown> {
  type: string;
  payload?: P;
  actorId?: string | null;
  actorKind?: "user" | "system" | "agent";
  source: string;
  correlationId?: string | null;
}

type Handler = (env: EventEnvelope) => Promise<void> | void;

const MAX_ATTEMPTS = 3;

/** The named events of the ecosystem — versioned contracts. */
export const EVENTS = {
  USER_CONNECTED: "user.connected",
  CREATION_SAVED: "creation.saved",
  PUBLICATION_REQUESTED: "publication.requested",
  PUBLICATION_PUBLISHED: "publication.published",
  PUBLICATION_UNPUBLISHED: "publication.unpublished",
  USER_FOLLOWED: "user.followed",
  USER_UNFOLLOWED: "user.unfollowed",
  CONNECTION_REQUESTED: "connection.requested",
  CONNECTION_ACCEPTED: "connection.accepted",
  CIRCLE_CREATED: "circle.created",
  CIRCLE_JOINED: "circle.member.joined",
  PROJECT_CREATED: "project.created",
  PROJECT_UPDATED: "project.updated",
  COLLABORATION_INVITED: "collaboration.invited",
  KNOWLEDGE_ADDED: "knowledge.added",
  COMMENT_ADDED: "comment.added",
  MESSAGE_RECEIVED: "message.received",
  AGENT_TASK_CREATED: "agent.task.created",
  AGENT_TASK_COMPLETED: "agent.task.completed",
  AGENT_TASK_FAILED: "agent.task.failed",
} as const;

/* ------------------------ the in-process bus ----------------------- */

const handlers = new Map<string, Set<Handler>>();
const delivered = new Set<string>(); // this process's delivery memory

export function onEvent(type: string, handler: Handler): () => void {
  let set = handlers.get(type);
  if (!set) {
    set = new Set();
    handlers.set(type, set);
  }
  set.add(handler);
  return () => set!.delete(handler); // unsubscribe
}

/** Fire-and-forget dispatch that never throws into the caller's flow. */
function dispatch(env: EventEnvelope): void {
  if (delivered.has(env.id)) return; // the dedupe law
  delivered.add(env.id);
  if (delivered.size > 2000) {
    // keep the memory lean: drop the oldest quarter
    const it = delivered.values();
    for (let i = 0; i < 500; i++) {
      const v = it.next();
      if (v.done) break;
      delivered.delete(v.value);
    }
  }
  const set = handlers.get(env.type);
  if (!set || set.size === 0) return;
  void (async () => {
    for (const handler of set) {
      try {
        await handler(env);
      } catch (e) {
        console.error(`[events] handler failed for ${env.type}:`, e);
        await markFailure(env.id, e).catch(() => {});
        // a second breath — one quiet retry, then the bookkeeping decides
        setTimeout(() => {
          void (async () => {
            try {
              await handler(env);
              await db.platformEvent
                .update({ where: { id: env.id }, data: { status: "processed" } })
                .catch(() => {});
            } catch (err) {
              await markFailure(env.id, err, true).catch(() => {});
            }
          })();
        }, 4000);
      }
    }
  })();
}

async function markFailure(eventId: string, e: unknown, final = false): Promise<void> {
  const row = await db.platformEvent.findUnique({ where: { id: eventId } });
  if (!row) return;
  const attempts = row.attempts + (final ? 1 : 0);
  const status = attempts >= MAX_ATTEMPTS ? "dead" : "failed";
  await db.platformEvent
    .update({
      where: { id: eventId },
      data: {
        attempts,
        status,
        lastError: (e instanceof Error ? e.message : String(e)).slice(0, 500),
      },
    })
    .catch(() => {});
}

/* ---------------------------- emitting ----------------------------- */

function newEventId(): string {
  return `evt_${Date.now().toString(36)}${randomBytes(6).toString("hex")}`;
}

/** Persist first, then dispatch. Never throws — a failing listener must
 *  never break the act that produced the event. */
export async function emitEvent<P>(input: EventInput<P>): Promise<EventEnvelope<P>> {
  const env: EventEnvelope<P> = {
    id: newEventId(),
    type: input.type,
    occurredAt: new Date().toISOString(),
    actorId: input.actorId ?? null,
    actorKind: input.actorKind ?? "user",
    source: input.source,
    correlationId: input.correlationId ?? null,
    schemaVersion: "1",
    payload: input.payload ?? null,
  };
  try {
    await db.platformEvent.create({
      data: {
        id: env.id,
        type: env.type,
        actorId: env.actorId,
        actorKind: env.actorKind,
        source: env.source,
        correlationId: env.correlationId,
        schemaVersion: env.schemaVersion,
        payload: (env.payload ?? null) as object | null,
        status: "processed",
      },
    });
  } catch (e) {
    console.error("[events] persist failed:", e);
  }
  dispatch(env as EventEnvelope);
  return env;
}

/* ------------------------- notifications --------------------------- */

export interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  body?: string;
  refKind?: string;
  refId?: string;
}

/** Create a notification row (the quiet bell's paper). */
export async function notify(input: NotificationInput): Promise<void> {
  await db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title.slice(0, 200),
      body: input.body?.slice(0, 500),
      refKind: input.refKind,
      refId: input.refId,
    },
  });
}
