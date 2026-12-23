import { headers } from "next/headers";
export async function JsonLd({ data }: { data: object }) {
  // "<" is escaped, so product text can never close the script tag.
  return <script type="application/ld+json" nonce={(await headers()).get("x-nonce") ?? undefined} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
