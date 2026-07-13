import { NextRequest, NextResponse } from "next/server";
import { readFile, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { getDeepgramClient } from "@/lib/deepgram";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

const MIME_MAP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".aac": "audio/aac",
  ".m4a": "audio/mp4",
  ".wma": "audio/x-ms-wma",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".avi": "video/x-msvideo",
  ".mov": "video/quicktime",
  ".mkv": "video/x-matroska",
  ".m4v": "video/mp4",
};

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const password = process.env.ADMIN_PASSWORD || "admin123";

  if (authHeader !== `Bearer ${password}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { filename, language = "en" } = body;
    const isMulti = language === "multi";

    if (!filename) {
      return NextResponse.json(
        { error: "No filename provided" },
        { status: 400 }
      );
    }

    const safeName = path.basename(filename);
    const filePath = path.join(UPLOAD_DIR, safeName);

    if (!existsSync(filePath)) {
      return NextResponse.json(
        { error: "File not found" },
        { status: 404 }
      );
    }

    const fileBuffer = await readFile(filePath);
    const ext = path.extname(safeName).toLowerCase();
    const mimetype = MIME_MAP[ext] || "application/octet-stream";

    const deepgram = getDeepgramClient();
    const transcriptionResult = await deepgram.listen.v1.media.transcribeFile(
      fileBuffer,
      {
        smart_format: true,
        punctuate: true,
        paragraphs: true,
        utterances: true,
        model: "nova-2",
        language: isMulti ? "multi" : language,
        mimetype,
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

    if (transcript) {
      const transcriptPath = path.join(UPLOAD_DIR, safeName + ".txt");
      await writeFile(transcriptPath, transcript);
    }

    return NextResponse.json({
      success: true,
      transcript,
      structured,
      filename: safeName,
    });
  } catch (err) {
    console.error("Transcription error:", err);
    return NextResponse.json(
      { error: "Failed to transcribe file" },
      { status: 500 }
    );
  }
}
