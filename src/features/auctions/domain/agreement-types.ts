export interface Agreement {
  id: string;
  auction_id: string;
  order_id: string;
  buyer_id: string;
  seller_id: string;
  artwork_sha256: string;
  amount_kobo: number;
  terms_version: string;
  status: 'awaiting_signatures' | 'signed';
  signed_at: string | null;
}

export interface Signature {
  party: 'buyer' | 'seller';
  signer_id: string;
  signature_name: string;
  signed_at: string;
}