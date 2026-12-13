import { useState } from 'react';
import { Info, Copy, Check, MessageCircle } from 'lucide-react';
import { useWhatsApp } from './WhatsAppWidget';

interface PreparedSubmissionCardProps {
  title: string;
  summaryText: string;
  whatsappLabel: string;
  onEdit: () => void;
}

export function PreparedSubmissionCard({
  title,
  summaryText,
  whatsappLabel,
  onEdit,
}: PreparedSubmissionCardProps) {
  const { openWhatsApp } = useWhatsApp();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="bg-[#F7F9FB] border border-[#1264A0]/40 p-6 sm:p-8 space-y-5">
      <div className="flex items-start gap-3">
        <Info className="w-5 h-5 text-[#1264A0] shrink-0 mt-0.5" />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1264A0]">
            Backend Integration Pending
          </p>
          <h3 className="font-heading text-2xl font-bold tracking-[-0.015em] text-[#1C2733] mt-1">{title}</h3>
          <p className="text-[14px] text-[#55565A] mt-1.5 leading-relaxed">
            Because no live form API endpoint is connected yet in{' '}
            <code className="text-[12px] bg-white px-1.5 py-0.5 border border-[#E2E8EF]">
              siteConfig.enquiryBackend.endpointUrl
            </code>
            , this submission has not been transmitted to a server. You can copy your validated
            summary or send it directly via WhatsApp below.
          </p>
        </div>
      </div>

      <pre className="bg-white border border-[#E2E8EF] p-4 text-[13px] text-[#1C2733] whitespace-pre-wrap font-sans leading-relaxed">
        {summaryText}
      </pre>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#1264A0] text-[#1264A0] hover:bg-[#1264A0] hover:text-white text-[13px] font-semibold rounded-[2px] transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {copied ? 'Copied Summary' : 'Copy Summary'}
        </button>

        <button
          type="button"
          onClick={() => openWhatsApp(summaryText, whatsappLabel)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1264A0] hover:bg-[#164B78] text-white text-[13px] font-semibold rounded-[2px] transition-colors cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          Send via WhatsApp
        </button>

        <button
          type="button"
          onClick={onEdit}
          className="px-4 py-2.5 text-[13px] font-medium text-[#55565A] hover:text-[#1C2733] cursor-pointer"
        >
          Edit Form
        </button>
      </div>
    </div>
  );
}
