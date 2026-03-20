import type { Page } from "patchright";
import { launchBrowser, closeBrowser } from "./browser.js";
import { parseResponse } from "./parser.js";
import type { ScraperOptions, ScraperResult } from "./types.js";

const AI_MODE_BASE_URL = "https://www.google.com/search?udm=50";

function buildSearchUrl(prompt: string): string {
    return `${AI_MODE_BASE_URL}&q=${encodeURIComponent(prompt)}`;
}

/**
 * Core scraping logic to establish session and extract output.
 */
export async function scrapeAIMode(
    prompt: string,
    options: ScraperOptions = {}
): Promise<ScraperResult> {
    if (!prompt || !prompt.trim()) {
        throw new Error("Prompt cannot be empty.");
    }

    const timeoutMs = options.timeout ?? 60_000;
    const context = await launchBrowser(options);
    const page = await context.newPage();

    let resolved = false;

    try {
        await page.goto(AI_MODE_BASE_URL, { waitUntil: "domcontentloaded", timeout: 30_000 });
        await dismissConsentScreens(page);
        
        // Random short delay to simulate normal user
        await page.waitForTimeout(1000 + Math.random() * 500);

        const searchUrl = buildSearchUrl(prompt.trim());
        
        await page.goto(searchUrl, { 
            waitUntil: "domcontentloaded", 
            timeout: 30_000,
            referer: AI_MODE_BASE_URL
        });

        await waitForResponse(page, timeoutMs);
        const result = await extractResponse(page, prompt.trim());
        resolved = true;
        
        return result;

    } catch (error: any) {
        throw new Error(`GoogleAiMode scraping failed: ${error.message}`);
    } finally {
        await page.close();
        if (resolved) {
            // we clean up the browser context directly when using the main simple API
            // users of advanced APIs could manually close it if we exposed one.
        }
    }
}

async function dismissConsentScreens(page: Page): Promise<void> {
    const consentSelectors = [
        'button:has-text("Accept all")',
        'button:has-text("Accept All")',
        'button:has-text("I agree")',
        'button:has-text("Agree")',
        'button:has-text("Accept")',
        '[aria-label="Accept all"]',
        '#L2AGLb',
        'form[action*="consent"] button',
    ];

    for (const selector of consentSelectors) {
        try {
            const button = page.locator(selector).first();
            if (await button.isVisible({ timeout: 500 })) {
                await button.click();
                await page.waitForTimeout(1000);
                return;
            }
        } catch {
            // Next
        }
    }
}

async function waitForResponse(page: Page, timeout: number): Promise<void> {
    const mainColSelector = '[data-container-id="main-col"]';

    try {
        await page.waitForSelector(mainColSelector, { state: "attached", timeout });
    } catch {
        const currentUrl = page.url();
        const pageText = await page.locator("body").innerText().catch(() => "");

        if (currentUrl.includes("/sorry/")) {
            throw new Error("CAPTCHA detected (/sorry/ page). Session flagged.");
        }

        if (pageText.includes("AI Mode is not currently available")) {
            throw new Error("Google blocked access to AI Mode. Required active Google Login or undetected session.");
        }

        throw new Error(`Response container (${mainColSelector}) did not appear within timeout.`);
    }

    let previousText = "";
    let stableCount = 0;
    const pollInterval = 1_000;
    const stableThreshold = 3;
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
        await page.waitForTimeout(pollInterval);

        const currentText = await page
            .locator(mainColSelector)
            .first()
            .innerText()
            .catch(() => "");

        if (currentText.length > 0 && currentText === previousText) {
            stableCount++;
            if (stableCount >= stableThreshold) {
                return; // stabilized
            }
        } else {
            stableCount = 0;
        }

        previousText = currentText;
    }

    if (previousText.length === 0) {
        throw new Error(`AI response did not load within ${timeout}ms.`);
    }
}

async function extractResponse(page: Page, query: string): Promise<ScraperResult> {
    const mainColSelector = '[data-container-id="main-col"]';
    const mainCol = page.locator(mainColSelector).first();

    const rawText = await mainCol.evaluate((el: any) => {
        const links = el.querySelectorAll('a');
        links.forEach((link: any) => link.remove());
        
        const sourceCards = el.querySelectorAll('div[data-ved]:not([data-ved=""]):has(img.lXbsme), div > span.wJwe6c, div.Fwa2Od');
        sourceCards.forEach((card: any) => card.remove());

        const potentialChips = el.querySelectorAll('div[role="link"], div[jsaction*="click"]');
        potentialChips.forEach((chip: any) => {
             if (chip.querySelector('img') && chip.querySelector('span')) {
                 chip.remove();
             }
        });
        
        const citations = el.querySelectorAll('sup');
        citations.forEach((cit: any) => cit.remove());

        return el.innerText || "";
    }).catch(() => "");

    if (!rawText.trim()) {
        throw new Error("Extracted response remains empty.");
    }

    return {
        query,
        response: parseResponse(rawText),
        timestamp: new Date().toISOString(),
    };
}
