/**
 * Läuft die App auf einem Server im Internet? Dann darf niemand sie im Browser einrichten,
 * sonst würde der erste Besucher Inhaber. Gesetzt im Dockerfile.
 */
export const istOeffentlich = () => process.env.OEFFENTLICH === "1";
