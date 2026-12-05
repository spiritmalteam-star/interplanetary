import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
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
    ];
  },
};

export default nextConfig;
