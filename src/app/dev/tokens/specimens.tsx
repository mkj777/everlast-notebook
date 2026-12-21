import type { CSSProperties, ReactNode } from "react";
import type { ContrastPair, Token } from "./token-doc";

export function TokenGroup({
  title,
  tokens,
  children,
}: {
  title: string;
  tokens: Token[];
  children?: ReactNode;
}) {
  // Breiten brauchen die ganze Zeile, sonst schneidet die Spalte die Balken ab.
  const wide = tokens.some(({ name }) => name.startsWith("--container-"));

  return (
    <section className="grid grid-cols-1 gap-6">
      <h2 className="text-heading">{title}</h2>
      <ul
        className={`grid grid-cols-1 gap-x-8 gap-y-6 ${wide ? "" : "tablet:grid-cols-2 desktop:grid-cols-3"}`}
      >
        {tokens.map((token) => (
          <li key={token.name} className="grid grid-cols-1 content-start gap-2">
            <Specimen token={token} />
            <div className="grid gap-1 text-label">
              <code className="font-semibold wrap-anywhere">{token.name}</code>
              <code className="text-caption wrap-anywhere text-ink-muted">
                {token.value}
              </code>
              <code className="text-caption wrap-anywhere text-ink-muted">
                {token.utility}
              </code>
              <p>{token.usage.replaceAll("`", "")}</p>
            </div>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

/** Zeigt den Wert so, wie er wirkt. Was sich nicht zeigen lässt, bleibt Text. */
function Specimen({ token: { name } }: { token: Token }) {
  const value = `var(${name})`;
  const box = "h-16 rounded-control";

  if (name.startsWith("--color-"))
    return <div className={`${box} border`} style={{ background: value }} />;

  if (name.startsWith("--background-image-"))
    return (
      <p className="rounded-control bg-surface p-4 font-source text-quote">
        <span
          className="box-decoration-clone px-1"
          style={{ backgroundImage: value }}
        >
          Ruhepausen von mindestens 30 Minuten
        </span>
      </p>
    );

  if (/^--text-[a-z]+$/.test(name))
    return <TextSample style={textStyle(name)} />;
  if (name.startsWith("--font-weight-"))
    return <TextSample style={{ fontWeight: value }} />;
  if (name.startsWith("--font-"))
    return <TextSample style={{ fontFamily: value }} />;

  if (name.startsWith("--spacing-") || name.startsWith("--container-"))
    return (
      <div
        className="h-4 max-w-full rounded-page bg-accent"
        style={{ width: value }}
      />
    );

  if (name.startsWith("--radius-"))
    return (
      <div
        className="size-16 border border-line-strong bg-surface"
        style={{ borderRadius: value }}
      />
    );

  if (name.startsWith("--shadow-"))
    return (
      <div className="bg-surface-sunken p-6">
        <div className="h-16 bg-surface" style={{ boxShadow: value }} />
      </div>
    );

  if (name === "--animate-mark")
    return (
      <p className="group rounded-control bg-surface p-4" tabIndex={0}>
        <span className="bg-marker bg-no-repeat px-1 group-hover:animate-mark group-focus:animate-mark">
          Maus oder Fokus streicht an
        </span>
      </p>
    );
  if (name === "--animate-busy")
    return (
      <div className="h-4 rounded-page bg-busy" style={{ animation: value }} />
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
    fontWeight: `var(${name}--font-weight, 400)`,
    fontFamily: name === "--text-quote" ? "var(--font-source)" : undefined,
  };
}

function TextSample({ style }: { style: CSSProperties }) {
  return (
    <p className="rounded-control bg-surface p-4 wrap-anywhere" style={style}>
      Größe Il1 O0 ß „Seite 6“
    </p>
  );
}

function MotionSample({ style }: { style: CSSProperties }) {
  return (
    <div className="group rounded-control bg-surface p-4" tabIndex={0}>
      <div
        className="h-4 w-1/4 rounded-page bg-accent transition-[width] group-hover:w-full group-focus:w-full"
        style={style}
      />
    </div>
  );
}

export function Contrasts({ pairs }: { pairs: ContrastPair[] }) {
  return (
    <div className="grid gap-4">
      <h3 className="text-title">Kontraste</h3>
      <ul className="grid grid-cols-1 gap-2 tablet:grid-cols-2 desktop:grid-cols-4">
        {pairs.map(({ foreground, background, ratio, minimum }) => (
          <li
            key={`${foreground} ${background}`}
            className="flex min-h-target items-center justify-between gap-3 rounded-control px-3 py-2 text-label"
            style={{
              background: `var(--color-${background})`,
              color: minimum > 3 ? `var(--color-${foreground})` : undefined,
            }}
          >
            {minimum === 3 ? (
              <span
                className="rounded-control border-2 px-2 py-1"
                style={{ borderColor: `var(--color-${foreground})` }}
              >
                {foreground} auf {background}
              </span>
            ) : (
              <span>
                {foreground} auf {background}
              </span>
            )}
            <span className="tabular-nums">{ratio.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
