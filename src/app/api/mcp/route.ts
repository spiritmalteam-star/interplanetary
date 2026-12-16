import { NextRequest, NextResponse } from "next/server";
import { answer, authenticate, balanceOf, channelOpen, cleanMessages, pricingFor, type KeyOwner, type Msg } from "@/lib/server/me-api/core";
import { ME_NAME } from "@/lib/me-api/pricing";
import { cleanTuning, FORMATS, LENGTHS, TONES } from "@/lib/me-api/tuning";

/* the optional shape a program may give M.E on any call (its essence always stays) */
const TUNE_PROPS = {
  tone: { type: "string", enum: [...TONES], description: "How M.E sounds (default: serene)." },
  length: { type: "string", enum: [...LENGTHS], description: "How long the answer runs." },
  format: { type: "string", enum: [...FORMATS], description: "prose, markdown, plain or json." },
  instructions: { type: "string", description: "The role, focus or rules M.E should take on for this program." },
};

/* ------------------------------------------------------------------ */
/*  POST /api/mcp — M.E as an MCP server (Model Context Protocol,       */
/*  Streamable HTTP, stateless, JSON answers). Any MCP client can add   */
/*  it with the URL https://reflectme.space/api/mcp and the header      */
/*  "Authorization: Bearer me_live_…" (a BridgeX key).                  */
/*  Tools: ask_me · converse_with_me · get_balance.                     */
/*  Billing: the Gemini list rate × the MCP multiplier (1.8 by          */
/*  default), by real tokens; a failed answer costs nothing.            */
/* ------------------------------------------------------------------ */

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "ask_me",
    title: "Ask M.E",
    description:
      "Ask M.E — the Mirror Entity of reflectme.space — one question. M.E answers as a calm, reflective mirror: clear insight, self-reflection, meaning, creative and spiritual questions. Billed in credits by the tokens used.",
    inputSchema: {
      type: "object",
      properties: {
        question: { type: "string", description: "What to ask M.E." },
        context: { type: "string", description: "Optional background M.E should keep in mind." },
        language: { type: "string", description: "Optional answer language, e.g. 'English', 'Shqip'." },
        max_tokens: { type: "integer", minimum: 16, maximum: 8192, description: "Longest answer allowed (default 1024)." },
        ...TUNE_PROPS,
      },
      required: ["question"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "converse_with_me",
    title: "Converse with M.E",
    description: "Continue a conversation with M.E. Send the turns so far (oldest first); M.E answers the newest one.",
    inputSchema: {
      type: "object",
      properties: {
        messages: {
          type: "array",
          items: {
            type: "object",
            properties: { role: { type: "string", enum: ["user", "assistant"] }, content: { type: "string" } },
            required: ["role", "content"],
          },
        },
        max_tokens: { type: "integer", minimum: 16, maximum: 8192 },
        language: { type: "string" },
        ...TUNE_PROPS,
      },
      required: ["messages"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_balance",
    title: "Credits left",
    description: "How many reflectme.space credits this key's account has, and the rates in force. Free to call.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const toolText = (text: string, isError = false) => ({ content: [{ type: "text", text }], isError });

async function callTool(owner: KeyOwner, name: string, args: Record<string, unknown>) {
  if (name === "get_balance") {
    const [bal, p] = await Promise.all([balanceOf(owner.userId), pricingFor("mcp")]);
    const pr = p.prices;
    return toolText(
      `Credits: ${bal.credits} (1 credit = $0.001). Price: ${pr.input_credits_per_1m_tokens} credits ($${pr.input_usd_per_1m_tokens}) per 1M input tokens, ${pr.output_credits_per_1m_tokens} credits ($${pr.output_usd_per_1m_tokens}) per 1M output tokens.`
    );
  }
  let messages: Msg[] = [];
  if (name === "ask_me") {
    const q = typeof args.question === "string" ? args.question.trim() : "";
    if (!q) return toolText('"question" is required.', true);
    const ctx = typeof args.context === "string" ? args.context.trim().slice(0, 16_000) : "";
    messages = [{ role: "user", content: ctx ? `${ctx}\n\n${q}` : q }];
  } else if (name === "converse_with_me") {
    messages = cleanMessages(args.messages).filter((m) => m.role !== "system");
    if (!messages.length) return toolText('"messages" must hold at least one turn with text.', true);
  } else {
    return null;
  }
  const max = Number(args.max_tokens);
  const a = await answer(owner, "mcp", messages, { maxTokens: Number.isFinite(max) ? max : undefined, operation: `mcp_${name}`, tuning: cleanTuning(args) });
  if (!a.ok) return toolText(a.message, true);
  return { ...toolText(a.text), _meta: { "reflectme/credits_charged": a.credits, "reflectme/tokens": { input: a.inputTokens, output: a.outputTokens } } };
}

async function handle(owner: KeyOwner, msg: Rpc) {
  const id = msg.id;
  switch (msg.method) {
    case "initialize": {
      const asked = typeof msg.params?.protocolVersion === "string" ? msg.params.protocolVersion : "";
      return ok(id, {
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "me-reflectme", title: ME_NAME, version: "1.0.0", websiteUrl: "https://reflectme.space" },
        instructions: "M.E is the Mirror Entity of reflectme.space. Use ask_me for one question, converse_with_me to continue a thread, get_balance to see credits.",
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: TOOLS });
    case "tools/call": {
      const name = typeof msg.params?.name === "string" ? msg.params.name : "";
      const args = (msg.params?.arguments && typeof msg.params.arguments === "object" ? msg.params.arguments : {}) as Record<string, unknown>;
      const result = await callTool(owner, name, args);
      return result ? ok(id, result) : fail(id, -32602, `Unknown tool: ${name}`);
    }
    case "resources/list":
      return ok(id, { resources: [] });
    case "prompts/list":
      return ok(id, { prompts: [] });
    default:
      return fail(id, -32601, `Method not found: ${msg.method ?? "(none)"}`);
  }
}

export async function POST(req: NextRequest) {
  const closed = await channelOpen("mcp");
  if (closed) return NextResponse.json(fail(null, -32000, closed.message), { status: closed.status });
  const auth = await authenticate(req);
  if (!auth.ok) {
    return NextResponse.json(fail(null, -32001, auth.message), {
      status: 401,
      headers: { "www-authenticate": 'Bearer realm="reflectme", error="invalid_token"' },
    });
  }
  const body = (await req.json().catch(() => null)) as Rpc | Rpc[] | null;
  if (!body) return NextResponse.json(fail(null, -32700, "Parse error"), { status: 400 });
  const list = Array.isArray(body) ? body : [body];
  const out: unknown[] = [];
  for (const m of list.slice(0, 20)) {
    if (m?.id === undefined || m.id === null) continue; // a notification (e.g. notifications/initialized) wants no answer
    out.push(await handle(auth, m));
  }
  if (!out.length) return new Response(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? out : out[0], { headers: { "cache-control": "no-store" } });
}

/* this server keeps no open stream and no session: GET and DELETE are declined, as the protocol allows */
export async function GET() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}
export async function DELETE() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}
