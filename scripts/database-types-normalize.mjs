// Normalise Supabase type-generator output so committed and generated types
// compare on schema, not on generator version. Only presentation that carries
// no schema information is removed:
// - the optional __InternalSupabase PostgREST version header;
// - `ComputedFields: never`, emitted by newer generators for tables without
//   computed fields;
// - `NonNullable<Json>`, which newer generators emit for NOT NULL json columns.
//   Nullability stays visible because nullable columns are still `Json | null`;
// - `Args: Record<PropertyKey, never>` versus `Args: never` for functions without
//   arguments, including the line wrapping that the longer form causes.
// Any other difference, including a real computed field, still fails.
export function normalizeDatabaseTypes(input) {
  return (
    input
      .replace(
        /(export type Database = \{\n)(?:  \/\/ Allows[^\n]*\n  \/\/ instead[^\n]*\n  __InternalSupabase: \{\n    PostgrestVersion: "[^"]+"\n  \}\n)?  public: \{/,
        '$1  public: {',
      )
      .replace(/^[ \t]*ComputedFields: never\n/gm, '')
      .replace(/NonNullable<Json>/g, 'Json')
      .replace(/Args: Record<PropertyKey, never>/g, 'Args: never')
      .replace(/: \{\n[ \t]+Args: never\n[ \t]+Returns: ([^\n{}]+)\n[ \t]+\}/g, ': { Args: never; Returns: $1 }')
      .trimEnd() + '\n'
  );
}
