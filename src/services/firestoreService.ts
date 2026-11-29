import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type { SupportedLanguage } from '../utils/languages';
import type { OfficialSource } from '../utils/responseParser';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email?: string;
  preferredLanguage: SupportedLanguage;
  autoPlayVoice: boolean;
  speechRate: number;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  language: SupportedLanguage;
  category: string;
  lastMessagePreview: string;
  messageCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessageRecord {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  text: string;
  language: SupportedLanguage;
  attachmentName?: string;
  sources?: OfficialSource[];
  draftLetter?: string | null;
  createdAtMs: number;
}

function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function toTimestampMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string | null,
  fallbackLanguage: SupportedLanguage,
): Promise<UserProfileRecord> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Partial<UserProfileRecord>;
      return {
        uid,
        displayName: data.displayName || displayName || 'Citizen',
        email: data.email || email || undefined,
        preferredLanguage: data.preferredLanguage || fallbackLanguage,
        autoPlayVoice: typeof data.autoPlayVoice === 'boolean' ? data.autoPlayVoice : false,
        speechRate: typeof data.speechRate === 'number' ? data.speechRate : 1.0,
      };
    }

    const cleanName = (displayName || email?.split('@')[0] || 'Citizen').trim().slice(0, 120) || 'Citizen';
    const payload: Record<string, unknown> = {
      uid,
      displayName: cleanName,
      preferredLanguage: fallbackLanguage,
      autoPlayVoice: false,
      speechRate: 1.0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (email) {
      payload.email = email.slice(0, 254);
    }

    await setDoc(ref, payload);
    return {
      uid,
      displayName: cleanName,
      email: email || undefined,
      preferredLanguage: fallbackLanguage,
      autoPlayVoice: false,
      speechRate: 1.0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfileRecord, 'displayName' | 'preferredLanguage' | 'autoPlayVoice' | 'speechRate'>>,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
      payload.displayName = updates.displayName.trim().slice(0, 120);
    }
    if (updates.preferredLanguage) {
      payload.preferredLanguage = updates.preferredLanguage;
    }
    if (typeof updates.autoPlayVoice === 'boolean') {
      payload.autoPlayVoice = updates.autoPlayVoice;
    }
    if (typeof updates.speechRate === 'number') {
      payload.speechRate = Math.min(2.0, Math.max(0.5, updates.speechRate));
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserConversations(
  uid: string,
  onData: (conversations: ConversationRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/conversations`;
  const q = query(
    collection(db, 'users', uid, 'conversations'),
    where('userId', '==', uid),
    orderBy('updatedAt', 'desc'),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ConversationRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId || uid),
          title: String(d.title || 'Citizen Inquiry'),
          language: (d.language as SupportedLanguage) || 'English',
          category: String(d.category || 'General'),
          lastMessagePreview: String(d.lastMessagePreview || ''),
          messageCount: Number(d.messageCount || 0),
          createdAtMs: toTimestampMs(d.createdAt),
          updatedAtMs: toTimestampMs(d.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    },
  );
}

export async function createConversationRecord(params: {
  uid: string;
  title: string;
  language: SupportedLanguage;
  category?: string;
}): Promise<ConversationRecord> {
  const id = generateDocId('conv');
  const path = `users/${params.uid}/conversations/${id}`;
  const cleanTitle = params.title.trim().slice(0, 160) || 'Citizen Assistance';
  const cleanCategory = (params.category || 'General').trim().slice(0, 64) || 'General';

  try {
    await setDoc(doc(db, 'users', params.uid, 'conversations', id), {
      id,
      userId: params.uid,
      title: cleanTitle,
      language: params.language,
      category: cleanCategory,
      lastMessagePreview: '',
      messageCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id,
      userId: params.uid,
      title: cleanTitle,
      language: params.language,
      category: cleanCategory,
      lastMessagePreview: '',
      messageCount: 0,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationSummary(params: {
  uid: string;
  conversationId: string;
  title?: string;
  language?: SupportedLanguage;
  lastMessagePreview: string;
  messageCount: number;
}): Promise<void> {
  const path = `users/${params.uid}/conversations/${params.conversationId}`;
  const payload: Record<string, unknown> = {
    lastMessagePreview: params.lastMessagePreview.trim().slice(0, 300),
    messageCount: Math.max(0, Math.min(10000, Math.floor(params.messageCount))),
    updatedAt: serverTimestamp(),
  };
  if (params.title) {
    payload.title = params.title.trim().slice(0, 160) || 'Citizen Assistance';
  }
  if (params.language) {
    payload.language = params.language;
  }

  try {
    await updateDoc(doc(db, 'users', params.uid, 'conversations', params.conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addMessageRecord(params: {
  uid: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  language: SupportedLanguage;
  attachmentName?: string;
  sources?: OfficialSource[];
  draftLetter?: string | null;
}): Promise<ChatMessageRecord> {
  const id = generateDocId('msg');
  const path = `users/${params.uid}/conversations/${params.conversationId}/messages/${id}`;
  const cleanText = params.text.trim().slice(0, 20000) || 'Message';

  const payload: Record<string, unknown> = {
    id,
    conversationId: params.conversationId,
    userId: params.uid,
    role: params.role,
    text: cleanText,
    language: params.language,
    createdAt: serverTimestamp(),
  };

  if (params.attachmentName) {
    payload.attachmentName = params.attachmentName.trim().slice(0, 200);
  }
  if (params.sources && params.sources.length > 0) {
    const bounded = params.sources.slice(0, 8);
    payload.officialSourceUrls = bounded.map((s) => s.url.slice(0, 512));
    payload.officialSourceTitles = bounded.map((s) => s.title.slice(0, 512));
  }
  if (params.draftLetter) {
    payload.draftLetter = params.draftLetter.slice(0, 10000);
  }

  try {
    await setDoc(
      doc(db, 'users', params.uid, 'conversations', params.conversationId, 'messages', id),
      payload,
    );
    return {
      id,
      conversationId: params.conversationId,
      userId: params.uid,
      role: params.role,
      text: cleanText,
      language: params.language,
      attachmentName: params.attachmentName,
      sources: params.sources,
      draftLetter: params.draftLetter ?? null,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchConversationMessages(
  uid: string,
  conversationId: string,
): Promise<ChatMessageRecord[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  const q = query(
    collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
    where('userId', '==', uid),
    orderBy('createdAt', 'asc'),
  );

  try {
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const urls = Array.isArray(d.officialSourceUrls) ? (d.officialSourceUrls as string[]) : [];
      const titles = Array.isArray(d.officialSourceTitles) ? (d.officialSourceTitles as string[]) : [];
      const sources: OfficialSource[] = urls.map((url, idx) => {
        let domain = '';
        try {
          domain = new URL(url).hostname.replace(/^www\./i, '');
        } catch {
          domain = url;
        }
        const isGov = domain.endsWith('.gov.in') || domain.endsWith('.nic.in');
        return {
          url,
          title: titles[idx] || domain,
          domain,
          description: isGov
            ? 'Official Indian government portal retrieved via verified search.'
            : 'Supporting public reference retrieved via web search.',
          relevance: 'Confirm official guidelines directly on this portal.',
          isVerifiedGov: isGov,
          tier: isGov ? 'central' : 'public',
        };
      });

      return {
        id: docSnap.id,
        conversationId,
        userId: String(d.userId || uid),
        role: d.role === 'assistant' ? 'assistant' : 'user',
        text: String(d.text || ''),
        language: (d.language as SupportedLanguage) || 'English',
        attachmentName: typeof d.attachmentName === 'string' ? d.attachmentName : undefined,
        sources,
        draftLetter: typeof d.draftLetter === 'string' ? d.draftLetter : null,
        createdAtMs: toTimestampMs(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteConversationRecord(uid: string, conversationId: string): Promise<void> {
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('userId', '==', uid),
    );
    const msgsSnap = await getDocs(msgQuery);
    const batch = writeBatch(db);
    for (const m of msgsSnap.docs) {
      batch.delete(m.ref);
    }
    await batch.commit();
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}
