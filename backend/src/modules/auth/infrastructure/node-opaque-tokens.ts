import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { formatRecoveryCode } from '../domain/recovery-code.js';
import { OpaqueTokens } from '../application/opaque-tokens.js';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** 10 bytes (80 bits) -> 16 caracteres Base32 sin relleno. */
function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

@Injectable()
export class NodeOpaqueTokens extends OpaqueTokens {
  newRefreshToken(): { token: string; hash: string } {
    const token = randomBytes(32).toString('base64url');
    return { token, hash: this.sha256(token) };
  }

  newRecoveryCodes(count: number): string[] {
    const codes = new Set<string>();
    while (codes.size < count) codes.add(formatRecoveryCode(base32(randomBytes(10))));
    return [...codes];
  }

  sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  newFamilyId(): string {
    return randomUUID();
  }
}
