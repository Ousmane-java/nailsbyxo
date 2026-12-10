// Gabarit e-mail Élite Beauté Paris : doux, chic, crème + bordeaux, touche cerise.
// Styles en ligne pour Gmail / Apple Mail / Outlook.

export const SITE_URL = process.env.SITE_URL ?? "http://localhost:3000";

const C = {
  cream: "#F4ECE3",
  card: "#FBF7F2",
  nude: "#E9CBC3",
  bordeaux: "#7B0F1F",
  cherry: "#B0162E",
  gold: "#B8925A",
  ink: "#2A1D1D",
  soft: "#7A6A66",
};

const serif = "'Cormorant Garamond', 'Cormorant', Georgia, 'Times New Roman', serif";
const script = "'Pinyon Script', 'Snell Roundhand', 'Apple Chancery', cursive";

export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function button(label: string, href: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px auto 8px"><tr><td style="border-radius:999px;background:${C.bordeaux}">
<a href="${href}" style="display:inline-block;padding:14px 34px;font-family:${serif};font-size:17px;letter-spacing:.04em;color:#fff;text-decoration:none;border-radius:999px">${esc(label)}</a></td></tr></table>`;
}

export function p(text: string) {
  return `<p style="margin:0 0 16px;font-family:${serif};font-size:18px;line-height:1.6;color:${C.ink}">${text}</p>`;
}

export function box(inner: string) {
  return `<div style="margin:22px 0;padding:20px 22px;border:1px solid ${C.nude};border-radius:18px;background:#fff;font-family:${serif};font-size:17px;line-height:1.6;color:${C.ink}">${inner}</div>`;
}

export function gift(text: string) {
  return `<div style="margin:22px 0;padding:18px 22px;border-radius:18px;background:${C.nude};text-align:center;font-family:${serif};font-size:18px;color:${C.bordeaux}">🍒 ${text}</div>`;
}

export function layout(opts: {
  preheader: string;
  title: string;
  body: string;
  unsubscribeUrl?: string;
  lang?: "fr" | "en";
}) {
  const en = opts.lang === "en";
  const pre = en ? `${SITE_URL}/en` : SITE_URL;
  return `<!doctype html><html lang="${en ? "en" : "fr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Pinyon+Script&display=swap" rel="stylesheet">
<title>${esc(opts.title)}</title></head>
<body style="margin:0;padding:0;background:${C.cream}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream}"><tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td align="center" style="padding-bottom:22px">
  <div style="font-family:${serif};font-size:13px;letter-spacing:.42em;color:${C.bordeaux}">ÉLITE BEAUTÉ</div>
  <div style="font-family:${serif};font-size:10px;letter-spacing:.3em;color:${C.soft};margin-top:4px">ONGLERIE · CILS · ÉPILATION · PARIS 11</div>
</td></tr>
<tr><td style="background:${C.card};border-radius:28px;padding:42px 34px 34px;border:1px solid #EADBD0">
  <h1 style="margin:0 0 22px;font-family:${serif};font-weight:500;font-size:30px;line-height:1.2;color:${C.bordeaux};text-align:center">${esc(opts.title)}</h1>
  ${opts.body}
  <div style="margin-top:30px;text-align:center">
    <div style="font-family:${serif};font-size:17px;color:${C.ink}">${en ? "See you soon," : "À très vite,"}</div>
    <div style="font-family:${script};font-size:38px;line-height:1.2;color:${C.bordeaux}">Élite Beauté</div>
    <div style="font-size:18px;margin-top:2px">🍒</div>
  </div>
</td></tr>
<tr><td align="center" style="padding:22px 10px;font-family:${serif};font-size:13px;line-height:1.6;color:${C.soft}">
  <a href="https://instagram.com/elite_beaute11" style="color:${C.bordeaux};text-decoration:none">@elite_beaute11</a> · 40 rue Popincourt, 75011 Paris<br>
  ${opts.unsubscribeUrl ? `<a href="${opts.unsubscribeUrl}" style="color:${C.soft}">${en ? "Stop receiving new slots and little treats" : "Ne plus recevoir les dispos et les petites attentions"}</a><br>` : ""}
  <a href="${pre}/cgv" style="color:${C.soft}">${en ? "Terms of sale" : "CGV"}</a> · <a href="${pre}/confidentialite" style="color:${C.soft}">${en ? "Privacy" : "Confidentialité"}</a>
</td></tr>
</table></td></tr></table></body></html>`;
}
