import { NextRequest, NextResponse } from "next/server";
import { verifyKhaltiPayment } from "@/lib/payment-verification";

function paymentResponse(message: string, status: number) {
  return new NextResponse(message, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const pidx = request.nextUrl.searchParams.get("pidx");
  const state = request.nextUrl.searchParams.get("state");

  // Validate callback parameters.
  if (
    !pidx ||
    pidx.length > 200 ||
    !state ||
    !uuidPattern.test(state)
  ) {
    return paymentResponse("Invalid payment reference.", 400);
  }

  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    return paymentResponse("Application URL is missing.", 500);
  }

  // Use the shared payment verification service.
  const result = await verifyKhaltiPayment(pidx, state);

  if (!result.success) {
    return paymentResponse(result.error, result.status);
  }

  // Redirect to the private order tracking page.
  const trackingUrl = new URL(
    `/orders/${result.orderId}`,
    appUrl,
  );

  trackingUrl.searchParams.set(
    "token",
    result.trackingToken,
  );

  const response = NextResponse.redirect(trackingUrl, 303);

  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");

  return response;
}