export type TripayMode = "sandbox" | "production";

export interface TripayFeeDetail {
  flat: number;
  percent: number;
}

export interface TripayChannel {
  code: string;
  name: string;
  group: string;
  type: string;
  iconUrl: string | null;
  feeMerchant: TripayFeeDetail;
  feeCustomer: TripayFeeDetail;
  totalFee: TripayFeeDetail;
  minimumAmount: number;
  maximumAmount: number;
  active: boolean;
}

export interface TripayChannelListResult {
  configured: boolean;
  mode: TripayMode;
  channels: TripayChannel[];
  error?: string;
}

export interface TripayInstructionGroup {
  title: string;
  steps: string[];
}

export interface TripayClosedPaymentRequest {
  channelCode: string;
  merchantRef: string;
  amountIdr: number;
  planSku: string;
  planName: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
}

export interface TripayTransactionData {
  reference: string;
  merchantRef: string;
  paymentMethodCode: string;
  paymentName: string;
  amount: number;
  feeMerchant: number;
  feeCustomer: number;
  totalFee: number;
  amountReceived: number;
  payCode: string | null;
  payUrl: string | null;
  checkoutUrl: string | null;
  qrString: string | null;
  qrUrl: string | null;
  status: string;
  expiredAt: Date;
  paidAt: Date | null;
  instructions: TripayInstructionGroup[];
  rawData: Record<string, unknown>;
}

export interface TripayCallbackVerificationResult {
  valid: boolean;
  signatureValid: boolean;
  httpStatus: number;
  eventKey: string;
  event: string;
  merchantRef: string | null;
  reference: string | null;
  channelCode: string | null;
  channelName: string | null;
  status: "PAID" | "PENDING" | "EXPIRED" | "FAILED" | "REFUND";
  totalAmount?: number;
  amount?: number;
  feeMerchant?: number;
  feeCustomer?: number;
  totalFee?: number;
  amountReceived?: number;
  paidAtUnix?: number | null;
  reason?: string;
}
