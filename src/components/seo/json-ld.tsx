interface JsonLdProps {
  readonly data: object | readonly object[];
}

/**
 * Emits serialized JSON-LD structured data with `<` escaped safely so untrusted
 * database strings can never terminate an inline script element cleanly.
 */
export function JsonLd({ data }: JsonLdProps) {
  const serialized = JSON.stringify(data).replaceAll("<", "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialized }}
    />
  );
}
