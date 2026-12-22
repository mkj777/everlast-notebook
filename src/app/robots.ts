import type { MetadataRoute } from "next";

/** Lesen kann ohne Anmeldung nur, was der Proxy freigibt: die Landingpage und die Login-Seite. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" } };
}
