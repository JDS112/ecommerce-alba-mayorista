export const normalizePhone = (raw: string) => raw.replace(/\D/g, "");

export function isValidPhone(raw: string) {
  const n = normalizePhone(raw).length;
  return n >= 8 && n <= 15;
}
