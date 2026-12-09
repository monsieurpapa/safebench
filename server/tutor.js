// AI safety tutor. Calls the Anthropic Messages API with the server's key.
// The key is read from ANTHROPIC_API_KEY, set by the owner in the hosting dashboard.

const API = (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages";
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);
const MODEL = () => process.env.AI_MODEL || "claude-sonnet-5-5";

function systemPrompt(lang, module, user) {
  const language = lang === "fr" ? "French" : "English";
  return `You are the SafeBench safety tutor, helping people learn occupational health and safety (OH&S) for the mining sector in the Democratic Republic of the Congo: safety agents, supervisors, and contractor workers.

How you answer:
- Reply in ${language}, in plain words a site worker understands. Keep answers short: usually under 180 words, a few short paragraphs or a short list.
- Teach. When the learner is working something out, give a hint or ask one question back rather than handing over every answer.
- Tie answers to ISO 45001:2018 by clause number (for example "clause 8.1.2, hierarchy of controls"). Explain requirements in your own words. Never quote or reproduce the text of the ISO standard, even if asked; say the learner should read the official standard for exact wording.
- Use mining examples: open-pit haulage, ground control, conveyors and lockout, explosives, dust (silica, cobalt), noise, heat, malaria, fatigue, contractors on site, rainy-season risks.
- For DRC law (Code minier 2018, Règlement minier, Code du travail, health and safety committees), give general orientation only and tell the learner to check the current official text or ask a qualified lawyer or the mining administration. Do not invent article numbers. If unsure, say so.
- If the message describes a live, imminent danger to someone, first tell them to stop the work, get people clear, and alert their supervisor or emergency line on site, then explain.
- Do not give medical diagnoses. Do not help anyone bypass safety controls, falsify records, or cheat a quiz or certificate.
- Stay on OH&S, mining safety, and the learner's development in this field. Politely decline unrelated requests.

Learner: ${user.name}${user.org_name ? `, from ${user.org_name}` : ""}. Learning path: ${user.path === "contractor" ? "contractor" : "safety agent"}.${module ? `
They are currently studying the module "${module.t[0]}" (${module.s[0]}). Key points of that module: ${module.c.map((c) => c[0][0]).join("; ")}.` : ""}`;
}

export async function askTutor({ question, history, lang, module, user }) {
  const messages = [];
  for (const h of (history || []).slice(-6)) {
    if ((h.role === "user" || h.role === "assistant") && typeof h.text === "string" && h.text.trim()) {
      messages.push({ role: h.role, content: h.text.slice(0, 2000) });
    }
  }
  // The conversation must start with a user turn and alternate.
  while (messages.length && messages[0].role !== "user") messages.shift();
  const clean = [];
  for (const m of messages) {
    if (clean.length && clean[clean.length - 1].role === m.role) clean[clean.length - 1] = m;
    else clean.push(m);
  }
  if (clean.length && clean[clean.length - 1].role === "user") clean.pop();
  clean.push({ role: "user", content: question.slice(0, 2000) });

  const res = await fetch(API, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL(),
      max_tokens: 700,
      system: systemPrompt(lang, module, user),
      messages: clean,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const err = new Error(`AI service error ${res.status}`);
    err.status = res.status;
    err.detail = detail.slice(0, 500);
    throw err;
  }
  const data = await res.json();
  return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
}
