/** Reads the error code a Supabase Edge Function returned, or a safe fallback. */
export async function readFunctionError(error: unknown): Promise<string> {
  try {
    const body = await (error as { context: Response }).context.json();
    return body.error ?? 'REQUEST_FAILED';
  } catch {
    return 'NETWORK_ERROR';
  }
}