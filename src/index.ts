import { scrapeAIMode } from "./scraper.js";
import { closeBrowser } from "./browser.js";
import type { ScraperOptions } from "./types.js";

/**
 * Generates text using Google AI Mode by scraping the search results.
 * 
 * @param prompt - The string question or prompt to ask
 * @param options - Configuration including timeout and headless mode.
 * @returns A promise resolving to the string response.
 */
export async function generateText(prompt: string, options?: ScraperOptions): Promise<string> {
    if (typeof prompt !== 'string') {
        throw new TypeError("generateText requires a valid string prompt");
    }

    try {
        const result = await scrapeAIMode(prompt, options);
        return result.response;
    } finally {
        // Once completed, let's make sure the browser is gracefully cleaned up
        // for standard library usage to not hang processes.
        await closeBrowser();
    }
}

export const GoogleAiMode = {
    generateText
};

export default GoogleAiMode;
export * from "./types.js";
