import type { CSSProperties, ReactNode } from "react";
import type { ContrastPair, Token } from "./token-doc";

export function TokenGroup({
  title,
  tokens,
}: {
  title: string;
  tokens: Token[];
}) {
  // Schrift und Breiten brauchen die ganze Zeile, der Rest steht im Raster.
  const wide = tokens.some(({ name }) => /^--(text|container)-/.test(name));

  return (
    <Group title={title}>
      <ul
        className={`grid gap-x-8 gap-y-12 ${wide ? "grid-cols-1" : "grid-cols-2 tablet:grid-cols-3 desktop:grid-cols-4"}`}
      >
        {tokens
          .filter(({ name }) => !isPartOfTextToken(name))
          .map((token) => (
            <li
              key={token.name}
              className="grid grid-cols-1 content-start gap-4"
            >
              <Specimen token={token} />
              <div className="grid gap-1 text-caption">
                <span className="wrap-anywhere">{token.name.slice(2)}</span>
                {valuesOf(token, tokens).map((value) => (
                  <span key={value} className="wrap-anywhere text-ink-muted">
                    {value}
                  </span>
                ))}
              </div>
            </li>
          ))}
      </ul>
    </Group>
  );
}

/** `--text-body--line-height` gehört zu `--text-body` und steht dort mit dabei. */
function isPartOfTextToken(name: string): boolean {
  return /^--text-[a-z]+--/.test(name);
}

function valuesOf({ name, value }: Token, tokens: Token[]): string[] {
  const parts = tokens.filter((token) => token.name.startsWith(`${name}--`));
  return [
    value,
    ...parts.map((part) => `${part.name.slice(name.length + 2)} ${part.value}`),
  ];
}

/** Zeigt den Wert so, wie er wirkt. Was sich nicht zeigen lässt, bleibt Text. */
function Specimen({ token: { name } }: { token: Token }) {
  const value = `var(${name})`;

  if (name.startsWith("--color-"))
    return <div className="h-24 border" style={{ background: value }} />;

  if (name.startsWith("--background-image-"))
    return (
      <div
        className="h-24 bg-cover bg-center"
        style={{ backgroundImage: value }}
      />
    );

  if (name.startsWith("--text-")) return <TextSample style={textStyle(name)} />;
  if (name.startsWith("--font-weight-"))
    return <TextSample style={{ fontWeight: value }} />;
  if (name.startsWith("--font-"))
    return <TextSample style={{ fontFamily: value }} />;

  if (name.startsWith("--spacing-") || name.startsWith("--container-"))
    return (
      <div className="h-4 max-w-full bg-line-strong" style={{ width: value }} />
    );

  if (name.startsWith("--radius-"))
    return (
      <div className="size-24 bg-accent" style={{ borderRadius: value }} />
    );

  if (name.startsWith("--shadow-"))
    return (
      <div className="grid h-24 place-items-center bg-wood bg-grain bg-cover">
        <div className="size-12 bg-paper" style={{ boxShadow: value }} />
      </div>
    );

  if (name === "--animate-mark")
    return (
      <p
        className="group bg-paper px-4 py-6 text-paper-ink outline-offset-4"
        tabIndex={0}
      >
        <mark className="bg-citation-paper bg-marker bg-no-repeat group-hover:animate-mark group-focus:animate-mark">
          mindestens 30 Minuten
        </mark>
      </p>
    );
  if (name === "--animate-busy")
    return (
      <div className="h-joint overflow-hidden bg-line">
        <div
          className="w-1/3 border-t-2 border-busy"
          style={{ animation: value }}
        />
      </div>
    );

  if (name.startsWith("--transition-duration-"))
    return <MotionSample style={{ transitionDuration: value }} />;
  if (name.startsWith("--ease-"))
    return (
      <MotionSample
        style={{ transitionDuration: "1s", transitionTimingFunction: value }}
      />
    );

  return null;
}

function textStyle(name: string): CSSProperties {
  return {
    fontSize: `var(${name})`,
    lineHeight: `var(${name}--line-height)`,
    letterSpacing: `var(${name}--letter-spacing, normal)`,
    fontWeight: `var(${name}--font-weight, var(--font-weight-normal))`,
  };
}

function TextSample({ style }: { style: CSSProperties }) {
  return (
    <p className="wrap-anywhere" style={style}>
      Größe zählt
    </p>
  );
}

function MotionSample({ style }: { style: CSSProperties }) {
  return (
    <div className="group py-6 outline-offset-4" tabIndex={0}>
      <div
        className="h-joint w-1/4 bg-ink transition-[width] group-hover:w-full group-focus:w-full"
        style={style}
      />
    </div>
  );
}

export function Contrasts({ pairs }: { pairs: ContrastPair[] }) {
  return (
    <Group title="Kontraste">
      <ul className="grid grid-cols-1 gap-joint tablet:grid-cols-3 desktop:grid-cols-4">
        {pairs.map(({ foreground, background, ratio }) => (
          <li
            key={`${foreground} ${background}`}
            className="flex min-h-target items-center justify-between gap-4 border px-4 py-3 text-caption"
            style={{
              background: `var(--color-${background})`,
              color: `var(--color-${foreground})`,
            }}
          >
            {foreground} auf {background}
            <span className="tabular-nums">
              {ratio.toLocaleString("de", { minimumFractionDigits: 2 })}
            </span>
          </li>
        ))}
      </ul>
    </Group>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-12 desktop:grid-cols-[var(--container-rail)_minmax(0,1fr)]">
      <h2 className="text-title">{title}</h2>
      {children}
    </section>
  );
}
