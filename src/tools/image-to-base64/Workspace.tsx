import { Check, Copy, Sparkles } from "lucide-react";

import { useEffect, useState } from "react";

import { FileDropzone } from "@/components/file-dropzone";

import { formatBytes } from "@/lib/file-utils";

import { encodeImageBytesToBase64Snippets, injectPngPhysDpiChunk } from "@/lib/release2-tools";



function uint8ToBlob(bytes: Uint8Array, mimeType: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  const ab = await file.arrayBuffer();
  return new Uint8Array(ab);
}

async function createSampleGraphicFile(
  filename = "sample-artwork.png",
  width = 960,
  height = 600,
  injectDpi?: number,
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Rich multi-swatch geometric artwork for palette extraction, cropping, DPI, and compression
    ctx.fillStyle = "#111113";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#D6F538";
    ctx.fillRect(48, 48, width - 96, 140);

    ctx.fillStyle = "#2563EB";
    ctx.fillRect(48, 220, Math.floor((width - 128) / 3), height - 268);

    ctx.fillStyle = "#EA580C";
    ctx.fillRect(
      48 + Math.floor((width - 128) / 3) + 16,
      220,
      Math.floor((width - 128) / 3),
      height - 268,
    );

    ctx.fillStyle = "#10B981";
    ctx.fillRect(
      48 + (Math.floor((width - 128) / 3) + 16) * 2,
      220,
      Math.floor((width - 128) / 3),
      height - 268,
    );

    ctx.fillStyle = "#111113";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText("IJM Studio Sample", 76, 118);
    ctx.font = "20px monospace";
    ctx.fillText(`${width} × ${height} px • RGB Test Card`, 76, 156);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/png");
  });

  if (injectDpi && injectDpi > 0) {
    const rawBytes = new Uint8Array(await blob.arrayBuffer());
    const withPhys = injectPngPhysDpiChunk(rawBytes, injectDpi);
    return new File([uint8ToBlob(withPhys, "image/png")], filename, { type: "image/png" });
  }

  return new File([blob], filename, { type: "image/png" });
}

// ============================================================================
// 10. IMAGE TO BASE64
// ============================================================================

function ImageToBase64Tool() {
  const [files, setFiles] = useState<File[]>([]);
  const [outputMode, setOutputMode] = useState<
    "dataUrl" | "rawBase64" | "htmlImgTag" | "cssBackground"
  >("dataUrl");
  const [copied, setCopied] = useState(false);
  const [snippets, setSnippets] = useState<ReturnType<
    typeof encodeImageBytesToBase64Snippets
  > | null>(null);

  const activeFile = files[0] ?? null;

  useEffect(() => {
    let active = true;
    if (!activeFile) {
      setSnippets(null);
      return;
    }
    readFileAsUint8Array(activeFile).then((bytes) => {
      if (!active) return;
      setSnippets(
        encodeImageBytesToBase64Snippets(bytes, activeFile.type || "image/png", activeFile.name),
      );
    });
    return () => {
      active = false;
    };
  }, [activeFile]);

  const handleLoadSample = async () => {
    const sample = await createSampleGraphicFile("badge-icon.png", 320, 200);
    setFiles([sample]);
  };

  const activeText = snippets ? snippets[outputMode] : "";

  const handleCopy = async () => {
    if (!activeText) return;
    await navigator.clipboard.writeText(activeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Encode PNG, JPG, WebP, or SVG images into Base64 Data URLs, HTML &lt;img&gt; tags, or CSS
          backgrounds.
        </p>
        <button
          type="button"
          onClick={() => void handleLoadSample()}
          className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Load Sample Image
        </button>
      </div>

      <FileDropzone
        label="Drop an image to encode as Base64"
        description="Supports PNG, JPG, WebP, GIF, and SVG up to 10 MB."
        accept="image/*"
        validation={{
          allowedExtensions: ["png", "jpg", "jpeg", "webp", "gif", "svg"],
          maxSizeBytes: 10 * 1024 * 1024,
        }}
        files={files}
        onFilesChange={setFiles}
      />

      {snippets && (
        <div className="space-y-4 rounded-3xl border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "dataUrl", label: "Data URL (data:image/...)" },
                  { id: "rawBase64", label: "Raw Base64" },
                  { id: "htmlImgTag", label: "HTML <img> Tag" },
                  { id: "cssBackground", label: "CSS background-image" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOutputMode(tab.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    outputMode === tab.id
                      ? "border-foreground bg-primary text-primary-foreground"
                      : "bg-muted/40 text-foreground hover:bg-muted"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-background"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy Snippet"}
            </button>
          </div>

          <p className="font-mono text-xs text-muted-foreground">
            Original file: {formatBytes(snippets.originalBytes)} • Base64 length:{" "}
            {snippets.base64Length.toLocaleString()} chars
          </p>

          <textarea
            readOnly
            aria-label="Base64 encoded output"
            value={activeText}
            rows={7}
            className="w-full rounded-2xl border bg-muted/30 p-4 font-mono text-xs text-foreground outline-none"
          />
        </div>
      )}
    </div>
  );
}

export function ImageToBase64Workspace() {
  return <ImageToBase64Tool />;
}
