import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/api";
import AdminLayout from "../../components/AdminLayout";
import type { Inquiry } from "../../types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import {
  MessageCircle,
  Phone,
  Search,
  Plus,
  Upload,
  Download,
  Trash2,
  Edit3,
  CheckCircle2,
  Clock,
  Filter,
  Globe,
  User,
  FileText,
  Copy,
  Send,
  Sparkles,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Layers,
  PhoneCall,
  Flame,
  Zap,
  RefreshCw,
  Calendar,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

export type PipelineStage =
  | "New"
  | "Contacted"
  | "Requirement Received"
  | "Catalogue Shared"
  | "Sample Sent"
  | "Quotation Sent"
  | "Order Won"
  | "Order Lost";

export interface WhatsAppLead {
  id: string | number;
  name: string;
  whatsapp: string;
  email?: string;
  country: string;
  city?: string;
  source: string;
  pipelineStage: PipelineStage;
  requirement?: string;
  notes?: string;
  createdAt: string;
  lastContactedAt?: string | null;
  tags?: string[];
  isCustom?: boolean;
}

const PIPELINE_STAGES: PipelineStage[] = [
  "New",
  "Contacted",
  "Requirement Received",
  "Catalogue Shared",
  "Sample Sent",
  "Quotation Sent",
  "Order Won",
  "Order Lost",
];

const STAGE_CONFIG: Record<
  PipelineStage,
  { bg: string; text: string; border: string; icon: string }
> = {
  New: {
    bg: "bg-blue-500/10",
    text: "text-blue-600",
    border: "border-blue-500/20",
    icon: "🔵",
  },
  Contacted: {
    bg: "bg-amber-500/10",
    text: "text-amber-600",
    border: "border-amber-500/20",
    icon: "🟡",
  },
  "Requirement Received": {
    bg: "bg-purple-500/10",
    text: "text-purple-600",
    border: "border-purple-500/20",
    icon: "🟣",
  },
  "Catalogue Shared": {
    bg: "bg-indigo-500/10",
    text: "text-indigo-600",
    border: "border-indigo-500/20",
    icon: "📑",
  },
  "Sample Sent": {
    bg: "bg-cyan-500/10",
    text: "text-cyan-600",
    border: "border-cyan-500/20",
    icon: "📦",
  },
  "Quotation Sent": {
    bg: "bg-orange-500/10",
    text: "text-orange-600",
    border: "border-orange-500/20",
    icon: "💰",
  },
  "Order Won": {
    bg: "bg-emerald-500/10",
    text: "text-emerald-600",
    border: "border-emerald-500/20",
    icon: "🎉",
  },
  "Order Lost": {
    bg: "bg-rose-500/10",
    text: "text-rose-600",
    border: "border-rose-500/20",
    icon: "⚪",
  },
};

const DEFAULT_TEMPLATES = [
  {
    id: "intro",
    title: "1. Welcome & Introduction",
    text: "Hi {name}, thank you for connecting with Gemora Global (Jaipur)! We are direct manufacturers of premium Kundan, AD & Bridal Imitation Jewellery (MOQ 50 units). How can we assist your boutique/business today?",
  },
  {
    id: "catalogue",
    title: "2. Latest 2026 Catalogue",
    text: "Hello {name}! Here is our latest 2026 Wholesale Jewellery Catalogue from Gemora Global Jaipur: https://www.gemoraglobal.co/catalogues . Please check the designs and let us know which pieces you would like factory pricing for.",
  },
  {
    id: "quote",
    title: "3. Direct Factory Quote & MOQ",
    text: "Dear {name}, regarding your wholesale jewellery requirement: we offer 100% factory-direct pricing with anti-tarnish micro-coating, 50 units MOQ, and insured worldwide express shipping. Would you like a formal price estimate?",
  },
  {
    id: "followup",
    title: "4. Follow-Up on Jewellery Inquiry",
    text: "Hi {name}, following up from Gemora Global regarding your jewellery requirement. Do you have any questions or require custom photos/videos of our ready stock pieces?",
  },
];

// Helper: Sanitize & normalize phone number for WhatsApp
export function sanitizeWhatsAppNumber(
  raw: string,
  defaultCountryCode = "91"
): string {
  if (!raw) return "";
  let cleaned = raw.replace(/[^\d+]/g, "").trim();
  if (cleaned.startsWith("+")) {
    cleaned = cleaned.substring(1);
  }
  if (cleaned.startsWith("00")) {
    cleaned = cleaned.substring(2);
  }
  // 10 digits Indian mobile number (starts with 6,7,8,9)
  if (cleaned.length === 10 && /^[6-9]/.test(cleaned)) {
    cleaned = `${defaultCountryCode}${cleaned}`;
  }
  // 11 digits with leading 0 (e.g. 09876543210 in India)
  if (cleaned.length === 11 && cleaned.startsWith("0")) {
    cleaned = `${defaultCountryCode}${cleaned.substring(1)}`;
  }
  return cleaned;
}

// Helper: Format phone number for readability
export function formatPhoneNumber(num: string): string {
  const clean = sanitizeWhatsAppNumber(num);
  if (!clean) return num || "N/A";
  if (clean.startsWith("91") && clean.length === 12) {
    return `+91 ${clean.slice(2, 7)} ${clean.slice(7)}`;
  }
  if (clean.startsWith("1") && clean.length === 11) {
    return `+1 (${clean.slice(1, 4)}) ${clean.slice(4, 7)}-${clean.slice(7)}`;
  }
  if (clean.startsWith("971")) {
    return `+971 ${clean.slice(3)}`;
  }
  return `+${clean}`;
}

// Helper: Parse numeric epoch ms or ISO timestamp safely into ISO string
function parseCreatedAt(val: unknown): string {
  if (val === null || val === undefined || val === "") {
    return new Date().toISOString();
  }
  const num = Number(val);
  if (!Number.isNaN(num) && num > 0) {
    return new Date(num).toISOString();
  }
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

// Helper: Convert date/ISO string to local YYYY-MM-DD key
function toLocalDateKey(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Helper: Format YYYY-MM into readable month label (e.g., Dec 2026)
function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  const d = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(d.getTime())) return ym;
  return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

// Helper: Normalized deduplication key (last 10 digits if >= 10, else all digits)
export function getPhoneDedupeKey(phone: string): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

// Helper: Auto-detect Country from phone number prefix
export function detectCountryFromPhone(phone: string): string {
  if (!phone) return "India";
  const cleaned = phone.replace(/[^\d+]/g, "").trim();
  let code = cleaned;
  if (code.startsWith("00")) {
    code = "+" + code.substring(2);
  } else if (!code.startsWith("+")) {
    code = "+" + code;
  }

  // Common international prefixes
  if (code.startsWith("+91")) return "India";
  if (code.startsWith("+971")) return "UAE";
  if (code.startsWith("+966")) return "Saudi Arabia";
  if (code.startsWith("+974")) return "Qatar";
  if (code.startsWith("+965")) return "Kuwait";
  if (code.startsWith("+968")) return "Oman";
  if (code.startsWith("+973")) return "Bahrain";
  if (code.startsWith("+44")) return "United Kingdom";
  if (code.startsWith("+33")) return "France";
  if (code.startsWith("+31")) return "Netherlands";
  if (code.startsWith("+49")) return "Germany";
  if (code.startsWith("+39")) return "Italy";
  if (code.startsWith("+34")) return "Spain";
  if (code.startsWith("+32")) return "Belgium";
  if (code.startsWith("+41")) return "Switzerland";
  if (code.startsWith("+43")) return "Austria";
  if (code.startsWith("+46")) return "Sweden";
  if (code.startsWith("+47")) return "Norway";
  if (code.startsWith("+45")) return "Denmark";
  if (code.startsWith("+353")) return "Ireland";
  if (code.startsWith("+351")) return "Portugal";
  if (code.startsWith("+30")) return "Greece";
  if (code.startsWith("+48")) return "Poland";
  if (code.startsWith("+61")) return "Australia";
  if (code.startsWith("+64")) return "New Zealand";
  if (code.startsWith("+65")) return "Singapore";
  if (code.startsWith("+60")) return "Malaysia";
  if (code.startsWith("+62")) return "Indonesia";
  if (code.startsWith("+66")) return "Thailand";
  if (code.startsWith("+84")) return "Vietnam";
  if (code.startsWith("+81")) return "Japan";
  if (code.startsWith("+82")) return "South Korea";
  if (code.startsWith("+86")) return "China";
  if (code.startsWith("+852")) return "Hong Kong";
  if (code.startsWith("+27")) return "South Africa";
  if (code.startsWith("+234")) return "Nigeria";
  if (code.startsWith("+254")) return "Kenya";
  if (code.startsWith("+20")) return "Egypt";
  if (code.startsWith("+55")) return "Brazil";
  if (code.startsWith("+52")) return "Mexico";
  if (code.startsWith("+7")) return "Russia / Kazakhstan";
  if (code.startsWith("+90")) return "Turkey";
  if (code.startsWith("+94")) return "Sri Lanka";
  if (code.startsWith("+880")) return "Bangladesh";
  if (code.startsWith("+977")) return "Nepal";
  if (code.startsWith("+92")) return "Pakistan";
  if (code.startsWith("+1")) return "USA / Canada";

  const rawDigits = cleaned.replace(/\D/g, "");
  if (rawDigits.length === 10 && /^[6-9]/.test(rawDigits)) {
    return "India";
  }

  return "International";
}

// Helper: Decode Quoted-Printable vCard strings (e.g. =E0=A4=... or =20)
function decodeQuotedPrintable(raw: string): string {
  try {
    const cleaned = raw.replace(/=\r?\n/g, "");
    const percentEncoded = cleaned.replace(/=([0-9A-Fa-f]{2})/g, "%$1");
    return decodeURIComponent(percentEncoded);
  } catch {
    return raw.replace(/=([0-9A-Fa-f]{2})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    );
  }
}

// Helper: Clean, unescape, and decode vCard values
function cleanVCardValue(val: string, isQuotedPrintable: boolean = false): string {
  if (!val) return "";
  let res = val.trim();
  if (isQuotedPrintable || (res.includes("=") && /=[0-9A-Fa-f]{2}/.test(res))) {
    res = decodeQuotedPrintable(res);
  }
  return res
    .replace(/\\([,;\\nN])/g, (_, ch) => (ch.toLowerCase() === "n" ? " " : ch))
    .trim();
}

// Helper: Get Flag emoji for country
export function getCountryFlag(country?: string): string {
  if (!country) return "🇮🇳";
  const c = country.toLowerCase().trim();
  if (c.includes("india")) return "🇮🇳";
  if (c.includes("uae") || c.includes("dubai") || c.includes("emirates")) return "🇦🇪";
  if (c.includes("saudi")) return "🇸🇦";
  if (c.includes("qatar")) return "🇶🇦";
  if (c.includes("kuwait")) return "🇰🇼";
  if (c.includes("oman")) return "🇴🇲";
  if (c.includes("bahrain")) return "🇧🇭";
  if (c.includes("france")) return "🇫🇷";
  if (c.includes("netherlands") || c.includes("holland")) return "🇳🇱";
  if (c.includes("germany")) return "🇩🇪";
  if (c.includes("italy")) return "🇮🇹";
  if (c.includes("spain")) return "🇪🇸";
  if (c.includes("uk") || c.includes("united kingdom") || c.includes("britain") || c.includes("england")) return "🇬🇧";
  if (c.includes("usa") || c.includes("united states") || c.includes("america")) return "🇺🇸";
  if (c.includes("canada")) return "🇨🇦";
  if (c.includes("australia")) return "🇦🇺";
  if (c.includes("new zealand")) return "🇳🇿";
  if (c.includes("singapore")) return "🇸🇬";
  if (c.includes("malaysia")) return "🇲🇾";
  if (c.includes("indonesia")) return "🇮🇩";
  if (c.includes("thailand")) return "🇹🇭";
  if (c.includes("vietnam")) return "🇻🇳";
  if (c.includes("japan")) return "🇯🇵";
  if (c.includes("korea")) return "🇰🇷";
  if (c.includes("china")) return "🇨🇳";
  if (c.includes("hong kong")) return "🇭🇰";
  if (c.includes("south africa")) return "🇿🇦";
  if (c.includes("nigeria")) return "🇳🇬";
  if (c.includes("kenya")) return "🇰🇪";
  if (c.includes("egypt")) return "🇪🇬";
  if (c.includes("sri lanka")) return "🇱🇰";
  if (c.includes("bangladesh")) return "🇧🇩";
  if (c.includes("nepal")) return "🇳🇵";
  if (c.includes("pakistan")) return "🇵🇰";
  if (c.includes("turkey")) return "🇹🇷";
  if (c.includes("russia")) return "🇷🇺";
  if (c.includes("belgium")) return "🇧🇪";
  if (c.includes("switzerland")) return "🇨🇭";
  if (c.includes("austria")) return "🇦🇹";
  if (c.includes("sweden")) return "🇸🇪";
  if (c.includes("norway")) return "🇳🇴";
  if (c.includes("denmark")) return "🇩🇰";
  if (c.includes("ireland")) return "🇮🇪";
  if (c.includes("portugal")) return "🇵🇹";
  if (c.includes("poland")) return "🇵🇱";
  if (c.includes("greece")) return "🇬🇷";
  if (c.includes("brazil")) return "🇧🇷";
  if (c.includes("mexico")) return "🇲🇽";
  return "🌐";
}

/* WhatsApp Web Deep Auto-Scroll Sync Script & Bookmarklet */
const WHATSAPP_SYNC_CONSOLE_SCRIPT = `(async function(){
  try {
    let b = document.getElementById('gm-sync-box');
    if (!b) {
      b = document.createElement('div');
      b.id = 'gm-sync-box';
      b.style.cssText = 'position:fixed;top:20px;right:20px;z-index:9999999;background:#1A237E;color:#fff;padding:16px 20px;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,0.5);font-family:sans-serif;font-size:13px;max-width:390px;border:2px solid #D4AF37;line-height:1.5;';
      document.body.appendChild(b);
    }
    b.innerHTML = '<b style="color:#D4AF37;">⚡ Gemora Deep Chat Scanner</b><br/>Starting auto-scroll scanner...';

    const leads = [];
    const seen = new Set();
    const phoneRegex = /\\+?[0-9][0-9\\s\\-().]{6,24}[0-9]/g;
    let isStopped = false;

    function scanVisible() {
      const items = document.querySelectorAll(
        '#pane-side div[role="listitem"], #pane-side div[role="row"], #pane-side div[data-testid="cell-frame-container"], #pane-side div[tabindex="-1"], div[role="listitem"]'
      );
      items.forEach(el => {
        const cleanText = (el.innerText || '').replace(/[\\u200e\\u200f\\u202a-\\u202e\\u00a0]/g, ' ').trim();
        if (!cleanText) return;
        const matches = cleanText.match(phoneRegex);
        if (!matches) return;

        for (let i = 0; i < matches.length; i++) {
          const raw = matches[i].trim();
          if (/^\\d{4}[-.]\\d{2}[-.]\\d{2}$/.test(raw) || /^\\d{2}[-.]\\d{2}[-.]\\d{4}$/.test(raw)) continue;
          const d = raw.replace(/\\D/g, '');
          const hasPlus = raw.startsWith('+');
          if ((hasPlus ? d.length < 8 : d.length < 10) || d.length > 15) continue;

          const last10 = d.length >= 10 ? d.slice(-10) : d;
          if (!seen.has(last10)) {
            seen.add(last10);
            const lines = cleanText.split('\\n').map(l => l.trim()).filter(Boolean);
            const isG = /gemora\\s*global/i.test(cleanText);
            const first = lines[0] || '';
            const isNum = /^\\+?[0-9]/.test(first);
            leads.push({
              whatsapp: raw,
              name: isNum ? '' : first,
              requirement: lines.slice(1).join(' ') || (isG ? 'Inquiry mentioning Gemora Global' : 'Incoming WhatsApp Chat'),
              source: isG ? 'WhatsApp (Gemora Global Text)' : 'WhatsApp Unsaved Lead'
            });
          }
          break;
        }
      });
    }

    function findScrollPane() {
      const candidates = [];
      const ps = document.getElementById('pane-side');
      if (ps) {
        candidates.push(ps);
        ps.querySelectorAll('div').forEach(div => {
          if (div.scrollHeight > div.clientHeight + 20) candidates.push(div);
        });
        if (ps.parentElement) candidates.push(ps.parentElement);
      }
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        if (!el || el.scrollHeight <= el.clientHeight + 20) continue;
        const prev = el.scrollTop;
        el.scrollTop = prev === 0 ? 40 : prev - 40;
        const moved = el.scrollTop !== prev;
        el.scrollTop = prev;
        if (moved) return el;
      }
      return ps || document.body;
    }

    const pane = findScrollPane();
    pane.scrollTop = 0;
    await new Promise(r => setTimeout(r, 450));
    scanVisible();

    b.innerHTML = '<b style="color:#D4AF37;">⚡ Gemora Deep Chat Scanner</b><br/>Found <b style="color:#34D399;font-size:16px;" id="gm-lead-count">' + leads.length + '</b> unsaved leads.<br/><span style="color:#93c5fd;font-size:11px;" id="gm-status">Auto-scrolling slowly so no chat is skipped...</span><br/><button id="gm-stop-btn" style="margin-top:10px;padding:6px 14px;background:#D4AF37;color:#1A237E;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">⏹️ Finish &amp; Sync (' + leads.length + ' Leads)</button>';

    const stopBtn = document.getElementById('gm-stop-btn');
    if (stopBtn) {
      stopBtn.onclick = () => { isStopped = true; };
    }

    let lastScroll = -1;
    let lastHeight = -1;
    let stuckCount = 0;
    let round = 0;

    while (!isStopped && round < 10000) {
      round++;
      const step = Math.max(260, Math.floor((pane.clientHeight || 600) * 0.45));
      pane.scrollTop += step;
      await new Promise(r => setTimeout(r, 420));
      scanVisible();

      const countEl = document.getElementById('gm-lead-count');
      if (countEl) countEl.innerText = leads.length;
      const statusEl = document.getElementById('gm-status');
      if (statusEl) statusEl.innerText = 'Scanning full list (step ' + round + ')... Click below anytime to finish.';
      const btn = document.getElementById('gm-stop-btn');
      if (btn) btn.innerText = '⏹️ Finish & Sync (' + leads.length + ' Leads)';

      if (pane.scrollTop === lastScroll && pane.scrollHeight === lastHeight) {
        stuckCount++;
        if (stuckCount % 2 === 0 && stuckCount < 12) {
          pane.scrollTop = Math.max(0, pane.scrollTop - 160);
          await new Promise(r => setTimeout(r, 300));
          pane.scrollTop = pane.scrollHeight;
          await new Promise(r => setTimeout(r, 700));
          scanVisible();
        }
        if (stuckCount >= 12) break;
      } else {
        stuckCount = 0;
      }
      lastScroll = pane.scrollTop;
      lastHeight = pane.scrollHeight;
    }

    if (leads.length === 0) {
      b.innerHTML = '<b style="color:#f87171;">⚠️ No chats found</b><br/>Please open WhatsApp Web chat list on the left side, then run again.';
      setTimeout(() => { if (b) b.remove(); }, 6000);
      return;
    }

    const jsonPayload = JSON.stringify(leads);
    try { navigator.clipboard.writeText(jsonPayload); } catch(e) {}
    const useHash = leads.length <= 250;
    const targetUrl = useHash
      ? 'https://www.gemoraglobal.co/admin/whatsapp-leads#sync=' + encodeURIComponent(jsonPayload)
      : 'https://www.gemoraglobal.co/admin/whatsapp-leads?autosync=1';

    let opened = null;
    try { opened = window.open(targetUrl, '_blank'); } catch(e) {}

    let acked = false;
    function sendToPopup(win) {
      if (!win || win.closed) return;
      try { win.postMessage({ type: 'GEMORA_WA_SYNC', leads: leads }, '*'); } catch(e) {}
    }

    window.addEventListener('message', function onAck(ev) {
      if (ev && ev.data && ev.data.type === 'GEMORA_WA_SYNC_ACK') {
        acked = true;
        window.removeEventListener('message', onAck);
        if (b) {
          b.style.background = '#065F46';
          b.innerHTML = '<b style="color:#34D399;font-size:15px;">✅ Transferred ' + leads.length + ' Leads!</b><br/>Gemora CRM is saving all leads to the database...';
          setTimeout(function() { if (b) b.remove(); }, 6000);
        }
      }
    });

    if (opened && !useHash) {
      var tries = 0;
      var sender = setInterval(function() {
        tries++;
        if (acked || !opened || opened.closed || tries > 45) {
          clearInterval(sender);
          return;
        }
        sendToPopup(opened);
      }, 600);
    }

    const statusLine = opened
      ? 'Opening Gemora CRM to save all ' + leads.length + ' leads...'
      : 'Browser blocked auto-popup — click the gold button below or Copy JSON & Paste in CRM!';

    b.innerHTML = '<b style="color:#34D399;font-size:15px;">✅ Scan Complete!</b><br/>Captured <b style="color:#fff;font-size:15px;">' + leads.length + '</b> Leads.<br/><span style="color:#fde68a;font-size:12px;">' + statusLine + '</span><br/><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;"><button id="gm-open-crm" style="display:inline-block;padding:7px 14px;background:#D4AF37;color:#1A237E;font-weight:bold;border:none;border-radius:6px;cursor:pointer;">👉 Save ' + leads.length + ' Leads in CRM</button><button id="gm-copy-json" style="padding:7px 12px;background:rgba(255,255,255,0.15);color:#fff;border:1px solid rgba(255,255,255,0.3);border-radius:6px;font-weight:bold;cursor:pointer;">📋 Copy JSON</button></div>';

    const openBtn = document.getElementById('gm-open-crm');
    if (openBtn) {
      openBtn.onclick = () => {
        try { navigator.clipboard.writeText(jsonPayload); } catch(e) {}
        const w = window.open(targetUrl, '_blank');
        if (w && !useHash) {
          var t2 = 0;
          var s2 = setInterval(function() {
            t2++;
            if (acked || !w || w.closed || t2 > 45) { clearInterval(s2); return; }
            sendToPopup(w);
          }, 600);
        }
      };
    }

    const copyBtn = document.getElementById('gm-copy-json');
    if (copyBtn) {
      copyBtn.onclick = () => {
        try {
          navigator.clipboard.writeText(jsonPayload);
          copyBtn.innerText = '✅ Copied!';
        } catch(err) {
          alert('Copy failed: ' + err.message);
        }
      };
    }

    if (opened && useHash) {
      setTimeout(() => { if (b) b.remove(); }, 8000);
    }
  } catch(err) {
    alert('Gemora Scanner Error: ' + err.message);
  }
})();`;

const WHATSAPP_SYNC_BOOKMARKLET_HREF =
  "javascript:" + WHATSAPP_SYNC_CONSOLE_SCRIPT.replace(/\s+/g, " ").trim();

export default function AdminWhatsAppLeads() {
  const qc = useQueryClient();

  // Search & filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStage, setSelectedStage] = useState<string>("ALL");
  const [selectedSource, setSelectedSource] = useState<string>("ALL");
  const [selectedCountry, setSelectedCountry] = useState<string>("ALL");
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name_asc">("newest");

  // Pagination states (20 leads per page by default)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(20);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [activeLeadForNotes, setActiveLeadForNotes] =
    useState<WhatsAppLead | null>(null);
  const [tempNotes, setTempNotes] = useState("");

  // Edit Lead Modal States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<WhatsAppLead | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    whatsapp: "",
    country: "India",
    requirement: "",
    pipelineStage: "New" as PipelineStage,
    source: "WhatsApp Direct",
  });

  // WhatsApp Auto-Sync Modal States
  const [isAutoSyncModalOpen, setIsAutoSyncModalOpen] = useState(false);
  const [autoSyncTab, setAutoSyncTab] = useState<"bookmarklet" | "paste" | "webhook">("bookmarklet");
  const [autoSyncPasteText, setAutoSyncPasteText] = useState("");
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);

  // Templates
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState("intro");

  // New lead form state
  const [newLeadForm, setNewLeadForm] = useState({
    name: "",
    whatsapp: "",
    country: "India",
    requirement: "",
    source: "WhatsApp Direct",
    pipelineStage: "New" as PipelineStage,
    notes: "",
  });

  // Google Contacts Import state
  const [importTab, setImportTab] = useState<"file" | "paste">("file");
  const [importRawText, setImportRawText] = useState("");
  const [parsedImportList, setParsedImportList] = useState<
    Array<{
      name: string;
      whatsapp: string;
      country: string;
      email?: string;
      notes?: string;
    }>
  >([]);
  const [importDefaultStage, setImportDefaultStage] =
    useState<PipelineStage>("New");
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Local storage cache for offline resilience & custom leads
  const [customLeads, setCustomLeads] = useState<WhatsAppLead[]>(() => {
    try {
      const stored = localStorage.getItem("gemora_whatsapp_leads_crm");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Save custom leads to local storage
  const persistCustomLeads = (updated: WhatsAppLead[]) => {
    setCustomLeads(updated);
    try {
      localStorage.setItem("gemora_whatsapp_leads_crm", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to persist leads to localStorage", e);
    }
  };

  // Fetch inquiries from backend
  const {
    data: rawInquiries,
    isLoading: isInquiriesLoading,
    isError: isInquiriesError,
    error: inquiriesError,
    refetch: refetchInquiries,
  } = useQuery<Inquiry[]>({
    queryKey: ["inquiries"],
    queryFn: () => api.getInquiries(),
    staleTime: 30000,
    retry: 2,
  });

  const rawInquiriesList = useMemo(
    () =>
      Array.isArray(rawInquiries)
        ? rawInquiries
        : ((rawInquiries as any)?.items || []),
    [rawInquiries]
  );

  // Convert backend inquiries to WhatsAppLead format
  const backendLeads: WhatsAppLead[] = useMemo(() => {
    return rawInquiriesList
      .filter((inq: any) => inq.whatsapp && String(inq.whatsapp).trim())
      .map((inq: any) => {
        let stage: PipelineStage = "New";
        const rawStage = (inq.pipelineStage || inq.status || "").toLowerCase();
        if (rawStage.includes("contacted") || rawStage === "read") stage = "Contacted";
        else if (rawStage.includes("require") || rawStage.includes("discuss"))
          stage = "Requirement Received";
        else if (rawStage.includes("catalogue") || rawStage.includes("catalog"))
          stage = "Catalogue Shared";
        else if (rawStage.includes("sample")) stage = "Sample Sent";
        else if (rawStage.includes("quote") || rawStage.includes("quotation"))
          stage = "Quotation Sent";
        else if (rawStage.includes("won") || rawStage.includes("replied"))
          stage = "Order Won";
        else if (rawStage.includes("lost")) stage = "Order Lost";

        return {
          id: inq.id,
          name: inq.name || "WhatsApp Inquirer",
          whatsapp: String(inq.whatsapp),
          country: inq.country || "Global",
          source: inq.source || "Website WhatsApp",
          pipelineStage: stage,
          requirement: inq.requirement || "",
          notes: inq.notes || "",
          createdAt: parseCreatedAt(inq.createdAt),
          lastContactedAt: inq.lastContactedAt || null,
          isCustom: false,
        };
      });
  }, [rawInquiriesList]);

  // Combine backend leads + custom/imported leads (strictly deduplicating by phone digits)
  const allLeads: WhatsAppLead[] = useMemo(() => {
    const map = new Map<string, WhatsAppLead>();

    // Deduplication key: last 10 digits if available, else all digits
    const getDedupeKey = (phone: string): string => {
      const d = (phone || '').replace(/\D/g, '');
      return d.length >= 10 ? d.slice(-10) : d;
    };

    // 1. Add backend inquiries
    backendLeads.forEach((l) => {
      const key = getDedupeKey(l.whatsapp) || `db_${l.id}`;
      if (!map.has(key)) {
        map.set(key, l);
      }
    });

    // 2. Add / merge custom leads (custom leads take priority on CRM stage & notes)
    customLeads.forEach((cl) => {
      const key = getDedupeKey(cl.whatsapp) || (cl.id ? `local_${cl.id}` : "");
      if (key) {
        // Auto-fix country if defaulted or missing and phone number has an international dial code
        let country = cl.country;
        if (!country || country === "India" || country === "Global") {
          const detected = detectCountryFromPhone(cl.whatsapp);
          if (detected && detected !== "International") {
            country = detected;
          }
        }
        const resolvedLead = { ...cl, country: country || "India" };
        const existing = map.get(key);
        if (existing) {
          map.set(key, {
            ...existing,
            ...resolvedLead,
            createdAt: existing.createdAt || resolvedLead.createdAt,
            notes: resolvedLead.notes || existing.notes,
            lastContactedAt: resolvedLead.lastContactedAt || existing.lastContactedAt,
            pipelineStage: resolvedLead.pipelineStage || existing.pipelineStage,
          });
        } else {
          map.set(key, resolvedLead);
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      const tA = new Date(a.createdAt).getTime() || 0;
      const tB = new Date(b.createdAt).getTime() || 0;
      if (tB !== tA) return tB - tA;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }, [backendLeads, customLeads]);

  // Leads sitting only in browser localStorage and not yet persisted to PostgreSQL
  const unsyncedLocalLeads = useMemo(() => {
    if (isInquiriesLoading || isInquiriesError) return [];
    const backendKeys = new Set(
      backendLeads.map((l) => {
        const d = (l.whatsapp || "").replace(/\D/g, "");
        return d.length >= 10 ? d.slice(-10) : d;
      })
    );
    return customLeads.filter((cl) => {
      const d = (cl.whatsapp || "").replace(/\D/g, "");
      const key = d.length >= 10 ? d.slice(-10) : d;
      return key.length >= 8 && !backendKeys.has(key);
    });
  }, [customLeads, backendLeads, isInquiriesLoading, isInquiriesError]);

  const [isSyncingLocalToDb, setIsSyncingLocalToDb] = useState(false);

  const hasProcessedHashSyncRef = useRef(false);
  const hasProcessedPostMsgRef = useRef(false);

  const syncLeadsInBatches = async (
    leads: Array<Record<string, any>>,
    toastId?: string | number
  ): Promise<{ addedCount: number; existingCount: number; usedFallback: boolean }> => {
    const CHUNK_SIZE = 100;
    let addedCount = 0;
    let existingCount = 0;
    let failedLeads: Array<Record<string, any>> = [];

    for (let i = 0; i < leads.length; i += CHUNK_SIZE) {
      const chunk = leads.slice(i, i + CHUNK_SIZE);
      if (toastId && leads.length > CHUNK_SIZE) {
        toast.loading(
          `⚡ Syncing leads ${Math.min(i + chunk.length, leads.length)}/${leads.length} to CRM...`,
          { id: toastId }
        );
      }
      try {
        const res = await api.syncWhatsAppLeads(chunk);
        addedCount += res?.addedCount ?? chunk.length;
        existingCount += res?.existingCount ?? 0;
      } catch (err) {
        console.warn("Backend sync chunk failed, queueing local fallback", err);
        failedLeads = failedLeads.concat(chunk);
      }
    }

    if (failedLeads.length > 0) {
      const existingPhones = new Set(allLeads.map((l) => sanitizeWhatsAppNumber(l.whatsapp)));
      const newCustom: WhatsAppLead[] = [];
      failedLeads.forEach((l, idx) => {
        const phone = String(l.whatsapp || l.phone || "");
        const clean = sanitizeWhatsAppNumber(phone);
        if (clean && !existingPhones.has(clean)) {
          existingPhones.add(clean);
          newCustom.push({
            id: `sync_${Date.now()}_${idx}`,
            name: l.name || `WhatsApp Buyer (+${clean.slice(-4)})`,
            whatsapp: phone,
            country: l.country || detectCountryFromPhone(phone),
            source: l.source || "WhatsApp Direct",
            pipelineStage: "New",
            requirement: l.requirement || "Incoming WhatsApp Lead",
            createdAt: new Date().toISOString(),
            isCustom: true,
          });
        }
      });
      if (newCustom.length > 0) {
        persistCustomLeads([...newCustom, ...customLeads]);
        addedCount += newCustom.length;
      }
    }

    return { addedCount, existingCount, usedFallback: failedLeads.length > 0 };
  };

  const handleSyncLocalToBackend = async () => {
    if (unsyncedLocalLeads.length === 0) {
      toast.info("All local leads are already saved in the database!");
      return;
    }
    setIsSyncingLocalToDb(true);
    const toastId = toast.loading(
      `Saving ${unsyncedLocalLeads.length} local browser leads to database...`
    );
    try {
      const payload = unsyncedLocalLeads.map((l) => ({
        name: l.name,
        whatsapp: l.whatsapp,
        country: l.country,
        requirement: l.requirement || "Saved from Local CRM Cache",
        source: l.source || "Google Contacts",
      }));
      const { addedCount, existingCount, usedFallback } = await syncLeadsInBatches(payload, toastId);
      toast.dismiss(toastId);
      qc.invalidateQueries({ queryKey: ["inquiries"] });
      if (usedFallback) {
        toast.warning(
          `Partial sync: ${addedCount} saved, some chunks failed. Please click Sync again once API responds.`
        );
      } else {
        toast.success(
          `Saved ${addedCount} leads to PostgreSQL database (${existingCount} already existed)!`
        );
      }
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error("Sync failed: " + (err?.message || "Unknown error"));
    } finally {
      setIsSyncingLocalToDb(false);
    }
  };

  // Auto-import WhatsApp leads from URL hash (#sync=...) or postMessage (?autosync=1) when triggered by WhatsApp Web Script
  useEffect(() => {
    if (typeof window === "undefined") return;

    const processIncomingLeads = (leads: any[]) => {
      const toastId = toast.loading(`⚡ Syncing ${leads.length} leads from WhatsApp Web...`);
      syncLeadsInBatches(leads, toastId)
        .then(({ addedCount, existingCount, usedFallback }) => {
          toast.dismiss(toastId);
          if (usedFallback) {
            toast.warning(
              `Synced ${leads.length} leads (${addedCount} saved, some kept in local cache — click "Sync to Database" if needed).`,
              { duration: 8000 }
            );
          } else {
            toast.success(
              `✅ Synced ${leads.length} leads to Database! (${addedCount} new added, ${existingCount} already in CRM)`,
              { duration: 7000 }
            );
          }
          qc.invalidateQueries({ queryKey: ["inquiries"] });
        })
        .catch((err) => {
          toast.dismiss(toastId);
          toast.error("Sync failed: " + (err?.message || "Unknown error"));
        });
    };

    const handlePostMessage = (event: MessageEvent) => {
      if (
        !hasProcessedPostMsgRef.current &&
        event?.data?.type === "GEMORA_WA_SYNC" &&
        Array.isArray(event.data.leads) &&
        event.data.leads.length > 0
      ) {
        hasProcessedPostMsgRef.current = true;
        try {
          if (event.source && "postMessage" in event.source) {
            (event.source as Window).postMessage({ type: "GEMORA_WA_SYNC_ACK" }, "*");
          }
        } catch {
          // ignore cross-window ack failures
        }
        if (window.location.search.includes("autosync=")) {
          window.history.replaceState(null, "", window.location.pathname);
        }
        processIncomingLeads(event.data.leads);
      }
    };

    window.addEventListener("message", handlePostMessage);

    const hash = window.location.hash;
    if (!hasProcessedHashSyncRef.current && hash && hash.startsWith("#sync=")) {
      hasProcessedHashSyncRef.current = true;
      try {
        const rawJson = decodeURIComponent(hash.slice(6));
        const leads = JSON.parse(rawJson);
        if (Array.isArray(leads) && leads.length > 0) {
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
          processIncomingLeads(leads);
        }
      } catch (e) {
        console.error("Failed to parse #sync URL payload", e);
        toast.error("Failed to read scanned WhatsApp leads. Try Copy JSON -> Paste in CRM.");
      }
    }

    return () => {
      window.removeEventListener("message", handlePostMessage);
    };
  }, [qc]);

  // Filtered & sorted leads based on search, stage, source, country, month, date, and sortBy
  const filteredLeads = useMemo(() => {
    const filtered = allLeads.filter((lead) => {
      // Stage filter
      if (selectedStage !== "ALL" && lead.pipelineStage !== selectedStage) {
        return false;
      }
      // Source filter
      if (selectedSource !== "ALL" && lead.source !== selectedSource) {
        return false;
      }
      // Country filter
      if (selectedCountry !== "ALL" && (lead.country || "India") !== selectedCountry) {
        return false;
      }
      // Month filter (YYYY-MM) & Exact Date filter (YYYY-MM-DD)
      if (selectedMonth !== "ALL" || selectedDate) {
        const localDate = toLocalDateKey(lead.createdAt);
        if (selectedMonth !== "ALL" && !localDate.startsWith(selectedMonth)) {
          return false;
        }
        if (selectedDate && localDate !== selectedDate) {
          return false;
        }
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = lead.name.toLowerCase().includes(q);
        const matchesPhone = lead.whatsapp.includes(q);
        const matchesCountry = (lead.country || "").toLowerCase().includes(q);
        const matchesReq = (lead.requirement || "").toLowerCase().includes(q);
        const matchesNotes = (lead.notes || "").toLowerCase().includes(q);
        return (
          matchesName ||
          matchesPhone ||
          matchesCountry ||
          matchesReq ||
          matchesNotes
        );
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "name_asc") {
        return (a.name || "").localeCompare(b.name || "");
      }
      const tA = new Date(a.createdAt).getTime() || 0;
      const tB = new Date(b.createdAt).getTime() || 0;
      if (sortBy === "oldest") {
        if (tA !== tB) return tA - tB;
        return (Number(a.id) || 0) - (Number(b.id) || 0);
      }
      // Default: newest first
      if (tB !== tA) return tB - tA;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }, [allLeads, selectedStage, selectedSource, selectedCountry, selectedMonth, selectedDate, sortBy, searchQuery]);

  // Reset to first page when search/date filters or sorting change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedStage, selectedSource, selectedCountry, selectedMonth, selectedDate, sortBy, pageSize]);

  // Total pages calculation (guaranteed >= 1)
  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));

  // Ensure current page is valid when total pages changes
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [totalPages, currentPage]);

  // Sliced leads for the active page (default 20 per page)
  const paginatedLeads = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredLeads.slice(startIndex, startIndex + pageSize);
  }, [filteredLeads, currentPage, pageSize]);

  // Intelligent page numbers list with ellipsis
  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const total = allLeads.length;
    const newCount = allLeads.filter((l) => l.pipelineStage === "New").length;
    const inDiscussion = allLeads.filter((l) =>
      ["Contacted", "Requirement Received", "Catalogue Shared", "Quotation Sent"].includes(
        l.pipelineStage
      )
    ).length;
    const wonCount = allLeads.filter(
      (l) => l.pipelineStage === "Order Won"
    ).length;
    return { total, newCount, inDiscussion, wonCount };
  }, [allLeads]);

  // Unique sources for filter dropdown
  const uniqueSources = useMemo(() => {
    const s = new Set<string>();
    allLeads.forEach((l) => {
      if (l.source) s.add(l.source);
    });
    return Array.from(s);
  }, [allLeads]);

  // Unique countries for filter dropdown
  const uniqueCountries = useMemo(() => {
    const s = new Set<string>();
    allLeads.forEach((l) => {
      if (l.country) s.add(l.country);
    });
    return Array.from(s).sort();
  }, [allLeads]);

  // Unique months (YYYY-MM) with counts for Month filter dropdown
  const uniqueMonths = useMemo(() => {
    const counts = new Map<string, number>();
    allLeads.forEach((l) => {
      const dateKey = toLocalDateKey(l.createdAt);
      if (dateKey.length >= 7) {
        const ym = dateKey.slice(0, 7);
        counts.set(ym, (counts.get(ym) || 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, count]) => ({ value, count, label: formatMonthLabel(value) }));
  }, [allLeads]);

  // Update lead stage
  const handleStageChange = async (lead: WhatsAppLead, newStage: PipelineStage) => {
    const cleanPhone = sanitizeWhatsAppNumber(lead.whatsapp);
    const updatedCustom = customLeads.map((cl) => {
      if (sanitizeWhatsAppNumber(cl.whatsapp) === cleanPhone) {
        return { ...cl, pipelineStage: newStage };
      }
      return cl;
    });

    // If not in custom leads yet, add it
    if (!updatedCustom.some((cl) => sanitizeWhatsAppNumber(cl.whatsapp) === cleanPhone)) {
      updatedCustom.push({ ...lead, pipelineStage: newStage });
    }
    persistCustomLeads(updatedCustom);

    // If lead has a backend ID, sync with backend CRM endpoint
    if (typeof lead.id === "number" || (typeof lead.id === "string" && !isNaN(Number(lead.id)))) {
      try {
        await api.updateInquiryCRM(Number(lead.id), {
          pipelineStage: newStage,
        });
      } catch (e) {
        console.warn("Backend stage sync failed, saved locally", e);
      }
    }

    toast.success(`Updated ${lead.name} stage to "${newStage}"`);
  };

  // Open WhatsApp Chat with single click
  const handleOpenWhatsApp = (lead: WhatsAppLead, templateId?: string) => {
    const cleanPhone = sanitizeWhatsAppNumber(lead.whatsapp);
    if (!cleanPhone) {
      toast.error("Invalid WhatsApp number");
      return;
    }

    // Pick template
    const tId = templateId || selectedTemplateId;
    const tpl = templates.find((t) => t.id === tId) || templates[0];
    const message = tpl.text.replace(/\{name\}/g, lead.name || "there");

    const nowIso = new Date().toISOString();

    // Mark as Contacted if currently New
    const nextStage: PipelineStage =
      lead.pipelineStage === "New" ? "Contacted" : lead.pipelineStage;

    // Update in custom leads state & localStorage
    const updatedCustom = customLeads.map((cl) => {
      if (sanitizeWhatsAppNumber(cl.whatsapp) === cleanPhone) {
        return {
          ...cl,
          lastContactedAt: nowIso,
          pipelineStage: nextStage,
        };
      }
      return cl;
    });
    if (!updatedCustom.some((cl) => sanitizeWhatsAppNumber(cl.whatsapp) === cleanPhone)) {
      updatedCustom.push({
        ...lead,
        lastContactedAt: nowIso,
        pipelineStage: nextStage,
      });
    }
    persistCustomLeads(updatedCustom);

    // Open WhatsApp Web / WhatsApp Business
    const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, "_blank");

    toast.success(`Opening WhatsApp chat with ${lead.name}`, {
      description: `Marked as ${nextStage}`,
    });
  };

  // Add Lead Mutation / Handler
  const handleAddLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadForm.name.trim() || !newLeadForm.whatsapp.trim()) {
      toast.error("Name and WhatsApp number are required");
      return;
    }

    const cleanPhone = sanitizeWhatsAppNumber(newLeadForm.whatsapp);
    const newEntry: WhatsAppLead = {
      id: `lead_${Date.now()}`,
      name: newLeadForm.name.trim(),
      whatsapp: newLeadForm.whatsapp.trim(),
      country: newLeadForm.country.trim() || "India",
      source: newLeadForm.source || "WhatsApp Direct",
      pipelineStage: newLeadForm.pipelineStage,
      requirement: newLeadForm.requirement.trim(),
      notes: newLeadForm.notes.trim(),
      createdAt: new Date().toISOString(),
      lastContactedAt: null,
      isCustom: true,
    };

    // Save to custom leads
    persistCustomLeads([newEntry, ...customLeads]);

    // Also attempt backend creation
    try {
      await api.submitInquiry({
        name: newEntry.name,
        country: newEntry.country,
        whatsapp: newEntry.whatsapp,
        requirement: newEntry.requirement,
        source: newEntry.source,
      });
      qc.invalidateQueries({ queryKey: ["inquiries"] });
    } catch (e) {
      console.warn("Backend submit failed, stored in CRM local cache", e);
    }

    toast.success(`Added ${newEntry.name} to WhatsApp Leads!`);
    setIsAddModalOpen(false);
    setNewLeadForm({
      name: "",
      whatsapp: "",
      country: "India",
      requirement: "",
      source: "WhatsApp Direct",
      pipelineStage: "New",
      notes: "",
    });
  };

  // Open Edit Modal for a Lead
  const handleOpenEditModal = (lead: WhatsAppLead) => {
    setEditingLead(lead);
    setEditForm({
      name: lead.name,
      whatsapp: lead.whatsapp,
      country: lead.country || detectCountryFromPhone(lead.whatsapp) || "India",
      requirement: lead.requirement || "",
      pipelineStage: lead.pipelineStage || "New",
      source: lead.source || "WhatsApp Direct",
    });
    setIsEditModalOpen(true);
  };

  // Save Edited Lead (Updates Name, Phone Number, Country, Requirement, Stage)
  const handleSaveEditLead = async () => {
    if (!editingLead) return;
    if (!editForm.name.trim() || !editForm.whatsapp.trim()) {
      toast.error("Name and Phone number are required");
      return;
    }

    const oldPhoneKey = getPhoneDedupeKey(editingLead.whatsapp);
    const newPhoneKey = getPhoneDedupeKey(editForm.whatsapp);
    const detectedCountry = editForm.country || detectCountryFromPhone(editForm.whatsapp) || "India";

    // 1. If backend ID exists, update backend database
    if (editingLead.id && !String(editingLead.id).startsWith("lead_") && !String(editingLead.id).startsWith("sync_")) {
      try {
        await api.updateInquiry(Number(editingLead.id), {
          name: editForm.name.trim(),
          whatsapp: editForm.whatsapp.trim(),
          country: detectedCountry,
          requirement: editForm.requirement.trim(),
          pipelineStage: editForm.pipelineStage,
          source: editForm.source,
        });
        qc.invalidateQueries({ queryKey: ["inquiries"] });
      } catch (err: any) {
        console.warn("Backend update failed, falling back to local update", err);
      }
    }

    // 2. Update customLeads in local storage
    const updatedCustom = customLeads.map((cl) => {
      const clKey = getPhoneDedupeKey(cl.whatsapp);
      if (clKey === oldPhoneKey || cl.id === editingLead.id) {
        return {
          ...cl,
          name: editForm.name.trim(),
          whatsapp: editForm.whatsapp.trim(),
          country: detectedCountry,
          requirement: editForm.requirement.trim(),
          pipelineStage: editForm.pipelineStage,
        };
      }
      return cl;
    });

    if (!updatedCustom.some((cl) => getPhoneDedupeKey(cl.whatsapp) === newPhoneKey || cl.id === editingLead.id)) {
      updatedCustom.push({
        ...editingLead,
        name: editForm.name.trim(),
        whatsapp: editForm.whatsapp.trim(),
        country: detectedCountry,
        requirement: editForm.requirement.trim(),
        pipelineStage: editForm.pipelineStage,
      });
    }

    persistCustomLeads(updatedCustom);
    qc.invalidateQueries({ queryKey: ["inquiries"] });

    toast.success(`Updated ${editForm.name}'s details successfully!`);
    setIsEditModalOpen(false);
    setEditingLead(null);
  };

  // Save Notes for Lead
  const handleSaveNotes = () => {
    if (!activeLeadForNotes) return;
    const cleanPhone = sanitizeWhatsAppNumber(activeLeadForNotes.whatsapp);

    const updatedCustom = customLeads.map((cl) => {
      if (sanitizeWhatsAppNumber(cl.whatsapp) === cleanPhone) {
        return { ...cl, notes: tempNotes };
      }
      return cl;
    });
    if (!updatedCustom.some((cl) => sanitizeWhatsAppNumber(cl.whatsapp) === cleanPhone)) {
      updatedCustom.push({ ...activeLeadForNotes, notes: tempNotes });
    }
    persistCustomLeads(updatedCustom);

    toast.success("Notes saved successfully");
    setIsNotesModalOpen(false);
  };

  // Delete / Archive Lead
  const handleDeleteLead = async (lead: WhatsAppLead) => {
    if (
      !confirm(
        `Are you sure you want to remove ${lead.name} (${lead.whatsapp}) from WhatsApp CRM?`
      )
    )
      return;

    const cleanPhone = sanitizeWhatsAppNumber(lead.whatsapp);
    const updatedCustom = customLeads.filter(
      (cl) => sanitizeWhatsAppNumber(cl.whatsapp) !== cleanPhone
    );
    persistCustomLeads(updatedCustom);

    // If backend ID exists
    if (typeof lead.id === "number" || (typeof lead.id === "string" && !isNaN(Number(lead.id)))) {
      try {
        await api.deleteInquiry(Number(lead.id));
        qc.invalidateQueries({ queryKey: ["inquiries"] });
      } catch (e) {
        console.warn("Backend delete inquiry failed", e);
      }
    }

    toast.success(`Lead ${lead.name} removed`);
  };

  // Export All Leads to CSV
  const handleExportCSV = () => {
    if (filteredLeads.length === 0) {
      toast.error("No leads to export");
      return;
    }

    const headers = [
      "Name",
      "WhatsApp Number",
      "Country",
      "Pipeline Stage",
      "Source",
      "Requirement",
      "Notes",
      "Created At",
      "Last Contacted At",
    ];

    const rows = filteredLeads.map((l) => [
      `"${(l.name || "").replace(/"/g, '""')}"`,
      `"${sanitizeWhatsAppNumber(l.whatsapp)}"`,
      `"${(l.country || "").replace(/"/g, '""')}"`,
      `"${l.pipelineStage}"`,
      `"${l.source}"`,
      `"${(l.requirement || "").replace(/"/g, '""')}"`,
      `"${(l.notes || "").replace(/"/g, '""')}"`,
      `"${l.createdAt || ""}"`,
      `"${l.lastContactedAt || "Never"}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `gemora_whatsapp_leads_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success(`Exported ${filteredLeads.length} leads to CSV`);
  };

  // Deduplicate and clean all leads across database and local storage
  const handleDedupeLeads = async () => {
    try {
      toast.loading("Cleaning duplicates...", { id: "dedupe-loading" });
      const res = await api.dedupeInquiries().catch(() => ({ success: true, removedCount: 0 }));
      
      // Clean customLeads in local storage by last 10 digits
      const seen = new Set<string>();
      const cleanedCustom = customLeads.filter((cl) => {
        const d = (cl.whatsapp || '').replace(/\D/g, '');
        const key = d.length >= 10 ? d.slice(-10) : d;
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      persistCustomLeads(cleanedCustom);
      qc.invalidateQueries({ queryKey: ["inquiries"] });
      toast.dismiss("dedupe-loading");
      toast.success(`Duplicate cleanup complete! Removed ${res.removedCount || 0} duplicate entries.`);
    } catch (e: any) {
      toast.dismiss("dedupe-loading");
      toast.error("Deduplication error: " + (e.message || "Unknown error"));
    }
  };

  // Parse Google Contacts CSV or vCard (.vcf)
  const parseGoogleContactsFile = async (file: File) => {
    try {
      const text = await file.text();
      const fileName = file.name.toLowerCase();

      if (fileName.endsWith(".vcf") || fileName.endsWith(".vcard")) {
        // Parse vCard format
        const vcardContacts: Array<{
          name: string;
          whatsapp: string;
          country: string;
          email?: string;
          notes?: string;
        }> = [];

        // Unfold folded lines per RFC 6350 (lines starting with space or tab continue previous line)
        const unfoldedText = text.replace(/\r?\n[ \t]+/g, "");
        const cards = unfoldedText.split(/BEGIN:VCARD/i).slice(1);

        for (const card of cards) {
          let name = "";
          let orgName = "";
          let phone = "";
          let email = "";
          let notes = "";

          const lines = card.split(/\r?\n/);
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) continue;

            // Formatted Name: FN;CHARSET=UTF-8:... or FN:... or item1.FN:...
            const fnMatch = line.match(/^(?:item\d+\.)?FN(?:;([^:]*))?:(.*)$/i);
            if (fnMatch) {
              const params = fnMatch[1] || "";
              const rawVal = fnMatch[2] || "";
              const isQP = /ENCODING=QUOTED-PRINTABLE/i.test(params);
              const parsedName = cleanVCardValue(rawVal, isQP);
              if (parsedName && !name) {
                name = parsedName;
              }
              continue;
            }

            // Structured Name: N;CHARSET=UTF-8:Family;Given;Middle;Prefix;Suffix
            const nMatch = line.match(/^(?:item\d+\.)?N(?:;([^:]*))?:(.*)$/i);
            if (nMatch && !name) {
              const params = nMatch[1] || "";
              const rawVal = nMatch[2] || "";
              const isQP = /ENCODING=QUOTED-PRINTABLE/i.test(params);
              const parts = rawVal
                .split(";")
                .map((p) => cleanVCardValue(p, isQP))
                .filter(Boolean);
              if (parts.length >= 2) {
                const family = parts[0] || "";
                const given = parts[1] || "";
                const middle = parts[2] || "";
                name = [given, middle, family].filter(Boolean).join(" ").trim();
              } else if (parts.length === 1) {
                name = parts[0];
              }
              continue;
            }

            // Organization Name (ORG)
            const orgMatch = line.match(/^(?:item\d+\.)?ORG(?:;([^:]*))?:(.*)$/i);
            if (orgMatch) {
              const params = orgMatch[1] || "";
              const rawVal = orgMatch[2] || "";
              const isQP = /ENCODING=QUOTED-PRINTABLE/i.test(params);
              const parsedOrg = cleanVCardValue(rawVal.split(";")[0], isQP);
              if (parsedOrg && !orgName) {
                orgName = parsedOrg;
              }
              continue;
            }

            // Phone: TEL;TYPE=CELL;PREF:+... or item1.TEL:...
            const telMatch = line.match(/^(?:item\d+\.)?TEL(?:;[^:]*)?:(.*)$/i);
            if (telMatch) {
              const rawTel = telMatch[1].trim();
              if (rawTel && !phone && sanitizeWhatsAppNumber(rawTel)) {
                phone = rawTel;
              }
              continue;
            }

            // Email: EMAIL;TYPE=INTERNET:...
            const emailMatch = line.match(/^(?:item\d+\.)?EMAIL(?:;[^:]*)?:(.*)$/i);
            if (emailMatch) {
              const rawEmail = emailMatch[1].trim();
              if (rawEmail && !email) {
                email = rawEmail;
              }
              continue;
            }

            // Note: NOTE:...
            const noteMatch = line.match(/^(?:item\d+\.)?NOTE(?:;([^:]*))?:(.*)$/i);
            if (noteMatch) {
              const params = noteMatch[1] || "";
              const rawVal = noteMatch[2] || "";
              const isQP = /ENCODING=QUOTED-PRINTABLE/i.test(params);
              const parsedNote = cleanVCardValue(rawVal, isQP);
              if (parsedNote && !notes) {
                notes = parsedNote;
              }
              continue;
            }
          }

          // Fallback name if FN & N are absent but ORG is present
          if (!name && orgName) {
            name = orgName;
          }

          if (phone && sanitizeWhatsAppNumber(phone)) {
            const detectedCountry = detectCountryFromPhone(phone);
            const fallbackName = name
              ? name
              : `WhatsApp Buyer (+${sanitizeWhatsAppNumber(phone).slice(-4)})`;

            vcardContacts.push({
              name: fallbackName,
              whatsapp: phone,
              country: detectedCountry,
              email: email || undefined,
              notes: notes || undefined,
            });
          }
        }

        setParsedImportList(vcardContacts);
        if (vcardContacts.length > 0) {
          toast.success(`Found ${vcardContacts.length} contacts with names & numbers from vCard!`);
        } else {
          toast.warning("No contacts with valid phone numbers found in vCard.");
        }
      } else {
        // Strip UTF-8 BOM if present
        const cleanText = text.replace(/^\ufeff/, "");

        // Parse CSV rows handling quotes
        const rows: string[][] = [];
        let currentRow: string[] = [];
        let currentCell = "";
        let insideQuotes = false;

        for (let i = 0; i < cleanText.length; i++) {
          const char = cleanText[i];
          const nextChar = cleanText[i + 1];

          if (char === '"') {
            if (insideQuotes && nextChar === '"') {
              currentCell += '"';
              i++;
            } else {
              insideQuotes = !insideQuotes;
            }
          } else if (char === "," && !insideQuotes) {
            currentRow.push(currentCell.trim());
            currentCell = "";
          } else if ((char === "\r" || char === "\n") && !insideQuotes) {
            if (char === "\r" && nextChar === "\n") i++;
            currentRow.push(currentCell.trim());
            if (currentRow.some((c) => c.length > 0)) {
              rows.push(currentRow);
            }
            currentRow = [];
            currentCell = "";
          } else {
            currentCell += char;
          }
        }
        if (currentCell || currentRow.length > 0) {
          currentRow.push(currentCell.trim());
          if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
        }

        if (rows.length < 2) {
          toast.error("CSV file appears to be empty or has no data rows");
          return;
        }

        const headers = rows[0].map((h) =>
          h.toLowerCase().trim().replace(/^"/, "").replace(/"$/, "")
        );

        // Find column indices
        const nameIdx = headers.findIndex(
          (h) => h === "name" || h === "display name" || h === "full name" || h.includes("display name")
        );
        const firstNameIdx = headers.findIndex(
          (h) => h === "first name" || h === "given name" || h.includes("first name") || h.includes("given name")
        );
        const lastNameIdx = headers.findIndex(
          (h) => h === "last name" || h === "family name" || h.includes("last name") || h.includes("family name")
        );
        const companyIdx = headers.findIndex(
          (h) => h === "company" || h === "organization" || h.includes("organization name") || h.includes("company name")
        );

        // Phone column indices
        const phoneIndices: number[] = [];
        headers.forEach((h, idx) => {
          if (
            h.includes("phone") ||
            h.includes("mobile") ||
            h.includes("tel") ||
            h === "whatsapp"
          ) {
            phoneIndices.push(idx);
          }
        });

        // Email, Country, Notes
        const countryIdx = headers.findIndex(
          (h) => h.includes("country") || h.includes("region")
        );
        const emailIdx = headers.findIndex(
          (h) => h.includes("e-mail") || h === "email"
        );
        const notesIdx = headers.findIndex(
          (h) => h.includes("notes") || h === "note"
        );

        const parsed: Array<{
          name: string;
          whatsapp: string;
          country: string;
          email?: string;
          notes?: string;
        }> = [];

        for (let r = 1; r < rows.length; r++) {
          const row = rows[r];
          let contactName = nameIdx !== -1 ? (row[nameIdx] || "").trim() : "";
          if (!contactName && firstNameIdx !== -1) {
            const first = (row[firstNameIdx] || "").trim();
            const last = lastNameIdx !== -1 ? (row[lastNameIdx] || "").trim() : "";
            contactName = `${first} ${last}`.trim();
          }
          if (!contactName && companyIdx !== -1) {
            contactName = (row[companyIdx] || "").trim();
          }

          // Search first available valid phone number
          let phoneVal = "";
          for (const pIdx of phoneIndices) {
            if (row[pIdx] && sanitizeWhatsAppNumber(row[pIdx])) {
              phoneVal = row[pIdx].trim();
              break;
            }
          }

          // Fallback: search any column that looks like a phone number
          if (!phoneVal) {
            for (let c = 0; c < row.length; c++) {
              const cell = (row[c] || "").trim();
              const digitsOnly = cell.replace(/\D/g, "");
              if (digitsOnly.length >= 10 && digitsOnly.length <= 15) {
                phoneVal = cell;
                break;
              }
            }
          }

          if (phoneVal && sanitizeWhatsAppNumber(phoneVal)) {
            let rowCountry = countryIdx !== -1 && row[countryIdx] ? row[countryIdx].trim() : "";
            if (!rowCountry || rowCountry.toLowerCase() === "india") {
              rowCountry = detectCountryFromPhone(phoneVal);
            }

            parsed.push({
              name: contactName || `WhatsApp Buyer (+${sanitizeWhatsAppNumber(phoneVal).slice(-4)})`,
              whatsapp: phoneVal,
              country: rowCountry,
              email: emailIdx !== -1 && row[emailIdx] ? row[emailIdx].trim() : undefined,
              notes: notesIdx !== -1 && row[notesIdx] ? row[notesIdx].trim() : undefined,
            });
          }
        }

        setParsedImportList(parsed);
        if (parsed.length > 0) {
          toast.success(
            `Found ${parsed.length} contacts with phone numbers in CSV!`
          );
        } else {
          toast.warning("No contacts with valid phone numbers were detected.");
        }
      }
    } catch (err: any) {
      console.error("Error reading contact file", err);
      toast.error("Failed to parse file: " + (err.message || "Unknown error"));
    }
  };

  // Parse Raw Pasted Text (e.g. from Excel or WhatsApp export)
  const parsePastedText = () => {
    if (!importRawText.trim()) {
      toast.error("Please paste contact details first");
      return;
    }

    const lines = importRawText.split(/\r?\n/);
    const parsed: Array<{
      name: string;
      whatsapp: string;
      country: string;
      notes?: string;
    }> = [];

    for (const line of lines) {
      if (!line.trim()) continue;
      // Split by tab, comma, or semicolon
      const parts = line.split(/[,\t;]/).map((p) => p.trim());
      if (parts.length >= 2) {
        // e.g. "Rahul, 9876543210, India" or "9876543210, Rahul"
        let name = parts[0];
        let phone = parts[1];
        let country = parts[2] ? parts[2].trim() : "";
        let notes = parts[3] || "";

        // If part[0] is digits, flip
        if (/^\+?\d{10,14}$/.test(name.replace(/[^\d+]/g, ""))) {
          const temp = name;
          name = phone;
          phone = temp;
        }

        if (sanitizeWhatsAppNumber(phone)) {
          if (!country) {
            country = detectCountryFromPhone(phone);
          }
          parsed.push({
            name: name || `WhatsApp Buyer (+${sanitizeWhatsAppNumber(phone).slice(-4)})`,
            whatsapp: phone,
            country,
            notes,
          });
        }
      } else {
        // Single phone on a line
        const digits = line.replace(/[^\d+]/g, "");
        if (digits.length >= 10) {
          parsed.push({
            name: `Direct Buyer (+${digits.slice(-4)})`,
            whatsapp: line.trim(),
            country: detectCountryFromPhone(line.trim()),
          });
        }
      }
    }

    setParsedImportList(parsed);
    toast.success(`Parsed ${parsed.length} contacts from pasted text!`);
  };

  // Auto-Sync WhatsApp Pasted Chats / Unsaved numbers (supports both JSON array and plain text lines)
  const handleAutoSyncPastedChats = async () => {
    const rawInput = autoSyncPasteText.trim();
    if (!rawInput) {
      toast.error("Please paste WhatsApp chat text or JSON first");
      return;
    }

    setIsAutoSyncing(true);
    try {
      const parsed: Array<{
        name: string;
        whatsapp: string;
        country: string;
        requirement: string;
        source: string;
      }> = [];

      if (rawInput.startsWith("[") || rawInput.startsWith("{")) {
        try {
          const jsonData = JSON.parse(rawInput);
          const items = Array.isArray(jsonData) ? jsonData : [jsonData];
          for (const item of items) {
            const rawPhone = String(item?.whatsapp || item?.phone || item?.from || "").trim();
            const cleanPhone = sanitizeWhatsAppNumber(rawPhone);
            if (cleanPhone && cleanPhone.length >= 8) {
              const reqText = String(item?.requirement || item?.message || item?.text || "Incoming WhatsApp Lead").trim();
              const isGemora = /gemora\s*global/i.test(reqText) || /gemora\s*global/i.test(String(item?.source || ""));
              parsed.push({
                name: String(item?.name || "").trim() || `WhatsApp Buyer (+${cleanPhone.slice(-4)})`,
                whatsapp: rawPhone,
                country: String(item?.country || "").trim() || detectCountryFromPhone(rawPhone),
                requirement: reqText,
                source: String(item?.source || "").trim() || (isGemora ? "WhatsApp (Gemora Global Text)" : "WhatsApp Unsaved Lead"),
              });
            }
          }
        } catch {
          // Fall through to plain-text line parsing if malformed JSON
        }
      }

      if (parsed.length === 0) {
        const lines = rawInput.split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          // Search for phone numbers in the line
          const phoneMatch = trimmed.match(/(?:\+?\d{1,4}[\s\-\.]?)?\(?\d{2,5}\)?[\s\-\.]?\d{2,5}[\s\-\.]?\d{2,6}/);
          if (phoneMatch) {
            const rawPhone = phoneMatch[0];
            const cleanPhone = sanitizeWhatsAppNumber(rawPhone);
            if (cleanPhone && cleanPhone.length >= 8) {
              const isGemora = /gemora\s*global/i.test(trimmed);
              const detectedCountry = detectCountryFromPhone(rawPhone);

              let msgText = trimmed.replace(phoneMatch[0], "").replace(/^[,\-\:\s\[\]\d\/apAPmM\.]+/, "").trim();
              if (!msgText) {
                msgText = isGemora ? "Wholesale inquiry mentioning Gemora Global" : "Incoming WhatsApp Lead";
              }

              parsed.push({
                name: `WhatsApp Buyer (+${cleanPhone.slice(-4)})`,
                whatsapp: rawPhone,
                country: detectedCountry,
                requirement: msgText,
                source: isGemora ? "WhatsApp (Gemora Global Text)" : "WhatsApp Unsaved Lead",
              });
            }
          }
        }
      }

      if (parsed.length === 0) {
        toast.warning("No phone numbers or WhatsApp messages detected in pasted text.");
        setIsAutoSyncing(false);
        return;
      }

      const toastId = toast.loading(`⚡ Syncing ${parsed.length} WhatsApp leads to CRM...`);
      const { addedCount, existingCount } = await syncLeadsInBatches(parsed, toastId);
      toast.dismiss(toastId);
      qc.invalidateQueries({ queryKey: ["inquiries"] });

      toast.success(
        `Successfully synced ${parsed.length} WhatsApp leads! (${addedCount} new added, ${existingCount} already in CRM)`
      );
      setAutoSyncPasteText("");
      setIsAutoSyncModalOpen(false);
    } catch (e: any) {
      toast.error("Failed to parse WhatsApp text: " + (e.message || "Unknown error"));
    } finally {
      setIsAutoSyncing(false);
    }
  };

  // Execute Bulk Import
  const handleExecuteImport = async () => {
    if (parsedImportList.length === 0) {
      toast.error("No contacts to import");
      return;
    }

    setIsImporting(true);
    let importedCount = 0;
    let duplicateCount = 0;

    const existingPhones = new Set(
      allLeads.map((l) => sanitizeWhatsAppNumber(l.whatsapp))
    );

    const newLeadsToAdd: WhatsAppLead[] = [];

    for (const c of parsedImportList) {
      const clean = sanitizeWhatsAppNumber(c.whatsapp);
      if (existingPhones.has(clean)) {
        duplicateCount++;
        continue;
      }
      existingPhones.add(clean);

      const lead: WhatsAppLead = {
        id: `gcontact_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: c.name,
        whatsapp: c.whatsapp,
        email: c.email,
        country: c.country || "India",
        source: "Google Contacts",
        pipelineStage: importDefaultStage,
        requirement: c.notes || "Imported from Google Contacts",
        notes: c.notes || "",
        createdAt: new Date().toISOString(),
        lastContactedAt: null,
        isCustom: true,
      };

      newLeadsToAdd.push(lead);
      importedCount++;
    }

    if (newLeadsToAdd.length === 0) {
      setIsImporting(false);
      toast.info("All contacts in this file are already in your CRM.", {
        description: `${duplicateCount} duplicate numbers skipped.`,
      });
      return;
    }

    const toastId = toast.loading(
      `Saving ${newLeadsToAdd.length} Google Contacts to database...`
    );
    const { addedCount, existingCount, usedFallback } = await syncLeadsInBatches(
      newLeadsToAdd.map((l) => ({
        name: l.name,
        country: l.country,
        whatsapp: l.whatsapp,
        requirement: l.requirement,
        source: l.source,
      })),
      toastId
    );
    toast.dismiss(toastId);
    qc.invalidateQueries({ queryKey: ["inquiries"] });

    setIsImporting(false);
    setIsImportModalOpen(false);
    setParsedImportList([]);
    setImportRawText("");
    if (fileInputRef.current) fileInputRef.current.value = "";

    if (usedFallback) {
      toast.warning(
        `Imported ${importedCount} contacts (${addedCount} synced; offline chunks cached locally — click "Save to Database" banner to retry).`,
        { duration: 7000 }
      );
    } else {
      toast.success(
        `Successfully saved ${addedCount || importedCount} Google Contacts to Database!`,
        {
          description:
            duplicateCount + existingCount > 0
              ? `${duplicateCount + existingCount} existing numbers were automatically skipped.`
              : undefined,
        }
      );
    }
  };

  return (
    <AdminLayout>
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-500/10 text-emerald-600 rounded-lg text-xl">
              💬
            </span>
            <h1 className="font-serif text-2xl md:text-3xl font-bold text-slate-900">
              WhatsApp Leads &amp; CRM Manager
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Single-click WhatsApp Business messaging, pipeline tracking, and Google Contacts import.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => setIsTemplateModalOpen(true)}
            variant="outline"
            size="sm"
            className="border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="w-4 h-4 mr-1.5 text-amber-500" />
            Quick Templates
          </Button>

          <Button
            onClick={() => setIsAutoSyncModalOpen(true)}
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm flex items-center gap-1.5"
          >
            <Zap className="w-4 h-4 text-amber-300 animate-pulse" />
            Auto-Sync WhatsApp
          </Button>

          <Button
            onClick={() => setIsImportModalOpen(true)}
            variant="outline"
            size="sm"
            className="border-emerald-500/30 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50 font-medium"
          >
            <Upload className="w-4 h-4 mr-1.5 text-emerald-600" />
            Import Google Contacts
          </Button>

          <Button
            onClick={handleExportCSV}
            variant="outline"
            size="sm"
            className="border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4 mr-1.5" />
            Export CSV
          </Button>

          <Button
            onClick={handleDedupeLeads}
            variant="outline"
            size="sm"
            className="border-amber-300 text-amber-800 bg-amber-50/70 hover:bg-amber-100 font-medium"
            title="Clean duplicate phone numbers across CRM"
          >
            <RefreshCw className="w-4 h-4 mr-1.5 text-amber-600" />
            Clean Duplicates
          </Button>

          <Button
            onClick={() => setIsAddModalOpen(true)}
            size="sm"
            className="bg-[#1A237E] hover:bg-[#111868] text-white font-medium"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Lead
          </Button>
        </div>
      </div>

      {/* Backend Load Error / Recovery Banners */}
      {isInquiriesError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-rose-800">
            <strong>Database leads load nahi ho paayein:</strong>{" "}
            {(inquiriesError as Error)?.message || "API timeout or expired login session."}
            {" "}Agar login expire ho gaya ho to ek baar logout karke dubara Admin login karein.
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetchInquiries()}
            className="border-rose-300 text-rose-700 hover:bg-rose-100 flex-shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Retry Load
          </Button>
        </div>
      )}

      {unsyncedLocalLeads.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-900">
            <strong>{unsyncedLocalLeads.length} leads</strong> sirf is browser cache me hain (PostgreSQL Database me save nahi hue). Dusre browser/device par bhi dikhne ke liye Database me save karein:
          </div>
          <Button
            size="sm"
            disabled={isSyncingLocalToDb}
            onClick={handleSyncLocalToBackend}
            className="bg-amber-600 hover:bg-amber-700 text-white flex-shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isSyncingLocalToDb ? "animate-spin" : ""}`} />
            {isSyncingLocalToDb ? "Saving..." : `Save ${unsyncedLocalLeads.length} to Database`}
          </Button>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-bold text-lg">
            👥
          </div>
          <div>
            <p className="text-xs uppercase font-semibold text-slate-400">
              Total WhatsApp Leads
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {isInquiriesLoading && metrics.total === 0 ? "..." : metrics.total}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">
              DB: {rawInquiriesList.length}
              {unsyncedLocalLeads.length > 0 ? ` • Local: ${unsyncedLocalLeads.length}` : ""}
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600 font-bold text-lg">
            ⚡
          </div>
          <div>
            <p className="text-xs uppercase font-semibold text-amber-600">
              New / Uncontacted
            </p>
            <p className="text-2xl font-bold text-slate-900">{metrics.newCount}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center text-purple-600 font-bold text-lg">
            💬
          </div>
          <div>
            <p className="text-xs uppercase font-semibold text-slate-400">
              In Discussion
            </p>
            <p className="text-2xl font-bold text-slate-900">
              {metrics.inDiscussion}
            </p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 font-bold text-lg">
            🏆
          </div>
          <div>
            <p className="text-xs uppercase font-semibold text-emerald-600">
              Orders Won
            </p>
            <p className="text-2xl font-bold text-slate-900">{metrics.wonCount}</p>
          </div>
        </div>
      </div>

      {/* Main Content Box */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden mb-8">
        {/* Filters & Search Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-slate-50/50">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by buyer name, phone, country, notes..."
              className="pl-9 bg-white border-slate-200 h-9 text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Stage filter */}
            <Select value={selectedStage} onValueChange={setSelectedStage}>
              <SelectTrigger className="h-9 w-[160px] bg-white border-slate-200 text-xs">
                <SelectValue placeholder="Filter Stage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Stages ({allLeads.length})</SelectItem>
                {PIPELINE_STAGES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {STAGE_CONFIG[st].icon} {st} (
                    {allLeads.filter((l) => l.pipelineStage === st).length})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Source filter */}
            <Select value={selectedSource} onValueChange={setSelectedSource}>
              <SelectTrigger className="h-9 w-[140px] bg-white border-slate-200 text-xs">
                <SelectValue placeholder="Filter Source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Sources</SelectItem>
                {uniqueSources.map((src) => (
                  <SelectItem key={src} value={src}>
                    {src}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Country filter */}
            <Select value={selectedCountry} onValueChange={setSelectedCountry}>
              <SelectTrigger className="h-9 w-[140px] bg-white border-slate-200 text-xs">
                <SelectValue placeholder="Filter Country" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="ALL">All Countries</SelectItem>
                {uniqueCountries.map((c) => (
                  <SelectItem key={c} value={c}>
                    {getCountryFlag(c)} {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Month filter */}
            <Select
              value={selectedMonth}
              onValueChange={(val) => {
                setSelectedMonth(val);
                if (val !== "ALL" && selectedDate && !selectedDate.startsWith(val)) {
                  setSelectedDate("");
                }
              }}
            >
              <SelectTrigger className="h-9 w-[145px] bg-white border-slate-200 text-xs">
                <Calendar className="w-3.5 h-3.5 mr-1 text-slate-400 flex-shrink-0" />
                <SelectValue placeholder="All Months" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Months</SelectItem>
                {uniqueMonths.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label} ({m.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Exact Date filter */}
            <div className="relative flex items-center">
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                title="Filter by exact saved date"
                className="h-9 w-[140px] bg-white border-slate-200 text-xs px-2.5"
              />
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  title="Clear date filter"
                  className="ml-1 text-xs text-slate-400 hover:text-slate-700 px-1"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Sort Order */}
            <Select
              value={sortBy}
              onValueChange={(val) => setSortBy(val as "newest" | "oldest" | "name_asc")}
            >
              <SelectTrigger className="h-9 w-[145px] bg-white border-slate-200 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 mr-1 text-slate-400 flex-shrink-0" />
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Latest First</SelectItem>
                <SelectItem value="oldest">Oldest First</SelectItem>
                <SelectItem value="name_asc">Name (A-Z)</SelectItem>
              </SelectContent>
            </Select>

            {(searchQuery ||
              selectedStage !== "ALL" ||
              selectedSource !== "ALL" ||
              selectedCountry !== "ALL" ||
              selectedMonth !== "ALL" ||
              selectedDate !== "" ||
              sortBy !== "newest") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedStage("ALL");
                  setSelectedSource("ALL");
                  setSelectedCountry("ALL");
                  setSelectedMonth("ALL");
                  setSelectedDate("");
                  setSortBy("newest");
                }}
                className="text-xs h-9 text-slate-500 hover:text-slate-800"
              >
                Reset
              </Button>
            )}

            {filteredLeads.length > 0 && (
              <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-1.5 rounded-md hidden md:inline-flex items-center gap-1.5 shadow-sm">
                <span>Page <strong className="text-slate-800 font-semibold">{currentPage}</strong> of <strong className="text-slate-800 font-semibold">{totalPages}</strong></span>
                <span className="text-slate-300">•</span>
                <span>{filteredLeads.length} leads</span>
              </span>
            )}
          </div>
        </div>

        {/* Leads Table */}
        {filteredLeads.length === 0 ? (
          <div className="py-16 text-center px-4">
            <div className="w-16 h-16 rounded-full bg-slate-100 mx-auto flex items-center justify-center text-2xl mb-3">
              💬
            </div>
            <h3 className="font-semibold text-slate-800 text-base mb-1">
              No WhatsApp Leads Found
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
              {searchQuery ||
              selectedStage !== "ALL" ||
              selectedSource !== "ALL" ||
              selectedCountry !== "ALL" ||
              selectedMonth !== "ALL" ||
              selectedDate !== ""
                ? "No leads matched your filter criteria. Try clearing search or date filters."
                : "Start managing WhatsApp leads by importing from Google Contacts or adding a lead manually."}
            </p>
            <div className="flex justify-center gap-3">
              <Button
                onClick={() => setIsImportModalOpen(true)}
                variant="outline"
                size="sm"
                className="border-emerald-500/40 text-emerald-700 bg-emerald-50/50"
              >
                <Upload className="w-4 h-4 mr-1.5" />
                Import Google Contacts
              </Button>
              <Button
                onClick={() => setIsAddModalOpen(true)}
                size="sm"
                className="bg-[#1A237E] text-white"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add First Lead
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto relative">
            <Table className="w-full text-left border-collapse">
              <TableHeader>
                <TableRow className="bg-slate-50/90 border-b border-slate-200">
                  <TableHead className="w-[180px] text-slate-800 font-bold text-xs py-3 pl-4">
                    Buyer &amp; Source
                  </TableHead>
                  <TableHead className="w-[130px] text-slate-800 font-bold text-xs py-3">
                    Country
                  </TableHead>
                  <TableHead className="w-[150px] text-slate-800 font-bold text-xs py-3">
                    WhatsApp Number
                  </TableHead>
                  <TableHead className="w-[130px] text-slate-800 font-bold text-xs py-3">
                    Pipeline Stage
                  </TableHead>
                  <TableHead className="w-[165px] max-w-[165px] text-slate-800 font-bold text-xs py-3">
                    Requirement &amp; Notes
                  </TableHead>
                  <TableHead
                    onClick={() => setSortBy((prev) => (prev === "newest" ? "oldest" : "newest"))}
                    className="w-[115px] text-slate-800 font-bold text-xs py-3 cursor-pointer select-none hover:bg-slate-100/80 transition-colors"
                    title="Click to toggle Latest / Oldest sorting"
                  >
                    <div className="inline-flex items-center gap-1">
                      <span>Saved Date</span>
                      {sortBy === "newest" ? (
                        <ArrowDown className="w-3 h-3 text-blue-600" />
                      ) : sortBy === "oldest" ? (
                        <ArrowUp className="w-3 h-3 text-blue-600" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      )}
                    </div>
                  </TableHead>
                  <TableHead className="w-[90px] text-slate-800 font-bold text-xs py-3">
                    Last Contact
                  </TableHead>
                  <TableHead className="w-[120px] text-right text-slate-800 font-bold text-xs py-3 pr-4 sticky right-0 bg-slate-50/95 backdrop-blur-sm z-10 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)]">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedLeads.map((lead) => {
                  const stageStyle =
                    STAGE_CONFIG[lead.pipelineStage] || STAGE_CONFIG["New"];
                  const isNew = lead.pipelineStage === "New";

                  return (
                    <TableRow
                      key={String(lead.id)}
                      className={`hover:bg-slate-50/80 transition-colors border-b border-slate-100 ${
                        isNew ? "bg-blue-50/20" : ""
                      }`}
                    >
                      {/* Buyer Name & Source */}
                      <TableCell className="align-middle py-2.5 pl-4">
                        <div
                          onClick={() => handleOpenEditModal(lead)}
                          className="font-semibold text-slate-900 text-xs flex items-center gap-1.5 truncate max-w-[165px] group/name cursor-pointer"
                          title="Click to edit Name & WhatsApp Number"
                        >
                          {isNew && (
                            <span
                              className="w-2 h-2 rounded-full bg-blue-500 animate-pulse flex-shrink-0"
                              title="New Uncontacted Lead"
                            />
                          )}
                          <span className="truncate group-hover/name:text-blue-600 group-hover/name:underline">
                            {lead.name}
                          </span>
                          <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover/name:opacity-100 text-blue-500 transition-opacity flex-shrink-0" />
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-medium border border-slate-200/50 truncate max-w-[140px]">
                            {lead.source}
                          </span>
                        </div>
                      </TableCell>

                      {/* Country (Dedicated Column with Flag) */}
                      <TableCell className="align-middle py-2.5">
                        <div
                          onClick={() => handleOpenEditModal(lead)}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-semibold bg-slate-100 hover:bg-slate-200/70 text-slate-800 border border-slate-200/60 max-w-[120px] truncate cursor-pointer transition-colors"
                          title="Click to edit Country & details"
                        >
                          <span className="text-sm leading-none flex-shrink-0">
                            {getCountryFlag(lead.country)}
                          </span>
                          <span className="truncate">{lead.country || "India"}</span>
                        </div>
                      </TableCell>

                      {/* WhatsApp / Phone */}
                      <TableCell className="align-middle py-2.5">
                        <div
                          onClick={() => handleOpenEditModal(lead)}
                          className="font-mono text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5 group/phone cursor-pointer"
                          title="Click to edit Name & WhatsApp Number"
                        >
                          <span className="group-hover/phone:text-blue-600 group-hover/phone:underline">
                            {formatPhoneNumber(lead.whatsapp)}
                          </span>
                          <Edit3 className="w-3 h-3 text-slate-300 opacity-0 group-hover/phone:opacity-100 text-blue-500 transition-opacity flex-shrink-0" />
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <a
                            href={`tel:${sanitizeWhatsAppNumber(lead.whatsapp)}`}
                            className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 hover:text-primary transition-colors"
                            title="Call Phone"
                          >
                            <PhoneCall className="w-2.5 h-2.5 text-slate-400" /> Call
                          </a>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(
                                sanitizeWhatsAppNumber(lead.whatsapp)
                              );
                              toast.success("Phone copied!");
                            }}
                            className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 hover:text-slate-600"
                            title="Copy number"
                          >
                            <Copy className="w-2.5 h-2.5" /> Copy
                          </button>
                        </div>
                      </TableCell>

                      {/* Pipeline Stage Select */}
                      <TableCell className="align-middle py-2.5">
                        <Select
                          value={lead.pipelineStage}
                          onValueChange={(val) =>
                            handleStageChange(lead, val as PipelineStage)
                          }
                        >
                          <SelectTrigger
                            className={`h-7 text-xs font-semibold border ${stageStyle.bg} ${stageStyle.text} ${stageStyle.border} rounded-md w-[120px]`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PIPELINE_STAGES.map((st) => (
                              <SelectItem key={st} value={st} className="text-xs">
                                {STAGE_CONFIG[st].icon} {st}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>

                      {/* Requirement & Notes Preview */}
                      <TableCell className="align-middle py-2.5 max-w-[165px]">
                        <div
                          onClick={() => {
                            setActiveLeadForNotes(lead);
                            setTempNotes(lead.notes || "");
                            setIsNotesModalOpen(true);
                          }}
                          className="cursor-pointer group max-w-[155px]"
                          title={lead.requirement ? `${lead.requirement}${lead.notes ? ` — ${lead.notes}` : ""}` : "Click to view/edit notes"}
                        >
                          {lead.requirement && (
                            <p className="text-xs text-slate-700 font-medium truncate">
                              {lead.requirement}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500 truncate italic group-hover:text-primary transition-colors flex items-center gap-1">
                            <FileText className="w-2.5 h-2.5 flex-shrink-0 text-slate-400" />
                            <span className="truncate">
                              {lead.notes ? lead.notes : "Add notes..."}
                            </span>
                          </p>
                        </div>
                      </TableCell>

                      {/* Saved Date */}
                      <TableCell className="align-middle py-2.5 whitespace-nowrap">
                        {(() => {
                          const d = new Date(lead.createdAt);
                          if (Number.isNaN(d.getTime())) {
                            return <span className="text-[11px] text-slate-400 italic">—</span>;
                          }
                          return (
                            <div className="flex flex-col">
                              <span className="text-xs font-medium text-slate-700">
                                {d.toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {d.toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                          );
                        })()}
                      </TableCell>

                      {/* Last Contacted */}
                      <TableCell className="align-middle py-2.5 text-xs text-slate-500">
                        {lead.lastContactedAt ? (
                          <div className="flex items-center gap-1 text-slate-600 text-[11px]">
                            <Clock className="w-3 h-3 text-slate-400 flex-shrink-0" />
                            <span className="truncate">
                              {new Date(lead.lastContactedAt).toLocaleDateString(
                                undefined,
                                { month: "short", day: "numeric" }
                              )}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">
                            Never
                          </span>
                        )}
                      </TableCell>

                      {/* Actions: Direct WhatsApp Chat, Edit & Delete (Sticky Right) */}
                      <TableCell className="align-middle py-2.5 text-right pr-4 sticky right-0 bg-white/95 backdrop-blur-sm z-10 shadow-[-4px_0_6px_-2px_rgba(0,0,0,0.06)]">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            onClick={() => handleOpenWhatsApp(lead)}
                            size="sm"
                            className="bg-[#25D366] hover:bg-[#20ba59] text-white font-semibold text-xs h-7 px-2.5 shadow-sm rounded-md flex items-center gap-1 flex-shrink-0"
                            title="Single-click to open chat on WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5 fill-current" />
                            Chat
                          </Button>

                          <button
                            onClick={() => handleOpenEditModal(lead)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors flex-shrink-0"
                            title="Edit Name, Phone & Details"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleDeleteLead(lead)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors flex-shrink-0"
                            title="Delete Lead"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            {/* Pagination Controls Bar */}
            {filteredLeads.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-slate-50/90 border-t border-slate-200 text-xs select-none">
                <div className="flex items-center gap-3 text-slate-600">
                  <span>
                    Showing{" "}
                    <strong className="text-slate-900 font-semibold">
                      {(currentPage - 1) * pageSize + 1}
                    </strong>{" "}
                    to{" "}
                    <strong className="text-slate-900 font-semibold">
                      {Math.min(currentPage * pageSize, filteredLeads.length)}
                    </strong>{" "}
                    of{" "}
                    <strong className="text-slate-900 font-semibold">
                      {filteredLeads.length}
                    </strong>{" "}
                    leads
                  </span>
                  <span className="text-slate-300">|</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500">Per page:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="h-7 text-xs bg-white border border-slate-200 rounded px-2 py-0.5 text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer shadow-sm"
                    >
                      <option value={20}>20 leads</option>
                      <option value={50}>50 leads</option>
                      <option value={100}>100 leads</option>
                    </select>
                  </div>
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage(1)}
                    className="h-7 w-7 p-0 text-slate-600 disabled:opacity-40"
                    title="First Page"
                  >
                    <ChevronsLeft className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2.5 text-xs flex items-center gap-1 text-slate-600 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Prev
                  </Button>

                  {/* Page Numbers */}
                  <div className="flex items-center gap-1 mx-1">
                    {pageNumbers.map((p, idx) =>
                      p === "..." ? (
                        <span key={`dots-${idx}`} className="px-1.5 text-slate-400 font-medium select-none">
                          ...
                        </span>
                      ) : (
                        <Button
                          key={`page-${p}`}
                          variant={currentPage === p ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCurrentPage(Number(p))}
                          className={`h-7 min-w-[28px] px-2 text-xs font-semibold ${
                            currentPage === p
                              ? "bg-[#1A237E] hover:bg-[#111868] text-white shadow-sm"
                              : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {p}
                        </Button>
                      )
                    )}
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="h-7 px-2.5 text-xs flex items-center gap-1 text-slate-600 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    className="h-7 w-7 p-0 text-slate-600 disabled:opacity-40"
                    title="Last Page"
                  >
                    <ChevronsRight className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL: Import Google Contacts */}
      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
              <span className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-lg">
                📥
              </span>
              Import Contacts from Google Contacts
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500">
              Export contacts from Google Contacts (contacts.google.com) as a CSV or vCard, or paste them directly below.
            </DialogDescription>
          </DialogHeader>

          {/* How to export guide banner */}
          <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <p className="font-semibold text-slate-800 flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              How to Export from Google Contacts:
            </p>
            <ol className="list-decimal pl-5 space-y-1 text-slate-600">
              <li>
                Open{" "}
                <a
                  href="https://contacts.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline font-medium inline-flex items-center gap-0.5"
                >
                  contacts.google.com <ExternalLink className="w-2.5 h-2.5" />
                </a>{" "}
                on your phone or computer.
              </li>
              <li>
                Click <strong>Export</strong> in the left sidebar (or under settings).
              </li>
              <li>
                Choose <strong>Google CSV</strong> or <strong>vCard</strong> (for iOS/Android), then click Export.
              </li>
              <li>Upload that downloaded file right here!</li>
            </ol>
          </div>

          {/* Import Tabs */}
          <div className="flex border-b border-slate-200 mt-2">
            <button
              onClick={() => setImportTab("file")}
              className={`pb-2.5 px-4 font-semibold text-sm border-b-2 transition-colors ${
                importTab === "file"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Upload CSV or vCard (.vcf)
            </button>
            <button
              onClick={() => setImportTab("paste")}
              className={`pb-2.5 px-4 font-semibold text-sm border-b-2 transition-colors ${
                importTab === "paste"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              Paste Numbers / Text
            </button>
          </div>

          {importTab === "file" ? (
            <div className="py-4 space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-emerald-500/40 hover:border-emerald-500 bg-emerald-50/20 hover:bg-emerald-50/40 p-8 rounded-xl text-center cursor-pointer transition-all"
              >
                <Upload className="w-10 h-10 text-emerald-600 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-slate-800 text-sm">
                  Click to select Google Contacts CSV or vCard (.vcf)
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Supports Google CSV, vCard (.vcf), or any Excel CSV file
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv, .vcf, .vcard, text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) parseGoogleContactsFile(file);
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="py-4 space-y-3">
              <label className="text-xs font-semibold text-slate-700">
                Paste Contact Names &amp; Phone Numbers (one per line):
              </label>
              <Textarea
                rows={5}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder="Example:&#10;Rahul Sharma, +91 9876543210, India&#10;Aisha Al-Mansoor, +971 501234567, UAE&#10;9829012345"
                className="font-mono text-xs"
              />
              <Button
                type="button"
                onClick={parsePastedText}
                size="sm"
                variant="outline"
                className="w-full text-xs"
              >
                Parse Pasted Contacts
              </Button>
            </div>
          )}

          {/* Preview of Parsed Contacts */}
          {parsedImportList.length > 0 && (
            <div className="border border-slate-200 rounded-lg p-3 bg-white space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Ready to Import: {parsedImportList.length} Contacts
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Initial Stage:</span>
                  <Select
                    value={importDefaultStage}
                    onValueChange={(v) =>
                      setImportDefaultStage(v as PipelineStage)
                    }
                  >
                    <SelectTrigger className="h-7 w-[120px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PIPELINE_STAGES.map((s) => (
                        <SelectItem key={s} value={s} className="text-xs">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Sample preview table with editable names and removal */}
              <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                <span>Previewing first {Math.min(parsedImportList.length, 50)} contacts (names can be edited directly):</span>
                <button
                  type="button"
                  onClick={() => setParsedImportList([])}
                  className="text-red-600 hover:text-red-700 underline font-medium"
                >
                  Clear All
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg text-xs">
                <table className="w-full">
                  <thead className="bg-slate-50 border-b text-[11px] text-slate-600 sticky top-0 z-10 shadow-sm">
                    <tr>
                      <th className="p-2 text-left font-semibold">Contact / Buyer Name</th>
                      <th className="p-2 text-left font-semibold">Phone (WhatsApp)</th>
                      <th className="p-2 text-left font-semibold">Country</th>
                      <th className="p-2 text-center font-semibold w-10">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedImportList.slice(0, 50).map((c, i) => (
                      <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-1.5">
                          <Input
                            className="h-7 text-xs font-medium py-1 px-2 border-slate-200 bg-white"
                            value={c.name}
                            onChange={(e) => {
                              const updated = [...parsedImportList];
                              updated[i] = { ...updated[i], name: e.target.value };
                              setParsedImportList(updated);
                            }}
                          />
                        </td>
                        <td className="p-1.5 font-mono text-slate-700 text-xs">
                          {c.whatsapp}
                        </td>
                        <td className="p-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700">
                            {c.country || "India"}
                          </span>
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            title="Remove from import"
                            onClick={() => {
                              const updated = parsedImportList.filter((_, idx) => idx !== i);
                              setParsedImportList(updated);
                            }}
                            className="text-slate-400 hover:text-red-600 p-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedImportList.length > 50 && (
                <p className="text-[11px] text-slate-400 text-center font-medium">
                  ...and {parsedImportList.length - 50} more contacts ready for 1-click import.
                </p>
              )}
            </div>
          )}

          <DialogFooter className="mt-4 flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsImportModalOpen(false);
                setParsedImportList([]);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={parsedImportList.length === 0 || isImporting}
              onClick={handleExecuteImport}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
            >
              {isImporting
                ? "Importing..."
                : `Confirm Import (${parsedImportList.length})`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Add Single Lead Manually */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900">
              Add New WhatsApp Lead
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Enter buyer contact information to start managing communication.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddLeadSubmit} className="space-y-3.5 py-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">
                Buyer / Business Name *
              </label>
              <Input
                required
                value={newLeadForm.name}
                onChange={(e) =>
                  setNewLeadForm({ ...newLeadForm, name: e.target.value })
                }
                placeholder="e.g. Priya Sharma (Dubai Boutique)"
                className="mt-1 h-9 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">
                WhatsApp Phone Number *
              </label>
              <Input
                required
                value={newLeadForm.whatsapp}
                onChange={(e) =>
                  setNewLeadForm({ ...newLeadForm, whatsapp: e.target.value })
                }
                placeholder="e.g. +91 9876543210 or 9876543210"
                className="mt-1 h-9 text-sm font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-0.5">
                Indian 10-digit numbers automatically formatted to +91.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Country / City
                </label>
                <Input
                  value={newLeadForm.country}
                  onChange={(e) =>
                    setNewLeadForm({ ...newLeadForm, country: e.target.value })
                  }
                  placeholder="e.g. UAE, USA, India"
                  className="mt-1 h-9 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Lead Source
                </label>
                <Select
                  value={newLeadForm.source}
                  onValueChange={(v) =>
                    setNewLeadForm({ ...newLeadForm, source: v })
                  }
                >
                  <SelectTrigger className="mt-1 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WhatsApp Direct">WhatsApp Direct</SelectItem>
                    <SelectItem value="Website Inquiry">Website Inquiry</SelectItem>
                    <SelectItem value="Instagram DM">Instagram DM</SelectItem>
                    <SelectItem value="Google Contacts">Google Contacts</SelectItem>
                    <SelectItem value="Trade Show / Exhibition">Trade Show</SelectItem>
                    <SelectItem value="Phone Referral">Phone Referral</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">
                Initial Pipeline Stage
              </label>
              <Select
                value={newLeadForm.pipelineStage}
                onValueChange={(v) =>
                  setNewLeadForm({
                    ...newLeadForm,
                    pipelineStage: v as PipelineStage,
                  })
                }
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PIPELINE_STAGES.map((st) => (
                    <SelectItem key={st} value={st} className="text-xs">
                      {STAGE_CONFIG[st].icon} {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">
                Jewellery Requirement / Initial Notes
              </label>
              <Textarea
                rows={2}
                value={newLeadForm.requirement}
                onChange={(e) =>
                  setNewLeadForm({ ...newLeadForm, requirement: e.target.value })
                }
                placeholder="e.g. Interested in Kundan bridal necklace sets, MOQ 100 pcs"
                className="mt-1 text-xs"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[#1A237E] hover:bg-[#111868] text-white"
              >
                Save Lead
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: View / Edit Notes */}
      <Dialog open={isNotesModalOpen} onOpenChange={setIsNotesModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              Notes for {activeLeadForNotes?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Log conversation notes, order specifications, or quotation details.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {activeLeadForNotes?.requirement && (
              <div className="bg-slate-50 p-2.5 rounded-lg border text-xs">
                <span className="font-semibold text-slate-700">
                  Initial Requirement:
                </span>
                <p className="text-slate-600 mt-0.5">
                  {activeLeadForNotes.requirement}
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700">
                CRM Notes / Follow-up Logs:
              </label>
              <Textarea
                rows={5}
                value={tempNotes}
                onChange={(e) => setTempNotes(e.target.value)}
                placeholder="Write discussion notes here (e.g. Sent sample photos on WhatsApp, agreed on 50 units MOQ, awaiting payment details...)"
                className="mt-1 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsNotesModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveNotes}
              className="bg-[#1A237E] hover:bg-[#111868] text-white"
            >
              Save Notes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Manage Quick WhatsApp Templates */}
      <Dialog
        open={isTemplateModalOpen}
        onOpenChange={setIsTemplateModalOpen}
      >
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              Quick WhatsApp Message Templates
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Customize standard 1-click messages sent to WhatsApp buyers. Use {"{name}"} to auto-fill buyer name.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {templates.map((tpl, idx) => (
              <div
                key={tpl.id}
                className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-800">
                    {tpl.title}
                  </span>
                  <label className="text-[11px] text-slate-500 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="defaultTemplate"
                      checked={selectedTemplateId === tpl.id}
                      onChange={() => setSelectedTemplateId(tpl.id)}
                    />
                    Default 1-Click Template
                  </label>
                </div>
                <Textarea
                  rows={3}
                  value={tpl.text}
                  onChange={(e) => {
                    const newTpls = [...templates];
                    newTpls[idx].text = e.target.value;
                    setTemplates(newTpls);
                  }}
                  className="bg-white text-xs"
                />
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={() => {
                setIsTemplateModalOpen(false);
                toast.success("Templates updated successfully!");
              }}
              className="bg-[#1A237E] text-white"
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: WhatsApp Auto-Sync & Unsaved Leads Extractor */}
      <Dialog
        open={isAutoSyncModalOpen}
        onOpenChange={setIsAutoSyncModalOpen}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <span className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-lg">
                ⚡
              </span>
              WhatsApp Auto-Sync &amp; Unsaved Leads Extractor
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Automatically import unsaved numbers and incoming messages mentioning &quot;Gemora Global&quot; directly into your CRM.
            </DialogDescription>
          </DialogHeader>

          {/* Tabs */}
          <div className="flex border-b border-slate-200 mt-2">
            <button
              onClick={() => setAutoSyncTab("bookmarklet")}
              className={`pb-2.5 px-4 font-semibold text-xs border-b-2 transition-colors flex items-center gap-1.5 ${
                autoSyncTab === "bookmarklet"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              WhatsApp Web 1-Click Sync (Recommended)
            </button>
            <button
              onClick={() => setAutoSyncTab("paste")}
              className={`pb-2.5 px-4 font-semibold text-xs border-b-2 transition-colors flex items-center gap-1.5 ${
                autoSyncTab === "paste"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Paste Chats / Unsaved Numbers
            </button>
            <button
              onClick={() => setAutoSyncTab("webhook")}
              className={`pb-2.5 px-4 font-semibold text-xs border-b-2 transition-colors flex items-center gap-1.5 ${
                autoSyncTab === "webhook"
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              24/7 Cloud Webhook
            </button>
          </div>

          {/* TAB 1: WhatsApp Web 1-Click Sync */}
          {autoSyncTab === "bookmarklet" && (
            <div className="py-3 space-y-4 text-xs">
              {/* PRIMARY METHOD: WhatsApp Web Console Script */}
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4 rounded-xl border border-emerald-200 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                      <span className="p-1 bg-emerald-600 text-white rounded text-xs">Method 1</span>
                      WhatsApp Web Script (Fastest &amp; 100% Guaranteed):
                    </h4>
                    <p className="text-slate-600 text-xs mt-1">
                      Run this directly on <strong>web.whatsapp.com</strong> to scan all unsaved numbers &amp; &quot;Gemora Global&quot; texts.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 flex-shrink-0 shadow"
                    onClick={() => {
                      navigator.clipboard.writeText(WHATSAPP_SYNC_CONSOLE_SCRIPT);
                      toast.success("Script copied! Now paste into WhatsApp Web Console (F12) and press Enter.");
                    }}
                  >
                    <Copy className="w-4 h-4 mr-1.5" />
                    📋 Copy WhatsApp Web Script
                  </Button>
                </div>

                <div className="bg-white p-3 rounded-lg border border-emerald-200 space-y-1.5 text-slate-700 text-xs">
                  <p className="font-semibold text-slate-900">How to run in 3 quick steps:</p>
                  <ol className="list-decimal pl-5 space-y-1 text-slate-600">
                    <li>
                      Open <strong>[web.whatsapp.com](https://web.whatsapp.com)</strong> in Chrome / Edge / Brave.
                    </li>
                    <li>
                      Press <strong>F12</strong> on your keyboard (or Right-Click anywhere on WhatsApp Web &rarr; click <strong>Inspect</strong> &rarr; click <strong>Console</strong> tab).
                    </li>
                    <li>
                      Click the green <strong>&quot;📋 Copy WhatsApp Web Script&quot;</strong> button above, then in the WhatsApp Console press <strong>Ctrl + V</strong> and hit <strong>Enter</strong>!
                    </li>
                  </ol>
                  <p className="text-[11px] text-emerald-800 pt-1">
                    ⚡ <em>A gold notification will pop up on WhatsApp Web scanning chats, and all unsaved numbers + &quot;Gemora Global&quot; messages will be saved into CRM immediately!</em>
                  </p>
                </div>
              </div>

              {/* SECONDARY METHOD: Browser Bookmarklet */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <span className="p-1 bg-[#1A237E] text-white rounded text-xs">Method 2</span>
                      Permanent Browser Bookmark (1-Click Sync):
                    </h4>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      Modern Chrome blocks dragging bookmark links, so create the bookmark manually once:
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-8 flex-shrink-0 border-slate-300"
                    onClick={() => {
                      navigator.clipboard.writeText(WHATSAPP_SYNC_BOOKMARKLET_HREF);
                      toast.success("Bookmark URL copied! Create a new bookmark in Chrome and paste this in the URL field.");
                    }}
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" />
                    Copy Bookmark URL
                  </Button>
                </div>

                <ol className="list-decimal pl-5 space-y-1.5 text-slate-600 text-xs">
                  <li>
                    Press <strong>Ctrl + Shift + B</strong> to show your browser Bookmarks Bar.
                  </li>
                  <li>
                    Right-click on the Bookmarks Bar &rarr; click <strong>&quot;Add page...&quot;</strong> (or &quot;Add bookmark&quot;).
                  </li>
                  <li>
                    <strong>Name:</strong> <code>⚡ Gemora CRM Sync</code>
                  </li>
                  <li>
                    <strong>URL:</strong> Click <strong>&quot;Copy Bookmark URL&quot;</strong> button above and paste (<code>Ctrl + V</code>) into the URL box, then click <strong>Save</strong>.
                  </li>
                  <li>
                    Now open <strong>web.whatsapp.com</strong> and click the <strong>&quot;⚡ Gemora CRM Sync&quot;</strong> bookmark in your bookmarks bar anytime to sync!
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 2: Paste WhatsApp Chats / Unsaved Numbers */}
          {autoSyncTab === "paste" && (
            <div className="py-3 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-800 block mb-1">
                  Paste WhatsApp Chat Text, Exported Chats, or Unsaved Numbers:
                </label>
                <p className="text-[11px] text-slate-500 mb-2">
                  You can copy chat logs from phone or desktop WhatsApp, or paste any list of phone numbers. The scanner automatically detects phone numbers, country, and messages mentioning &quot;Gemora Global&quot;.
                </p>
                <Textarea
                  rows={6}
                  value={autoSyncPasteText}
                  onChange={(e) => setAutoSyncPasteText(e.target.value)}
                  placeholder="Example:&#10;+91 98765 43210: Hi Gemora Global, I need latest bridal catalog&#10;+33 7 44 56 48 69: Do you ship imitation jewellery to Paris?&#10;+94750523021&#10;[25/11/26] +971 50 123 4567: Please share quotation"
                  className="font-mono text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAutoSyncPasteText("")}
                >
                  Clear
                </Button>
                <Button
                  type="button"
                  disabled={!autoSyncPasteText.trim() || isAutoSyncing}
                  onClick={handleAutoSyncPastedChats}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                >
                  {isAutoSyncing ? "Scanning & Syncing..." : "⚡ Auto-Detect & Import Unsaved Leads"}
                </Button>
              </div>
            </div>
          )}

          {/* TAB 3: 24/7 Cloud Webhook */}
          {autoSyncTab === "webhook" && (
            <div className="py-3 space-y-3.5 text-xs text-slate-600">
              <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-200">
                <h4 className="font-bold text-blue-900 text-xs flex items-center gap-1.5 mb-1">
                  <Globe className="w-4 h-4 text-blue-600" />
                  24/7 Automated Cloud Webhook Receiver
                </h4>
                <p className="text-blue-800 text-[11px]">
                  If you use Meta WhatsApp Business Cloud API, Twilio, Wasapi, or automation tools (like n8n, Make, or Zapier), any incoming message sent to your WhatsApp Business number can be automatically pushed to this CRM in real time 24/7.
                </p>
              </div>

              <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[11px] font-semibold text-slate-700">Webhook Receiver URL:</span>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      readOnly
                      value="https://gemora-global-2.onrender.com/api/inquiries/webhook"
                      className="bg-white border rounded px-2.5 py-1 text-xs font-mono w-full text-slate-800 select-all"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs flex-shrink-0"
                      onClick={() => {
                        navigator.clipboard.writeText("https://gemora-global-2.onrender.com/api/inquiries/webhook");
                        toast.success("Webhook URL copied!");
                      }}
                    >
                      <Copy className="w-3 h-3 mr-1" />
                      Copy
                    </Button>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-700">Meta Webhook Verify Token:</span>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      readOnly
                      value="gemora_whatsapp_webhook_2026"
                      className="bg-white border rounded px-2.5 py-1 text-xs font-mono w-full text-slate-800 select-all"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs flex-shrink-0"
                      onClick={() => {
                        navigator.clipboard.writeText("gemora_whatsapp_webhook_2026");
                        toast.success("Token copied!");
                      }}
                    >
                      <Copy className="w-3 h-3 mr-1" />
                      Copy
                    </Button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-slate-600 bg-white p-3 rounded-lg border text-[11px]">
                <p className="font-semibold text-slate-800">
                  ⚡ How Automatic Message Capture Works:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    When an unsaved buyer sends a message mentioning <strong>&quot;Gemora Global&quot;</strong>, the CRM marks the source as <strong>&quot;WhatsApp (Gemora Global Text)&quot;</strong>.
                  </li>
                  <li>
                    Their phone number country is automatically detected from the dial code.
                  </li>
                  <li>
                    The lead appears at the top of your CRM with a pulsing blue badge for immediate follow-up.
                  </li>
                </ul>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAutoSyncModalOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: Edit Lead (Name, WhatsApp Number, Country, Requirement, Stage) */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <span className="p-1.5 bg-blue-100 text-blue-700 rounded-lg text-base">
                ✏️
              </span>
              Edit Lead Details
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Update buyer name, WhatsApp phone number, country, and requirement details.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveEditLead();
            }}
            className="space-y-3.5 py-2"
          >
            {/* Buyer Name */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Buyer / Customer Name <span className="text-rose-500">*</span>
              </label>
              <Input
                required
                value={editForm.name}
                onChange={(e) =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
                placeholder="e.g. Pooja Sharma / Dubai Boutique"
                className="text-xs h-9"
              />
            </div>

            {/* WhatsApp / Phone Number */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  WhatsApp / Phone Number <span className="text-rose-500">*</span>
                </label>
                {editForm.whatsapp && (
                  <span className="text-[11px] font-mono text-slate-500">
                    Preview: {formatPhoneNumber(editForm.whatsapp)}
                  </span>
                )}
              </div>
              <Input
                required
                value={editForm.whatsapp}
                onChange={(e) => {
                  const val = e.target.value;
                  const detected = detectCountryFromPhone(val);
                  setEditForm({
                    ...editForm,
                    whatsapp: val,
                    country: detected && detected !== "International" ? detected : editForm.country,
                  });
                }}
                placeholder="e.g. +91 98765 43210 or +971 50 123 4567"
                className="text-xs h-9 font-mono"
              />
            </div>

            {/* Country & Pipeline Stage in 2 Columns */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Country ({getCountryFlag(editForm.country)})
                </label>
                <Input
                  value={editForm.country}
                  onChange={(e) =>
                    setEditForm({ ...editForm, country: e.target.value })
                  }
                  placeholder="e.g. India, UAE, USA"
                  className="text-xs h-9"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Pipeline Stage
                </label>
                <Select
                  value={editForm.pipelineStage}
                  onValueChange={(val) =>
                    setEditForm({
                      ...editForm,
                      pipelineStage: val as PipelineStage,
                    })
                  }
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PIPELINE_STAGES.map((st) => (
                      <SelectItem key={st} value={st} className="text-xs">
                        {STAGE_CONFIG[st].icon} {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Requirement / Inquiry Details */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Inquiry Requirement / Message
              </label>
              <Textarea
                rows={3}
                value={editForm.requirement}
                onChange={(e) =>
                  setEditForm({ ...editForm, requirement: e.target.value })
                }
                placeholder="Customer requirement, designs requested, catalog, etc."
                className="text-xs font-sans"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-[#1A237E] hover:bg-[#111868] text-white font-medium"
              >
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
