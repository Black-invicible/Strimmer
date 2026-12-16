import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/shared/lib/supabase';
import { fetchAuction, fetchBids, placeBid, BidError } from './api';
import type { Auction, Bid } from './types';

/** Loads one auction, keeps it live via Realtime, and exposes a bid action. */
export function useAuction(auctionId: string) {
  const [auction, setAuction] = useState<Auction | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [error, setError] = useState<BidError | null>(null);
  const [placing, setPlacing] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([fetchAuction(auctionId), fetchBids(auctionId)]);
      setAuction(a);
      setBids(b);
    } catch (e) {
      setError(e instanceof BidError ? e : new BidError('NETWORK_ERROR'));
    }
  }, [auctionId]);

  useEffect(() => {
    reload();
    const channel = supabase
      .channel(`auction-${auctionId}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'auctions', filter: `id=eq.${auctionId}` },
        (payload) => setAuction(payload.new as Auction))
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'bids', filter: `auction_id=eq.${auctionId}` },
        () => reload())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [auctionId, reload]);

  const bid = useCallback(async (amountKobo: number) => {
    setPlacing(true);
    setError(null);
    try {
      await placeBid(auctionId, amountKobo);
      await reload();
      return true;
    } catch (e) {
      setError(e instanceof BidError ? e : new BidError('NETWORK_ERROR'));
      return false;
    } finally {
      setPlacing(false);
    }
  }, [auctionId, reload]);

  return { auction, bids, error, placing, bid };
}
