import { EventEmitter } from "node:events";

type MessageEvent = { conversationId: string; message: unknown };
type RealtimeState = { emitter: EventEmitter };
const globalForRealtime = globalThis as typeof globalThis & { __jantanetRealtime?: RealtimeState };
const state = globalForRealtime.__jantanetRealtime ??= { emitter: new EventEmitter() };
state.emitter.setMaxListeners(0);

export function publishMessage(event: MessageEvent) {
  state.emitter.emit(event.conversationId, event);
}

export function subscribeToConversation(conversationId: string, listener: (event: MessageEvent) => void) {
  state.emitter.on(conversationId, listener);
  return () => state.emitter.off(conversationId, listener);
}
