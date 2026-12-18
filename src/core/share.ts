import { Share } from 'react-native';

import { fail, ok, type Result } from './errors';

/**
 * Sistem paylaşım penceresini açar. Kullanıcının vazgeçmesi hata değildir;
 * paylaşımın desteklenmediği ortamlar (bazı tarayıcılar) açık hata döner.
 */
export async function shareText(message: string): Promise<Result<'shared' | 'dismissed'>> {
  try {
    const res = await Share.share({ message });
    return ok(res.action === Share.dismissedAction ? 'dismissed' : 'shared');
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return ok('dismissed');
    return fail('unknown', 'Paylaşım bu cihazda açılamadı.', e);
  }
}
