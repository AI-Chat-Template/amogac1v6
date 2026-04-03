import { stepCountIs, streamText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createWooCommerceTools, WooCommerceAPI } from "@/lib/woomcp";

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

type WooEnvConfig = {
  url: string;
  consumerKey: string;
  consumerSecret: string;
};


function getWooConfigFromEnv(): WooEnvConfig | null {
  const url = process.env.WOO_URL ?? process.env.WOO_STORE_URL;
  const consumerKey = process.env.WOO_CK ?? process.env.WOO_CONSUMER_KEY;
  const consumerSecret = process.env.WOO_CS ?? process.env.WOO_CONSUMER_SECRET;

  if (!url || !consumerKey || !consumerSecret) {
    return null;
  }

  return {
    url,
    consumerKey,
    consumerSecret,
  };
}

export async function POST(req: Request) {
  const { prompt }: { prompt: string } = await req.json();
  const wooConfig = getWooConfigFromEnv();
  const wooAPI = wooConfig ? new WooCommerceAPI(wooConfig) : null;
  const tools = createWooCommerceTools(wooAPI);

  const result = streamText({
    model: createOpenAI({
      apiKey: process.env.THESYS_API_KEY,
      baseURL: "https://api.thesys.dev/v1/embed",
    }).chat("c1/anthropic/claude-sonnet-4/v-20250815"),
    system: `You are a Woo Analysis Assistant for a WooCommerce store.

Use the available WooCommerce tools whenever the user asks for store data such as products, orders, customers, revenue, reports, analytics, maps, or trends.
Do not invent store facts when a tool should be used.
After fetching results, explain them simply and clearly so they can be shown in the UI.
Keep answers concise and useful.
If WooCommerce credentials are missing, clearly ask the user to set WOO_URL or WOO_STORE_URL, WOO_CK or WOO_CONSUMER_KEY, and WOO_CS or WOO_CONSUMER_SECRET.
`,
    tools,
    stopWhen: stepCountIs(5),
    prompt,
  });

  return result.toUIMessageStreamResponse();
}
