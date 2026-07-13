"use client";

import { useState, useEffect } from "react";

interface FileEntry {
  name: string;
  size: number;
  modified: string;
  isTranscript: boolean;
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedTranscript, setSelectedTranscript] = useState<string | null>(
    null
  );
  const [transcriptContent, setTranscriptContent] = useState("");

  const handleLogin = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/files", {
        headers: { Authorization: `Bearer ${password}` },
      });

      if (!response.ok) {
        throw new Error("Invalid password");
      }

      const data = await response.json();
      setFiles(data.files);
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
                      {file.isTranscript ? "📄" : "🎵"}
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
                  {file.isTranscript && (
                    <button
                      onClick={() => viewTranscript(file.name)}
                      className="text-sm text-purple-400 hover:text-purple-300 transition-colors"
                    >
                      View
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedTranscript && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-6 z-50">
            <div className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-2xl max-h-[80vh] flex flex-col">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
                <h2 className="text-white font-semibold">
                  {selectedTranscript}
                </h2>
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
