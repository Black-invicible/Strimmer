export type OrderStatus = 'pending' | 'paid' | 'failed';

export interface Order {
  id: string;
  auction_id: string;
  buyer_id: string;
  seller_id: string;
  amount_kobo: number;
  seller_kobo: number;
  fee_kobo: number;
  status: OrderStatus;
  provider_reference: string;
  paid_at: string | null;
}