import { AlertCircle, Download, FileText, Loader2, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { generateSamplePdfBytes, inspectPdfBytes, splitPdfBuffer, type SplitPdfOutputItem } from "@/lib/file-tools";

import { downloadBlob, formatBytes, sanitizeFilename } from "@/lib/file-utils";



function uint8ToPdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const arrayBuffer = await file.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

async function createSamplePdfFile(filename: string, title: string, pages: number): Promise<File> {
  const bytes = await generateSamplePdfBytes(title, pages);
  const blob = uint8ToPdfBlob(bytes);
  return new File([blob], filename, { type: "application/pdf" });
}

function SplitPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [totalPages, setTotalPages] = useState<number | null>(null);
  const [rangeInput, setRangeInput] = useState("1-2");
  const [combineMode, setCombineMode] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<SplitPdfOutputItem[]>([]);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    setOutputs([]);
    setError(null);
    setTotalPages(null);

    if (!activeFile) return;

    readFileAsUint8Array(activeFile)
      .then((bytes) => inspectPdfBytes(bytes))
      .then((res) => {
        if (!active) return;
        if (!res.ok) {
          setError(res.error ?? "Invalid PDF file.");
        } else {
          setTotalPages(res.pageCount);
          setRangeInput(res.pageCount > 1 ? `1-${res.pageCount - 1}` : "1");
        }
      })
      .catch(() => {
        if (active) setError("Could not read PDF file.");
      });

    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleLoadSample = async () => {
    const sample = await createSamplePdfFile("quarterly-report-5p.pdf", "Quarterly Report", 5);
    setFiles([sample]);
  };

  const handleSplit = async () => {
    if (!activeFile) return;
    setError(null);
    setOutputs([]);
    setProcessing(true);
    try {
      const bytes = await readFileAsUint8Array(activeFile);
      const res = await splitPdfBuffer(bytes, rangeInput, combineMode);
      if (!res.ok) {
        setError(res.error ?? "Failed to split PDF.");
      } else {
        setOutputs(res.outputs);
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Extract specific pages or split page ranges into separate PDF files.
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
        label="Drop a PDF file to split"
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              Document has {totalPages} {totalPages === 1 ? "page" : "pages"} (1 to {totalPages})
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="split-range-input"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Page Ranges (e.g. 1-3, 5 or "all")
              </label>
              <input
                id="split-range-input"
                type="text"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                placeholder="1-3, 5"
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 font-mono text-sm text-foreground outline-none focus:border-foreground"
              />
            </div>

            <div>
              <label
                htmlFor="split-mode-select"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Output Mode
              </label>
              <select
                id="split-mode-select"
                value={combineMode ? "single" : "separate"}
                onChange={(e) => setCombineMode(e.target.value === "single")}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="single">Combine selected pages into 1 PDF</option>
                <option value="separate">Create a separate PDF for each range</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleSplit()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Splitting PDF...
              </>
            ) : (
              "Extract Pages"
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

      {outputs.length > 0 && (
        <div className="space-y-3 rounded-3xl border bg-card p-6">
          <h3 className="text-base font-bold text-foreground">
            Extracted PDF {outputs.length === 1 ? "File" : `Files (${outputs.length})`}
          </h3>
          <ul className="divide-y">
            {outputs.map((item, idx) => {
              const baseName = sanitizeFilename(
                activeFile?.name.replace(/\.pdf$/i, "") ?? "document",
              );
              const outName = `${baseName}-${item.label}.pdf`;
              return (
                <li
                  key={`${item.label}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/30">
                      <FileText className="h-4 w-4 text-foreground" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{outName}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.pageCount} {item.pageCount === 1 ? "page" : "pages"} •{" "}
                        {formatBytes(item.bytes.byteLength)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadBlob(uint8ToPdfBlob(item.bytes), outName)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-background transition hover:opacity-90"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden /> Download PDF
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SplitPdfWorkspace() {
  return <SplitPdfTool />;
}
