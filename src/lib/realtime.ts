import { EventEmitter } from "node:events";

type RealtimeEvent = {
  conversationId: string;
  message?: unknown;
  receipt?: { userId: string; readAt: string; deliveredAt: string };
  typing?: { userId: string; name: string };
};
type RealtimeState = { emitter: EventEmitter };
const globalForRealtime = globalThis as typeof globalThis & { __jantanetRealtime?: RealtimeState };
const state = globalForRealtime.__jantanetRealtime ??= { emitter: new EventEmitter() };
state.emitter.setMaxListeners(0);

export function publishMessage(event: { conversationId: string; message: unknown }) {
  state.emitter.emit(event.conversationId, event);
}

export function publishReceipt(event: { conversationId: string; userId: string; readAt: Date; deliveredAt: Date }) {
  state.emitter.emit(event.conversationId, {
    conversationId: event.conversationId,
    receipt: { userId: event.userId, readAt: event.readAt.toISOString(), deliveredAt: event.deliveredAt.toISOString() }
  });
}

export function publishTyping(event: { conversationId: string; userId: string; name: string }) {\n  state.emitter.emit(event.conversationId, { conversationId: event.conversationId, typing: { userId: event.userId, name: event.name } });\n}\n\nexport function subscribeToConversation(conversationId: string, listener: (event: RealtimeEvent) => void) {
  state.emitter.on(conversationId, listener);
  return () => state.emitter.off(conversationId, listener);
}
