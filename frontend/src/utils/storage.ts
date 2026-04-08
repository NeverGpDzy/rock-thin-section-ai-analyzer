import type { AgentMessage } from "@/types/agent";

const AUTH_KEY = "rock-agent-auth";
const AGENT_PREFIX = "rock-agent-chat";
export type ConversationScope = number | "general";

export interface StoredAuthState {
  token: string | null;
}

export const getStoredAuth = (): StoredAuthState => {
  const raw = localStorage.getItem(AUTH_KEY);

  if (!raw) {
    return { token: null };
  }

  try {
    return JSON.parse(raw) as StoredAuthState;
  } catch {
    return { token: null };
  }
};

export const saveStoredAuth = (value: StoredAuthState) => {
  localStorage.setItem(AUTH_KEY, JSON.stringify(value));
};

export const clearStoredAuth = () => {
  localStorage.removeItem(AUTH_KEY);
};

export const getAuthToken = () => getStoredAuth().token;

export const getConversationStorageKey = (scope: ConversationScope) =>
  `${AGENT_PREFIX}:${String(scope)}`;

export const loadConversation = (scope: ConversationScope): AgentMessage[] => {
  const raw = localStorage.getItem(getConversationStorageKey(scope));

  if (!raw) {
    return [];
  }

  try {
    return JSON.parse(raw) as AgentMessage[];
  } catch {
    return [];
  }
};

export const saveConversation = (
  scope: ConversationScope,
  messages: AgentMessage[],
) => {
  localStorage.setItem(
    getConversationStorageKey(scope),
    JSON.stringify(messages),
  );
};

export const clearConversation = (scope: ConversationScope) => {
  localStorage.removeItem(getConversationStorageKey(scope));
};
