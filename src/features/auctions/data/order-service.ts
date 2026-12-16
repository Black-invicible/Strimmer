import { supabase } from '@/shared/lib/supabase';
import { readFunctionError } from '@/shared/lib/functionError';
import type { Order } from './types';

/** Starts checkout for the winning bidder and returns the Paystack payment page URL. */
export async function startCheckout(auctionId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-order', {
    body: { auction_id: auctionId },
  });
  if (error) throw new Error(await readFunctionError(error));
  return (data as { authorization_url: string }).authorization_url;
}

/** Reads the order for an auction. Row-level security returns it only to the buyer or seller. */
export async function fetchOrderForAuction(auctionId: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('auction_id', auctionId)
    .maybeSingle();
  if (error) throw new Error('NETWORK_ERROR');
  return data as Order | null;
}