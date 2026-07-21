// Firebase configuration removed.
// Email functionality is currently disabled until re-implemented without Firebase Auth.

// Helper to encode string to base64url
function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  const base64 = btoa(binString);
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Helper to encode SMTP Subject
function encodeSubject(subject: string): string {
  const bytes = new TextEncoder().encode(subject);
  const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  const b64 = btoa(binString);
  return `=?utf-8?B?${b64}?=`;
}

// Send Email via Gmail API
export async function sendGmailEmail({
  accessToken,
  to,
  subject,
  htmlBody,
}: {
  accessToken: string;
  to: string;
  subject: string;
  htmlBody: string;
}): Promise<boolean> {
  try {
    const encodedSubject = encodeSubject(subject);
    const rfc822Message = [
      "MIME-Version: 1.0",
      `To: ${to}`,
      `Subject: ${encodedSubject}`,
      "Content-Type: text/html; charset=utf-8",
      "Content-Transfer-Encoding: base64",
      "",
      // Base64 encode the body directly
      btoa(Array.from(new TextEncoder().encode(htmlBody), (byte) => String.fromCharCode(byte)).join("")),
    ].join("\r\n");

    const raw = encodeBase64Url(rfc822Message);

    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gmail API Error: ${response.status} - ${errText}`);
    }

    return true;
  } catch (error) {
    console.error("Gagal mengirim email via Gmail:", error);
    throw error;
  }
}
