/** Formulare schicken Zeilenumbrüche als CRLF, gespeichert und verglichen wird mit LF. */
export const einheitlich = (text: string) => text.replaceAll("\r\n", "\n").trim();
