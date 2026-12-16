import { NextResponse } from "next/server";
import { ME_MODEL } from "@/lib/me-api/pricing";
import { pricingFor } from "@/lib/server/me-api/core";

/* /api/v1/openapi — the M.E API, documented in OpenAPI 3.1 (BridgeX, 2026-12-16) */

const err = { type: "object", properties: { error: { type: "object", properties: { message: { type: "string" }, code: { type: "string" } } } } };

export const dynamic = "force-dynamic";

const buildSpec = (priceLine: string) => ({
  openapi: "3.1.0",
  info: {
    title: "M.E API — the Mirror Entity of reflectme.space",
    version: "1.0.0",
    description:
      `M.E for your own programs. OpenAI-compatible: set the base URL to https://reflectme.space/api/v1, use a BridgeX key (me_live_…) and the model \"me-1\". Billed in reflectme.space credits (1 credit = $0.001) by the tokens used. ${priceLine} A failed answer costs nothing. MCP server: POST https://reflectme.space/api/mcp with the same key.`,
  },
  servers: [{ url: "https://reflectme.space", description: "reflectme.space" }],
  security: [{ bearer: [] }],
  components: { securitySchemes: { bearer: { type: "http", scheme: "bearer", bearerFormat: "me_live_" } }, schemas: { Error: err } },
  paths: {
    "/api/v1/chat/completions": {
      post: {
        summary: "Ask M.E (OpenAI-compatible chat completion)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["messages"],
                properties: {
                  model: { type: "string", default: ME_MODEL },
                  messages: { type: "array", items: { type: "object", properties: { role: { type: "string", enum: ["system", "user", "assistant"] }, content: { type: "string" } } } },
                  max_tokens: { type: "integer", minimum: 16, maximum: 8192, default: 1024 },
                  temperature: { type: "number", minimum: 0, maximum: 2 },
                  stream: { type: "boolean", description: "Server-sent events; the answer arrives as one chunk, then [DONE]." },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "The answer; usage carries prompt_tokens, completion_tokens and me_credits_charged." },
          "401": { description: "Missing or invalid key", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
          "402": { description: "Not enough credits for the largest possible answer (lower max_tokens or add credits)" },
          "429": { description: "Too many requests for this key (60 a minute)" },
          "502": { description: "M.E could not answer; nothing was charged" },
          "503": { description: "The API is closed by the founder just now" },
        },
      },
    },
    "/api/v1/models": { get: { summary: "The models offered (me-1)", security: [], responses: { "200": { description: "OpenAI-style model list" } } } },
    "/api/v1/balance": { get: { summary: "Credits left and the rates in force (free)", responses: { "200": { description: "Balance and rate card" } } } },
    "/api/v1/channel": { post: { summary: "Older single-message door: { message, language?, history? } → { channeling }", responses: { "200": { description: "The answer" } } } },
    "/api/v1/chat": { post: { summary: "Older chat door: { messages, max_tokens? } → { choices }", responses: { "200": { description: "The answer" } } } },
    "/api/mcp": { post: { summary: "MCP server (Streamable HTTP, JSON-RPC): tools ask_me, converse_with_me, get_balance", responses: { "200": { description: "JSON-RPC answer" }, "202": { description: "Notification accepted" } } } },
  },
});

export async function GET() {
  const [api, mcp] = await Promise.all([pricingFor("api"), pricingFor("mcp")]);
  const line = (n: string, p: typeof api.prices) =>
    `${n}: ${p.input_credits_per_1m_tokens} credits ($${p.input_usd_per_1m_tokens}) per 1M input tokens, ${p.output_credits_per_1m_tokens} credits ($${p.output_usd_per_1m_tokens}) per 1M output tokens.`;
  return NextResponse.json(buildSpec(`${line("API", api.prices)} ${line("MCP", mcp.prices)}`), { headers: { "cache-control": "public, max-age=300" } });
}
