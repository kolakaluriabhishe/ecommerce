import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DesiCart Delivery Partner",
    short_name: "DesiCart Rider",
    description:
      "Mobile-first delivery assignments, OTP/photo POD, and COD reconciliation for DesiCart partners.",
    start_url: "/delivery",
    display: "standalone",
    background_color: "#FAF8F5",
    theme_color: "#B84315",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
