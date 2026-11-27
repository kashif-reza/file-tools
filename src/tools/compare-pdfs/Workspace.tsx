import { AlertCircle, GitCompare, Loader2, Sparkles } from "lucide-react";

import { useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { comparePdfBuffers, generateSampleComparisonPdfPair, type PdfComparisonResult } from "@/lib/release2-tools";



function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const ab = await file.arrayBuffer();
  return new Uint8Array(ab);
}

// ============================================================================
// 6. COMPARE TWO PDFS
// ============================================================================

function ComparePdfsTool() {
  const [filesA, setFilesA] = useState<File[]>([]);
  const [filesB, setFilesB] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comparison, setComparison] = useState<PdfComparisonResult | null>(null);

  const fileA = filesA[0] ?? null;
  const fileB = filesB[0] ?? null;

  const handleLoadSamplePair = async () => {
    setError(null);
    setComparison(null);
    const { pdfA, pdfB } = await generateSampleComparisonPdfPair();
    const fA = new File([uint8ToBlob(pdfA, "application/pdf")], "service-agreement-v1.pdf", {
      type: "application/pdf",
    });
    const fB = new File([uint8ToBlob(pdfB, "application/pdf")], "service-agreement-v2.pdf", {
      type: "application/pdf",
    });
    setFilesA([fA]);
    setFilesB([fB]);

    const res = await comparePdfBuffers(pdfA, pdfB);
    setComparison(res);
  };

  const handleCompare = async () => {
    if (!fileA || !fileB) {
      setError("Please select both Original PDF (Document A) and Revised PDF (Document B).");
      return;
    }
    setError(null);
    setProcessing(true);
    try {
      const [bytesA, bytesB] = await Promise.all([
        readFileAsUint8Array(fileA),
        readFileAsUint8Array(fileB),
      ]);
      const res = await comparePdfBuffers(bytesA, bytesB);
      if (!res.ok) {
        setError(res.error ?? "Could not compare PDF documents.");
      } else {
        setComparison(res);
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Compare two PDF versions page-by-page to inspect text additions, removals, and page
          geometry differences.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSamplePair()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample PDF Pair (v1 vs v2)
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <FileDropzone
          label="Original PDF (Document A)"
          description="Drop baseline .pdf file here"
          accept=".pdf,application/pdf"
          validation={{ allowedExtensions: ["pdf"], maxSizeBytes: 50 * 1024 * 1024 }}
          files={filesA}
          onFilesChange={(next) => {
            setFilesA(next);
            setComparison(null);
          }}
        />
        <FileDropzone
          label="Revised PDF (Document B)"
          description="Drop updated .pdf file here"
          accept=".pdf,application/pdf"
          validation={{ allowedExtensions: ["pdf"], maxSizeBytes: 50 * 1024 * 1024 }}
          files={filesB}
          onFilesChange={(next) => {
            setFilesB(next);
            setComparison(null);
          }}
        />
      </div>

      {(fileA || fileB) && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!fileA || !fileB || processing}
            onClick={() => void handleCompare()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Comparing PDFs...
              </>
            ) : (
              <>
                <GitCompare className="h-4 w-4" aria-hidden /> Compare PDFs Now
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {comparison && (
        <div className="space-y-5 rounded-3xl border bg-card p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">Content Similarity</p>
              <p className="mt-1 font-mono text-2xl font-bold text-foreground">
                {comparison.similarityPercent}%
              </p>
            </div>
            <div className="rounded-2xl border bg-muted/30 p-4">
              <p className="text-xs font-semibold text-muted-foreground">Page Count (A vs B)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-foreground">
                {comparison.pageCountA} vs {comparison.pageCountB}
              </p>
            </div>
            <div className="rounded-2xl border bg-emerald-500/10 p-4">
              <p className="text-xs font-semibold text-emerald-700">Added Lines</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700">
                +{comparison.totalAddedLines}
              </p>
            </div>
            <div className="rounded-2xl border bg-rose-500/10 p-4">
              <p className="text-xs font-semibold text-rose-700">Removed Lines</p>
              <p className="mt-1 font-mono text-2xl font-bold text-rose-700">
                -{comparison.totalRemovedLines}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {comparison.pages.map((p) => (
              <div key={p.pageNumber} className="rounded-2xl border bg-muted/20 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-foreground">
                      Page {p.pageNumber}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        p.status === "identical"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-amber-500/20 text-amber-800"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {p.dimensionsA ?? "—"} → {p.dimensionsB ?? "—"}
                  </span>
                </div>

                {p.diffLines.length === 0 ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    No extractable text stream differences found on this page.
                  </p>
                ) : (
                  <div className="mt-3 space-y-1 font-mono text-xs">
                    {p.diffLines.map((line, lIdx) => (
                      <div
                        key={lIdx}
                        className={`rounded-lg px-3 py-1.5 ${
                          line.type === "added"
                            ? "bg-emerald-500/15 text-emerald-900 font-semibold"
                            : line.type === "removed"
                              ? "bg-rose-500/15 text-rose-900 line-through"
                              : "text-muted-foreground"
                        }`}
                      >
                        <span className="mr-2 select-none font-bold">
                          {line.type === "added" ? "+" : line.type === "removed" ? "−" : " "}
                        </span>
                        {line.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ComparePdfsWorkspace() {
  return <ComparePdfsTool />;
}
