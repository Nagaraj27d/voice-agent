import { DeepgramClient } from "@deepgram/sdk";

export function getDeepgramClient() {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error("DEEPGRAM_API_KEY is not set in environment variables");
  }
  return new DeepgramClient({ apiKey });
}
