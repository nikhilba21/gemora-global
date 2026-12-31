import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import api from "../lib/api";
import { trackWhatsAppInquiry } from "../utils/analytics";

interface WhatsAppInquiryPopupProps {
  isOpen: boolean;
  onClose: () => void;
  productName: string;
}

interface FormState {
  quantity: string;
  buyerName: string;
  whatsapp: string;
  buyerCountry: string;
  message: string;
}

interface FormErrors {
  quantity?: string;
  buyerName?: string;
}

const EMPTY_FORM: FormState = {
  quantity: "",
  buyerName: "",
  whatsapp: "",
  buyerCountry: "",
  message: "",
};

export default function WhatsAppInquiryPopup({
  isOpen,
  onClose,
  productName,
}: WhatsAppInquiryPopupProps) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const firstInputRef = useRef<HTMLInputElement>(null);

  // Reset form when opened
  useEffect(() => {
    if (isOpen) {
      setForm(EMPTY_FORM);
      setErrors({});
      setTimeout(() => firstInputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const newErrors: FormErrors = {};
    const qty = Number.parseInt(form.quantity, 10);
    if (!form.quantity || Number.isNaN(qty) || qty < 1) {
      newErrors.quantity = "Please enter a valid quantity (minimum 1)";
    }
    if (!form.buyerName.trim()) {
      newErrors.buyerName = "Your name is required";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    trackWhatsAppInquiry(productName || "catalog_popup", "popup_submission");

    const reqText = [
      `Product: ${productName}`,
      `Qty: ${form.quantity} pcs`,
      form.message ? `Message: ${form.message}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    api
      .submitInquiry({
        name: form.buyerName.trim(),
        country: form.buyerCountry.trim() || "International",
        whatsapp: form.whatsapp.trim(),
        requirement: reqText,
        source: "Website Quick Inquiry Popup",
      })
      .catch(() => {});

    const parts = [
      `Hi GEMORA GLOBAL! I am interested in: ${productName}.`,
      `Quantity: ${form.quantity} pcs.`,
      `Name: ${form.buyerName}.`,
      form.whatsapp ? `WhatsApp: ${form.whatsapp}.` : "",
      form.buyerCountry ? `Country: ${form.buyerCountry}.` : "",
      form.message ? `Message: ${form.message}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const url = `https://wa.me/917976341419?text=${encodeURIComponent(parts)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        role="button"
        tabIndex={-1}
        aria-label="Close dialog"
      />

      {/* Panel — bottom sheet on mobile, centered modal on desktop */}
      <dialog
        open
        aria-labelledby="wa-popup-title"
        className="fixed z-50 w-full left-0 right-0 bottom-0 sm:inset-0 sm:flex sm:items-center sm:justify-center sm:p-4 bg-transparent border-0 p-0 m-0 max-w-none"
        data-ocid="wa-inquiry.popup"
      >
        <div className="relative bg-card w-full sm:max-w-[480px] sm:rounded-2xl rounded-t-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
          {/* Header */}
          <div
            className="flex items-center justify-between px-5 py-4 shrink-0"
            style={{ background: "#1A237E" }}
          >
            <div className="flex items-center gap-2.5">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5 fill-white shrink-0"
                aria-hidden="true"
              >
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              <h2
                id="wa-popup-title"
                className="font-semibold text-white text-base"
              >
                Quick Inquiry
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inquiry popup"
              className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/20 transition-colors text-white"
              data-ocid="wa-inquiry.close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <div className="overflow-y-auto flex-1">
            <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
              {/* Product Name — readonly */}
              <div>
                <Label htmlFor="wa-product" className="text-xs font-medium">
                  Product Name
                </Label>
                <Input
                  id="wa-product"
                  value={productName}
                  readOnly
                  className="mt-1 bg-muted text-muted-foreground cursor-not-allowed text-sm"
                  data-ocid="wa-inquiry.product_name"
                />
              </div>

              {/* Quantity */}
              <div>
                <Label htmlFor="wa-qty" className="text-xs font-medium">
                  Quantity <span className="text-destructive">*</span>
                </Label>
                <Input
                  ref={firstInputRef}
                  id="wa-qty"
                  type="number"
                  min={1}
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, quantity: e.target.value }))
                  }
                  placeholder="e.g. 100 pieces"
                  className={`mt-1 text-sm ${errors.quantity ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  data-ocid="wa-inquiry.quantity"
                />
                {errors.quantity && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.quantity}
                  </p>
                )}
              </div>

              {/* Buyer Name */}
              <div>
                <Label htmlFor="wa-name" className="text-xs font-medium">
                  Your Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="wa-name"
                  type="text"
                  value={form.buyerName}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, buyerName: e.target.value }))
                  }
                  placeholder="Full name"
                  className={`mt-1 text-sm ${errors.buyerName ? "border-destructive focus-visible:ring-destructive" : ""}`}
                  data-ocid="wa-inquiry.buyer_name"
                />
                {errors.buyerName && (
                  <p className="mt-1 text-xs text-destructive">
                    {errors.buyerName}
                  </p>
                )}
              </div>

              {/* WhatsApp Number & Buyer Country */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="wa-phone" className="text-xs font-medium">
                    WhatsApp / Phone
                  </Label>
                  <Input
                    id="wa-phone"
                    type="tel"
                    value={form.whatsapp}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, whatsapp: e.target.value }))
                    }
                    placeholder="e.g. +91 98765 43210"
                    className="mt-1 text-sm"
                    data-ocid="wa-inquiry.whatsapp"
                  />
                </div>
                <div>
                  <Label htmlFor="wa-country" className="text-xs font-medium">
                    Country
                  </Label>
                  <Input
                    id="wa-country"
                    type="text"
                    value={form.buyerCountry}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, buyerCountry: e.target.value }))
                    }
                    placeholder="e.g. USA, UK, UAE"
                    className="mt-1 text-sm"
                    data-ocid="wa-inquiry.buyer_country"
                  />
                </div>
              </div>

              {/* Message */}
              <div>
                <Label htmlFor="wa-msg" className="text-xs font-medium">
                  Additional Message{" "}
                  <span className="text-muted-foreground font-normal">
                    (optional)
                  </span>
                </Label>
                <Textarea
                  id="wa-msg"
                  value={form.message}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      message: e.target.value.slice(0, 300),
                    }))
                  }
                  placeholder="Any specific requirements, designs, or questions..."
                  rows={3}
                  className="mt-1 text-sm resize-none"
                  data-ocid="wa-inquiry.message"
                />
                <p className="text-right text-[10px] text-muted-foreground mt-0.5">
                  {form.message.length}/300
                </p>
              </div>

              <Button
                type="submit"
                className="w-full min-h-[48px] font-semibold text-sm gap-2"
                style={{ background: "#42A5F5" }}
                data-ocid="wa-inquiry.submit"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 fill-white shrink-0"
                  aria-hidden="true"
                >
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
                Send via WhatsApp
              </Button>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
