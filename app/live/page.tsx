"use client";

import { useState, useRef, useCallback } from "react";

function encodeWAV(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s * 0x7fff, true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}

interface TranscriptSegment {
  text: string;
  speaker: number | null;
}

const speakerColors = [
  "bg-blue-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-violet-500",
  "bg-cyan-500",
  "bg-pink-500",
  "bg-lime-500",
];

const speakerTextColors = [
  "text-blue-400",
  "text-emerald-400",
  "text-amber-400",
  "text-rose-400",
  "text-violet-400",
  "text-cyan-400",
  "text-pink-400",
  "text-lime-400",
];

export default function LivePage() {
  const [isRecording, setIsRecording] = useState(false);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Click to start");

  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const isRecordingRef = useRef(false);

  const clearTranscripts = () => {
    setSegments([]);
  };

  const sendChunk = async (blob: Blob) => {
    if (blob.size < 100) return;

    const formData = new FormData();
    formData.append("file", blob, "live-chunk.wav");
    formData.append("live", "true");

    try {
      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (response.ok && data.structured?.utterances) {
        const newSegments = data.structured.utterances.map(
          (u: { text: string; speaker: number }) => ({
            text: u.text,
            speaker: u.speaker,
          })
        );
        setSegments((prev) => [...prev, ...newSegments]);
      } else if (response.ok && data.transcript && data.transcript.trim()) {
        setSegments((prev) => [...prev, { text: data.transcript, speaker: null }]);
      }
    } catch {
      // chunk failed, skip it
    }
  };

  const startRecording = useCallback(async () => {
    setError("");
    setSegments([]);
    setStatus("Requesting microphone...");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      mediaStreamRef.current = stream;

      const audioContext = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const sampleRate = 16000;
      const chunkDurationSec = 3;
      const samplesPerChunk = sampleRate * chunkDurationSec;
      let sampleBuffer: Float32Array[] = [];
      let totalSamples = 0;
      let chunkCount = 0;

      processor.onaudioprocess = (event) => {
        if (!isRecordingRef.current) return;

        const inputData = event.inputBuffer.getChannelData(0);
        sampleBuffer.push(new Float32Array(inputData));
        totalSamples += inputData.length;

        if (totalSamples >= samplesPerChunk) {
          const merged = new Float32Array(totalSamples);
          let offset = 0;
          for (const chunk of sampleBuffer) {
            merged.set(chunk, offset);
            offset += chunk.length;
          }

          const wavBlob = encodeWAV(merged, sampleRate);
          sampleBuffer = [];
          totalSamples = 0;
          chunkCount++;
          setStatus(`Listening... (${chunkCount} segments transcribed)`);
          sendChunk(wavBlob);
        }
      };

      source.connect(processor);
      processor.connect(audioContext.destination);

      isRecordingRef.current = true;
      setIsRecording(true);
      setStatus("Listening...");
    } catch (err) {
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setError("Microphone access denied. Please allow microphone access in your browser.");
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to start recording"
        );
      }
      setStatus("Click to start");
    }
  }, []);

  const stopRecording = useCallback(() => {
    isRecordingRef.current = false;

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    setIsRecording(false);
    setStatus("Stopped");
  }, []);

  const copyAll = () => {
    const allText = segments
      .map((s) => (s.speaker !== null ? `Speaker ${s.speaker + 1}: ${s.text}` : s.text))
      .join("\n");
    navigator.clipboard.writeText(allText);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-white mb-3">
            Live Transcription
          </h1>
          <p className="text-lg text-slate-300">
            Speak into your microphone and see real-time transcription
          </p>
        </div>

        <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 border border-slate-700/50 shadow-2xl">
          <div className="flex flex-col items-center gap-6">
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer ${
                isRecording
                  ? "bg-red-500 hover:bg-red-400 animate-pulse shadow-lg shadow-red-500/30"
                  : "bg-purple-600 hover:bg-purple-500 shadow-lg shadow-purple-500/30"
              }`}
            >
              {isRecording ? (
                <svg
                  className="w-10 h-10 text-white"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              ) : (
                <svg
                  className="w-10 h-10 text-white"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                  <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                </svg>
              )}
            </button>

            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  isRecording ? "bg-green-400" : "bg-slate-500"
                }`}
              />
              <span className="text-sm text-slate-400">{status}</span>
            </div>

            {segments.length > 0 && (
              <button
                onClick={copyAll}
                className="text-sm text-purple-400 hover:text-purple-300 transition-colors cursor-pointer"
              >
                Copy all text
              </button>
            )}
          </div>

          {error && (
            <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <div className="mt-8 space-y-3 min-h-[200px]">
            {segments.length === 0 && (
              <div className="text-center text-slate-500 py-12">
                {isRecording
                  ? "Waiting for speech..."
                  : "Transcription will appear here"}
              </div>
            )}

            {segments.map((segment, i) => (
              <div key={i} className="flex items-start gap-2">
                {segment.speaker !== null && (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium text-white shrink-0 ${
                      speakerColors[segment.speaker % speakerColors.length]
                    }`}
                  >
                    Speaker {segment.speaker + 1}
                  </span>
                )}
                <p
                  className={`leading-relaxed ${
                    segment.speaker !== null
                      ? speakerTextColors[segment.speaker % speakerTextColors.length]
                      : "text-slate-200"
                  }`}
                >
                  {segment.text}
                </p>
              </div>
            ))}
          </div>

          {segments.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-700/50">
              <button
                onClick={clearTranscripts}
                className="text-sm text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        <div className="text-center mt-8 space-x-4">
          <a
            href="/"
            className="text-slate-500 hover:text-slate-300 text-sm transition-colors"
          >
            File Upload
          </a>
          <span className="text-slate-600">|</span>
          <a
            href="/admin"
            className="text-slate-500 hover:text-slate-300 text-sm transition-colors"
          >
            Admin Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
