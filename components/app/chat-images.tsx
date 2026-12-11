"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ExternalLink, ImagePlus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Spin } from "@/components/app/loaders";
import { uploadImageToCloudinary } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

// Chat pictures: pick, drop or paste up to five, watch them upload, and view them full size.
// The same file lives in gym-user and gym-admin.

export const MAX_IMAGES = 5;
const MAX_MB = 8;

type Item = { id: number; preview: string; url: string | null };

export function useAttachments() {
  const [items, setItems] = React.useState<Item[]>([]);
  const next = React.useRef(1);
  const count = React.useRef(0);
  React.useEffect(() => {
    count.current = items.length;
  }, [items]);

  const add = React.useCallback((files: Iterable<File>) => {
    const pictures = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!pictures.length) return;
    const room = MAX_IMAGES - count.current;
    if (pictures.length > room) toast.error(`You can send up to ${MAX_IMAGES} images at a time.`);
    for (const file of pictures.slice(0, Math.max(0, room))) {
      if (file.size > MAX_MB * 1024 * 1024) {
        toast.error(`${file.name} is larger than ${MAX_MB} MB.`);
        continue;
      }
      const id = next.current++;
      const preview = URL.createObjectURL(file);
      count.current += 1;
      setItems((list) => [...list, { id, preview, url: null }]);
      uploadImageToCloudinary(file)
        .then((url) => setItems((list) => list.map((i) => (i.id === id ? { ...i, url } : i))))
        .catch((e) => {
          toast.error(e instanceof Error ? e.message : "Could not upload the image.");
          URL.revokeObjectURL(preview);
          setItems((list) => list.filter((i) => i.id !== id));
        });
    }
  }, []);

  const remove = (id: number) =>
    setItems((list) => {
      list.filter((i) => i.id === id).forEach((i) => URL.revokeObjectURL(i.preview));
      return list.filter((i) => i.id !== id);
    });

  const clear = () =>
    setItems((list) => {
      list.forEach((i) => URL.revokeObjectURL(i.preview));
      return [];
    });

  return {
    items,
    add,
    remove,
    clear,
    urls: items.flatMap((i) => (i.url ? [i.url] : [])),
    uploading: items.some((i) => !i.url),
    full: items.length >= MAX_IMAGES,
    /** Spread on the composer so pictures can be dropped or pasted into it. */
    dropProps: {
      onDragOver: (e: React.DragEvent) => e.preventDefault(),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        add(e.dataTransfer.files);
      },
      onPaste: (e: React.ClipboardEvent) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          add(e.clipboardData.files);
        }
      },
    },
  };
}

type Attachments = ReturnType<typeof useAttachments>;

function FileInput({ inputRef, onFiles }: { inputRef: React.RefObject<HTMLInputElement | null>; onFiles: (f: FileList) => void }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      multiple
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(e) => {
        if (e.target.files) onFiles(e.target.files);
        e.target.value = "";
      }}
    />
  );
}

/** The button that opens the picker, with how many are already attached. */
export function AttachButton({ files, disabled }: { files: Attachments; disabled?: boolean }) {
  const input = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <FileInput inputRef={input} onFiles={files.add} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={disabled || files.full}
        aria-label={`Attach images (up to ${MAX_IMAGES})`}
        title={files.full ? `${MAX_IMAGES} images attached` : `Attach up to ${MAX_IMAGES} images`}
        className="relative grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/30 outline-none transition hover:-translate-y-0.5 hover:bg-primary/22 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45 motion-reduce:transform-none"
      >
        <ImagePlus className="size-[18px]" />
        {files.items.length > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-[18px] text-primary-foreground">
            {files.items.length}
          </span>
        )}
      </button>
    </>
  );
}

/** Thumbnails of what is about to be sent, above the text box. */
export function AttachmentTray({ files }: { files: Attachments }) {
  const input = React.useRef<HTMLInputElement>(null);
  if (!files.items.length) return null;
  return (
    <div className="rounded-2xl border border-dashed border-primary/35 bg-primary/6 p-2.5">
      <FileInput inputRef={input} onFiles={files.add} />
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
        <span className="text-muted-foreground">{files.uploading ? "Uploading…" : "Ready to send"}</span>
        <span className="flex items-center gap-1" aria-label={`${files.items.length} of ${MAX_IMAGES} images`}>
          {Array.from({ length: MAX_IMAGES }, (_, i) => (
            <span key={i} className={cn("h-1.5 w-3 rounded-full", i < files.items.length ? "bg-primary" : "bg-muted-foreground/25")} />
          ))}
          <span className="ml-1 tabular-nums text-muted-foreground">
            {files.items.length}/{MAX_IMAGES}
          </span>
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {files.items.map((item) => (
          <div key={item.id} className="group relative size-16 overflow-hidden rounded-xl ring-1 ring-border">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
            <img src={item.preview} alt="Attachment" className="size-full object-cover transition-transform group-hover:scale-105 motion-reduce:transform-none" />
            {!item.url && (
              <span className="absolute inset-0 grid place-items-center bg-black/55">
                <Spin className="size-5 text-white" />
              </span>
            )}
            <button
              type="button"
              onClick={() => files.remove(item.id)}
              aria-label="Remove image"
              className="absolute right-1 top-1 grid size-5 cursor-pointer place-items-center rounded-full bg-black/65 text-white outline-none transition hover:bg-red-500 focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
        {!files.full && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            aria-label="Add more images"
            className="grid size-16 cursor-pointer place-items-center rounded-xl border border-dashed border-primary/45 text-primary outline-none transition hover:bg-primary/12 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}

/** The pictures of a sent message: one large, or a tidy grid; click to view full size. */
export function MessageImages({ urls }: { urls: string[] }) {
  const [open, setOpen] = React.useState<number | null>(null);
  if (!urls.length) return null;
  const n = urls.length;
  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + n) % n));
  return (
    <>
      <div className={cn("grid w-60 max-w-full gap-1", n === 1 ? "grid-cols-1" : "grid-cols-6")}>
        {urls.map((url, i) => (
          <button
            key={`${url}-${i}`}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={`Open image ${i + 1} of ${n}`}
            className={cn(
              "cursor-zoom-in overflow-hidden rounded-xl bg-black/20 outline-none ring-1 ring-black/10 focus-visible:ring-2 focus-visible:ring-ring",
              n === 1 ? "max-h-56" : n === 2 || n === 4 ? "col-span-3 aspect-square" : n === 3 ? "col-span-2 aspect-square" : i < 2 ? "col-span-3 aspect-[4/3]" : "col-span-2 aspect-square",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded pictures on a remote host */}
            <img src={url} alt="" loading="lazy" className="size-full object-cover transition duration-300 hover:scale-105 hover:brightness-110 motion-reduce:transform-none" />
          </button>
        ))}
      </div>
      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent
          className="gap-3 p-3 sm:max-w-3xl"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }}
        >
          <DialogTitle className="pr-10 text-sm font-semibold">
            Image {(open ?? 0) + 1} of {n}
          </DialogTitle>
          {open !== null && (
            <div className="relative grid place-items-center overflow-hidden rounded-xl bg-black/40">
              {/* eslint-disable-next-line @next/next/no-img-element -- full-size view */}
              <img src={urls[open]} alt={`Image ${open + 1}`} className="max-h-[70vh] w-auto max-w-full object-contain" />
              {n > 1 && (
                <>
                  <button type="button" onClick={() => step(-1)} aria-label="Previous image" className="absolute left-2 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80">
                    <ChevronLeft className="size-5" />
                  </button>
                  <button type="button" onClick={() => step(1)} aria-label="Next image" className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/60 text-white hover:bg-black/80">
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}
            </div>
          )}
          {open !== null && (
            <a href={urls[open]} target="_blank" rel="noopener noreferrer" className="flex w-fit items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
              <ExternalLink className="size-3.5" /> Open original
            </a>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
