export type Delivery = "sent" | "skipped" | "failed";

/** Sends a plain-text Telegram message. Missing secrets are logged and skipped, never fatal. */
export async function deliverTelegram(text: string, env: NodeJS.ProcessEnv = process.env): Promise<Delivery> {
  const token = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();
  const dry = env.DRY_RUN === "1" || env.DRY_RUN === "true";
  if (dry || !token || !chatId) {
    if (!token || !chatId) console.log("[telegram] TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing. Logging the message instead of sending.");
    else console.log("[telegram] dry run. Not sending.");
    console.log(text);
    console.log("");
    return "skipped";
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      console.error(`[telegram] send failed (${response.status}). The message stays queued.`);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error(`[telegram] send failed (${error instanceof Error ? error.message : "network"}). The message stays queued.`);
    return "failed";
  }
}
