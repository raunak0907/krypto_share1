import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";

// Generate a random 6-character uppercase alphanumeric string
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
        const { type, payload, burnOnRead, expiry } = await req.json();

        if (!payload) {
            return NextResponse.json({ error: "Payload is required" }, { status: 400 });
        }

        let code = generateCode();

        // Ensure uniqueness (simple retry logic)
        while (await redis.exists(`share:${code}`)) {
            code = generateCode();
        }

        const data = {
            type, // 'text' | 'file' | 'media' | 'code'
            payload, // Encrypted string
            burnOnRead: Boolean(burnOnRead),
            createdAt: Date.now(),
        };

        // Parse expiry to seconds. 
        const expiryMap: Record<string, number> = {
            "1h": 60 * 60,
            "24h": 24 * 60 * 60,
            "7d": 7 * 24 * 60 * 60,
        };
        const ttlSeconds = expiryMap[expiry as string] || 24 * 60 * 60;

        await redis.setex(`share:${code}`, ttlSeconds, JSON.stringify(data));

        return NextResponse.json({ success: true, code });
    } catch (error) {
        console.error("Error creating share:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const code = searchParams.get("code")?.toUpperCase();

        if (!code || code.length !== 6) {
            return NextResponse.json({ error: "Invalid code format" }, { status: 400 });
        }

        const key = `share:${code}`;
        const rawData = await redis.get(key);

        if (!rawData) {
            return NextResponse.json({ error: "Code not found or expired" }, { status: 404 });
        }

        const data = JSON.parse(rawData);

        if (data.burnOnRead) {
            await redis.del(key);
        }

        return NextResponse.json({ success: true, data });
    } catch (error) {
        console.error("Error retrieving share:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
