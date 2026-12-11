/**
 * Canonical Argentine mobile for WhatsApp: 549 + area code + number (10 national digits).
 * Accepts +54 9 11..., 54 11..., 011 15 ..., 11 ... . Anything that doesn't reduce to 10 national
 * digits is returned as bare digits (and fails isValidPhone).
 */
export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  let d = digits;
  if (d.startsWith("54") && d.length >= 12) d = d.slice(2);
  if (d.startsWith("9") && d.length === 11) d = d.slice(1);
  if (d.startsWith("0")) d = d.slice(1);
  if (d.length === 12) {
    // Old mobile format: area code (2-4 digits) + "15" + number; take the first "15" found after 2, 3 or 4 digits.
    const at = [2, 3, 4].find((i) => d.slice(i, i + 2) === "15");
    if (at !== undefined) d = d.slice(0, at) + d.slice(at + 2);
  }
  return d.length === 10 ? `549${d}` : digits;
}

export const isValidPhone = (raw: string) => /^549\d{10}$/.test(normalizePhone(raw));
