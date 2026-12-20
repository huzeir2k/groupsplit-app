export type ParsedAmount = { value: number; error?: undefined } | { value?: undefined; error: string };

const GROUPED = /^[1-9]\d{0,2}(,\d{3})+$/;

/**
 * Read an amount typed by a person, in either 1,250.50 or 1.250,50 style.
 * Anything that could mean two different numbers is an error, never a guess.
 */
export function parseAmount(text: string, decimals: number = 2): ParsedAmount {
  const input = text.replace(/\s/g, '');
  if (!input) return { error: 'Enter an amount' };
  if (!/^[\d.,]+$/.test(input) || !/\d/.test(input)) return { error: 'Use numbers only' };

  const lastDot = input.lastIndexOf('.');
  const lastComma = input.lastIndexOf(',');
  let whole = input;
  let fraction = '';

  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: the last one is the decimal separator, the other groups thousands
    const split = Math.max(lastDot, lastComma);
    whole = input.slice(0, split);
    fraction = input.slice(split + 1);
    const normalised = lastComma > lastDot ? whole.replace(/\./g, ',') : whole;
    const mixed = lastComma > lastDot ? whole.includes(',') : whole.includes('.');
    if (mixed || !GROUPED.test(normalised)) return { error: 'Check the commas and dots' };
    whole = normalised.replace(/,/g, '');
  } else if (GROUPED.test(input)) {
    whole = input.replace(/,/g, '');
  } else if (/^[1-9]\d{0,2}(\.\d{3}){2,}$/.test(input)) {
    whole = input.replace(/\./g, '');
  } else if (lastDot >= 0 || lastComma >= 0) {
    const parts = input.split(/[.,]/);
    if (parts.length > 2) return { error: 'Check the commas and dots' };
    [whole, fraction] = parts;
    if (/^[1-9]\d{0,2}$/.test(whole) && fraction.length === 3) {
      return { error: `Unclear amount. For thousands, type ${whole}${fraction}` };
    }
  }

  if (fraction.length > decimals) {
    return {
      error: decimals === 0 ? "This currency doesn't use decimals" : `Use at most ${decimals} decimals`,
    };
  }
  return { value: Number(`${whole || '0'}.${fraction || '0'}`) };
}
