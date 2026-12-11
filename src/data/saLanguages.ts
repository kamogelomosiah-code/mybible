/** South African languages the AI can translate summaries into (English first, as written). */
export const SA_LANGUAGES = ['English', 'Afrikaans', 'isiZulu', 'isiXhosa', 'Sesotho', 'Setswana', 'Sepedi'] as const;
export type SaLanguage = (typeof SA_LANGUAGES)[number];
