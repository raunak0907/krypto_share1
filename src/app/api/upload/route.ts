import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { redis } from "@/lib/redis";

// Generate a random 6-character code
const generateCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
};

export async function POST(req: Request) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File | null;
        const burnOnRead = formData.get("burnOnRead") === "true";
        const expiry = formData.get("expiry") as string || "24h";

        if (!file) {
            return NextResponse.json({ error: "File required" }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());

        // Ensure local uploads directory exists
        const uploadDir = join(process.cwd(), "public", "uploads");
        try {
            await mkdir(uploadDir, { recursive: true });
        } catch (e) { /* ignore */ }

        let code = generateCode();
        while (await redis.exists(`share:${code}`)) {
            code = generateCode();
        }

        // We save the encrypted file locally (simulating S3)
        const filename = `${code}-${file.name}`;
        const filePath = join(uploadDir, filename);
        await writeFile(filePath, buffer);

        const data = {
            type: "file",
            // The generated URL to download the raw encrypted blob
            payload: `/uploads/${filename}`,
            originalName: file.name,
            mimeType: file.type,
            burnOnRead: Boolean(burnOnRead),
            createdAt: Date.now(),
        };

        const expiryMap: Record<string, number> = {
            "1h": 60 * 60,
            "24h": 24 * 60 * 60,
            "7d": 7 * 24 * 60 * 60,
        };
        const ttlSeconds = expiryMap[expiry] || 24 * 60 * 60;

        await redis.setex(`share:${code}`, ttlSeconds, JSON.stringify(data));

        return NextResponse.json({ success: true, code });
    } catch (error) {
        console.error("Error creating file share:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
