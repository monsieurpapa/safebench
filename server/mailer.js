// Sends email through Resend (https://resend.com) when RESEND_API_KEY and MAIL_FROM are set.
// Without them the app still works: password resets go through a link the company admin generates.

export const mailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function sendMail({ to, subject, text, html }) {
  if (!mailEnabled()) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html }),
  });
  if (!res.ok) {
    console.error("mail error", res.status, (await res.text().catch(() => "")).slice(0, 300));
    return false;
  }
  return true;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function resetEmail(lang, name, link) {
  const fr = lang === "fr";
  const subject = fr ? "Réinitialiser votre mot de passe SafeBench" : "Reset your SafeBench password";
  const lines = fr
    ? [`Bonjour ${name},`, "Quelqu’un a demandé à réinitialiser le mot de passe de votre compte SafeBench.", "Ouvrez ce lien dans l’heure pour choisir un nouveau mot de passe :", link, "Si vous n’avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas."]
    : [`Hello ${name},`, "Someone asked to reset the password of your SafeBench account.", "Open this link within one hour to choose a new password:", link, "If you did not ask for this, ignore this email: your password stays the same."];
  return {
    subject,
    text: lines.join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#14201c">${lines
      .map((l) => (l === link ? `<p><a href="${esc(link)}" style="background:#b4561f;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;display:inline-block">${fr ? "Choisir un nouveau mot de passe" : "Choose a new password"}</a></p>` : `<p>${esc(l)}</p>`))
      .join("")}</div>`,
  };
}
