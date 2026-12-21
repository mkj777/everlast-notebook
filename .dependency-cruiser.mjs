/**
 * Schichtgrenzen des Domain-Driven Design. Begründung: docs/decisions/003-architecture.md
 *
 * Die inneren Schichten haben eine Erlaubnisliste statt einer Verbotsliste: Ein neues
 * Paket ist dort verboten, bis es jemand bewusst einträgt.
 *
 * @type {import("dependency-cruiser").IConfiguration}
 */
const config = {
  forbidden: [
    {
      name: "domain-ist-rein",
      comment: "Die Fachschicht importiert nur sich selbst, keine Pakete.",
      severity: "error",
      from: {
        path: "^src/modules/([^/]+)/domain/",
        pathNot: "[.]test[.]tsx?$",
      },
      to: { pathNot: "^src/modules/$1/domain/" },
    },
    {
      name: "application-nur-ueber-ports",
      comment:
        "Anwendungsfälle kennen die eigene Fachschicht und die Anwendungsschicht anderer Fachbereiche. Alles andere läuft über Ports.",
      severity: "error",
      from: {
        path: "^src/modules/([^/]+)/application/",
        pathNot: "[.]test[.]tsx?$",
      },
      to: {
        pathNot: ["^src/modules/$1/domain/", "^src/modules/[^/]+/application/"],
      },
    },
    {
      name: "infrastructure-kennt-keine-oberflaeche",
      comment: "Adapter hängen nicht von Routen oder UI-Komponenten ab.",
      severity: "error",
      from: { path: "^src/modules/[^/]+/infrastructure/" },
      to: { path: "^src/", pathNot: "^src/modules/" },
    },
    {
      name: "infrastructure-nutzt-andere-nur-ueber-application",
      comment:
        "Adapter nutzen einen anderen Fachbereich nur über dessen Anwendungsschicht.",
      severity: "error",
      from: {
        path: "^src/modules/([^/]+)/infrastructure/",
        pathNot: "[.]test[.]tsx?$",
      },
      to: {
        path: "^src/modules/[^/]+/(domain|infrastructure)/",
        pathNot: "^src/modules/$1/",
      },
    },
    {
      name: "adapter-nur-in-app-verdrahten",
      comment:
        "Nur Next.js-Einstiegspunkte (src/app, src/proxy.ts) wählen Adapter aus. UI-Komponenten könnten sonst Server-Code in den Browser ziehen.",
      severity: "error",
      from: {
        path: "^src/",
        pathNot: [
          "^src/app/",
          "^src/proxy[.]ts$",
          "^src/modules/[^/]+/infrastructure/",
          "[.]test[.]tsx?$",
        ],
      },
      to: { path: "^src/modules/[^/]+/infrastructure/" },
    },
    {
      name: "keine-datei-ausserhalb-der-schichten",
      comment:
        "Dateien in einem Fachbereich liegen in domain, application oder infrastructure, sonst greift keine der Regeln oben.",
      severity: "error",
      from: {
        path: "^src/modules/",
        pathNot: "^src/modules/[^/]+/(domain|application|infrastructure)/",
      },
      to: {},
    },
    {
      name: "kein-import-ausserhalb-der-schichten",
      comment:
        "Fängt falsch abgelegte Dateien, die selbst nichts importieren, beim Import.",
      severity: "error",
      from: {},
      to: {
        path: "^src/modules/",
        pathNot: "^src/modules/[^/]+/(domain|application|infrastructure)/",
      },
    },
    {
      name: "keine-verwaiste-datei-ausserhalb-der-schichten",
      comment: "Fängt falsch abgelegte Dateien ohne jeden Import.",
      severity: "error",
      from: {
        orphan: true,
        path: "^src/modules/",
        pathNot: "^src/modules/[^/]+/(domain|application|infrastructure)/",
      },
      to: {},
    },
    {
      name: "keine-zyklen",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    // Auch `import type` zählt: Eine Fachschicht mit Supabase-Typen ist nicht unabhängig.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};

export default config;
