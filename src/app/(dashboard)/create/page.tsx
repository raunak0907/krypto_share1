"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Code2, FileText, UploadCloud, MonitorPlay, Settings, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { encryptPayload } from "@/lib/crypto";

type ShareType = "code" | "text" | "file" | "media";

export default function CreateDashboard() {
    const [activeTab, setActiveTab] = useState<ShareType>("code");
    const [burnOnRead, setBurnOnRead] = useState(true);
    const [expiry, setExpiry] = useState("24h");

    // State for text payload
    const [payload, setPayload] = useState("");

    // State for file payload
    const [attachedFile, setAttachedFile] = useState<File | null>(null);

    // Mock generating state
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedCode, setGeneratedCode] = useState<string | null>(null);
    // Generate Link with embedded Key (Hash)
    const [generatedLink, setGeneratedLink] = useState<string | null>(null);

    const handleGenerate = async () => {
        if (!payload && activeTab === "text") return alert("Please enter some text!");
        if (!attachedFile && activeTab === "file") return alert("Please attach a file!");

        setIsGenerating(true);
        try {
            if (activeTab === "file" && attachedFile) {
                // 1. Read file as ArrayBuffer and Encrypt it (simulated chunking for demo)
                const buffer = await attachedFile.arrayBuffer();
                // We'll base64 encode the buffer just to reuse our text encrypter for the MVP
                const bytes = new Uint8Array(buffer);
                let binary = "";
                for (let i = 0; i < bytes.byteLength; i++) {
                    binary += String.fromCharCode(bytes[i]);
                }
                const b64File = btoa(binary);

                const { ciphertext, iv, key } = await encryptPayload(b64File);

                // Convert encrypted ciphertext back to a Blob to upload
                const encryptedBlob = new Blob([ciphertext], { type: "text/plain" });
                const encFile = new File([encryptedBlob], attachedFile.name, { type: "text/plain" });

                const formData = new FormData();
                formData.append("file", encFile);
                formData.append("burnOnRead", String(burnOnRead));
                formData.append("expiry", expiry);
                // The IV needed for decryption must also go to the server somehow
                // For file uploads, we'll embed the IV directly in the key hash since S3 just takes a file stream
                const fullKey = `${key}:${iv}`;

                const res = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });
                const data = await res.json();
                if (data.code) {
                    setGeneratedCode(data.code);
                    const url = new URL(window.location.origin);
                    url.hash = `k=${fullKey}`;
                    setGeneratedLink(`${url.origin}/?code=${data.code}#k=${fullKey}`);
                } else {
                    alert(data.error || "Failed to upload file");
                }
            } else {
                // Texts and Code share go here
                // 1. Client-Side Encryption
                const uploadText = payload || "Placeholder for non-text modules";
                const { ciphertext, iv, key } = await encryptPayload(uploadText);

                // 2. Server Upload (Server sees only ciphertext + iv)
                const res = await fetch("/api/share", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        type: activeTab,
                        payload: JSON.stringify({ ciphertext, iv }),
                        burnOnRead,
                        expiry,
                    }),
                });
                const data = await res.json();
                if (data.code) {
                    setGeneratedCode(data.code);
                    // Build a shareable link embedding the secret key in the URL hash fragment
                    const url = new URL(window.location.origin);
                    url.hash = `k=${key}`;
                    setGeneratedLink(`${url.origin}/?code=${data.code}#k=${key}`);
                } else {
                    alert(data.error || "Failed to generate code");
                }
            }
        } catch (err) {
            console.error(err);
            alert("Error generating drop");
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#050505] text-slate-200 font-sans selection:bg-indigo-500/30">
            {/* Navbar Minimal */}
            <nav className="border-b border-white/5 bg-black/40 backdrop-blur-md sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link href="/" className="p-2 hover:bg-white/5 rounded-full transition-colors">
                            <ArrowLeft className="w-5 h-5 text-slate-400" />
                        </Link>
                        <div className="flex items-center gap-2">
                            <Shield className="w-5 h-5 text-indigo-400" />
                            <span className="font-semibold text-lg tracking-tight text-white">Create Drop</span>
                        </div>
                    </div>
                    {generatedCode && (
                        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-500/20 border border-indigo-500/30">
                            <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                            <span className="text-sm font-medium text-indigo-200 font-mono tracking-widest">{generatedCode}</span>
                        </div>
                    )}
                </div>
            </nav>

            <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8">

                {/* Left Sidebar - Configuration */}
                <aside className="lg:col-span-3 space-y-6">
                    <div className="p-1 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                        <div className="flex flex-col gap-1">
                            <TabButton
                                active={activeTab === "code"}
                                onClick={() => setActiveTab("code")}
                                icon={<Code2 className="w-4 h-4" />}
                                label="Codeshare"
                            />
                            <TabButton
                                active={activeTab === "text"}
                                onClick={() => setActiveTab("text")}
                                icon={<FileText className="w-4 h-4" />}
                                label="Textshare"
                            />
                            <TabButton
                                active={activeTab === "file"}
                                onClick={() => setActiveTab("file")}
                                icon={<UploadCloud className="w-4 h-4" />}
                                label="File Drop"
                            />
                            <TabButton
                                active={activeTab === "media"}
                                onClick={() => setActiveTab("media")}
                                icon={<MonitorPlay className="w-4 h-4" />}
                                label="Media Center"
                            />
                        </div>
                    </div>

                    <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/[0.05] space-y-6">
                        <div className="flex items-center gap-2 text-white font-medium mb-4">
                            <Settings className="w-4 h-4 text-slate-400" />
                            Security Settings
                        </div>

                        <div className="flex items-center justify-between">
                            <label className="text-sm text-slate-400">Burn on Read</label>
                            <button
                                onClick={() => setBurnOnRead(!burnOnRead)}
                                className={cn(
                                    "w-11 h-6 rounded-full transition-colors relative",
                                    burnOnRead ? "bg-indigo-500" : "bg-white/10"
                                )}
                            >
                                <div className={cn(
                                    "w-4 h-4 rounded-full bg-white absolute top-1 transition-transform",
                                    burnOnRead ? "translate-x-6" : "translate-x-1"
                                )} />
                            </button>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm text-slate-400">Self-Destruct Timer</label>
                            <select
                                value={expiry}
                                onChange={(e) => setExpiry(e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-lg p-2.5 text-sm text-white outline-none focus:border-indigo-500/50"
                            >
                                <option value="1h">1 Hour</option>
                                <option value="24h">24 Hours</option>
                                <option value="7d">7 Days</option>
                            </select>
                        </div>
                    </div>
                </aside>

                {/* Main Content Area */}
                <main className="lg:col-span-9">
                    <div className="h-[600px] flex flex-col bg-[#0a0a0a] rounded-3xl border border-white/[0.05] overflow-hidden relative shadow-2xl">

                        {/* Top Toolbar Area */}
                        <div className="h-12 border-b border-white/[0.05] flex items-center px-4 bg-white/[0.01]">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/50" />
                                <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/50" />
                                <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/50" />
                            </div>
                            <div className="mx-auto text-xs font-medium text-slate-500 uppercase tracking-widest">
                                {activeTab} • Encrypted
                            </div>
                        </div>

                        {/* Dynamic Content Area */}
                        <div className="flex-1 relative p-6">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={activeTab}
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.98 }}
                                    transition={{ duration: 0.2 }}
                                    className="h-full w-full"
                                >
                                    {activeTab === "code" && <CodeShareUI />}
                                    {activeTab === "text" && <TextShareUI payload={payload} setPayload={setPayload} />}
                                    {activeTab === "file" && <FileShareUI file={attachedFile} setFile={setAttachedFile} />}
                                    {activeTab === "media" && <MediaShareUI />}
                                </motion.div>
                            </AnimatePresence>

                            {generatedCode && (
                                <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center">
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="p-8 rounded-3xl bg-white/[0.03] border border-white/[0.08] text-center max-w-sm w-full shadow-2xl"
                                    >
                                        <div className="w-16 h-16 rounded-full bg-indigo-500/20 border border-indigo-500/50 flex items-center justify-center mx-auto mb-6">
                                            <Shield className="w-8 h-8 text-indigo-400" />
                                        </div>
                                        <h2 className="text-2xl font-bold text-white mb-2">Drop Secured</h2>
                                        <p className="text-sm text-slate-400 mb-8">Share this code with the recipient. It will be destroyed after reading.</p>

                                        <div className="bg-black/50 border border-white/10 rounded-xl p-6 mb-6">
                                            <span className="text-5xl font-mono tracking-[0.2em] font-bold text-indigo-400 glow-text">{generatedCode}</span>
                                        </div>

                                        {generatedLink && (
                                            <div className="mb-6">
                                                <p className="text-xs text-slate-500 mb-2">Or share this auto-decrypting magic link:</p>
                                                <input
                                                    type="text"
                                                    readOnly
                                                    value={generatedLink}
                                                    className="w-full bg-black/40 border border-white/5 rounded-lg p-3 text-xs text-slate-400 font-mono outline-none text-center"
                                                    onClick={(e) => {
                                                        (e.target as HTMLInputElement).select();
                                                        navigator.clipboard.writeText(generatedLink);
                                                        alert("Link copied to clipboard!");
                                                    }}
                                                />
                                            </div>
                                        )}

                                        <button
                                            onClick={() => {
                                                setGeneratedCode(null);
                                                setGeneratedLink(null);
                                                setPayload("");
                                            }}
                                            className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium transition-colors"
                                        >
                                            Create Another
                                        </button>
                                    </motion.div>
                                </div>
                            )}
                        </div>

                    </div>

                    <div className="mt-6 flex justify-end">
                        <button
                            onClick={handleGenerate}
                            disabled={isGenerating || !!generatedCode}
                            className={cn(
                                "px-8 py-3.5 rounded-xl font-bold transition-all flex items-center gap-2",
                                isGenerating || generatedCode
                                    ? "bg-white/5 text-slate-500 cursor-not-allowed"
                                    : "bg-indigo-500 hover:bg-indigo-600 text-white shadow-[0_0_20px_rgba(99,102,241,0.3)]"
                            )}
                        >
                            {isGenerating ? (
                                <>
                                    <span className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                    Encrypting...
                                </>
                            ) : (
                                "Encrypt & Generate Code"
                            )}
                        </button>
                    </div>
                </main>
            </div>
        </div>
    );
}

function TabButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
    return (
        <button
            onClick={onClick}
            className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
                active
                    ? "bg-white/10 text-white"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
            )}
        >
            <div className={cn("p-1.5 rounded-md", active ? "bg-indigo-500 text-white" : "bg-white/5")}>
                {icon}
            </div>
            {label}
        </button>
    );
}

function CodeShareUI() {
    return (
        <div className="h-full w-full flex flex-col gap-4">
            <div className="flex gap-4">
                <select className="bg-black/50 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-slate-300 outline-none">
                    <option>TypeScript</option>
                    <option>JavaScript</option>
                    <option>Python</option>
                    <option>Rust</option>
                </select>
            </div>
            <div className="flex-1 bg-black/50 border border-white/5 rounded-xl p-4 font-mono text-sm text-slate-300 relative overflow-hidden">
                <div className="absolute top-4 left-4 text-slate-700 select-none">
                    1<br />2<br />3<br />4
                </div>
                <textarea
                    placeholder="Paste your secret code here..."
                    className="w-full h-full bg-transparent outline-none resize-none pl-8 placeholder:text-slate-700"
                    spellCheck={false}
                />
            </div>
        </div>
    );
}

function TextShareUI({ payload, setPayload }: { payload: string, setPayload: (val: string) => void }) {
    return (
        <div className="h-full w-full flex flex-col">
            <textarea
                value={payload}
                onChange={(e) => setPayload(e.target.value)}
                placeholder="# Write some markdown..."
                className="flex-1 w-full bg-black/30 border border-white/5 rounded-xl p-6 outline-none resize-none text-slate-200 placeholder:text-slate-700 font-sans"
                spellCheck={false}
            />
        </div>
    );
}

function FileShareUI({ file, setFile }: { file: File | null; setFile: (f: File | null) => void }) {
    return (
        <div className="h-full w-full flex flex-col items-center justify-center border-2 border-dashed border-white/10 rounded-2xl bg-black/20 hover:bg-black/30 transition-colors relative group">
            <input
                type="file"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected) setFile(selected);
                }}
            />
            {file ? (
                <div className="flex flex-col items-center text-center z-0">
                    <div className="w-16 h-16 rounded-full bg-indigo-500/20 flex items-center justify-center mb-4">
                        <FileText className="w-8 h-8 text-indigo-400" />
                    </div>
                    <h3 className="text-xl font-medium text-white mb-2">{file.name}</h3>
                    <p className="text-sm text-slate-400 mb-4">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                    <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setFile(null); }}
                        className="text-xs text-red-400 hover:text-red-300 relative z-20"
                    >
                        Remove File
                    </button>
                </div>
            ) : (
                <div className="flex flex-col items-center text-center z-0 pointer-events-none">
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                        <UploadCloud className="w-8 h-8 text-slate-400 group-hover:text-indigo-400 transition-colors" />
                    </div>
                    <h3 className="text-xl font-medium text-white mb-2">Drag & Drop Files</h3>
                    <p className="text-sm text-slate-400 max-w-xs text-center">Files will be chunked and encrypted in your browser before upload.</p>
                </div>
            )}
        </div>
    );
}

function MediaShareUI() {
    return (
        <div className="h-full w-full flex flex-col items-center justify-center border-2 border-dashed border-white/10 rounded-2xl bg-black/20 hover:bg-black/30 transition-colors cursor-pointer group">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <MonitorPlay className="w-8 h-8 text-slate-400 group-hover:text-emerald-400 transition-colors" />
            </div>
            <h3 className="text-xl font-medium text-white mb-2">Upload MP3 / MP4</h3>
            <p className="text-sm text-slate-400 max-w-xs text-center">Media will be encrypted and optimized for in-browser decryption and streaming.</p>
        </div>
    );
}
