import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeDatabaseTypes } from '../../scripts/database-types-normalize.mjs';

const older = `export type Database = {
  public: {
    Tables: {
      ads: {
        Row: {
          id: string
          rules: Json
          notes: Json | null
        }
        Insert: {
          rules?: Json
        }
      }
    }
    Functions: {
      current_user_is_admin: { Args: never; Returns: boolean }
    }
  }
}
`;

const newer = `export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      ads: {
        Row: {
          id: string
          rules: NonNullable<Json>
          notes: Json | null
        }
        ComputedFields: never
        Insert: {
          rules?: NonNullable<Json>
        }
      }
    }
    Functions: {
      current_user_is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
  }
}
`;

test('generator-version presentation differences normalise to the same schema', () => {
  assert.equal(normalizeDatabaseTypes(newer), normalizeDatabaseTypes(older));
});

test('real schema differences still differ after normalisation', () => {
  const nullabilityChanged = older.replace('rules: Json\n', 'rules: Json | null\n');
  assert.notEqual(normalizeDatabaseTypes(nullabilityChanged), normalizeDatabaseTypes(older));

  const computedField = newer.replace('ComputedFields: never', 'ComputedFields: {\n          score: number\n        }');
  assert.notEqual(normalizeDatabaseTypes(computedField), normalizeDatabaseTypes(older));

  const argumentsAdded = older.replace('{ Args: never; Returns: boolean }', '{ Args: { p_id: string }; Returns: boolean }');
  assert.notEqual(normalizeDatabaseTypes(argumentsAdded), normalizeDatabaseTypes(older));

  const columnAdded = older.replace('id: string\n', 'id: string\n          title: string\n');
  assert.notEqual(normalizeDatabaseTypes(columnAdded), normalizeDatabaseTypes(older));
});
