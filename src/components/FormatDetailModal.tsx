import { useState } from "react";
import {
  FileText,
  X,
  Printer,
  Download,
  Calendar,
  Clock,
  ShieldCheck,
  Building2,
  CheckCircle2,
  Share2,
} from "lucide-react";
import type { QualityRecord } from "../data/qualityRecords";

type Props = {
  record: QualityRecord | null;
  categoryName: string;
  onClose: () => void;
};

export default function FormatDetailModal({ record, categoryName, onClose }: Props) {
  const [downloaded, setDownloaded] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!record) return null;

  const handleSimulateDownload = () => {
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(`${record.refNo}: ${record.description}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn font-jakarta">
      <div
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#0f2240] to-[#1b365d] px-6 py-5 text-white flex items-start justify-between">
          <div className="flex items-start gap-4 pr-4">
            <div className="p-3 bg-white/10 rounded-2xl border border-white/15 shrink-0 mt-0.5">
              <FileText className="w-6 h-6 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-sky-400/20 border border-sky-300/30 text-sky-200 text-[10px] font-bold uppercase tracking-wider">
                  Ref: {record.refNo}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                  Controlled QMS Format
                </span>
              </div>
              <h2 className="text-xl font-black text-white leading-snug">
                {record.description}
              </h2>
              <p className="text-xs font-semibold text-slate-300 mt-1 flex items-center gap-1.5">
                <Building2 size={13} className="text-sky-300" />
                Department: {categoryName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                Sr. No.
              </p>
              <p className="text-base font-extrabold text-slate-800 mt-0.5">
                #{String(record.srNo).padStart(2, "0")}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                Revision
              </p>
              <p className="text-base font-extrabold text-[#1b365d] mt-0.5">
                Rev {record.revisionNo}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Calendar size={11} /> Effective
              </p>
              <p className="text-sm font-bold text-slate-700 mt-0.5">
                {record.revDate}
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-2xl">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Clock size={11} /> Retention
              </p>
              <p className="text-xs font-extrabold text-emerald-700 mt-0.5 truncate">
                {record.retentionPeriod}
              </p>
            </div>
          </div>

          {/* Format Specification Overview */}
          <div className="border border-slate-200 rounded-2xl p-5 bg-gradient-to-br from-slate-50/50 to-white">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1b365d]" />
              Document Control & Audit Guidelines
            </h3>
            <ul className="space-y-2.5 text-xs font-semibold text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>Verified under ISO 9001:2015 Quality Management System standards.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>Format must be filled by designated quality engineers or department leads.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>Mandatory retention period: <strong>{record.retentionPeriod}</strong> from record creation date.</span>
              </li>
            </ul>
          </div>

          {/* Quick Preview Simulation Box */}
          <div className="border border-dashed border-slate-300 rounded-2xl p-4 bg-slate-50/70 text-center">
            <p className="text-xs font-bold text-slate-600">
              Interactive Digital Format Entry Form
            </p>
            <p className="text-[11px] font-medium text-slate-400 mt-1">
              Click below to export template or launch digital entry workflow.
            </p>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
          >
            <Share2 size={14} />
            {copied ? "Copied!" : "Share Ref"}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleSimulateDownload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-extrabold hover:bg-slate-100 transition-all shadow-sm"
            >
              {downloaded ? (
                <>
                  <CheckCircle2 size={15} className="text-emerald-600" />
                  Downloaded
                </>
              ) : (
                <>
                  <Download size={15} />
                  Export PDF
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1b365d] text-white text-xs font-extrabold hover:bg-[#152c4f] transition-all shadow-sm"
            >
              <Printer size={15} />
              Print Format
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
