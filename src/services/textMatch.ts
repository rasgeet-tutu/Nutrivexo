/** Small text-matching utilities shared by the ingredient matcher. No external deps. */

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .replace(/[^a-z0-9\s%-]/g, ' ') // drop punctuation except % and -
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Manually-entered or photographed label text often includes both the
 * ingredient list and the Nutrition Facts panel in one block. Nutrition
 * Facts lines ("Calories 180", "Sodium 210mg", ...) aren't comma-separated,
 * so left un-trimmed they'd show up as junk "unmatched ingredient" tokens.
 * This trims the text to just the ingredients portion, when a Nutrition
 * Facts heading is present.
 */
export function extractIngredientsSection(rawText: string): string {
  const boundary = rawText.search(/nutrition\s*facts|nutrition\s*information|amount per serving/i);
  return boundary === -1 ? rawText : rawText.slice(0, boundary);
}

/**
 * Prefixes used for precautionary cross-contact wording on product labels.
 * Some manufacturers include a colon ("May contain: peanuts"); accept both
 * colon-delimited and whitespace-delimited forms.
 */
const PRECAUTIONARY_PREFIX = /\b(?:may contain(?: traces of)?|may be present|(?:made|manufactured|produced|processed|packed) in a facility that also (?:processes|handles)|(?:processed|made|manufactured|produced) on shared equipment(?: with)?|made on equipment that also processes)(?:\s*:\s*|\s+)/gi;

export function extractPrecautionaryStatements(rawText: string): string[] {
  const statements: string[] = [];
  let match: RegExpExecArray | null;
  const pattern = new RegExp(PRECAUTIONARY_PREFIX.source + '([^.;\\n]+)', 'gi');
  while ((match = pattern.exec(rawText)) !== null) {
    const value = normalize(match[1]);
    if (value) statements.push(value);
  }

  // Some labels put the allergen first: "Milk may be present". Treat sentence
  // boundaries as clause boundaries too, not just commas and semicolons.
  const reversePattern = /(?:^|[,;.\n])\s*([^,;.\n]+?)\s+may be present\b/gim;
  while ((match = reversePattern.exec(rawText)) !== null) {
    const value = normalize(match[1]);
    if (value) statements.push(value);
  }
  return Array.from(new Set(statements));
}

/**
 * Splits raw ingredient-label text into candidate tokens. Handles comma-separated
 * lists and nested parenthetical sub-ingredients.
 */
export function tokenizeIngredientList(rawText: string): string[] {
  const ingredientsOnly = extractIngredientsSection(rawText);
  const withoutPrecautionary = ingredientsOnly
    .replace(new RegExp(PRECAUTIONARY_PREFIX.source + '[^.;\\n]+', 'gi'), ' ')
    .replace(/(?:^|[,;.\n])\s*[^,;.\n]+?\s+may be present\b/gim, ' ');
  const withoutHeader = withoutPrecautionary.replace(/ingredients\s*:?/i, '');
  const flattened = withoutHeader.replace(/[()]/g, ',');
  const tokens = flattened
    .split(/[,;\n]/)
    .map((token) => normalize(token))
    .map((token) => token.replace(/^\d+(\.\d+)?%\s*/, '').trim())
    .filter((token) => token.length > 1);
  return Array.from(new Set(tokens));
}

/** Classic Levenshtein edit distance, used for small OCR-typo tolerance. */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prevRow = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i += 1) {
    const currentRow = [i];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      currentRow.push(
        Math.min(
          currentRow[j - 1] + 1, // insertion
          prevRow[j] + 1, // deletion
          prevRow[j - 1] + cost // substitution
        )
      );
    }
    prevRow = currentRow;
  }
  return prevRow[n];
}

/** True when two normalized strings are close enough to count as an OCR-typo match. */
export function isFuzzyMatch(a: string, b: string): boolean {
  if (a === b) return true;
  // OCR confuses these glyphs; normalize them only for fuzzy comparison.
  const canonicalize = (value: string) => value.replace(/0/g, 'o').replace(/[1|]/g, 'l').replace(/5/g, 's');
  const left = canonicalize(a);
  const right = canonicalize(b);
  const maxLen = Math.max(left.length, right.length);
  if (maxLen < 4) return false;
  const distance = levenshtein(left, right);
  // Two edits is a conservative ceiling; longer fuzzy distances create collisions.
  const threshold = maxLen <= 6 ? 1 : 2;
  return distance <= threshold;
}
