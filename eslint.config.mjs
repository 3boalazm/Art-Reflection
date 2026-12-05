import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import boundaries from "eslint-plugin-boundaries";
import i18next from "eslint-plugin-i18next";

const eslintConfig = [
  ...nextCoreWebVitals,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "src/payload-types.ts",
    ],
  },
  {
    // Pure domain modules (08 §3): no Next.js, Payload or external SDK
    // imports. `service.ts`, `queries.ts`, `adapters/**` and integration
    // tests (which exist specifically to exercise the real Payload/DB
    // behavior those files wrap, F-07) are exempt.
    files: ["src/lib/**/*.ts"],
    ignores: ["src/lib/**/service.ts", "src/lib/**/queries.ts", "src/lib/**/adapters/**", "src/lib/**/*.integration.test.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["next", "next/*"],
              message: "Pure src/lib modules may not import Next.js. Put framework code in a route or service.ts.",
            },
            {
              group: ["payload", "payload/*", "@payloadcms/*"],
              message: "Pure src/lib modules may not import Payload. Put it behind queries.ts or service.ts.",
            },
            {
              group: ["resend", "@upstash/*", "@anthropic-ai/*", "stripe", "@aws-sdk/*"],
              message: "Pure src/lib modules may not import an SDK directly. Put it behind adapters/.",
            },
          ],
        },
      ],
    },
  },
  {
    // No hard-coded user-facing text (F-02, CLAUDE.md "bilingual by design"):
    // JSX text children, plus the attributes that actually render as text
    // to a visitor (alt/title/aria-label/placeholder). Everything else —
    // className, data-*, locale/dir/href and similar technical props — is
    // left alone by only ever considering this fixed attribute list.
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    plugins: { i18next },
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          "jsx-attributes": {
            include: ["alt", "title", "aria-label", "placeholder"],
          },
        },
      ],
    },
  },
  {
    // 05 §1 rule 1 / DS-01: "Lint refuses raw colors outside the tokens."
    // The token file itself (src/styles/globals.css) is a .css file, so it
    // is never matched by these .tsx globs. Physical components set
    // computed geometry and real swatch/wall colors as data-driven inline
    // styles (D14, 05 §1 rule 3) and are exempt for the same reason content
    // data files are: `src/components/content/*-mock-data.ts` and similar
    // `.ts` data modules (06 §3 "Content colors (data, not tokens)") are
    // untouched by this rule on purpose — it only covers `.tsx` render code,
    // where a hardcoded hex would silently bypass the token system.
    // Matches a hex color anywhere in a string (so `bg-[#1a1a1a]` is caught
    // too, not just a bare `"#1a1a1a"`), not just "some" false positives:
    // CLAUDE.md's own convention of never hardcoding a literal number or
    // code (05 §3) means a plain-digit span like "#100245" (an order
    // number) is not expected to appear as a literal string in source
    // either, so this is not narrowed further to require a non-digit
    // hex letter.
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    ignores: ["src/components/physical/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/#(?:[0-9a-fA-F]{3}){1,2}\\b/]",
          message: "No raw hex colors in component code — add a token to DESIGN.md and src/styles/globals.css instead (DS-01).",
        },
        {
          selector: "TemplateElement[value.raw=/#(?:[0-9a-fA-F]{3}){1,2}\\b/]",
          message: "No raw hex colors in component code — add a token to DESIGN.md and src/styles/globals.css instead (DS-01).",
        },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": [
        { type: "route", pattern: "src/app/**" },
        { type: "adapter", pattern: "src/lib/*/adapters/**" },
        { type: "lib", pattern: "src/lib/**" },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "allow",
          policies: [
            {
              from: { element: { type: "route" } },
              disallow: [
                {
                  to: { element: { type: "adapter" } },
                  message: "A route may not import an adapter directly — call its service or queries module instead.",
                },
              ],
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
