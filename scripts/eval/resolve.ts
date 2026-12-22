import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

/**
 * Damit das Messskript den Code der App direkt benutzen kann: Node kennt weder `@/` noch Importe ohne Endung.
 * Gemessen wird so immer genau das, was die App tut.
 */
const SRC = new URL("../../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    const local = specifier.startsWith("@/")
      ? new URL(specifier.slice(2), SRC)
      : specifier.startsWith(".") && context.parentURL
        ? new URL(specifier, context.parentURL)
        : null;
    const file = local && new URL(`${local.href}.ts`);
    return next(file && existsSync(file) ? file.href : specifier, context);
  },
});
