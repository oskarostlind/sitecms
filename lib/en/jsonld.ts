import { aggregateOfferJsonLd, type JsonLd, SITE_NAME, SITE_URL } from "../seo";
import { EN_ENTITY_DESCRIPTION, enFeatureList } from "./facts";

/**
 * SoftwareApplication-noden för de engelska sidorna. Samma @id överallt
 * (`/en#software`), så att /en och ramverkssidorna beskriver samma entitet.
 */
export function enSoftwareJsonLd(): JsonLd {
  return {
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/en#software`,
    name: SITE_NAME,
    url: `${SITE_URL}/en`,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "en",
    description: EN_ENTITY_DESCRIPTION,
    featureList: enFeatureList(),
    offers: aggregateOfferJsonLd(),
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}
