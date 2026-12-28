/**
 * A typed donation in minor units (cents, bani), or null. Comma or dot is the decimal mark, at most 2 decimals; nothing is
 * stripped or rounded ("1.000" is refused, not guessed). Built from the string's parts: 12.55 * 100 is not 1255.
 */
export const parseAmount = (raw: string): number | null => {
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(raw.trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : null;
};
