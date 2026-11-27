import { AlertCircle, Check, Download, Loader2, Scissors, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes, inspectPdfBytes } from "@/lib/file-tools";

import { downloadBlob, formatBytes } from "@/lib/file-utils";

import { extractPdfPagesBuffer } from "@/lib/release2-tools";



function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const ab = await file.arrayBuffer();
  return new Uint8Array(ab);
}

async function createSamplePdfFile(filename: string, title: string, pages: number): Promise<File> {
  const bytes = await generateSamplePdfBytes(title, pages);
  const blob = uint8ToBlob(bytes, "application/pdf");
  return new File([blob], filename, { type: "application/pdf" });
}

// ============================================================================
// 2. EXTRACT PDF PAGES
// ============================================================================

function ExtractPdfPagesTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [rangeInput, setRangeInput] = useState("1, 3");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedResult, setExtractedResult] = useState<{
    bytes: Uint8Array;
    selectedPages: number[];
  } | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setExtractedResult(null);
    setError(null);
    setTotalPages(null);
    if (!activeFile) return;

    readFileAsUint8Array(activeFile)
      .then((b) => inspectPdfBytes(b))
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setError(res.error ?? "Invalid PDF file.");
        } else {
          setTotalPages(res.pageCount);
          setRangeInput(res.pageCount >= 3 ? "1, 3" : "1");
        }
      })
      .catch(() => {
        if (active) setError("Unable to inspect PDF.");
      });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleLoadSample = async () => {
    const sample = await createSamplePdfFile("board-packet-5p.pdf", "Board Packet", 5);
    setFiles([sample]);
  };

  const togglePageInRange = (pageNum: number) => {
    const tokens = rangeInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const str = String(pageNum);
    if (tokens.includes(str)) {
      const filtered = tokens.filter((t) => t !== str);
      setRangeInput(filtered.length > 0 ? filtered.join(", ") : "1");
    } else {
      setRangeInput([...tokens, str].join(", "));
    }
  };

  const handleExtract = async () => {
    if (!activeFile) return;
    setError(null);
    setExtractedResult(null);
    setProcessing(true);
    try {
      const bytes = await readFileAsUint8Array(activeFile);
      const res = await extractPdfPagesBuffer(bytes, rangeInput);
      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to extract PDF pages.");
      } else {
        setExtractedResult({
          bytes: res.bytes,
          selectedPages: res.selectedPages ?? [],
        });
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Pick specific pages or ranges from a PDF and combine them into a clean new PDF document.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load 5-Page Sample PDF
        </button>
      </div>

      <FileDropzone
        label="Drop a PDF file to extract pages"
        description="Single .pdf file up to 50 MB."
        accept=".pdf,application/pdf"
        validation={{
          allowedExtensions: ["pdf"],
          maxSizeBytes: 50 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {activeFile && totalPages !== null && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Page Toggle ({totalPages} total pages)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Array.from({ length: Math.min(totalPages, 24) }, (_, idx) => {
                const pageNum = idx + 1;
                const isSelected = rangeInput
                  .split(",")
                  .map((s) => s.trim())
                  .includes(String(pageNum));
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => togglePageInRange(pageNum)}
                    className={`rounded-xl border px-3 py-1.5 font-mono text-xs font-bold transition ${
                      isSelected
                        ? "border-foreground bg-primary text-primary-foreground"
                        : "bg-card text-foreground hover:bg-muted"
                    }`}
                  >
                    Page {pageNum}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="extract-range-input"
              className="block text-xs font-semibold text-muted-foreground"
            >
              Pages / Ranges to Extract (e.g. 1, 3, 4-5)
            </label>
            <input
              id="extract-range-input"
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              placeholder="1, 3-5"
              className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 font-mono text-sm text-foreground outline-none focus:border-foreground"
            />
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleExtract()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Extracting Pages...
              </>
            ) : (
              <>
                <Scissors className="h-4 w-4" aria-hidden /> Extract Selected Pages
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

      {extractedResult && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-primary/20 p-6"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Check className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h3 className="text-base font-bold text-foreground">
                Extracted {extractedResult.selectedPages.length}{" "}
                {extractedResult.selectedPages.length === 1 ? "Page" : "Pages"} Ready
              </h3>
              <p className="text-xs text-muted-foreground">
                Pages included: {extractedResult.selectedPages.join(", ")} • Size:{" "}
                {formatBytes(extractedResult.bytes.byteLength)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadBlob(
                uint8ToBlob(extractedResult.bytes, "application/pdf"),
                `extracted-pages-${extractedResult.selectedPages.join("-")}.pdf`,
              )
            }
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download Extracted PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function ExtractPdfPagesWorkspace() {
  return <ExtractPdfPagesTool />;
}
