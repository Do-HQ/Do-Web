export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function emailError(v: string) {
  if (!v.trim()) return "Enter your email address.";
  if (!isEmail(v)) return "That email doesn't look right. Check for typos.";
  return null;
}
