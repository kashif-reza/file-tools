import { AlertCircle, Download, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { buildPdfFromEncodedImages, type EncodedImageInput } from "@/lib/file-tools";

import { downloadBlob, formatBytes } from "@/lib/file-utils";



function uint8ToPdfBlob(bytes: Uint8Array): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const arrayBuffer = await file.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

async function createSampleCanvasImageFile(
  filename = "sample-graphic.png",
  width = 800,
  height = 500,
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#d9f99d";
    ctx.fillRect(40, 40, width - 80, 120);
    ctx.fillStyle = "#18181b";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("IJM Sample Image", 70, 112);
    ctx.fillStyle = "#ffffff";
    ctx.font = "22px sans-serif";
    ctx.fillText(`Original Size: ${width} × ${height} px`, 70, 240);
    ctx.fillStyle = "#a1a1aa";
    ctx.fillText("Processed 100% locally in your browser.", 70, 290);
  }
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/png");
  });
  return new File([blob], filename, { type: "image/png" });
}

async function decodeImageFileToElement(
  file: File,
): Promise<{ img: HTMLImageElement; width: number; height: number; url: string }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        url,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode image "${file.name}".`));
    };
    img.src = url;
  });
}

function ImageToPdfTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [pageSize, setPageSize] = useState<"a4" | "letter" | "fit">("a4");
  const [orientation, setOrientation] = useState<"auto" | "portrait" | "landscape">("auto");
  const [marginPoints, setMarginPoints] = useState(24);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);

  useEffect(() => {
    setPdfBytes(null);
    setError(null);
  }, [files, pageSize, orientation, marginPoints]);

  const handleLoadSample = async () => {
    const img1 = await createSampleCanvasImageFile("slide-1.png", 800, 500);
    const img2 = await createSampleCanvasImageFile("slide-2.png", 800, 500);
    setFiles([img1, img2]);
  };

  const handleConvert = async () => {
    if (files.length === 0) return;
    setError(null);
    setPdfBytes(null);
    setProcessing(true);

    try {
      const encodedList: EncodedImageInput[] = [];
      for (const f of files) {
        const lower = f.name.toLowerCase();
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
          encodedList.push({
            name: f.name,
            bytes: await readFileAsUint8Array(f),
            format: "jpg",
          });
        } else if (lower.endsWith(".png")) {
          encodedList.push({
            name: f.name,
            bytes: await readFileAsUint8Array(f),
            format: "png",
          });
        } else {
          const decoded = await decodeImageFileToElement(f);
          try {
            const canvas = document.createElement("canvas");
            canvas.width = decoded.width;
            canvas.height = decoded.height;
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("Canvas context unavailable");
            ctx.drawImage(decoded.img, 0, 0);
            const pngBlob = await new Promise<Blob>((resolve, reject) => {
              canvas.toBlob((b) => {
                if (b) resolve(b);
                else reject(new Error("Failed to encode image as PNG"));
              }, "image/png");
            });
            encodedList.push({
              name: f.name,
              bytes: new Uint8Array(await pngBlob.arrayBuffer()),
              format: "png",
            });
          } finally {
            URL.revokeObjectURL(decoded.url);
          }
        }
      }

      const res = await buildPdfFromEncodedImages(encodedList, {
        pageSize,
        orientation,
        marginPoints,
      });

      if (!res.ok || !res.bytes) {
        setError(res.error ?? "Failed to create PDF from images.");
      } else {
        setPdfBytes(res.bytes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process image files.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Combine JPG, PNG, and WebP images into a clean, multi-page PDF document.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load 2 Sample Images
        </button>
      </div>

      <FileDropzone
        label="Drop JPG, PNG, or WebP images here"
        description="Select multiple images and reorder them with the up/down buttons."
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        multiple
        allowReorder
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp"],
          maxSizeBytes: 30 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {files.length > 0 && (
        <div className="space-y-4 rounded-3xl border bg-muted/40 p-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="img-pdf-size"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Page Size
              </label>
              <select
                id="img-pdf-size"
                value={pageSize}
                onChange={(e) =>
                  setPageSize(
                    e.target.value === "letter"
                      ? "letter"
                      : e.target.value === "fit"
                        ? "fit"
                        : "a4",
                  )
                }
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="a4">A4 Standard</option>
                <option value="letter">US Letter</option>
                <option value="fit">Fit Page to Image Dimensions</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="img-pdf-orientation"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Orientation
              </label>
              <select
                id="img-pdf-orientation"
                disabled={pageSize === "fit"}
                value={orientation}
                onChange={(e) =>
                  setOrientation(
                    e.target.value === "portrait"
                      ? "portrait"
                      : e.target.value === "landscape"
                        ? "landscape"
                        : "auto",
                  )
                }
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground disabled:opacity-50"
              >
                <option value="auto">Auto (Match Image Aspect)</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="img-pdf-margin"
                className="block text-xs font-semibold text-muted-foreground"
              >
                Page Margin
              </label>
              <select
                id="img-pdf-margin"
                value={String(marginPoints)}
                onChange={(e) => setMarginPoints(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground"
              >
                <option value="0">No Margin (0 pt)</option>
                <option value="24">Small Margin (24 pt)</option>
                <option value="48">Standard Margin (48 pt)</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={() => void handleConvert()}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-40"
          >
            {processing
              ? "Building PDF..."
              : `Convert ${files.length} ${files.length === 1 ? "Image" : "Images"} to PDF`}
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

      {pdfBytes && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-primary/20 p-6"
        >
          <div>
            <h3 className="text-base font-bold text-foreground">
              PDF Created ({files.length} {files.length === 1 ? "page" : "pages"})
            </h3>
            <p className="text-xs text-muted-foreground">
              File size: {formatBytes(pdfBytes.byteLength)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadBlob(uint8ToPdfBlob(pdfBytes), "images-bundle.pdf")}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:opacity-90"
          >
            <Download className="h-4 w-4" aria-hidden /> Download PDF
          </button>
        </div>
      )}
    </div>
  );
}

export function ImageToPdfWorkspace() {
  return <ImageToPdfTool />;
}
