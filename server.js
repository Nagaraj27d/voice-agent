const { createServer } = require("http");
const { parse } = require("url");
const next = require("next");
const { WebSocketServer } = require("ws");
const { DeepgramClient } = require("@deepgram/sdk");

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error("Error handling request:", err);
      res.statusCode = 500;
      res.end("Internal Server Error");
    }
  });

  const wss = new WebSocketServer({ server, path: "/ws/transcribe" });

  wss.on("connection", (ws) => {
    console.log("Client connected to WebSocket");

    if (!DEEPGRAM_API_KEY) {
      ws.send(JSON.stringify({ error: "DEEPGRAM_API_KEY not configured" }));
      ws.close();
      return;
    }

    const deepgram = new DeepgramClient(DEEPGRAM_API_KEY);

    const dgConnection = deepgram.listen.live({
      model: "nova-2",
      language: "en",
      smart_format: true,
      interim_results: true,
      diarize: true,
      endpointing: 300,
      utterance_end_ms: 1000,
    });

    dgConnection.on("transcriptReceived", (transcription) => {
      const transcript =
        transcription.channel?.alternatives?.[0]?.transcript || "";
      const isFinal = transcription.is_final || false;
      const words = transcription.channel?.alternatives?.[0]?.words || [];
      const speaker = words.length > 0 ? words[0].speaker : null;

      if (transcript) {
        ws.send(
          JSON.stringify({
            type: "transcript",
            transcript,
            isFinal,
            speaker,
          })
        );
      }
    });

    dgConnection.on("error", (err) => {
      console.error("Deepgram connection error:", err);
      ws.send(JSON.stringify({ type: "error", error: err.message }));
    });

    dgConnection.on("close", () => {
      console.log("Deepgram connection closed");
    });

    dgConnection.on("open", () => {
      console.log("Deepgram connection opened");
      ws.send(JSON.stringify({ type: "connected" }));
    });

    ws.on("message", (data) => {
      try {
        const message = JSON.parse(data.toString());

        if (message.type === "audio") {
          const audioBuffer = Buffer.from(message.data, "base64");
          dgConnection.send(audioBuffer);
        }

        if (message.type === "close") {
          dgConnection.finish();
        }
      } catch (err) {
        console.error("Error processing message:", err);
      }
    });

    ws.on("close", () => {
      console.log("Client disconnected");
      try {
        dgConnection.finish();
      } catch (err) {
        // Connection may already be closed
      }
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});
