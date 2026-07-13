import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { getDeepgramClient } from "@/lib/deepgram";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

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

    const deepgram = getDeepgramClient();
    const transcriptionResult = await deepgram.listen.v1.media.transcribeFile(
      Buffer.from(bytes),
      {
        smart_format: true,
        punctuate: true,
        paragraphs: true,
        utterances: true,
        model: "nova-2",
        language: isMulti ? "multi" : language,
        mimetype: file.type,
      }
    );

    const resp = transcriptionResult as {
      results: {
        channels: {
          alternatives: {
            transcript: string;
            paragraphs?: {
              paragraphs: Array<{
                text: string;
                sentences: Array<{
                  text: string;
                  start: number;
                  end: number;
                }>;
              }>;
            };
          }[];
        }[];
      };
      utterances?: Array<{
        transcript: string;
        start: number;
        end: number;
        speaker: number;
      }>;
    };

    const alternative = resp.results.channels[0]?.alternatives[0];
    const transcript = alternative?.transcript || "";
    const paragraphs = alternative?.paragraphs?.paragraphs || [];
    const utterances = resp.utterances || [];

    const structured = {
      transcript,
      paragraphs: paragraphs.map((p: { text: string; sentences: Array<{ text: string; start: number; end: number }> }) => ({
        text: p.text,
        sentences: p.sentences.map((s: { text: string; start: number; end: number }) => ({
          text: s.text,
          startTime: s.start,
          endTime: s.end,
        })),
      })),
      utterances: utterances.map((u: { transcript: string; start: number; end: number; speaker: number }) => ({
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
  } catch (err) {
    console.error("Transcription error:", err);
    return NextResponse.json(
      { error: "Failed to transcribe file" },
      { status: 500 }
    );
  }
}
