import { defaultSchema } from "rehype-sanitize";

/**
 * Schema do rehype-sanitize estendido para preservar deeplinks oficiais `talespire://`
 * em conteúdos Markdown (Compêndio e Escudo do Mestre).
 */
export const taleSpireMarkdownSanitizeSchema = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: [
      ...(defaultSchema.protocols?.href ?? ["http", "https", "mailto"]),
      "talespire",
    ],
  },
};
