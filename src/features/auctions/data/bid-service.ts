import { supabase } from '@/shared/lib/supabase';
import type { Auction, Bid, BidErrorCode } from './types';

export class BidError extends Error {
  constructor(public code: BidErrorCode, public minimumKobo?: number) {
    super(code);
  }
}

export async function fetchAuction(id: string): Promise<Auction> {
  const { data, error } = await supabase.from('auctions').select('*').eq('id', id).single();
  if (error) throw new BidError('AUCTION_NOT_FOUND');
  return data as Auction;
}

export async function fetchBids(auctionId: string, limit = 20): Promise<Bid[]> {
  const { data, error } = await supabase
    .from('bids')
    .select('*')
    .eq('auction_id', auctionId)
    .order('amount_kobo', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw new BidError('NETWORK_ERROR');
  return (data ?? []) as Bid[];
}

/** Places a bid through the server. The browser never writes bids directly. */
export async function placeBid(auctionId: string, amountKobo: number): Promise<Bid> {
  const { data, error } = await supabase.functions.invoke('place-bid', {
    body: { auction_id: auctionId, amount_kobo: amountKobo },
  });

  if (error) {
    // supabase-js puts the response body on error.context
    let body: { error?: BidErrorCode; minimum_kobo?: number } = {};
    try {
      body = await (error as any).context.json();
    } catch {
      throw new BidError('NETWORK_ERROR');
    }
    throw new BidError(body.error ?? 'NETWORK_ERROR', body.minimum_kobo);
  }
  return (data as { bid: Bid }).bid;
}
