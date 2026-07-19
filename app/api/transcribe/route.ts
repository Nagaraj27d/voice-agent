import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import https from "https";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;

function transcribeWithDeepgram(
  audioBuffer: Buffer,
  mimetype: string,
  options: Record<string, string | boolean>
): Promise<any> {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(options)) {
      params.set(key, String(value));
    }

    const req = https.request(
      {
        hostname: "api.deepgram.com",
        path: `/v1/listen?${params.toString()}`,
        method: "POST",
        headers: {
          Authorization: `Token ${DEEPGRAM_API_KEY}`,
          "Content-Type": mimetype,
          "Content-Length": audioBuffer.length,
        },
        timeout: 300000,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode === 200) {
            resolve(JSON.parse(data));
          } else {
            reject(new Error(`Deepgram API error ${res.statusCode}: ${data}`));
          }
        });
      }
    );

    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Deepgram request timed out"));
    });

    req.write(audioBuffer);
    req.end();
  });
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const isLive = formData.get("live") === "true";

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const allowedPrefixes = [
      "audio/",
      "video/",
    ];

    const isAllowed = allowedPrefixes.some((prefix) =>
      file.type.startsWith(prefix)
    );

    if (!isAllowed) {
      return NextResponse.json(
        { error: "Invalid file type. Upload audio or video files." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();

    if (!isLive) {
      if (!existsSync(UPLOAD_DIR)) {
        await mkdir(UPLOAD_DIR, { recursive: true });
      }
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filename = `${timestamp}_${safeName}`;
      const filePath = path.join(UPLOAD_DIR, filename);
      await writeFile(filePath, Buffer.from(bytes));
    }

    const language = (formData.get("language") as string) || "en";
    const isMulti = language === "multi";

    const resp = await transcribeWithDeepgram(
      Buffer.from(bytes),
      file.type,
      {
        model: "nova-2",
        language: isMulti ? "multi" : language,
        smart_format: "true",
        punctuate: "true",
        diarize: "true",
        utterances: "true",
      }
    );

    const alternative = resp.results?.channels?.[0]?.alternatives?.[0];
    const transcript = alternative?.transcript || "";
    const utterances = resp.results?.utterances || [];

    const structured = {
      transcript,
      paragraphs: alternative?.paragraphs?.paragraphs?.map((p: any) => ({
        text: p.text,
        sentences: p.sentences?.map((s: any) => ({
          text: s.text,
          startTime: s.start,
          endTime: s.end,
        })),
      })) || [],
      utterances: utterances.map((u: any) => ({
        text: u.transcript,
        startTime: u.start,
        endTime: u.end,
        speaker: u.speaker,
      })),
    };

    if (!isLive && transcript) {
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const transcriptFilename = `${timestamp}_${safeName}.txt`;
      const transcriptPath = path.join(UPLOAD_DIR, transcriptFilename);
      await writeFile(transcriptPath, transcript);
    }

    return NextResponse.json({
      success: true,
      transcript,
      structured,
    });
  } catch (err: any) {
    console.error("Transcription error:", err?.message || err);
    return NextResponse.json(
      { error: "Failed to transcribe file", details: err?.message },
      { status: 500 }
    );
  }
}
