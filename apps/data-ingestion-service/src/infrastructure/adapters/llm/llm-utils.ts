/**
 * Shared utilities for LLM extraction adapters (GPUStack, Bedrock).
 * Keeps markdown cleaning, JSON parsing/repair and debug output in one place
 * so every provider behaves identically.
 */

/**
 * Clean MinerU markdown to reduce token count before sending to the LLM.
 * Removes image references, HTML details blocks, converts HTML tables to text.
 */
export function cleanMarkdownForLlm(text: string): string {
  return (
    text
      // Convert HTML tables to simple text (td → pipe-separated, tr → newlines)
      .replace(/<table>[\s\S]*?<\/table>/g, (table) =>
        table
          .replace(/<tr>/g, '')
          .replace(/<\/tr>/g, '\n')
          .replace(/<td[^>]*>/g, '')
          .replace(/<\/td>/g, ' | ')
          .replace(/<[^>]+>/g, '')
          .replace(/\|\s*\n/g, '\n')
          .trim(),
      )
      // Remove any remaining HTML tags
      .replace(/<[^>]+>/g, '')
      // Remove markdown image references
      .replace(/!\[.*?\]\(.*?\)\n*/g, '')
      // Remove <details>...</details> blocks (VLM image descriptions)
      .replace(/<details>[\s\S]*?<\/details>\n*/g, '')
      // Remove horizontal rules
      .replace(/^---+\s*$/gm, '')
      // Remove LaTeX/math expressions like ${\mathrm{N}}^{*}$
      .replace(/\$[^$]*\$/g, '')
      // Collapse multiple blank lines
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

/**
 * Parse a raw LLM response into JSON, stripping markdown fences and repairing
 * truncated output when needed. Returns {} if it cannot be recovered.
 */
export function parseLlmJson(content: string): Record<string, any> {
  const jsonStr = content
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim();

  try {
    return JSON.parse(jsonStr);
  } catch {
    const repaired = repairJson(jsonStr);
    if (repaired) return repaired;
    return {};
  }
}

/**
 * Attempt to repair truncated JSON by closing open brackets/braces and
 * dropping trailing incomplete values. Two passes: gentle, then aggressive.
 */
export function repairJson(str: string): Record<string, any> | null {
  try {
    let fixed = str
      .replace(/,\s*"[^"]*"\s*:\s*"[^"]*$/, '') // "key": "incomplete_string
      .replace(/,\s*"[^"]*"\s*:\s*\d*$/, '') // "key": 123 (incomplete)
      .replace(/,\s*"[^"]*"\s*:\s*$/, '') // "key":
      .replace(/,\s*"[^"]*$/, '') // "incomplete_key
      .replace(/,\s*\{\s*"[^"]*"\s*:\s*"[^"]*$/, '') // { "key": "val
      .replace(/,\s*\{\s*"[^"]*$/, '') // { "incomp
      .replace(/,\s*$/, '') // trailing comma
      .trim();

    fixed = closeBrackets(fixed);
    return JSON.parse(fixed);
  } catch {
    // Aggressive: cut at the last complete "}," or "],"
    try {
      const cutPoint = Math.max(str.lastIndexOf('},'), str.lastIndexOf('],'));
      if (cutPoint > 0) {
        const aggressive = closeBrackets(str.substring(0, cutPoint + 1));
        return JSON.parse(aggressive);
      }
    } catch {
      /* fall through */
    }
    return null;
  }
}

function closeBrackets(input: string): string {
  let out = input;
  const opens = { '{': 0, '[': 0 };
  for (const ch of out) {
    if (ch === '{') opens['{']++;
    if (ch === '}') opens['{']--;
    if (ch === '[') opens['[']++;
    if (ch === ']') opens['[']--;
  }
  for (let i = 0; i < opens['{']; i++) out += '}';
  for (let i = 0; i < opens['[']; i++) out += ']';
  return out;
}

/** Save the cleaned prompt to OCR_DEBUG_DIR for manual testing. */
export function saveDebugPrompt(prompt: string): void {
  try {
    const debugDir = process.env.OCR_DEBUG_DIR;
    if (!debugDir) return;
    const fs = require('fs');
    const path = require('path');
    fs.mkdirSync(debugDir, { recursive: true });
    fs.writeFileSync(path.join(debugDir, `prompt_${Date.now()}.txt`), prompt, 'utf-8');
  } catch {
    /* ignore debug errors */
  }
}
