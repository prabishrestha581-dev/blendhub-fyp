import "server-only";

type InitiatePaymentInput = {
  orderId: string;
  amountPaisa: number;
  orderName: string;
  callbackToken: string;
};

type InitiatePaymentResponse = {
  pidx: string;
  payment_url: string;
  expires_at: string;
  expires_in: number;
};

type LookupPaymentResponse = {
  pidx: string;
  total_amount: number;
  status: string;
  transaction_id: string | null;
  fee: number;
  refunded: boolean;
};

function getKhaltiConfig() {
  const secretKey = process.env.KHALTI_SECRET_KEY;
  const baseUrl = process.env.KHALTI_BASE_URL;
  const appUrl = process.env.APP_URL;

  if (!secretKey || !baseUrl || !appUrl) {
    throw new Error("Khalti configuration is missing.");
  }

  return {
    secretKey,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    appUrl: appUrl.replace(/\/+$/, ""),
  };
}

// Initiate a payment
export async function initiateKhaltiPayment(
  input: InitiatePaymentInput,
): Promise<InitiatePaymentResponse> {
  const { secretKey, baseUrl, appUrl } = getKhaltiConfig();

  if (!Number.isSafeInteger(input.amountPaisa) || input.amountPaisa <= 0) {
    throw new Error("Invalid payment amount.");
  }

  const returnUrl = new URL("/api/payment/khalti/callback", appUrl);

  returnUrl.searchParams.set("state", input.callbackToken);

  const response = await fetch(`${baseUrl}/epayment/initiate/`, {
    method: "POST",
    headers: {
      Authorization: `Key ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      return_url: returnUrl.toString(),
      website_url: appUrl,
      amount: input.amountPaisa,
      purchase_order_id: input.orderId,
      purchase_order_name: input.orderName,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Khalti initiation failed (${response.status}).`);
  }

  const data: InitiatePaymentResponse = await response.json();

  if (
    typeof data.pidx !== "string" ||
    !data.pidx ||
    typeof data.payment_url !== "string" ||
    !data.payment_url
  ) {
    throw new Error("Invalid Khalti payment response.");
  }

  const paymentUrl = new URL(data.payment_url);

  if (
    paymentUrl.protocol !== "https:" ||
    paymentUrl.hostname !== "test-pay.khalti.com"
  ) {
    throw new Error("Unexpected sandbox payment URL.");
  }

  return data;
}

// Verify a payment
export async function lookupKhaltiPayment(
  pidx: string,
): Promise<LookupPaymentResponse> {
  const { secretKey, baseUrl } = getKhaltiConfig();

  const response = await fetch(`${baseUrl}/epayment/lookup/`, {
    method: "POST",
    headers: {
      Authorization: `Key ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ pidx }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  const data: LookupPaymentResponse = await response.json();

  const unsuccessfulPayment =
    response.status === 400 &&
    ["Expired", "User canceled"].includes(data.status);

  if (!response.ok && !unsuccessfulPayment) {
    throw new Error(`Khalti verification failed (${response.status}).`);
  }

  if (
    data.pidx !== pidx ||
    !Number.isSafeInteger(data.total_amount) ||
    typeof data.status !== "string"
  ) {
    throw new Error("Invalid Khalti lookup response.");
  }

  return data;
}
