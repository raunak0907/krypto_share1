/**
 * Client-Side AES-GCM Encryption Utility
 */

export async function encryptPayload(text: string): Promise<{ ciphertext: string; iv: string; key: string }> {
    const enc = new TextEncoder();
    const encodedPayload = enc.encode(text);

    // Generate a random 256-bit symmetric AES key
    const key = await window.crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        true, // extractable so we can give it to the user
        ["encrypt", "decrypt"]
    );

    // Generate an initialization vector (IV)
    const iv = window.crypto.getRandomValues(new Uint8Array(12));

    // Encrypt
    const ciphertextBuffer = await window.crypto.subtle.encrypt(
        { name: "AES-GCM", iv: iv },
        key,
        encodedPayload
    );

    // Export the key so we can attach it to the URL hash (server never sees it)
    const exportedKey = await window.crypto.subtle.exportKey("raw", key);

    return {
        ciphertext: bufferToBase64(ciphertextBuffer),
        iv: bufferToBase64(iv),
        key: bufferToBase64(exportedKey),
    };
}

export async function decryptPayload(ciphertextB64: string, ivB64: string, keyB64: string): Promise<string> {
    const dec = new TextDecoder();

    const ciphertextBuffer = base64ToBuffer(ciphertextB64);
    const ivBuffer = base64ToBuffer(ivB64);
    const keyBuffer = base64ToBuffer(keyB64);

    // Re-import the raw key from the hash
    const key = await window.crypto.subtle.importKey(
        "raw",
        keyBuffer,
        { name: "AES-GCM", length: 256 },
        false,
        ["decrypt"]
    );

    // Decrypt
    const decryptedBuffer = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: ivBuffer },
        key,
        ciphertextBuffer
    );

    return dec.decode(decryptedBuffer);
}

// Helpers
function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function base64ToBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
}
