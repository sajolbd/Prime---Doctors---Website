type ClassValue = string | number | bigint | boolean | null | undefined;

/** Minimal class-name joiner (keeps the dependency list small). */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
