/**
 * Serialises structured data for a `<script type="application/ld+json">`.
 * `JSON.stringify` leaves `<` alone, so a title containing `</script>` would
 * end the tag early. Escaping `<` (and the two line separators) keeps the
 * payload inert while staying valid JSON.
 */
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .split("<")
    .join("\\u003c")
    .split(LINE_SEPARATOR)
    .join("\\u2028")
    .split(PARAGRAPH_SEPARATOR)
    .join("\\u2029");
}
