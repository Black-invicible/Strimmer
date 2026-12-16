export const MAX_POST_LENGTH = 5000;

export interface CreatePostInput {
  body: string;
}

export function validatePostBody(body: string): string | null {
  const value = body.trim();
  if (!value) return "Write something before publishing.";
  if (value.length > MAX_POST_LENGTH) return `Posts can contain up to ${MAX_POST_LENGTH.toLocaleString()} characters.`;
  return null;
}
