export type AuctionStatus =
  | 'draft'
  | 'live'
  | 'closed'
  | 'no_sale'
  | 'paid'
  | 'agreement_signed'
  | 'transferred';

export interface Auction {
  id: string;
  content_id: string | null;
  seller_id: string;
  title: string;
  start_price_kobo: number;
  min_increment_kobo: number;
  current_price_kobo: number;
  current_bidder_id: string | null;
  bid_count: number;
  status: AuctionStatus;
  starts_at: string | null;
  ends_at: string | null;
  winning_bid_id: string | null;
  payment_due_at: string | null;
}

export interface Bid {
  id: string;
  auction_id: string;
  bidder_id: string;
  amount_kobo: number;
  created_at: string;
}

export type BidErrorCode =
  | 'UNAUTHENTICATED'
  | 'BID_TOO_LOW'
  | 'AUCTION_NOT_FOUND'
  | 'AUCTION_NOT_LIVE'
  | 'AUCTION_ENDED'
  | 'SELLER_CANNOT_BID'
  | 'INVALID_INPUT'
  | 'NETWORK_ERROR';
