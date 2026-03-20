import { chromium, type BrowserContext } from "patchright";
import type { ScraperOptions } from "./types.js";
import { join } from "path";
import { tmpdir } from "os";

let context: BrowserContext | null = null;

/**
 * Launches an internal persistent context to avoid Google detection mechanisms.
 */
export async function launchBrowser(options: ScraperOptions = {}): Promise<BrowserContext> {
    if (context) return context;

    const userDataDir = options.userDataDir || join(tmpdir(), "google-ai-mode-npm-profile");
    // Lib defaults to true for headless
    const headless = options.headless ?? true;

    context = await chromium.launchPersistentContext(userDataDir, {
        headless,
        viewport: { width: 1280, height: 800 },
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });

    return context;
}

/**
 * Closes the browser cleanly.
 */
export async function closeBrowser(): Promise<void> {
    if (context) {
        try {
            await context.close();
        } catch {
            // Ignore errors if context is already closed
        }
        context = null;
    }
}
