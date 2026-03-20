export interface ScraperOptions {
    /** Whether to run the browser in headless mode. Default: true */
    headless?: boolean;
    /** Maximum time in ms to wait for the AI response. Default: 60000 */
    timeout?: number;
    /** Path to store persistent context data. If not provided, a temporary directory is used. */
    userDataDir?: string;
}

export interface ScraperResult {
    /** The original query/prompt */
    query: string;
    /** The AI-generated response text */
    response: string;
    /** ISO timestamp of when the result was captured */
    timestamp: string;
}
