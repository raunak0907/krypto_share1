"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Shield, Key, FileText, Code2, UploadCloud, MonitorPlay, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { decryptPayload } from "@/lib/crypto";
import { saveAs } from "file-saver";

// Make a high end dark theme landing page
export default function LandingPage() {
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retrievedData, setRetrievedData] = useState<{
    type: string,
    payload: string,
    originalName?: string,
    blob?: Blob
  } | null>(null);

  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toUpperCase();
    if (val.length <= 6) {
      setCode(val);
      if (error) setError(null);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length === 6) {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/share?code=${code}`);
        const result = await res.json();

        if (result.success && result.data) {
          try {
            // Attempt to get the key from the URL hash
            const hash = window.location.hash;
            let key = "";
            if (hash.startsWith("#k=")) {
              key = hash.substring(3);
            } else {
              // If not in URL, prompt the user for the key
              key = prompt("Enter the decryption key (found after #k= in the share link):") || "";
            }

            if (!key) throw new Error("Decryption key required");

            // Extract IV, which is always part of the initial payload metadata
            const { iv } = JSON.parse(result.data.metadata);

            if (result.data.type === "file") {
              // Retrieve the encrypted file stream from the local payload path
              const fileRes = await fetch(result.data.payload);
              const encBlobText = await fileRes.text(); // Because we stored the base64 encrypted array buf as text

              const decryptedText = await decryptPayload(encBlobText, iv, key);

              // It's a file, so it was a base64 encoded string originally
              const binaryStr = atob(decryptedText);
              const bytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) {
                bytes[i] = binaryStr.charCodeAt(i);
              }
              const finalBlob = new Blob([bytes.buffer], { type: result.data.mimeType });

              setRetrievedData({
                type: "file",
                payload: "Ready for download",
                originalName: result.data.originalName,
                blob: finalBlob
              });
            } else {
              const { ciphertext } = JSON.parse(result.data.payload);
              const decryptedText = await decryptPayload(ciphertext, iv, key);

              setRetrievedData({
                type: result.data.type,
                payload: decryptedText
              });
            }

            // Clean up the URL hash so it doesn't persist if they share their screen
            window.history.replaceState(null, "", window.location.pathname);

          } catch (cryptoErr) {
            console.error(cryptoErr);
            setError("Decryption failed. Invalid or missing key.");
          }
        } else {
          setError(result.error || "Failed to retrieve this code payload.");
        }
      } catch (err) {
        console.error(err);
        setError("Network error retrieving code.");
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050505] overflow-hidden text-slate-200 font-sans isolate">
      {/* Background Gradients */}
      <div className="absolute top-0 inset-x-0 h-[500px] bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none -z-10" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-indigo-500/20 blur-[100px] rounded-full pointer-events-none -z-10" />
      <div className="absolute top-1/2 -left-40 w-[500px] h-[500px] bg-purple-500/10 blur-[120px] rounded-full pointer-events-none -z-10" />

      {/* Navbar */}
      <nav className="border-b border-white/5 bg-black/20 backdrop-blur-md relative z-20">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-indigo-400" />
            <span className="font-semibold text-xl tracking-tight text-white">
              Krypton<span className="text-indigo-400">Share</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/create"
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Dashboard
            </Link>
            <Link
              href="/create"
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-all border border-white/10"
            >
              Create Share
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Hero */}
      <main className="max-w-7xl mx-auto px-6 pt-24 pb-32 flex flex-col items-center justify-center text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-medium mb-8"
        >
          <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
          End-to-End Encrypted Link-less Sharing
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-5xl md:text-7xl font-bold tracking-tight text-white mb-6 max-w-4xl leading-tight"
        >
          Securely Drop Files.<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Zero Links Required.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-lg md:text-xl text-slate-400 mb-12 max-w-2xl"
        >
          Share code snippets, text, files, and media using a unique 6-digit code. Everything is client-side encrypted and self-destructs on read.
        </motion.p>

        {/* The Input Core */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="w-full max-w-md relative z-10"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/30 to-purple-500/30 blur-2xl rounded-2xl -z-10" />
          <form
            onSubmit={handleJoin}
            className="p-1 rounded-2xl bg-gradient-to-b from-white/10 to-white/5 border border-white/10 shadow-2xl backdrop-blur-xl flex flex-col gap-2 relative z-20"
          >
            <div className="relative">
              <Key className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-400" />
              <input
                type="text"
                value={code}
                onChange={handleCodeChange}
                placeholder="000000"
                className="w-full bg-black/40 text-center text-4xl tracking-[0.5em] font-mono text-white placeholder:text-slate-700/50 rounded-xl py-6 pr-4 pl-12 outline-none border border-transparent focus:border-indigo-500/50 focus:bg-black/60 transition-all uppercase"
                maxLength={6}
                spellCheck={false}
              />
            </div>
            {error && <p className="text-red-400 text-sm text-center px-4">{error}</p>}
            <button
              type="submit"
              disabled={code.length !== 6 || isLoading}
              className={cn(
                "w-full py-4 rounded-xl flex items-center justify-center gap-2 font-bold text-lg transition-all",
                code.length === 6
                  ? "bg-indigo-500 hover:bg-indigo-600 text-white shadow-[0_0_20px_rgba(99,102,241,0.4)]"
                  : "bg-white/5 text-slate-500 cursor-not-allowed"
              )}
            >
              {isLoading ? "Retrieving..." : "Decrypt & Retrieve"}
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        </motion.div>

        {retrievedData && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#0a0a0a] border border-white/10 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="h-14 border-b border-white/[0.05] flex items-center justify-between px-6 bg-white/[0.02]">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-purple-400" />
                  <span className="text-white font-medium capitalize">Decrypted {retrievedData.type}</span>
                </div>
                <button
                  onClick={() => { setRetrievedData(null); setCode(""); }}
                  className="text-sm text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="p-6 overflow-y-auto w-full">
                {retrievedData.type === "text" && (
                  <div className="bg-black/40 border border-white/5 rounded-xl p-4 font-sans text-slate-200 whitespace-pre-wrap text-left">
                    {retrievedData.payload}
                  </div>
                )}
                {retrievedData.type === "file" && (
                  <div className="flex flex-col items-center py-8">
                    <div className="w-20 h-20 rounded-full bg-blue-500/20 flex items-center justify-center mb-6">
                      <UploadCloud className="w-10 h-10 text-blue-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white mb-2">{retrievedData.originalName}</h3>
                    <p className="text-slate-400 text-sm mb-8">This file has been successfully fetched and decrypted in your browser.</p>

                    <button
                      onClick={() => {
                        if (retrievedData.blob && retrievedData.originalName) {
                          saveAs(retrievedData.blob, retrievedData.originalName);
                        }
                      }}
                      className="px-8 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 text-white font-bold transition-all shadow-[0_0_20px_rgba(59,130,246,0.3)]"
                    >
                      Download Secured File
                    </button>
                  </div>
                )}
                {retrievedData.type !== "text" && retrievedData.type !== "file" && (
                  <p className="text-slate-400">Rendering for {retrievedData.type} not fully implemented yet.</p>
                )}
              </div>
            </motion.div>
          </div>
        )}

        {/* Feature Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-6 mt-32 max-w-5xl mx-auto w-full"
        >
          <FeatureCard
            icon={<Code2 className="w-6 h-6 text-indigo-400" />}
            title="Codeshare"
            desc="Real-time syntax-highlighted editor"
          />
          <FeatureCard
            icon={<FileText className="w-6 h-6 text-purple-400" />}
            title="Textshare"
            desc="Markdown-supported text sharing"
          />
          <FeatureCard
            icon={<UploadCloud className="w-6 h-6 text-blue-400" />}
            title="FileDrop"
            desc="Chunked S3 uploads with progress"
          />
          <FeatureCard
            icon={<MonitorPlay className="w-6 h-6 text-emerald-400" />}
            title="Media"
            desc="In-browser secure MP3/MP4 streaming"
          />
        </motion.div>

      </main>
    </div>
  );
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  return (
    <div className="flex flex-col items-center flex-1 p-6 rounded-2xl bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.04] transition-colors">
      <div className="w-12 h-12 rounded-xl bg-white/[0.05] flex items-center justify-center mb-4 border border-white/[0.05]">
        {icon}
      </div>
      <h3 className="text-white font-medium mb-1">{title}</h3>
      <p className="text-sm text-slate-400 text-center">{desc}</p>
    </div>
  );
}
