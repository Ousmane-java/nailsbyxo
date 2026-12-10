import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { db } from "./db";
import { DEFAULTS } from "./settings";

// Traduction automatique FR -> EN des textes saisis dans l'admin (jamais de données clientes).
// L'admin n'écrit qu'en français : la version anglaise est calculée à l'enregistrement et gardée en base.
// Sans clé ANTHROPIC_API_KEY (ou en cas d'erreur), rien n'est traduit et le français s'affiche sur /en.

const SYSTEM = `You translate website copy for "Élite Beauté Paris", a beauty salon (nails, lashes, waxing) in Paris, France, from French into natural, warm British English.
Rules:
- Keep the same tone: friendly, chic, speaking directly to the client ("tu" -> "you").
- Nail vocabulary: pose -> set, remplissage -> infill, dépose -> removal, capsules -> tips, vernis semi-permanent -> gel polish, strass -> rhinestones, ongles -> nails, prothésiste ongulaire -> nail technician, French -> French manicure.
- Keep placeholders in curly braces (like {acompte}) exactly as they are.
- Keep emojis, line breaks, brand names (Élite Beauté Paris, Élite Beauté), Instagram handles, URLs, codes and numbers unchanged.
- Prices: "5 €" -> "€5", "40,50 €" -> "€40.50". Times stay in 24h ("19h" -> "7pm" is NOT wanted, write "19:00").
- Place names (rue Popincourt, Paris, 75011) stay as they are.
- Translate only; never add, remove or explain content. Return exactly one translation per input, in the same order.`;

const Output = z.object({ translations: z.array(z.string()) });

let client: Anthropic | null = null;

/** Traduit une liste de textes. Renvoie null si la traduction est impossible (pas de clé, erreur, refus). */
export async function translateToEnglish(texts: string[]): Promise<string[] | null> {
  if (!texts.length) return [];
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) return null;
  try {
    client ??= new Anthropic();
    const response = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: "low", format: zodOutputFormat(Output) },
      messages: [{ role: "user", content: JSON.stringify({ texts }) }],
    });
    if (response.stop_reason === "refusal") return null;
    const out = response.parsed_output?.translations;
    return out && out.length === texts.length ? out : null;
  } catch (error) {
    if (error instanceof Anthropic.APIError) console.error(`Traduction indisponible (${error.status}) :`, error.message);
    else console.error("Traduction indisponible :", error);
    return null;
  }
}

export const translationEnabled = () => !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

export type EnJob = { fr: string; oldFr?: string | null; oldEn?: string | null };

// Mémoire de traduction : chaque paire français -> anglais connue est gardée en base.
// Remettre un ancien texte retrouve donc sa traduction, même sans clé, et sans nouvel appel.
const MEMORY_KEY = "translationMemory";

/** Paires FR/EN des textes d'origine du site (champ x + champ xEn), à toute profondeur. */
function defaultPairs(o: unknown, out: Record<string, string> = {}) {
  if (Array.isArray(o)) o.forEach((x) => defaultPairs(x, out));
  else if (o && typeof o === "object") {
    const r = o as Record<string, unknown>;
    for (const [k, v] of Object.entries(r)) {
      const en = r[`${k}En`];
      if (typeof v === "string" && typeof en === "string" && v.trim() && en.trim()) out[v.trim()] = en;
      else defaultPairs(v, out);
    }
  }
  return out;
}

async function loadMemory(): Promise<Record<string, string>> {
  const row = await db.setting.findUnique({ where: { key: MEMORY_KEY } });
  let saved: Record<string, string> = {};
  try {
    saved = row ? JSON.parse(row.value) : {};
  } catch {}
  return { ...defaultPairs(DEFAULTS), ...saved };
}

/**
 * Version anglaise de chaque texte :
 * - texte français inchangé et déjà traduit -> on garde la traduction (aucun appel) ;
 * - texte nouveau ou modifié -> traduit (un seul appel pour tout le lot) ;
 * - traduction impossible -> "" (le site affiche alors le français).
 */
export async function autoEnglish(jobs: EnJob[]): Promise<string[]> {
  const memory = await loadMemory();
  let changed = false;
  const remember = (fr: string, en: string) => {
    const k = fr.trim();
    if (k && en.trim() && memory[k] !== en) {
      memory[k] = en;
      changed = true;
    }
  };
  // Les traductions actuelles rejoignent la mémoire avant d'être remplacées.
  jobs.forEach((j) => j.oldFr && j.oldEn && remember(j.oldFr, j.oldEn));

  const result = jobs.map((j) =>
    !j.fr.trim() ? "" : j.fr === j.oldFr && j.oldEn?.trim() ? j.oldEn : (memory[j.fr.trim()] ?? null),
  );
  const todo = result.map((r, i) => (r === null ? i : -1)).filter((i) => i >= 0);
  if (todo.length) {
    const done = await translateToEnglish(todo.map((i) => jobs[i].fr));
    todo.forEach((i, k) => {
      result[i] = done?.[k] ?? "";
      if (done?.[k]) remember(jobs[i].fr, done[k]);
    });
  }
  if (changed) {
    const value = JSON.stringify(memory);
    await db.setting.upsert({ where: { key: MEMORY_KEY }, create: { key: MEMORY_KEY, value }, update: { value } });
  }
  return result as string[];
}
