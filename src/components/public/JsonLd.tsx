/* THE STRUCTURED-DATA VOICE — one quiet server component that speaks
   a page's JSON-LD into the document. Only what the visible page
   truly states is ever passed in. */
export function JsonLd({
  data,
}: {
  data: Record<string, unknown> | Record<string, unknown>[];
}) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
