import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { BattleChronicleNote } from '../game/types';

export const SCOPES = ['https://www.googleapis.com/auth/keep'];

const LOCAL_NOTES_STORAGE_KEY = 'archer_legends_battle_notes_v1';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

// In-memory access token cache only (never persisted to localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Keep access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const logoutGoogle = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

// Local chronicle backup helpers (used alongside Google Keep or when consumer Gmail restricts Keep API)
export function loadLocalChronicles(): BattleChronicleNote[] {
  try {
    const raw = localStorage.getItem(LOCAL_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalChronicle(title: string, body: string): BattleChronicleNote {
  const existing = loadLocalChronicles();
  const note: BattleChronicleNote = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    body,
    createdAt: new Date().toISOString(),
    source: 'local',
  };
  const updated = [note, ...existing].slice(0, 30);
  try {
    localStorage.setItem(LOCAL_NOTES_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
  return note;
}

export function deleteLocalChronicle(id: string): BattleChronicleNote[] {
  const updated = loadLocalChronicles().filter((n) => n.id !== id);
  try {
    localStorage.setItem(LOCAL_NOTES_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

interface KeepApiNote {
  name?: string;
  title?: string;
  createTime?: string;
  updateTime?: string;
  body?: {
    text?: { text?: string };
    list?: { listItems?: Array<{ text?: { text?: string }; checked?: boolean }> };
  };
}

export async function listGoogleKeepNotes(): Promise<BattleChronicleNote[]> {
  const token = getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const res = await fetch('https://keep.googleapis.com/v1/notes?pageSize=20', {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`KEEP_API_${res.status}: ${errText}`);
  }

  const data = (await res.json()) as { notes?: KeepApiNote[] };
  const notes = data.notes || [];
  return notes.map((n, idx) => {
    let bodyText = n.body?.text?.text || '';
    if (!bodyText && n.body?.list?.listItems) {
      bodyText = n.body.list.listItems
        .map((item) => `${item.checked ? '[x]' : '[ ]'} ${item.text?.text || ''}`)
        .join('\n');
    }
    return {
      id: n.name || `keep-${idx}`,
      keepName: n.name,
      title: n.title || 'Untitled Keep Note',
      body: bodyText,
      createdAt: n.updateTime || n.createTime || new Date().toISOString(),
      source: 'keep',
    };
  });
}

export async function createGoogleKeepNote(
  title: string,
  body: string,
): Promise<BattleChronicleNote> {
  const token = getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const res = await fetch('https://keep.googleapis.com/v1/notes', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      body: {
        text: { text: body },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`KEEP_API_${res.status}: ${errText}`);
  }

  const created = (await res.json()) as KeepApiNote;
  return {
    id: created.name || `keep-${Date.now()}`,
    keepName: created.name,
    title: created.title || title,
    body: created.body?.text?.text || body,
    createdAt: created.createTime || new Date().toISOString(),
    source: 'keep',
  };
}

export async function deleteGoogleKeepNote(keepName: string): Promise<void> {
  const token = getAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');

  const safePath = keepName.startsWith('notes/') ? keepName : `notes/${keepName}`;
  const res = await fetch(`https://keep.googleapis.com/v1/${safePath}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`KEEP_API_${res.status}: ${errText}`);
  }
}

export function formatKeepErrorMessage(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  if (msg.includes('popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing.';
  }
  if (
    msg.includes('403') ||
    msg.includes('401') ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.includes('invalid_scope') ||
    msg.includes('access_denied')
  ) {
    return 'Google Keep API requires a Google Workspace Enterprise account with domain-wide delegation. Your note has been saved to Local Chronicles so you can copy it into Google Keep anytime.';
  }
  return 'Could not connect to Google Keep right now. Saved locally to your Battle Chronicles instead.';
}
