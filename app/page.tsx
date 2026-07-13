"use client";

import { useState, useRef } from "react";
import Image from "next/image";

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

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [structured, setStructured] = useState<StructuredData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [language, setLanguage] = useState("en");
  const [activeView, setActiveView] = useState<"full" | "paragraphs" | "speakers">("full");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setTranscript("");
      setStructured(null);
      setError("");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setTranscript("");
      setStructured(null);
      setError("");
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setLoading(true);
    setError("");
    setTranscript("");
    setStructured(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("language", language);

    try {
      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to transcribe");
      }

      setTranscript(data.transcript);
      setStructured(data.structured);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const exportTranscript = async (format: string) => {
    if (!structured || !file) return;

    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("adminPassword") || "admin123"}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          structured,
          filename: file.name,
          format,
        }),
      });

      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${file.name.replace(/\.[^/.]+$/, "")}_transcript.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError("Export failed");
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(1) + " MB";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
      {/* Navbar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <a href="/" className="flex items-center gap-3">
            <Image src="/logo.svg" alt="Voice to Text" width={40} height={40} />
            <span className="text-xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent">
              Voice to Text
            </span>
          </a>
          <div className="flex items-center gap-6">
            <a href="/" className="text-slate-700 hover:text-purple-600 font-medium transition-colors">
              Transcribe
            </a>
            <a href="/live" className="text-slate-700 hover:text-purple-600 font-medium transition-colors">
              Live Transcription
            </a>
            <a href="/admin" className="text-slate-700 hover:text-purple-600 font-medium transition-colors">
              Admin Dashboard
            </a>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h1 className="text-5xl md:text-6xl font-bold text-slate-900 mb-6">
            Transform Audio into
            <span className="bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent"> Text </span>
            Instantly
          </h1>
          <p className="text-xl text-slate-600 max-w-3xl mx-auto mb-8">
            Upload any audio or video file and get accurate transcriptions in seconds.
            Support for 20+ languages including Hindi, Tamil, Bengali, and more.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200">
              <span className="text-purple-600">{"\u2713"}</span>
              <span className="text-slate-700 text-sm">AI-Powered Accuracy</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200">
              <span className="text-purple-600">{"\u2713"}</span>
              <span className="text-slate-700 text-sm">Speaker Diarization</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200">
              <span className="text-purple-600">{"\u2713"}</span>
              <span className="text-slate-700 text-sm">Export to PDF/Word/TXT</span>
            </div>
            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200">
              <span className="text-purple-600">{"\u2713"}</span>
              <span className="text-slate-700 text-sm">20+ Languages</span>
            </div>
          </div>
        </div>
      </section>

      {/* Transcription Section */}
      <section className="max-w-4xl mx-auto px-6 pb-20">
        <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl">
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200 ${
              dragActive
                ? "border-purple-500 bg-purple-50"
                : file
                ? "border-green-400 bg-green-50"
                : "border-slate-300 hover:border-purple-400 hover:bg-purple-50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {file ? (
              <div className="space-y-3">
                <div className="text-4xl">
                  {file.type.startsWith("audio/") ? "\u{1F3B5}" : "\u{1F3AC}"}
                </div>
                <p className="text-slate-900 font-semibold text-lg">{file.name}</p>
                <p className="text-slate-500">
                  {formatFileSize(file.size)}
                </p>
                <p className="text-purple-600 text-sm font-medium">
                  Click to change file
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-5xl">{"\u{1F4C1}"}</div>
                <p className="text-slate-900 font-semibold text-lg">
                  Drop your file here or click to browse
                </p>
                <p className="text-slate-500">
                  Supports MP3, WAV, OGG, FLAC, MP4, WebM, and more
                </p>
              </div>
            )}
          </div>

          <div className="mt-6">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Transcription Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
            >
              <optgroup label="English">
                <option value="en">English</option>
              </optgroup>
              <optgroup label="Indian Languages">
                <option value="hi">Hindi</option>
                <option value="bn">Bengali</option>
                <option value="ta">Tamil</option>
                <option value="te">Telugu</option>
                <option value="mr">Marathi</option>
                <option value="gu">Gujarati</option>
                <option value="kn">Kannada</option>
                <option value="ml">Malayalam</option>
                <option value="pa">Punjabi</option>
                <option value="ur">Urdu</option>
              </optgroup>
              <optgroup label="Other Languages">
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
                <option value="pt">Portuguese</option>
                <option value="ja">Japanese</option>
                <option value="ko">Korean</option>
                <option value="zh">Chinese (Mandarin)</option>
                <option value="ru">Russian</option>
                <option value="ar">Arabic</option>
                <option value="it">Italian</option>
                <option value="nl">Dutch</option>
              </optgroup>
              <optgroup label="Special">
                <option value="multi">Multilingual (Auto-Detect)</option>
              </optgroup>
            </select>
          </div>

          <button
            onClick={handleUpload}
            disabled={!file || loading}
            className={`w-full mt-6 py-4 px-6 rounded-xl font-semibold text-white transition-all duration-200 ${
              !file || loading
                ? "bg-slate-300 cursor-not-allowed"
                : "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 active:scale-[0.98] shadow-lg hover:shadow-xl"
            }`}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg
                  className="animate-spin h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Transcribing...
              </span>
            ) : (
              "Transcribe File"
            )}
          </button>

          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          {transcript && structured && (
            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-slate-900">
                  Transcription
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => navigator.clipboard.writeText(transcript)}
                    className="text-sm text-purple-600 hover:text-purple-700 font-medium transition-colors"
                  >
                    Copy
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => exportTranscript("txt")}
                  className="px-4 py-2 text-sm font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  {"\u{1F4C4}"} TXT
                </button>
                <button
                  onClick={() => exportTranscript("pdf")}
                  className="px-4 py-2 text-sm font-medium bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition-colors"
                >
                  {"\u{1F4D5}"} PDF
                </button>
                <button
                  onClick={() => exportTranscript("docx")}
                  className="px-4 py-2 text-sm font-medium bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  {"\u{1F4C3}"} DOCX
                </button>
              </div>

              <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
                <button
                  onClick={() => setActiveView("full")}
                  className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                    activeView === "full"
                      ? "bg-white text-purple-600 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Full Text
                </button>
                {structured.paragraphs.length > 0 && (
                  <button
                    onClick={() => setActiveView("paragraphs")}
                    className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                      activeView === "paragraphs"
                        ? "bg-white text-purple-600 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Paragraphs
                  </button>
                )}
                {structured.utterances.length > 0 && (
                  <button
                    onClick={() => setActiveView("speakers")}
                    className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                      activeView === "speakers"
                        ? "bg-white text-purple-600 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Speakers
                  </button>
                )}
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 max-h-96 overflow-y-auto">
                {activeView === "full" && (
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {transcript}
                  </p>
                )}

                {activeView === "paragraphs" && (
                  <div className="space-y-4">
                    {structured.paragraphs.map((p, i) => (
                      <div key={i} className="bg-white rounded-xl p-4 border-l-4 border-purple-500 shadow-sm">
                        <p className="text-xs text-purple-600 font-medium mb-2">Paragraph {i + 1}</p>
                        {p.sentences.map((s, j) => (
                          <p key={j} className="text-slate-700 text-sm">
                            <span className="text-slate-400 text-xs mr-2 font-mono">
                              [{formatTime(s.startTime)} - {formatTime(s.endTime)}]
                            </span>
                            {s.text}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {activeView === "speakers" && (
                  <div className="space-y-3">
                    {(() => {
                      const speakerGroups: { speaker: number; utterances: Utterance[] }[] = [];
                      let current = -1;
                      structured.utterances.forEach((u) => {
                        if (u.speaker !== current) {
                          current = u.speaker;
                          speakerGroups.push({ speaker: u.speaker, utterances: [] });
                        }
                        speakerGroups[speakerGroups.length - 1].utterances.push(u);
                      });
                      return speakerGroups.map((group, i) => (
                        <div key={i} className="bg-white rounded-xl p-4 shadow-sm">
                          <p className="text-sm font-semibold text-emerald-600 mb-2">
                            Speaker {group.speaker + 1}
                          </p>
                          {group.utterances.map((u, j) => (
                            <p key={j} className="text-slate-700 text-sm">
                              <span className="text-slate-400 text-xs mr-2 font-mono">
                                [{formatTime(u.startTime)} - {formatTime(u.endTime)}]
                              </span>
                              {u.text}
                            </p>
                          ))}
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-white py-20 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center text-slate-900 mb-12">
            Powerful Features
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">{"\u{1F3A4}"}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">Multi-Format Support</h3>
              <p className="text-slate-600">Upload MP3, WAV, MP4, and more. We handle all major audio and video formats.</p>
            </div>
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">{"\u{1F464}"}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">Speaker Detection</h3>
              <p className="text-slate-600">Automatically identify and label different speakers in your recordings.</p>
            </div>
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">{"\u{1F4CA}"}</span>
              </div>
              <h3 className="text-lg font-semibold text-slate-900 mb-2">Structured Output</h3>
              <p className="text-slate-600">Get timestamped paragraphs and organized transcripts ready for any use.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="flex items-center gap-3 mb-6 md:mb-0">
              <Image src="/logo.svg" alt="Voice to Text" width={32} height={32} />
              <span className="text-lg font-bold">Voice to Text</span>
            </div>
            <div className="flex gap-8">
              <a href="/" className="text-slate-400 hover:text-white transition-colors">
                Transcribe
              </a>
              <a href="/live" className="text-slate-400 hover:text-white transition-colors">
                Live Transcription
              </a>
              <a href="/admin" className="text-slate-400 hover:text-white transition-colors">
                Admin Dashboard
              </a>
            </div>
          </div>
          <div className="border-t border-slate-800 mt-8 pt-8 text-center text-slate-500 text-sm">
            Powered by Deepgram AI
          </div>
        </div>
      </footer>
    </div>
  );
}
