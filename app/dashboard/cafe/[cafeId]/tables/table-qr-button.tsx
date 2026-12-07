"use client";

import { useRef, useState } from "react";
import QRCode from "qrcode";
import { QrCode, X, Download, Copy } from "lucide-react";

type Props = {
  cafeId: string;
  tableId: string;
  tableNumber: number;
};

export default function TableQRButton({
  cafeId,
  tableId,
  tableNumber,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [qrImage, setQrImage] = useState("");
  const [menuUrl, setMenuUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleOpen() {
    setIsLoading(true);
    setMessage("");
    setQrImage("");

    try {
      const url = new URL(
        `/menu/${cafeId}`,
        window.location.origin,
      );

      url.searchParams.set("table", tableId);

      const image = await QRCode.toDataURL(url.toString(), {
        width: 512,
        margin: 4,
        errorCorrectionLevel: "M",
      });

      setMenuUrl(url.toString());
      setQrImage(image);

      dialogRef.current?.showModal();
    } catch {
      setMessage("Could not generate the QR code.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(menuUrl);
      setMessage("Link copied.");
    } catch {
      setMessage("Could not copy the link.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={isLoading}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-md border border-[#e7dfd4] px-3 py-2.5 text-sm font-medium transition hover:bg-[#faf6ee] disabled:opacity-50"
      >
        <QrCode size={16} />
        {isLoading ? "Generating..." : "View QR code"}
      </button>

      {!qrImage && message && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {message}
        </p>
      )}

      <dialog
        ref={dialogRef}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-2xl border border-[#e7dfd4] bg-white p-6 text-[#2b1709] shadow-xl backdrop:bg-black/40"
      >
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-semibold">
              Table {tableNumber}
            </h2>

            <p className="mt-1 text-sm text-stone-500">
              Scan to view the menu and order.
            </p>
          </div>

          <button
            type="button"
            aria-label="Close QR code"
            onClick={() => dialogRef.current?.close()}
            className="rounded-md p-2 hover:bg-[#faf6ee]"
          >
            <X size={20} />
          </button>
        </div>

        {/* QR code */}
        {qrImage && (
          <div className="my-5 flex justify-center">
            <img
              src={qrImage}
              alt={`Ordering QR code for Table ${tableNumber}`}
              className="h-auto w-full max-w-64"
            />
          </div>
        )}

        <p className="text-center text-sm text-stone-500">
          Scan. Order. Enjoy.
        </p>

        {/* Actions */}
        <div className="mt-6 space-y-2">
          {qrImage && (
            <a
              href={qrImage}
              download={`blendhub-table-${tableNumber}.png`}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#a85520] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#8d4a11]"
            >
              <Download size={17} />
              Download QR code
            </a>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#e7dfd4] px-4 py-3 text-sm font-medium transition hover:bg-[#faf6ee]"
          >
            <Copy size={16} />
            Copy menu link
          </button>
        </div>

        {message && (
          <p
            role="status"
            className="mt-3 text-center text-xs text-stone-500"
          >
            {message}
          </p>
        )}
      </dialog>
    </>
  );
}