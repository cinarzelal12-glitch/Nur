/** Takvim UI testleri için sabit "şimdi": 12 Aralık 2026 Cumartesi 10:00 (yerel). */
export const FIXED_NOW = new Date(2026, 11, 12, 10, 0, 0);

export function freezeTime() {
  jest.useFakeTimers({ now: FIXED_NOW, advanceTimers: true, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
}
