import type { NextConfig } from "next";

/* who may frame the Whop app views: Whop itself (whop.com and its app hosts) */
const WHOP_FRAME_ANCESTORS = "frame-ancestors 'self' https://whop.com https://*.whop.com https://*.apps.whop.com";

/* the research press reads its fonts from public/fonts at run time: they travel with that function */
const RESEARCH_FONTS = ["./public/fonts/DejaVuSerif.ttf", "./public/fonts/DejaVuSerif-Bold.ttf"];

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["modal"], // gRPC, called only while a song is made
  outputFileTracingIncludes: { "/api/hyperx/research": RESEARCH_FONTS },
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  /* the frame is the whole app — the dev-tools badge would sit on
     top of the composer on small screens; the page stays untouched */
  devIndicators: false,
  /* baseline security headers + the CSP's report-only trial.
     THE TRIAL'S LAW (§23): a real Content-Security-Policy must be earned
     against the real pages — so the policy below rides in Report-Only
     mode: nothing is blocked, and every allowance the future policy
     WOULD need is whispered to /api/csp-report, where the harvest can
     be measured. The Permissions-Policy is fully live but conservative:
     the microphone stays open to the house's own voice doors (ASR),
     every other sensitive capability is closed by default. */
  /* M.E. STUDIO's OAuth discovery (founder, 2026-12-24): the well-known addresses Claude's connector reads */
  async rewrites() {
    return [
      { source: "/.well-known/oauth-authorization-server", destination: "/api/studio/oauth/metadata" },
      { source: "/.well-known/oauth-authorization-server/:path*", destination: "/api/studio/oauth/metadata" },
      { source: "/.well-known/oauth-protected-resource", destination: "/api/studio/oauth/resource" },
      { source: "/.well-known/oauth-protected-resource/:path*", destination: "/api/studio/oauth/resource" },
    ];
  },
  async headers() {
    /* the policy the trial watches: the origins the house truly names —
       its own self, the platform's own websockets, and Stripe's
       checkout frames (the purse's passages) */
    /* the directives that never depend on what the page loads — and that
       the codebase provably does not need (no <object>/<embed>/<iframe>/
       <base>, no declarative or programmatic form to another origin, PDFs
       are built client-side as downloads). These are ENFORCED: they close
       plugin content, base-tag hijack, cross-origin framing (the same
       promise X-Frame-Options already makes) and form exfiltration, and
       cannot break a script, style, image or request. Everything about
       resource LOADING stays in the trial below until it is measured. */
    const cspEnforced = [
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join("; ");

    const trial = (scriptSrc: string, tag: string) =>
      [
        "default-src 'self'",
        scriptSrc,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "connect-src 'self' ws: wss: https://api.stripe.com",
        "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
        "media-src 'self' blob: data:",
        "worker-src 'self' blob:",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'self'",
        `report-uri /api/csp-report?p=${tag}`,
      ].join("; ");

    /* two policies ride in one Report-Only header (the spec's comma list):
       the standing one, and the CANDIDATE with no 'unsafe-eval' — the
       first real step toward a script policy. Reports are tagged p=eval /
       p=noeval so the harvest says which one a page would have broken. */
    const cspReportOnly = [
      trial("script-src 'self' 'unsafe-inline' 'unsafe-eval'", "eval"),
      trial("script-src 'self' 'unsafe-inline'", "noeval"),
    ].join(", ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          {
            key: "Permissions-Policy",
            value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()",
          },
          { key: "Content-Security-Policy", value: cspEnforced },
          { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
        ],
      },
      /* THE WHOP APP'S FRAME (founder, 2026-12-23): only the Whop app views (/whop-app/…) may be framed, and only by Whop.
         The last matching rule wins in Next.js, so these lines replace the house's frame rules for these paths alone; every other
         page keeps frame-ancestors 'self' and X-Frame-Options SAMEORIGIN. (A CSP frame-ancestors makes browsers ignore X-Frame-Options.) */
      {
        source: "/whop-app/:path*",
        headers: [
          { key: "Content-Security-Policy", value: cspEnforced.replace("frame-ancestors 'self'", WHOP_FRAME_ANCESTORS) },
          { key: "Content-Security-Policy-Report-Only", value: cspReportOnly.split("frame-ancestors 'self'").join(WHOP_FRAME_ANCESTORS) },
        ],
      },
    ];
  },
};

export default nextConfig;
