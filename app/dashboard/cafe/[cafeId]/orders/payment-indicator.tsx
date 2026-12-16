import { Smartphone, Wallet } from "lucide-react";

type Props = {
  method: string | null;
  status: string | null;
};

export default function PaymentIndicator({
  method,
  status,
}: Props) {
  const isKhalti = method === "khalti";

  const labels: Record<string, string> = {
    paid: "Paid",
    pending: "Unpaid",
    failed: "Failed",
    cancelled: "Cancelled",
    expired: "Expired",
    refunded: "Refunded",
  };

  const label = labels[status ?? ""] ?? "Not recorded";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        {isKhalti ? (
          <Smartphone size={16} className="text-[#5c2d91]" />
        ) : (
          <Wallet size={16} className="text-[#a85520]" />
        )}

        <span className="whitespace-nowrap text-sm font-medium">
          {isKhalti
            ? "Khalti"
            : method === "cash"
              ? "Cash payment"
              : "Not recorded"}
        </span>
      </div>

      <span
        className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${
          status === "paid"
            ? "bg-green-50 text-green-700"
            : status === "pending"
              ? "bg-amber-50 text-amber-700"
              : ["failed", "cancelled", "expired"].includes(status ?? "")
                ? "bg-red-50 text-red-700"
                : "bg-stone-100 text-stone-600"
        }`}
      >
        {label}
      </span>
    </div>
  );
}