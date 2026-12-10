/**
 * Product search for the sales screen, done in the browser over the whole
 * catalog. Ignores case and accents, and tolerates one typo per word of at
 * least 4 letters ("sampoo" finds "Shampoo", "cera liqida" finds
 * "Cera Líquida"). Every word typed must match some word of the product.
 */

export const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

const words = (text) => normalize(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Edit distance where swapping two neighbouring letters ("crea" / "cera")
 * also counts as one typo (optimal string alignment). Gives up, returning
 * max + 1, once every path exceeds `max`.
 */
const distance = (a, b, max) => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let beforePrevious = null;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
      }
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > max) return max + 1;
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length];
};

// 0 = the word starts with the token, 1 = one typo away, null = no match
const matchWord = (token, word) => {
  if (word.startsWith(token)) return 0;
  if (token.length < 4) return null;
  // A typo in a whole word, or in the beginning of a longer word
  if (distance(token, word, 1) <= 1) return 1;
  if (word.length > token.length && distance(token, word.slice(0, token.length), 1) <= 1) return 1;
  return null;
};

/**
 * Products matching every word of `query`, best first (fewer typos, then
 * name), at most `limit`. An empty query matches nothing.
 *
 * @param {Array<{name: string, capacity?: string}>} products
 */
export function searchProducts(products, query, limit = 30) {
  const tokens = words(query);
  if (tokens.length === 0) return [];

  const results = [];
  for (const product of products) {
    const productWords = words(`${product.name} ${product.capacity ?? ""}`);
    let typos = 0;
    const matchesAll = tokens.every((token) => {
      let best = null;
      for (const word of productWords) {
        const score = matchWord(token, word);
        if (score !== null && (best === null || score < best)) best = score;
        if (best === 0) break;
      }
      if (best === null) return false;
      typos += best;
      return true;
    });
    if (matchesAll) results.push({ product, typos });
  }

  results.sort((a, b) => a.typos - b.typos || a.product.name.localeCompare(b.product.name, "es"));
  return results.slice(0, limit).map(({ product }) => product);
}
