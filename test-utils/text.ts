/** Bir host öğenin (iç içe Text dahil) bütün metni. */
export function textOf(node: unknown): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  const n = node as { children?: unknown; props?: { children?: unknown } };
  if (Array.isArray(n.children)) return n.children.map(textOf).join('');
  return textOf(n.props?.children);
}
