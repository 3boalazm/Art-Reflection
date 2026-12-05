/**
 * Masks for values that must stay out of logs and traces but are still
 * useful to see the shape of (CLAUDE.md: "mask phones and emails"). Never
 * log the real value — only the masked form these return.
 */

/** `01234567890` -> `0123****890`. Keeps enough to spot a customer by phone
 * in support conversation without exposing the dialable number. */
export function maskPhone(phone: string): string {
  const digits = phone.trim();
  if (digits.length <= 7) {
    return "*".repeat(digits.length);
  }
  const head = digits.slice(0, 4);
  const tail = digits.slice(-3);
  return `${head}${"*".repeat(digits.length - head.length - tail.length)}${tail}`;
}

/** `jane.doe@example.com` -> `j***@example.com`. */
export function maskEmail(email: string): string {
  const atIndex = email.indexOf("@");
  if (atIndex <= 0) {
    return "*".repeat(email.length);
  }
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex);
  const visible = local.slice(0, 1);
  return `${visible}${"*".repeat(Math.max(local.length - 1, 1))}${domain}`;
}
