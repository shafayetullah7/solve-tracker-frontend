/**
 * Snapshot immutable editor blocks without serializing every unchanged block
 * on each keystroke. The joined snapshot remains byte-for-byte equivalent to
 * JSON.stringify(blocks), so dirty detection and save retry semantics do not
 * change. Weak keys do not retain removed blocks.
 */
export function createCachedBlockSnapshot<T extends object>() {
  const serialized = new WeakMap<T, string>();
  return (blocks: readonly T[]): string => {
    const parts = blocks.map((block) => {
      const cached = serialized.get(block);
      if (cached !== undefined) return cached;
      const value = JSON.stringify(block);
      serialized.set(block, value);
      return value;
    });
    return `[${parts.join(",")}]`;
  };
}
