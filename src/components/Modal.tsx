import { useEffect } from "react";
import { X } from "lucide-react";

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Override the default max-width. Defaults to "max-w-md". */
  maxWidth?: string;
}

export default function Modal({ title, onClose, children, maxWidth = "max-w-md" }: Props) {
  useEffect(() => {
    const handle = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={onClose}
    >
      {/*
        Outer shell: fixed width + max-height so the dialog never overflows the
        viewport. `flex flex-col` lets the header stay pinned while the body
        scrolls independently.
      */}
      <div
        className={[
          "relative flex w-full flex-col rounded-2xl bg-white shadow-xl",
          maxWidth,
          "max-h-[90vh]",
        ].join(" ")}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Sticky header ── */}
        <div className="flex flex-none items-center justify-between border-b border-gray-100 px-6 py-4">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>
      </div>
    </div>
  );
}
