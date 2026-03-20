/**
 * Formats the raw payload text to clear extra whitespace.
 */
export function parseResponse(rawText: string): string {
    return rawText
        .replace(/\r\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
