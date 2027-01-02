/** Row ids are made on the phone, so a replayed write is the same row (task 1.13). */
export const newId = (): string => globalThis.crypto.randomUUID();
