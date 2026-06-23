export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
  updatedAt: string;
}

export type ConversationType = 'direct' | 'group';

export interface Conversation {
  id: string;
  type?: ConversationType;
  title: string | null;
  participantIds: string[];
  createdBy?: string;
  directKey?: string | null;
  createdAt: string;
  updatedAt: string;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
}

/**
 * Outgoing bubbles only (API-computed).
 * - `sent`: no recipient has `notifiedAt` yet (all offline + notify not applied, or pipeline pending).
 * - `delivered`: at least one recipient has `notifiedAt`, and **no** recipient has `readAt` yet.
 * - `read`: **at least one** recipient has `readAt` (“seen”).
 */
export type MessageReceiptStatus = 'sent' | 'delivered' | 'read';

export interface MessageAttachment {
  mediaId: string;
  mimeType?: string;
  filename?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  attachments?: MessageAttachment[];
  reactions: {
    emoji: string;
    userId: string;
    createdAt: string;
  }[];
  receiptStatus?: MessageReceiptStatus;
}

export interface ApiClientContext {
  baseUrl: string;
  internalToken: string;
  userId: string;
}

export type UserServiceContext = {
  baseUrl: string;
  internalToken: string;
};

export type OpenDmLocationState = {
  pendingPeer: UserProfile;
};
