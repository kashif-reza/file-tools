import { Hash, Home, Lock, Menu, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { HashRouter, Link, Route, Routes, useParams } from "react-router-dom";
import { MergePdfsWorkspace } from "./tools/merge-pdfs/Workspace";
import { SplitPdfWorkspace } from "./tools/split-pdf/Workspace";
import { CompressPdfWorkspace } from "./tools/compress-pdf/Workspace";
import { RotatePagesWorkspace } from "./tools/rotate-pages/Workspace";
import { ImageToPdfWorkspace } from "./tools/image-to-pdf/Workspace";
import { PdfToJpgWorkspace } from "./tools/pdf-to-jpg/Workspace";
import { ExtractPdfPagesWorkspace } from "./tools/extract-pdf-pages/Workspace";
import { AddPageNumbersToPdfWorkspace } from "./tools/add-page-numbers-to-pdf/Workspace";
import { AddWatermarkToPdfWorkspace } from "./tools/add-watermark-to-pdf/Workspace";
import { SignPdfWorkspace } from "./tools/sign-pdf/Workspace";
import { ComparePdfsWorkspace } from "./tools/compare-pdfs/Workspace";
import { ResizeImagesWorkspace } from "./tools/resize-images/Workspace";
import { CompressImagesWorkspace } from "./tools/compress-images/Workspace";
import { ConvertImagesWorkspace } from "./tools/convert-images/Workspace";
import { CropImageWorkspace } from "./tools/crop-image/Workspace";
import { ImageDpiCheckerWorkspace } from "./tools/image-dpi-checker/Workspace";
import { ImageToBase64Workspace } from "./tools/image-to-base64/Workspace";
import { ExtractImageColorsWorkspace } from "./tools/extract-image-colors/Workspace";
import { BulkImageRenamerWorkspace } from "./tools/bulk-image-renamer/Workspace";
import { FaviconGeneratorWorkspace } from "./tools/favicon-generator/Workspace";

interface ToolDef {
  path: string;
  name: string;
  desc: string;
  icon: string;
  component: () => JSX.Element;
}

const TOOLS: ToolDef[] = [
  { path: "merge-pdfs", name: "Merge PDFs", desc: "Combine multiple PDFs into one file in the order you choose.", icon: "Merge", component: MergePdfsWorkspace },
  { path: "split-pdf", name: "Split PDF", desc: "Extract pages or split a document by page ranges into separate files.", icon: "Scissors", component: SplitPdfWorkspace },
  { path: "compress-pdf", name: "Compress PDF", desc: "Optimize PDF structure and strip redundant metadata to shrink file size.", icon: "Minimize2", component: CompressPdfWorkspace },
  { path: "rotate-pages", name: "Rotate Pages", desc: "Fix sideways or upside-down PDF pages by 90°, 180°, or 270° instantly.", icon: "RotateCw", component: RotatePagesWorkspace },
  { path: "image-to-pdf", name: "Image / JPG to PDF", desc: "Turn JPG, PNG, or WebP images into a clean, multi-page PDF document.", icon: "Images", component: ImageToPdfWorkspace },
  { path: "pdf-to-jpg", name: "PDF to JPG Converter", desc: "Render PDF pages into high-resolution JPG images individually or as a batch .ZIP archive.", icon: "Images", component: PdfToJpgWorkspace },
  { path: "extract-pdf-pages", name: "Extract PDF Pages", desc: "Pick specific pages or ranges from a PDF and combine them into a new PDF document.", icon: "Scissors", component: ExtractPdfPagesWorkspace },
  { path: "add-page-numbers-to-pdf", name: "Add Page Numbers to PDF", desc: "Stamp customizable page numbers (Page 1 of N, 1/N) at any corner or margin of your PDF.", icon: "Hash", component: AddPageNumbersToPdfWorkspace },
  { path: "add-watermark-to-pdf", name: "Add Watermark to PDF", desc: "Stamp custom diagonal or tiled text watermarks with adjustable opacity, angle, and color.", icon: "FileText", component: AddWatermarkToPdfWorkspace },
  { path: "sign-pdf", name: "Sign PDF", desc: "Draw or type a visual electronic signature stamp with optional signer name and date caption.", icon: "FileSignature", component: SignPdfWorkspace },
  { path: "compare-pdfs", name: "Compare Two PDFs", desc: "Compare two PDF versions page-by-page to spot text additions, removals, and dimension changes.", icon: "GitCompare", component: ComparePdfsWorkspace },
  { path: "resize-images", name: "Resize Images", desc: "Scale PNG, JPG, and WebP images to exact pixel dimensions or percentages.", icon: "Maximize2", component: ResizeImagesWorkspace },
  { path: "compress-images", name: "Compress Images", desc: "Shrink PNG, JPG, and WebP file sizes in batch with adjustable quality and dimension caps.", icon: "Minimize2", component: CompressImagesWorkspace },
  { path: "convert-images", name: "Convert WebP / JPG / PNG", desc: "Convert WebP to JPG or PNG and switch between image formats with adjustable quality.", icon: "ImageDown", component: ConvertImagesWorkspace },
  { path: "crop-image", name: "Crop Image", desc: "Crop PNG, JPG, and WebP images to exact pixel coordinates or 1:1, 16:9, 4:3, and 3:2 ratios.", icon: "Scissors", component: CropImageWorkspace },
  { path: "image-dpi-checker", name: "Image DPI & Dimensions Checker", desc: "Inspect embedded PNG pHYs and JPEG JFIF DPI headers, pixel dimensions, and physical print sizes.", icon: "SearchCode", component: ImageDpiCheckerWorkspace },
  { path: "image-to-base64", name: "Image to Base64", desc: "Encode PNG, JPG, WebP, or SVG files into Base64 Data URLs, HTML <img> tags, and CSS snippets.", icon: "Binary", component: ImageToBase64Workspace },
  { path: "extract-image-colors", name: "Extract Colors from Image", desc: "Extract dominant color palettes and eyedrop exact pixel HEX, RGB, and HSL values from any image.", icon: "Palette", component: ExtractImageColorsWorkspace },
  { path: "bulk-image-renamer", name: "Bulk Image Renamer", desc: "Batch-rename multiple images with custom {name}, {index}, and {date} patterns and .ZIP export.", icon: "Tags", component: BulkImageRenamerWorkspace },
  { path: "favicon-generator", name: "Favicon Generator", desc: "Generate multi-size PNG favicons (16×16 to 512×512) and HTML link tags from an image or text badge.", icon: "Sparkles", component: FaviconGeneratorWorkspace },
];

function findTool(slug: string): ToolDef | undefined {
  return TOOLS.find((t) => t.path === slug);
}

function ToolPage() {
  const { slug } = useParams<{ slug: string }>();
  const tool = slug ? findTool(slug) : undefined;
  if (!tool) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Tool not found</h1>
        <Link to="/" className="mt-4 inline-block text-sm underline">← Back to all tools</Link>
      </div>
    );
  }
  const Comp = tool.component;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link to="/" className="mb-4 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <Home className="h-3 w-3" /> All File Tools
      </Link>
      <section className="rounded-[1.75rem] border bg-card p-5 shadow-card sm:p-8">
        <div className="border-b pb-6">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">File Tools</span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{tool.name}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{tool.desc}</p>
        </div>
        <div className="mt-6"><Comp /></div>
      </section>
    </div>
  );
}

function HomePage() {
  const [q, setQ] = useState("");
  const filtered = q.trim()
    ? TOOLS.filter((t) =>
        t.name.toLowerCase().includes(q.toLowerCase()) ||
        t.desc.toLowerCase().includes(q.toLowerCase())
      )
    : TOOLS;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">File Tools</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground">{"20 browser-based PDF and image utilities — merge, split, compress, watermark, sign, convert, crop and more. Zero uploads."}</p>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tools…"
          className="mx-auto mt-4 block w-full max-w-sm rounded-full border bg-card px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-foreground/20"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tool) => (
          <Link
            key={tool.path}
            to={`/tool/${tool.path}`}
            className="flex flex-col gap-2 rounded-2xl border bg-card p-5 transition hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground text-xs">
                <Hash className="h-4 w-4" />
              </span>
              <h2 className="text-sm font-bold leading-snug">{tool.name}</h2>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{tool.desc}</p>
          </Link>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-3 py-12 text-center text-sm text-muted-foreground">
            No tools match "{q}"
          </div>
        )}
      </div>
    </div>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-bold text-sm sm:text-base">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground text-xs">
              <Hash className="h-4 w-4" />
            </span>
            File Tools
          </Link>
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1"><ShieldCheck className="h-3 w-3" />Browser-Based</span>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1"><Lock className="h-3 w-3" />No Uploads</span>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        {TOOLS.length} browser-only utilities — everything runs privately in your browser.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/tool/:slug" element={<ToolPage />} />
        </Routes>
      </Layout>
    </HashRouter>
  );
}
