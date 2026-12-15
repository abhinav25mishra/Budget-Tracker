// Budget Tracker - Entity Identifier Utilities

import * as Crypto from 'expo-crypto';

import type { EntityId } from '@/types/finance';

// ==================================================
// UUID VERSION 4 FORMAT
// ==================================================

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// ==================================================
// UUID VALIDATION
// ==================================================

export function isValidUUID(
  value: unknown
): value is string {
  return (
    typeof value === 'string' &&
    value.length === 36 &&
    UUID_V4_PATTERN.test(value)
  );
}

// ==================================================
// ENTITY ID GENERATION
// ==================================================

export function generateEntityId(): EntityId {
  const id = Crypto.randomUUID().toLowerCase();

  if (!isValidUUID(id)) {
    throw new Error(
      'Failed to generate a valid entity identifier.'
    );
  }

  return id;
}
