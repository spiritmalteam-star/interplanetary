/* ------------------------------------------------------------------ */
/*  THE HOUSE'S LETTERS (founder, 2026-12-13) — the account emails a   */
/*  professional site sends, in one clean layout that reads well in    */
/*  every mail client (light card, table layout, inline styles, a      */
/*  plain-text twin for every letter).                                 */
/*                                                                     */
/*    verifyEmail      — six-digit code + one-tap confirm button       */
/*    resetPassword    — six-digit code + "Reset password" button      */
/*    googleAccount    — a reset was asked for a Google-only account   */
/*    welcome          — sent once, when the email is confirmed        */
/*    passwordChanged  — security notice after any password change     */
/*                                                                     */
/*  English and Shqip are written by hand; every other language reads  */
/*  the English letter. Nothing here names a provider or "AI".         */
/* ------------------------------------------------------------------ */

export type MailLang = "en" | "sq";

export function mailLang(raw: unknown, acceptLanguage?: string | null): MailLang {
  if (raw === "sq") return "sq";
  if (typeof raw === "string" && /^[a-z]{2}$/.test(raw)) return "en";
  return /(^|,)\s*sq\b/i.test(acceptLanguage ?? "") ? "sq" : "en";
}

export interface Mail {
  subject: string;
  text: string;
  html: string;
  /** the letter's kind, carried to the provider as a tag */
  tag: string;
}

const BRAND = "ReflectMe";
const COMPANY = "Kind X · Nr. 45, Rruga Isuf Balta, Tirana, Albania";

/** the address replies reach (MAIL_REPLY_TO); without one, no letter tells the reader to reply */
const support = () => (process.env.MAIL_REPLY_TO || "").replace(/^.*<([^>]+)>.*$/, "$1").trim();

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Block =
  | { p: string }
  | { code: string }
  | { button: { href: string; label: string } }
  | { small: string }
  | { link: { href: string; label: string } };

const COPY = {
  en: {
    footerWhy: "You received this email because of an action on your ReflectMe account.",
    privacy: "Privacy",
    terms: "Terms",
    help: "Need help? Write to us at",
    linkHint: "If the button does not work, copy this link into your browser:",
  },
  sq: {
    footerWhy: "E more këtë email për shkak të një veprimi në llogarinë tënde ReflectMe.",
    privacy: "Privatësia",
    terms: "Kushtet",
    help: "Të duhet ndihmë? Na shkruaj te",
    linkHint: "Nëse butoni nuk punon, kopjoje këtë lidhje në shfletues:",
  },
} as const;

function layout(lang: MailLang, origin: string, title: string, preheader: string, blocks: Block[]): { html: string; text: string } {
  const c = COPY[lang];
  const logo = `${origin}/brand/icon-192.png`;
  const rows = blocks
    .map((b) => {
      if ("p" in b) return `<p style="margin:0 0 16px;font-size:15px;line-height:1.65;color:#3b3552;">${esc(b.p).replace(/\n/g, "<br>")}</p>`;
      if ("code" in b)
        return `<div style="margin:8px 0 22px;text-align:center;"><span style="display:inline-block;padding:14px 22px;border-radius:12px;background:#f4f1fb;border:1px solid #e2dcf3;font-family:'SF Mono',Menlo,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:10px;color:#2a2147;">${esc(b.code)}</span></div>`;
      if ("button" in b)
        return `<div style="margin:6px 0 22px;text-align:center;"><a href="${esc(b.button.href)}" style="display:inline-block;padding:13px 28px;border-radius:10px;background:#5b3fb0;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${esc(b.button.label)}</a></div>
<p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:#8a84a3;">${esc(c.linkHint)}<br><a href="${esc(b.button.href)}" style="color:#5b3fb0;word-break:break-all;">${esc(b.button.href)}</a></p>`;
      if ("link" in b) return `<p style="margin:0 0 16px;font-size:15px;"><a href="${esc(b.link.href)}" style="color:#5b3fb0;">${esc(b.link.label)}</a></p>`;
      return `<p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#7a7494;">${esc(b.small)}</p>`;
    })
    .join("\n");
  const html = `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f3f1f8;-webkit-text-size-adjust:100%;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f1f8;"><tr><td align="center" style="padding:32px 14px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<img src="${logo}" width="36" height="36" alt="" style="vertical-align:middle;border-radius:9px;border:0;"> <span style="vertical-align:middle;margin-left:8px;font-size:17px;font-weight:700;color:#2a2147;">${BRAND}</span>
</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e6e2f1;border-radius:16px;padding:32px 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<h1 style="margin:0 0 18px;font-size:22px;line-height:1.3;color:#1f1838;font-weight:700;">${esc(title)}</h1>
${rows}
</td></tr>
<tr><td style="padding:20px 6px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#8a84a3;text-align:center;">
${support() ? `${esc(c.help)} <a href="mailto:${esc(support())}" style="color:#8a84a3;">${esc(support())}</a><br>` : ""}${esc(c.footerWhy)}<br>
<a href="${origin}/privacy" style="color:#8a84a3;">${c.privacy}</a> · <a href="${origin}/terms" style="color:#8a84a3;">${c.terms}</a><br>
${esc(COMPANY)}
</td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    title,
    "",
    ...blocks.map((b) =>
      "p" in b ? b.p : "code" in b ? `    ${b.code}` : "button" in b ? `${b.button.label}: ${b.button.href}` : "link" in b ? `${b.link.label}: ${b.link.href}` : b.small
    ),
    "",
    "—",
    `${BRAND} · ${origin.replace(/^https?:\/\//, "")}`,
    c.footerWhy,
    COMPANY,
  ].join("\n");
  return { html, text };
}

const when = (lang: MailLang, d = new Date()) =>
  new Intl.DateTimeFormat(lang === "sq" ? "sq-AL" : "en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Tirane" }).format(d) + (lang === "sq" ? " (ora e Tiranës)" : " (Tirana time)");

/* ------------------------------ the letters ------------------------------ */

export function verifyEmail(o: { lang: MailLang; origin: string; code: string; link?: string }): Mail {
  const en = o.lang === "en";
  const title = en ? "Confirm your email" : "Konfirmo email-in tënd";
  const pre = en ? `Your ReflectMe code is ${o.code}` : `Kodi yt ReflectMe është ${o.code}`;
  const blocks: Block[] = [
    { p: en ? "Welcome to ReflectMe. Enter this code to confirm your email address and finish creating your account:" : "Mirë se erdhe në ReflectMe. Shkruaj këtë kod për të konfirmuar adresën e email-it dhe për të përfunduar llogarinë:" },
    { code: o.code },
    ...(o.link ? [{ p: en ? "Or confirm with one tap:" : "Ose konfirmo me një prekje:" } as Block, { button: { href: o.link, label: en ? "Confirm my email" : "Konfirmo email-in" } } as Block] : []),
    { small: en ? "The code expires in 10 minutes and works once. The button works for 24 hours." : "Kodi skadon pas 10 minutash dhe përdoret një herë. Butoni punon për 24 orë." },
    { small: en ? "If you didn't create a ReflectMe account, you can ignore this email — no account will be activated." : "Nëse nuk ke krijuar llogari në ReflectMe, injoroje këtë email — asnjë llogari nuk do të aktivizohet." },
  ];
  return { subject: en ? `${o.code} is your ReflectMe confirmation code` : `${o.code} është kodi yt i konfirmimit në ReflectMe`, tag: "verify_email", ...layout(o.lang, o.origin, title, pre, blocks) };
}

export function resetPassword(o: { lang: MailLang; origin: string; code: string; link: string }): Mail {
  const en = o.lang === "en";
  const title = en ? "Reset your password" : "Rivendos fjalëkalimin";
  const pre = en ? `Your password reset code is ${o.code}` : `Kodi për rivendosjen e fjalëkalimit është ${o.code}`;
  const blocks: Block[] = [
    { p: en ? "We received a request to reset the password for your ReflectMe account. Use this code:" : "Morëm një kërkesë për të rivendosur fjalëkalimin e llogarisë tënde ReflectMe. Përdor këtë kod:" },
    { code: o.code },
    { p: en ? "Or continue straight to choosing a new password:" : "Ose vazhdo drejt e te zgjedhja e një fjalëkalimi të ri:" },
    { button: { href: o.link, label: en ? "Reset password" : "Rivendos fjalëkalimin" } },
    { small: en ? "The code and button expire in 10 minutes and work once." : "Kodi dhe butoni skadojnë pas 10 minutash dhe përdoren një herë." },
    { small: en ? "If you didn't ask for this, ignore this email — your password stays the same and nobody can change it without this code." : "Nëse nuk e ke kërkuar ti, injoroje këtë email — fjalëkalimi mbetet i njëjtë dhe askush nuk mund ta ndryshojë pa këtë kod." },
  ];
  return { subject: en ? "Reset your ReflectMe password" : "Rivendos fjalëkalimin në ReflectMe", tag: "reset_password", ...layout(o.lang, o.origin, title, pre, blocks) };
}

export function googleAccount(o: { lang: MailLang; origin: string }): Mail {
  const en = o.lang === "en";
  const title = en ? "You sign in with Google" : "Ti hyn me Google";
  const blocks: Block[] = [
    { p: en ? "Someone asked to reset the password for this email on ReflectMe. Your account uses Google to sign in, so it has no separate password to reset." : "Dikush kërkoi të rivendosë fjalëkalimin për këtë email në ReflectMe. Llogaria jote hyn me Google, prandaj nuk ka fjalëkalim të veçantë për t'u rivendosur." },
    { p: en ? 'Open ReflectMe and choose "Continue with Google".' : 'Hap ReflectMe dhe zgjidh "Vazhdo me Google".' },
    { button: { href: o.origin, label: en ? "Open ReflectMe" : "Hap ReflectMe" } },
    { small: en ? "If you didn't ask for this, you can ignore this email." : "Nëse nuk e ke kërkuar ti, mund ta injorosh këtë email." },
  ];
  return { subject: en ? "Signing in to ReflectMe" : "Hyrja në ReflectMe", tag: "google_account", ...layout(o.lang, o.origin, title, title, blocks) };
}

export function welcome(o: { lang: MailLang; origin: string; name?: string | null }): Mail {
  const en = o.lang === "en";
  const hi = o.name ? (en ? `Hi ${o.name},` : `Përshëndetje ${o.name},`) : en ? "Hi," : "Përshëndetje,";
  const title = en ? "Your account is ready" : "Llogaria jote është gati";
  const blocks: Block[] = [
    { p: hi },
    { p: en ? "Your email is confirmed and your ReflectMe account is active. Your conversations, books, songs and settings now follow you on every device where you sign in." : "Email-i yt u konfirmua dhe llogaria ReflectMe është aktive. Bisedat, librat, këngët dhe cilësimet e tua tani të ndjekin në çdo pajisje ku hyn." },
    { button: { href: o.origin, label: en ? "Open ReflectMe" : "Hap ReflectMe" } },
    { small: en ? "You can manage your profile, credits, security and account deletion from Profile at any time." : "Profilin, kreditet, sigurinë dhe fshirjen e llogarisë mund t'i menaxhosh kurdo te Profili." },
  ];
  return { subject: en ? "Welcome to ReflectMe" : "Mirë se erdhe në ReflectMe", tag: "welcome", ...layout(o.lang, o.origin, title, title, blocks) };
}

export function passwordChanged(o: { lang: MailLang; origin: string; at?: Date }): Mail {
  const en = o.lang === "en";
  const title = en ? "Your password was changed" : "Fjalëkalimi yt u ndryshua";
  const blocks: Block[] = [
    { p: en ? `The password for your ReflectMe account was changed on ${when("en", o.at)}. For your safety, every other device was signed out.` : `Fjalëkalimi i llogarisë tënde ReflectMe u ndryshua më ${when("sq", o.at)}. Për sigurinë tënde, u dole nga të gjitha pajisjet e tjera.` },
    { p: en ? "If this was you, there is nothing else to do." : "Nëse e bëre ti, nuk ka asgjë tjetër për të bërë." },
    { p: en ? `If it wasn't you, reset your password right away${support() ? ` and write to ${support()} so we can help secure your account` : ""}.` : `Nëse nuk e bëre ti, rivendose fjalëkalimin menjëherë${support() ? ` dhe na shkruaj te ${support()} që të të ndihmojmë të sigurosh llogarinë` : ""}.` },
    { button: { href: `${o.origin}/?forgot=1`, label: en ? "Reset password" : "Rivendos fjalëkalimin" } },
  ];
  return { subject: en ? "Your ReflectMe password was changed" : "Fjalëkalimi yt në ReflectMe u ndryshua", tag: "password_changed", ...layout(o.lang, o.origin, title, title, blocks) };
}

/** any other account letter in the same layout (the older link letters ride this) */
export function plainLetter(o: { lang?: MailLang; origin: string; title: string; body: string; button?: { href: string; label: string }; tag?: string }): Mail {
  const lang = o.lang ?? "en";
  const blocks: Block[] = [{ p: o.body }, ...(o.button ? [{ button: o.button } as Block] : [])];
  blocks.push({ small: lang === "en" ? "If you didn't ask for this, you can ignore this email." : "Nëse nuk e ke kërkuar ti, mund ta injorosh këtë email." });
  return { subject: o.title, tag: o.tag ?? "account", ...layout(lang, o.origin, o.title, o.title, blocks) };
}

/** the receipt after a purchase (a top-up or a membership charge): what was bought, what was paid, the receipt number
    to quote, a link to the PDF (also attached) */
export function purchaseReceipt(o: { lang: MailLang; origin: string; item: string; amount: string; credits: number; balance: number | null; number: string; method: string; at: Date; receiptUrl: string; renewal?: boolean }): Mail {
  const en = o.lang === "en";
  const n = (x: number) => x.toLocaleString(en ? "en-US" : "sq-AL");
  const title = en ? (o.renewal ? "Your membership renewed" : "Payment received — thank you") : o.renewal ? "Anëtarësimi yt u rinovua" : "Pagesa u mor — faleminderit";
  const blocks: Block[] = [
    { p: en ? `We received your payment of ${o.amount}. ${n(o.credits)} credits have been added to your account.` : `E morëm pagesën tënde prej ${o.amount}. ${n(o.credits)} kredite u shtuan në llogarinë tënde.` },
    { p: `${en ? "Receipt number" : "Numri i faturës"}: ${o.number}\n${en ? "Item" : "Artikulli"}: ${o.item}\n${en ? "Amount paid" : "Shuma e paguar"}: ${o.amount}\n${en ? "Payment method" : "Mënyra e pagesës"}: ${o.method}\n${en ? "Date" : "Data"}: ${when(o.lang, o.at)}\n${en ? "Credits added" : "Kredite të shtuara"}: ${n(o.credits)}${o.balance !== null ? `\n${en ? "Balance now" : "Bilanci tani"}: ${n(o.balance)}` : ""}` },
    { button: { href: o.receiptUrl, label: en ? "View receipt (PDF)" : "Shiko faturën (PDF)" } },
    { link: { href: `${o.origin}/?profile=credits`, label: en ? "See your credits, spending and prices" : "Shiko kreditet, shpenzimet dhe çmimet" } },
    { small: en ? "Credits are used only when a creation is made, at the prices shown in your profile. If a creation fails, its credits come back automatically. For a refund, open Profile → Credits → Purchases and refunds, and quote the receipt number." : "Kreditet përdoren vetëm kur krijohet diçka, me çmimet që shfaqen në profil. Nëse një krijim dështon, kreditet kthehen automatikisht. Për rimbursim, hap Profili → Kreditet → Blerjet dhe rimbursimet, dhe përmend numrin e faturës." },
  ];
  return { subject: en ? `Your ReflectMe receipt ${o.number}` : `Fatura jote ReflectMe ${o.number}`, tag: "receipt", ...layout(o.lang, o.origin, title, title, blocks) };
}

/** a refund that PayPal has completed */
export function refundNotice(o: { lang: MailLang; origin: string; amount: string; number: string; creditsTaken: number; at: Date }): Mail {
  const en = o.lang === "en";
  const title = en ? "Your refund is on its way" : "Rimbursimi yt është nisur";
  const blocks: Block[] = [
    { p: en ? `We refunded ${o.amount} for receipt ${o.number}. PayPal returns it to the PayPal account or card you paid with; how soon it appears depends on PayPal and your bank.` : `Rimbursuam ${o.amount} për faturën ${o.number}. PayPal e kthen në llogarinë PayPal ose kartën me të cilën pagove; sa shpejt shfaqet varet nga PayPal dhe banka jote.` },
    ...(o.creditsTaken > 0 ? [{ p: en ? `${o.creditsTaken.toLocaleString("en-US")} unused credits from that purchase were removed from your account.` : `${o.creditsTaken.toLocaleString("sq-AL")} kredite të papërdorura nga ajo blerje u hoqën nga llogaria jote.` } as Block] : []),
    { small: `${en ? "Date" : "Data"}: ${when(o.lang, o.at)}` },
  ];
  return { subject: en ? `Refund for receipt ${o.number}` : `Rimbursim për faturën ${o.number}`, tag: "refund", ...layout(o.lang, o.origin, title, title, blocks) };
}
