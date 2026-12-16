import { supabase } from '@/shared/lib/supabase';
import { readFunctionError } from '@/shared/lib/functionError';
import { TERMS_VERSION } from './terms';
import type { Agreement, Signature } from './types';

export async function fetchAgreement(auctionId: string): Promise<Agreement | null> {
  const { data, error } = await supabase
    .from('agreements')
    .select('*')
    .eq('auction_id', auctionId)
    .maybeSingle();
  if (error) throw new Error('NETWORK_ERROR');
  return data as Agreement | null;
}

export async function fetchSignatures(agreementId: string): Promise<Signature[]> {
  const { data, error } = await supabase
    .from('signatures')
    .select('party, signer_id, signature_name, signed_at')
    .eq('agreement_id', agreementId);
  if (error) throw new Error('NETWORK_ERROR');
  return (data ?? []) as Signature[];
}

/** Signs as the logged-in buyer or seller. The server decides which party you are. */
export async function signAgreement(agreementId: string, signatureName: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('sign-agreement', {
    body: {
      agreement_id: agreementId,
      signature_name: signatureName,
      terms_version: TERMS_VERSION,
    },
  });
  if (error) throw new Error(await readFunctionError(error));
  return (data as { status: string }).status;
}