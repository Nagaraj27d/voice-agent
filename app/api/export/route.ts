import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Header,
  Footer,
  PageNumber,
} from "docx";

interface Sentence {
  text: string;
  startTime: number;
  endTime: number;
}

interface ParagraphData {
  text: string;
  sentences: Sentence[];
}

interface Utterance {
  text: string;
  startTime: number;
  endTime: number;
  speaker: number;
}

interface StructuredData {
  transcript: string;
  paragraphs: ParagraphData[];
  utterances: Utterance[];
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function generatePlainText(data: StructuredData, filename: string): string {
  const lines: string[] = [];
  lines.push(`TRANSCRIPTION REPORT`);
  lines.push(`File: ${filename}`);
  lines.push(`Date: ${new Date().toLocaleDateString()}`);
  lines.push(`${"=".repeat(60)}`);
  lines.push("");

  if (data.paragraphs.length > 0) {
    lines.push("STRUCTURED TRANSCRIPT");
    lines.push("-".repeat(40));
    data.paragraphs.forEach((p, i) => {
      lines.push(`[Paragraph ${i + 1}]`);
      p.sentences.forEach((s) => {
        lines.push(`  [${formatTime(s.startTime)} - ${formatTime(s.endTime)}] ${s.text}`);
      });
      lines.push("");
    });
  }

  if (data.utterances.length > 0) {
    lines.push("SPEAKER DIARIZATION");
    lines.push("-".repeat(40));
    let currentSpeaker = -1;
    data.utterances.forEach((u) => {
      if (u.speaker !== currentSpeaker) {
        currentSpeaker = u.speaker;
        lines.push(`\nSpeaker ${u.speaker + 1}:`);
      }
      lines.push(`  [${formatTime(u.startTime)} - ${formatTime(u.endTime)}] ${u.text}`);
    });
    lines.push("");
  }

  lines.push("FULL TRANSCRIPT");
  lines.push("-".repeat(40));
  lines.push(data.transcript);

  return lines.join("\n");
}

function generateHTML(data: StructuredData, filename: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Transcription - ${filename}</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; color: #333; }
    h1 { color: #6b21a8; border-bottom: 2px solid #6b21a8; padding-bottom: 10px; }
    h2 { color: #444; margin-top: 30px; }
    .meta { color: #666; font-size: 14px; margin-bottom: 20px; }
    .timestamp { color: #6b21a8; font-family: monospace; font-size: 13px; }
    .speaker { color: #059669; font-weight: bold; }
    .paragraph { margin: 15px 0; padding: 10px; background: #f9f9f9; border-radius: 8px; border-left: 3px solid #6b21a8; }
    .sentence { margin: 5px 0; }
    .full-transcript { margin-top: 30px; padding: 15px; background: #f0f0f0; border-radius: 8px; line-height: 1.6; }
  </style>
</head>
<body>
  <h1>Transcription Report</h1>
  <div class="meta">
    <p><strong>File:</strong> ${filename}</p>
    <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
  </div>

  ${data.paragraphs.length > 0 ? `
  <h2>Structured Transcript</h2>
  ${data.paragraphs.map((p, i) => `
    <div class="paragraph">
      <p><strong>Paragraph ${i + 1}</strong></p>
      ${p.sentences.map((s) => `
        <p class="sentence">
          <span class="timestamp">[${formatTime(s.startTime)} - ${formatTime(s.endTime)}]</span>
          ${s.text}
        </p>
      `).join("")}
    </div>
  `).join("")}
  ` : ""}

  ${data.utterances.length > 0 ? `
  <h2>Speaker Diarization</h2>
  ${(() => {
    let html = "";
    let currentSpeaker = -1;
    data.utterances.forEach((u) => {
      if (u.speaker !== currentSpeaker) {
        currentSpeaker = u.speaker;
        html += `<p class="speaker">Speaker ${u.speaker + 1}:</p>`;
      }
      html += `<p class="sentence"><span class="timestamp">[${formatTime(u.startTime)} - ${formatTime(u.endTime)}]</span> ${u.text}</p>`;
    });
    return html;
  })()}
  ` : ""}

  <h2>Full Transcript</h2>
  <div class="full-transcript">
    <p>${data.transcript}</p>
  </div>
</body>
</html>`;
}

async function generatePDF(
  data: StructuredData,
  filename: string
): Promise<Buffer> {
  const doc = new jsPDF();
  let y = 20;

  doc.setFontSize(20);
  doc.text("Transcription Report", 105, y, { align: "center" });
  y += 10;

  doc.setFontSize(10);
  doc.setTextColor(102, 102, 102);
  doc.text(`File: ${filename}`, 105, y, { align: "center" });
  y += 6;
  doc.text(`Date: ${new Date().toLocaleDateString()}`, 105, y, { align: "center" });
  y += 10;

  doc.setDrawColor(107, 33, 168);
  doc.setLineWidth(0.5);
  doc.line(20, y, 190, y);
  y += 10;

  if (data.paragraphs.length > 0) {
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Structured Transcript", 20, y);
    y += 8;

    data.paragraphs.forEach((p, i) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      doc.setFontSize(10);
      doc.setTextColor(107, 33, 168);
      doc.text(`Paragraph ${i + 1}`, 20, y);
      y += 6;

      p.sentences.forEach((s) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        doc.setFontSize(9);
        doc.setTextColor(136, 136, 136);
        const timeLabel = `[${formatTime(s.startTime)} - ${formatTime(s.endTime)}] `;
        doc.text(timeLabel, 24, y);
        const timeWidth = doc.getTextWidth(timeLabel);
        doc.setTextColor(51, 51, 51);
        const lines = doc.splitTextToSize(s.text, 160 - timeWidth);
        doc.text(lines, 24 + timeWidth, y);
        y += lines.length * 4 + 2;
      });
      y += 4;
    });
  }

  if (data.utterances.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(14);
    doc.setTextColor(51, 51, 51);
    doc.text("Speaker Diarization", 20, y);
    y += 8;

    let currentSpeaker = -1;
    data.utterances.forEach((u) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
      }
      if (u.speaker !== currentSpeaker) {
        currentSpeaker = u.speaker;
        doc.setFontSize(10);
        doc.setTextColor(5, 150, 105);
        doc.text(`Speaker ${u.speaker + 1}:`, 20, y);
        y += 6;
      }
      doc.setFontSize(9);
      doc.setTextColor(136, 136, 136);
      const timeLabel = `[${formatTime(u.startTime)} - ${formatTime(u.endTime)}] `;
      doc.text(timeLabel, 24, y);
      const timeWidth = doc.getTextWidth(timeLabel);
      doc.setTextColor(51, 51, 51);
      const lines = doc.splitTextToSize(u.text, 160 - timeWidth);
      doc.text(lines, 24 + timeWidth, y);
      y += lines.length * 4 + 2;
    });
    y += 4;
  }

  if (y > 240) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(14);
  doc.setTextColor(51, 51, 51);
  doc.text("Full Transcript", 20, y);
  y += 8;

  doc.setFontSize(10);
  doc.setTextColor(51, 51, 51);
  const fullLines = doc.splitTextToSize(data.transcript, 170);
  fullLines.forEach((line: string) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, 20, y);
    y += 5;
  });

  return Buffer.from(doc.output("arraybuffer"));
}

async function generateDOCX(
  data: StructuredData,
  filename: string
): Promise<Buffer> {
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      text: "Transcription Report",
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    })
  );

  children.push(
    new Paragraph({
      children: [
        new TextRun({ text: `File: ${filename}`, color: "666669", size: 20 }),
      ],
      alignment: AlignmentType.CENTER,
    })
  );

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Date: ${new Date().toLocaleDateString()}`,
          color: "666666",
          size: 20,
        }),
      ],
      alignment: AlignmentType.CENTER,
    })
  );

  children.push(new Paragraph({ text: "" }));

  if (data.paragraphs.length > 0) {
    children.push(
      new Paragraph({
        text: "Structured Transcript",
        heading: HeadingLevel.HEADING_1,
      })
    );

    data.paragraphs.forEach((p, i) => {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Paragraph ${i + 1}`,
              bold: true,
              color: "6b21a8",
            }),
          ],
        })
      );

      p.sentences.forEach((s) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `[${formatTime(s.startTime)} - ${formatTime(s.endTime)}] `,
                color: "888888",
                size: 18,
              }),
              new TextRun({ text: s.text, size: 22 }),
            ],
            spacing: { before: 40 },
          })
        );
      });

      children.push(new Paragraph({ text: "" }));
    });
  }

  if (data.utterances.length > 0) {
    children.push(
      new Paragraph({
        text: "Speaker Diarization",
        heading: HeadingLevel.HEADING_1,
      })
    );

    let currentSpeaker = -1;
    data.utterances.forEach((u) => {
      if (u.speaker !== currentSpeaker) {
        currentSpeaker = u.speaker;
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Speaker ${u.speaker + 1}:`,
                bold: true,
                color: "059669",
              }),
            ],
            spacing: { before: 120 },
          })
        );
      }

      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `[${formatTime(u.startTime)} - ${formatTime(u.endTime)}] `,
              color: "888888",
              size: 18,
            }),
            new TextRun({ text: u.text, size: 22 }),
          ],
          spacing: { before: 40 },
        })
      );
    });

    children.push(new Paragraph({ text: "" }));
  }

  children.push(
    new Paragraph({
      text: "Full Transcript",
      heading: HeadingLevel.HEADING_1,
    })
  );

  children.push(
    new Paragraph({
      children: [new TextRun({ text: data.transcript, size: 22 })],
      spacing: { line: 360 },
    })
  );

  const doc = new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "Transcription Report", size: 16, color: "999999" }),
                ],
                alignment: AlignmentType.RIGHT,
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "Page ", size: 16 }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16 }),
                ],
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return await Packer.toBuffer(doc);
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const password = process.env.ADMIN_PASSWORD || "admin123";

  if (authHeader !== `Bearer ${password}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { structured, filename, format } = body as {
      structured: StructuredData;
      filename: string;
      format: string;
    };

    if (!structured || !filename || !format) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const baseName = filename.replace(/\.[^/.]+$/, "");

    switch (format) {
      case "txt": {
        const content = generatePlainText(structured, filename);
        return new NextResponse(content, {
          headers: {
            "Content-Type": "text/plain",
            "Content-Disposition": `attachment; filename="${baseName}_transcript.txt"`,
          },
        });
      }

      case "pdf": {
        const pdfBuffer = await generatePDF(structured, filename);
        return new NextResponse(pdfBuffer, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${baseName}_transcript.pdf"`,
          },
        });
      }

      case "docx": {
        const docxBuffer = await generateDOCX(structured, filename);
        return new NextResponse(docxBuffer, {
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "Content-Disposition": `attachment; filename="${baseName}_transcript.docx"`,
          },
        });
      }

      default:
        return NextResponse.json(
          { error: "Invalid format. Use txt, pdf, or docx" },
          { status: 400 }
        );
    }
  } catch (err) {
    console.error("Export error:", err);
    return NextResponse.json(
      { error: "Failed to export file" },
      { status: 500 }
    );
  }
}
