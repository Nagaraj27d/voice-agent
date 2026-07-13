import { NextRequest, NextResponse } from "next/server";
import { readdir, stat } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const password = process.env.ADMIN_PASSWORD || "admin123";

  if (authHeader !== `Bearer ${password}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!existsSync(UPLOAD_DIR)) {
    return NextResponse.json({ files: [] });
  }

  try {
    const entries = await readdir(UPLOAD_DIR);
    const files = [];

    for (const entry of entries) {
      const filePath = path.join(UPLOAD_DIR, entry);
      const fileStat = await stat(filePath);
      const isTranscript = entry.endsWith(".txt");

      files.push({
        name: entry,
        size: fileStat.size,
        modified: fileStat.mtime.toISOString(),
        isTranscript,
      });
    }

    files.sort(
      (a, b) =>
        new Date(b.modified).getTime() - new Date(a.modified).getTime()
    );

    return NextResponse.json({ files });
  } catch (err) {
    console.error("Error listing files:", err);
    return NextResponse.json(
      { error: "Failed to list files" },
      { status: 500 }
    );
  }
}
