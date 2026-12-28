/** Romanian puts "de" between a number and its noun when the last two digits are 00 or 20–99: "19 zile", "54 de zile", "101 zile". */
export const withDe = (n: number) => (n !== 0 && (n % 100 === 0 || n % 100 >= 20) ? `${n} de` : `${n}`);
