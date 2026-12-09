import {
  GoogleSignin,
  isSuccessResponse,
  isNoSavedCredentialFoundResponse,
} from '@react-native-google-signin/google-signin';
import { t } from '../i18n';

// Sends email through the Gmail API as the signed-in user. After the one-time
// sign-in, the Google SDK keeps the session on the phone and refreshes the
// access token by itself, so emails go out from the background too.

const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

let configured = false;
function ensureConfigured() {
  if (configured) return;
  GoogleSignin.configure({
    scopes: [GMAIL_SEND_SCOPE],
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
  });
  configured = true;
}

export function isGmailConfigured(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID);
}

/** Interactive sign-in (from Settings). Returns the Gmail address. */
export async function connectGmail(): Promise<string | null> {
  ensureConfigured();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  if (!res.data.scopes?.includes(GMAIL_SEND_SCOPE)) {
    const added = await GoogleSignin.addScopes({ scopes: [GMAIL_SEND_SCOPE] });
    if (!added || !isSuccessResponse(added)) throw new Error(t('gmailNotConnected'));
  }
  return res.data.user.email;
}

/**
 * Removes the app's access at Google (revoke) and signs out on the phone.
 * Returns false if Google couldn't be reached, so only the phone was signed out.
 */
export async function disconnectGmail(): Promise<boolean> {
  ensureConfigured();
  let revoked = true;
  try {
    await GoogleSignin.revokeAccess();
  } catch {
    revoked = false;
  }
  await GoogleSignin.signOut();
  return revoked;
}

/** Restores the saved session without any UI. Returns the email, or null if not connected. */
export async function getConnectedGmail(): Promise<string | null> {
  ensureConfigured();
  if (!GoogleSignin.hasPreviousSignIn()) return null;
  const current = GoogleSignin.getCurrentUser();
  if (current) return current.user.email;
  const res = await GoogleSignin.signInSilently();
  if (isNoSavedCredentialFoundResponse(res)) return null;
  return res.data.user.email;
}

async function getAccessToken(): Promise<string> {
  const email = await getConnectedGmail();
  if (!email) throw new Error(t('errGmailNotConnected'));
  // signInSilently refreshes the token if needed; getTokens returns a valid one.
  const res = await GoogleSignin.signInSilently();
  if (isNoSavedCredentialFoundResponse(res)) throw new Error(t('errGmailExpired'));
  const { accessToken } = await GoogleSignin.getTokens();
  return accessToken;
}

// --- MIME encoding (UTF-8 safe, no Buffer in React Native) ---

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function utf8Bytes(s: string): number[] {
  const out: number[] = [];
  for (const ch of s) {
    let c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

export function base64(s: string): string {
  const b = utf8Bytes(s);
  let out = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < b.length ? B64[(n >> 6) & 63] : '=';
    out += i + 2 < b.length ? B64[n & 63] : '=';
  }
  return out;
}

function base64Url(s: string): string {
  return base64(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function buildMime(to: string, subject: string, body: string): string {
  return [
    `To: ${to}`,
    `Subject: =?UTF-8?B?${base64(subject)}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    base64(body),
  ].join('\r\n');
}

export async function sendGmail(to: string, subject: string, body: string): Promise<void> {
  const token = await getAccessToken();
  const raw = base64Url(buildMime(to, subject, body));
  const send = () =>
    fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    });

  // A weak signal right at the door is common: try once more after a short wait,
  // but only when Google clearly did not take the email (no connection, "too many
  // requests", "unavailable"). Other server errors may mean it was already sent,
  // and a second try could send it twice.
  let res: Response | null = null;
  try {
    res = await send();
  } catch {
    // No connection: nothing reached Google.
  }
  if (!res || res.status === 429 || res.status === 503) {
    await new Promise((r) => setTimeout(r, 4000));
    res = await send();
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gmail error ${res.status}: ${text.slice(0, 200)}`);
  }
}
