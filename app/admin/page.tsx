"use client";

import { useState } from "react";

interface FileEntry {
  name: string;
  size: number;
  modified: string;
  isTranscript: boolean;
}

interface LocalFile {
  name: string;
  size: number;
  modified: string;
  hasTranscript: boolean;
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [activeTab, setActiveTab] = useState<"uploaded" | "local">("uploaded");
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [localFiles, setLocalFiles] = useState<LocalFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedTranscript, setSelectedTranscript] = useState<string | null>(
    null
  );
  const [transcriptContent, setTranscriptContent] = useState("");
  const [transcribing, setTranscribing] = useState<string | null>(null);
  const [transcriptResult, setTranscriptResult] = useState<{
    filename: string;
    text: string;
    structured?: {
      transcript: string;
      paragraphs: Array<{
        text: string;
        sentences: Array<{ text: string; startTime: number; endTime: number }>;
      }>;
      utterances: Array<{
        text: string;
        startTime: number;
        endTime: number;
        speaker: number;
      }>;
    };
  } | null>(null);
  const [language, setLanguage] = useState("en");

  const handleLogin = async () => {
    setLoading(true);
    setError("");

    try {
      const [filesRes, localRes] = await Promise.all([
        fetch("/api/files", {
          headers: { Authorization: `Bearer ${password}` },
        }),
        fetch("/api/local-files", {
          headers: { Authorization: `Bearer ${password}` },
        }),
      ]);

      if (!filesRes.ok) throw new Error("Invalid password");

      const filesData = await filesRes.json();
      setFiles(filesData.files);

      if (localRes.ok) {
        const localData = await localRes.json();
        setLocalFiles(localData.files);
      }

      setAuthenticated(true);
    } catch {
      setError("Invalid password");
    } finally {
      setLoading(false);
    }
  };

  const viewTranscript = async (filename: string) => {
    setSelectedTranscript(filename);
    setTranscriptContent("Loading...");

    try {
      const response = await fetch(
        `/api/files/${encodeURIComponent(filename)}`,
        {
          headers: { Authorization: `Bearer ${password}` },
        }
      );

      if (!response.ok) throw new Error("Failed to load transcript");

      const data = await response.json();
      setTranscriptContent(data.content);
    } catch {
      setTranscriptContent("Failed to load transcript content.");
    }
  };

  const transcribeLocal = async (filename: string) => {
    setTranscribing(filename);
    setTranscriptResult(null);
    setError("");

    try {
      const response = await fetch("/api/transcribe-local", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${password}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ filename, language }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Failed to transcribe");

      setTranscriptResult({
        filename: data.filename,
        text: data.transcript,
        structured: data.structured,
      });

      setLocalFiles((prev) =>
        prev.map((f) =>
          f.name === filename ? { ...f, hasTranscript: true } : f
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transcription failed");
    } finally {
      setTranscribing(null);
    }
  };

  const downloadFile = async (filename: string) => {
    try {
      const response = await fetch(
        `/api/download/${encodeURIComponent(filename)}`,
        {
          headers: { Authorization: `Bearer ${password}` },
        }
      );

      if (!response.ok) throw new Error("Download failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError("Download failed");
    }
  };

  const exportTranscript = async (format: string) => {
    if (!transcriptResult?.structured) return;

    try {
      const response = await fetch("/api/export", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${password}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          structured: transcriptResult.structured,
          filename: transcriptResult.filename,
          format,
        }),
      });

      if (!response.ok) throw new Error("Export failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${transcriptResult.filename.replace(/\.[^/.]+$/, "")}_transcript.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError("Export failed");
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(1) + " MB";
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center px-6">
        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700/50 w-full max-w-sm">
          <h1 className="text-2xl font-bold text-white text-center mb-6">
            Admin Login
          </h1>
          <input
            type="password"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            className="w-full px-4 py-3 bg-slate-900/50 border border-slate-600 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-purple-400 transition-colors"
          />
          <button
            onClick={handleLogin}
            disabled={loading || !password}
            className="w-full mt-4 py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-200"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
          {error && (
            <p className="mt-3 text-red-400 text-sm text-center">{error}</p>
          )}
          <div className="mt-4 text-center">
            <a
              href="/"
              className="text-slate-500 hover:text-slate-300 text-sm transition-colors"
            >
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="max-w-4xl mx-auto px-6 py-16">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-white">Admin Dashboard</h1>
          <a
            href="/"
            className="text-slate-400 hover:text-white transition-colors"
          >
            Back to Home
          </a>
        </div>

        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab("uploaded")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "uploaded"
                ? "bg-purple-600 text-white"
                : "bg-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            Uploaded Files
          </button>
          <button
            onClick={() => setActiveTab("local")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "local"
                ? "bg-purple-600 text-white"
                : "bg-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            Local Files
          </button>
        </div>

        {activeTab === "uploaded" && (
          <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 overflow-hidden">
            {files.length === 0 ? (
              <div className="p-12 text-center text-slate-400">
                No files uploaded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-700/50">
                {files.map((file) => (
                  <div
                    key={file.name}
                    className="px-6 py-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">
                        {file.isTranscript ? "\u{1F4C4}" : "\u{1F3B5}"}
                      </span>
                      <div>
                        <p className="text-white font-medium text-sm">
                          {file.name}
                        </p>
                        <p className="text-slate-400 text-xs">
                          {formatFileSize(file.size)} &middot;{" "}
                          {new Date(file.modified).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {file.isTranscript && (
                        <button
                          onClick={() => viewTranscript(file.name)}
                          className="text-sm text-purple-400 hover:text-purple-300 transition-colors"
                        >
                          View
                        </button>
                      )}
                      <button
                        onClick={() => downloadFile(file.name)}
                        className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        Download
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "local" && (
          <>
            <div className="mb-4">
              <label className="block text-sm text-slate-400 mb-2">
                Transcription Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-4 py-2 bg-slate-800 border border-slate-600 rounded-xl text-white focus:outline-none focus:border-purple-400 transition-colors"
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

            <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 overflow-hidden">
              {localFiles.length === 0 ? (
                <div className="p-12 text-center text-slate-400">
                  No audio/video files found in uploads directory.
                </div>
              ) : (
                <div className="divide-y divide-slate-700/50">
                  {localFiles.map((file) => (
                    <div
                      key={file.name}
                      className="px-6 py-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">
                          {file.name.match(/\.(mp4|webm|avi|mov|mkv|m4v)$/i)
                            ? "\u{1F3AC}"
                            : "\u{1F3B5}"}
                        </span>
                        <div>
                          <p className="text-white font-medium text-sm">
                            {file.name}
                          </p>
                          <p className="text-slate-400 text-xs">
                            {formatFileSize(file.size)} &middot;{" "}
                            {new Date(file.modified).toLocaleString()}
                            {file.hasTranscript && (
                              <span className="ml-2 text-green-400">
                                \u2713 Transcribed
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => downloadFile(file.name)}
                          className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
                        >
                          Download
                        </button>
                        {file.hasTranscript && (
                          <button
                            onClick={() =>
                              downloadFile(file.name + ".txt")
                            }
                            className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
                          >
                            Transcript
                          </button>
                        )}
                        <button
                          onClick={() => transcribeLocal(file.name)}
                          disabled={transcribing === file.name}
                          className={`text-sm px-3 py-1 rounded-lg transition-colors ${
                            transcribing === file.name
                              ? "bg-slate-600 text-slate-400 cursor-not-allowed"
                              : file.hasTranscript
                              ? "bg-slate-700 text-slate-300 hover:bg-slate-600"
                              : "bg-purple-600 text-white hover:bg-purple-500"
                          }`}
                        >
                          {transcribing === file.name
                            ? "Transcribing..."
                            : file.hasTranscript
                            ? "Retranscribe"
                            : "Transcribe"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {transcriptResult && (
              <div className="mt-6 bg-slate-800/50 backdrop-blur-sm rounded-2xl border border-slate-700/50 p-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-semibold text-white">
                    Transcript: {transcriptResult.filename}
                  </h2>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(transcriptResult.text);
                      }}
                      className="text-sm text-purple-400 hover:text-purple-300 transition-colors"
                    >
                      Copy
                    </button>
                    <button
                      onClick={() => setTranscriptResult(null)}
                      className="text-sm text-slate-400 hover:text-white transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 mb-4">
                  <button
                    onClick={() => exportTranscript("txt")}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-700 text-slate-200 rounded-lg hover:bg-slate-600 transition-colors"
                  >
                    {"\u{1F4C4}"} TXT
                  </button>
                  <button
                    onClick={() => exportTranscript("pdf")}
                    className="px-3 py-1.5 text-xs font-medium bg-red-900/50 text-red-300 rounded-lg hover:bg-red-900/70 transition-colors"
                  >
                    {"\u{1F4D5}"} PDF
                  </button>
                  <button
                    onClick={() => exportTranscript("docx")}
                    className="px-3 py-1.5 text-xs font-medium bg-blue-900/50 text-blue-300 rounded-lg hover:bg-blue-900/70 transition-colors"
                  >
                    {"\u{1F4C3}"} DOCX
                  </button>
                </div>

                {transcriptResult.structured && (
                  <div className="mb-4">
                    {transcriptResult.structured.paragraphs.length > 0 && (
                      <div className="space-y-3 mb-4">
                        <p className="text-sm text-slate-400 font-medium">Paragraphs</p>
                        {transcriptResult.structured.paragraphs.map((p, i) => (
                          <div key={i} className="bg-slate-800/50 rounded-lg p-3 border-l-2 border-purple-500">
                            <p className="text-xs text-purple-400 mb-1">Paragraph {i + 1}</p>
                            {p.sentences.map((s, j) => (
                              <p key={j} className="text-slate-200 text-sm">
                                <span className="text-slate-500 text-xs mr-2">
                                  [{formatTime(s.startTime)} - {formatTime(s.endTime)}]
                                </span>
                                {s.text}
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {transcriptResult.structured.utterances.length > 0 && (
                      <div className="space-y-3">
                        <p className="text-sm text-slate-400 font-medium">Speaker Diarization</p>
                        {(() => {
                          const speakerGroups: { speaker: number; utterances: Array<{ text: string; startTime: number; endTime: number; speaker: number }> }[] = [];
                          let current = -1;
                          transcriptResult.structured!.utterances.forEach((u) => {
                            if (u.speaker !== current) {
                              current = u.speaker;
                              speakerGroups.push({ speaker: u.speaker, utterances: [] });
                            }
                            speakerGroups[speakerGroups.length - 1].utterances.push(u);
                          });
                          return speakerGroups.map((group, i) => (
                            <div key={i} className="bg-slate-800/50 rounded-lg p-3">
                              <p className="text-sm font-semibold text-emerald-400 mb-1">
                                Speaker {group.speaker + 1}
                              </p>
                              {group.utterances.map((u, j) => (
                                <p key={j} className="text-slate-200 text-sm">
                                  <span className="text-slate-500 text-xs mr-2">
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
                )}

                <div className="bg-slate-900/50 rounded-xl p-5 border border-slate-700/50">
                  <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {transcriptResult.text}
                  </p>
                </div>
              </div>
            )}
          </>
        )}

        {error && (
          <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        {selectedTranscript && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-6 z-50">
            <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-2xl max-h-[80vh] flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
                <h2 className="text-white font-semibold">
                  {selectedTranscript}
                </h2>
                <div className="flex gap-3">
                  <button
                    onClick={() => downloadFile(selectedTranscript)}
                    className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    Download
                  </button>
                  <button
                    onClick={() => {
                      setSelectedTranscript(null);
                      setTranscriptContent("");
                    }}
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
              <div className="p-6 overflow-y-auto flex-1">
                <p className="text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {transcriptContent}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
