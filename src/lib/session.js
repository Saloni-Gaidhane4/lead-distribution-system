const encoder = new TextEncoder();

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET is required.");
  }
  return secret;
}

function toBase64Url(bytes) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function createKey() {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function sign(value) {
  const key = await createKey();
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(value))
  );
}

export async function createSessionToken(providerId, role) {
  const payload = JSON.stringify({
    providerId,
    role,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  });
  const payloadPart = toBase64Url(encoder.encode(payload));
  const signaturePart = toBase64Url(await sign(payloadPart));
  return `${payloadPart}.${signaturePart}`;
}

export async function verifySessionToken(token) {
  if (!token || !token.includes(".")) {
    return null;
  }

  const [payloadPart, signaturePart] = token.split(".");

  try {
    const suppliedSignature = fromBase64Url(signaturePart);
    const key = await createKey();
    const validSignature = await crypto.subtle.verify(
      "HMAC",
      key,
      suppliedSignature,
      encoder.encode(payloadPart)
    );

    if (!validSignature) {
      return null;
    }

    const payload = JSON.parse(
      new TextDecoder().decode(fromBase64Url(payloadPart))
    );

    if (
      !payload.providerId ||
      !payload.role ||
      payload.expiresAt <= Date.now()
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
