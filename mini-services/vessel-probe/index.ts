/* THE VESSEL PROBE MINI-SERVICE (temporary verification aid)
   Serves a prebuilt static bundle of the reconciled vessel engine —
   spec, state, renderer — so the sandbox's Next dev server (whose
   first full compile exceeds the machine's memory ceiling) is never
   involved. Bun builds the entry once at startup; --hot rebuilds on
   change. Port 3031, reached through the gateway's XTransformPort. */

const PORT = 3031;
const OUT_DIR = new URL("./public/", import.meta.url).pathname;
const BUNDLE_PATH = OUT_DIR + "bundle.js";

/* Rebuild only when the bundle is missing — the prebuilt bundle.js IS the
   verified engine artifact (7,724,861 bytes, built from the reconciled
   source); rebuilding requires node_modules, which this sandbox deletes
   between shell commands. Serve what was verified. */
if (!(await Bun.file(BUNDLE_PATH).exists())) {
  const result = await Bun.build({
    entrypoints: [new URL("./entry.tsx", import.meta.url).pathname],
    outdir: OUT_DIR,
    target: "browser",
    naming: { entry: "[dir]/bundle.js" },
    minify: false,
    define: { "process.env.NODE_ENV": '"development"' },
  });

  if (!result.success) {
    console.error("vessel-probe bundle failed:", result.logs);
    process.exit(1);
  }
  console.log("vessel-probe bundle ok (fresh build)");
} else {
  console.log("vessel-probe bundle ok (prebuilt, verified artifact)");
}

const CSS = `* { box-sizing: border-box; }
body { margin: 0; background: #14161a; color: #e8e4da; font: 14px/1.6 system-ui, sans-serif; }
button { cursor: pointer; }
.flex { display: flex; } .flex-col { flex-direction: column; } .flex-wrap { flex-wrap: wrap; }
.items-start { align-items: flex-start; } .items-baseline { align-items: baseline; }
.items-center { align-items: center; } .justify-between { justify-content: space-between; }
.justify-end { justify-content: flex-end; } .self-start { align-self: flex-start; }
.gap-1 { gap: 4px; } .gap-1\\.5 { gap: 6px; } .gap-2 { gap: 8px; } .gap-2\\.5 { gap: 10px; } .gap-3 { gap: 12px; }
.grid { display: grid; }
.rounded-full { border-radius: 9999px; }
.ml-auto { margin-left: auto; } .ml-1 { margin-left: 4px; }
.mt-1 { margin-top: 4px; } .mt-2 { margin-top: 8px; } .my-3 { margin-top: 12px; margin-bottom: 12px; }
.mb-1 { margin-bottom: 4px; } .mb-2\\.5 { margin-bottom: 10px; } .py-0\\.5 { padding-top: 2px; padding-bottom: 2px; }
.py-1 { padding-top: 4px; padding-bottom: 4px; } .py-2 { padding-top: 8px; padding-bottom: 8px; }
.px-2 { padding-left: 8px; padding-right: 8px; } .px-2\\.5 { padding-left: 10px; padding-right: 10px; }
.px-3 { padding-left: 12px; padding-right: 12px; } .px-3\\.5 { padding-left: 14px; padding-right: 14px; }
.py-1\\.5 { padding-top: 6px; padding-bottom: 6px; }
.w-full { width: 100%; } .h-2 { height: 8px; } .h-6 { height: 24px; } .size-10 { width: 40px; height: 40px; }
.overflow-hidden { overflow: hidden; } .relative { position: relative; } .absolute { position: absolute; } .inset-0 { inset: 0; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.text-left { text-align: left; }
.border { border: 1px solid rgba(128,128,128,.35); } .border-2 { border-width: 2px; border-style: solid; }
.block { display: block; }
.space-y-1 > * + * { margin-top: 4px; }
.divide-y > * + * { border-top: 1px solid rgba(128,128,128,.2); }
`;

const htmlFor = (search: string) => `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vessel engine probe (mini)</title><style>${CSS}</style></head>
<body><div id="root"></div><script src="/bundle.js${search}"></script></body></html>`;

const server = Bun.serve({
  port: PORT,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/bundle.js") {
      return new Response(Bun.file(OUT_DIR + "bundle.js"), {
        headers: { "content-type": "application/javascript" },
      });
    }
    if (url.pathname === "/ReflectMe-Final-Integration.zip") {
      return new Response(Bun.file(OUT_DIR + "ReflectMe-Final-Integration.zip"), {
        headers: {
          "content-type": "application/zip",
          "content-disposition": 'attachment; filename="ReflectMe-Final-Integration.zip"',
        },
      });
    }
    return new Response(htmlFor(url.search), { headers: { "content-type": "text/html" } });
  },
});
console.log(`vessel-probe serving on :${server.port}`);
