import { describe, expect, it } from "vitest";

import { serializeJsonLd } from "./json-ld";

describe("serializeJsonLd", () => {
  it("cannot be closed early by a script tag in the data", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>" });
  });

  it("round-trips ordinary data, including Arabic", () => {
    const data = { "@type": "Product", name: "نيل عند الغروب", n: 3 };
    expect(JSON.parse(serializeJsonLd(data))).toEqual(data);
  });
});
