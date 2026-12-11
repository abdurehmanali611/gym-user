"use client";

import * as React from "react";
import { Camera, Check, ImageUp, RotateCcw, SwitchCamera, Trash2, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spin } from "@/components/app/loaders";
import { errMsg } from "@/lib/api";
import { isCloudinaryImageConfigured, uploadImageToCloudinary } from "@/lib/cloudinary";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_MB = 5;
const FRAME = "relative mx-auto aspect-square w-full max-w-56 overflow-hidden rounded-3xl";

/** Why the camera did not open, in words the desk can act on. */
function cameraProblem(e: unknown) {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Camera access is blocked. Allow it in the browser's address bar, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No camera was found on this computer.";
  if (name === "NotReadableError") return "Another program is using the camera. Close it and try again.";
  return "The camera could not be started.";
}

/** The live camera: frame the face, take the shot, keep it or take it again. */
function Booth({ onKeep, onClose }: { onKeep: (file: File) => void; onClose: () => void }) {
  const video = React.useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = React.useState<"user" | "environment">("user");
  const [cameras, setCameras] = React.useState(1);
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [shot, setShot] = React.useState<{ file: File; url: string } | null>(null);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    let stream: MediaStream | null = null;
    let off = false;
    async function start() {
      setReady(false);
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("This browser only opens the camera on a secure (https) address or on this computer's localhost.");
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
        if (off) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          await video.current.play().catch(() => {});
        }
        const found = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (!off) setCameras(found.filter((d) => d.kind === "videoinput").length);
      } catch (e) {
        if (!off) setError(cameraProblem(e));
      }
    }
    start();
    // The camera light goes out as soon as the booth is closed.
    return () => {
      off = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, attempt]);

  React.useEffect(() => {
    if (!shot) return;
    return () => URL.revokeObjectURL(shot.url);
  }, [shot]);

  /** The square in the middle of the picture, as the frame shows it. */
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const side = Math.min(v.videoWidth, v.videoHeight);
    const out = Math.min(side, 900);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // The front camera is shown as a mirror, so the kept photo is mirrored back to match.
    if (facing === "user") {
      ctx.translate(out, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, out, out);
    canvas.toBlob(
      (blob) => blob && setShot({ file: new File([blob], "member-photo.jpg", { type: "image/jpeg" }), url: URL.createObjectURL(blob) }),
      "image/jpeg",
      0.9,
    );
  }

  return (
    <div className="grid gap-2.5">
      <div className={cn(FRAME, "bg-black ring-2 ring-[var(--tile)]")}>
        <video ref={video} muted playsInline autoPlay onLoadedData={() => setReady(true)} className={cn("size-full object-cover", facing === "user" && "-scale-x-100", (shot || error) && "invisible")} />
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local capture preview
          <img src={shot.url} alt="Captured photo" className="absolute inset-0 size-full object-cover" />
        ) : error ? (
          <p role="alert" className="absolute inset-0 grid place-content-center px-4 text-center text-xs font-medium text-white">
            {error}
          </p>
        ) : !ready ? (
          <span className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-xs font-semibold text-white">
            <Spin className="size-7" /> Starting camera…
          </span>
        ) : (
          <span aria-hidden className="pointer-events-none absolute inset-x-[19%] inset-y-[10%] rounded-[50%] border-2 border-dashed border-white/70" />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {shot ? (
          <>
            <Button type="button" variant="outline" className="gym-press h-10 rounded-xl" onClick={() => { setShot(null); video.current?.play().catch(() => {}); }}>
              <RotateCcw /> Retake
            </Button>
            <Button type="button" className="gym-press h-10 rounded-xl font-semibold" onClick={() => onKeep(shot.file)}>
              <Check /> Use photo
            </Button>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" className="gym-press h-10 rounded-xl" onClick={onClose}>
              <X /> Close
            </Button>
            {error ? (
              <Button type="button" className="gym-press h-10 rounded-xl font-semibold" onClick={() => setAttempt((n) => n + 1)}>
                <RotateCcw /> Try again
              </Button>
            ) : (
              <Button type="button" className="gym-press h-10 rounded-xl font-semibold" disabled={!ready} onClick={capture}>
                <Camera /> Capture
              </Button>
            )}
          </>
        )}
      </div>
      {cameras > 1 && !shot && !error && (
        <Button type="button" variant="ghost" size="sm" className="rounded-lg" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}>
          <SwitchCamera /> Switch camera
        </Button>
      )}
    </div>
  );
}

/** A person's photo: upload a file or take one with the camera. `value` is the stored image address. */
export function PhotoPicker({ name, value, onChange, onBusy, label = "Member photo", note = "Optional · drop an image here", folder = "members" }: { name: string; value: string; onChange: (url: string) => void; onBusy: (busy: boolean) => void; label?: string; note?: string; folder?: string }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [booth, setBooth] = React.useState(false);
  const [local, setLocal] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!local) return;
    return () => URL.revokeObjectURL(local);
  }, [local]);

  async function take(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Keep it under ${MAX_MB} MB.`);
    if (!isCloudinaryImageConfigured()) return setError("Photo upload is not configured.");
    setLocal(URL.createObjectURL(file));
    setBusy(true);
    onBusy(true);
    try {
      onChange(await uploadImageToCloudinary(file, { folder }));
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLocal(null);
      setBusy(false);
      onBusy(false);
    }
  }

  const shown = local ?? value;

  return (
    <div className="grid content-start gap-2.5">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {booth ? (
        <Booth
          onClose={() => setBooth(false)}
          onKeep={(file) => {
            setBooth(false);
            take(file);
          }}
        />
      ) : (
        <>
          <button
            type="button"
            aria-label={shown ? "Replace photo" : "Upload photo"}
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              take(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              FRAME,
              "group grid cursor-pointer place-content-center justify-items-center gap-2 outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
              shown ? "ring-2 ring-[color-mix(in_oklab,var(--tile)_70%,transparent)]" : "border-2 border-dashed border-[color-mix(in_oklab,var(--tile)_55%,var(--border))] bg-[color-mix(in_oklab,var(--tile)_10%,transparent)] hover:bg-[color-mix(in_oklab,var(--tile)_18%,transparent)]",
              over && "scale-[1.02] bg-[color-mix(in_oklab,var(--tile)_24%,transparent)]",
            )}
          >
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element -- the member's uploaded photo, on a remote host
              <img src={shown} alt={label} className="absolute inset-0 size-full object-cover" />
            ) : (
              <>
                <span className="gym-tile-icon grid size-16 place-items-center rounded-full font-display text-2xl font-semibold">{initials(name) || <UserRound className="size-7" />}</span>
                <span className="text-sm font-semibold">{label}</span>
                <span className="px-3 text-center text-xs text-muted-foreground">{note}</span>
              </>
            )}
            {busy && (
              <span className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-black/60 text-xs font-bold text-white">
                <Spin className="size-7" /> Uploading…
              </span>
            )}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="gym-press h-10 rounded-xl" disabled={busy} onClick={() => input.current?.click()}>
              <ImageUp /> Upload
            </Button>
            <Button type="button" variant="outline" className="gym-press h-10 rounded-xl" disabled={busy} onClick={() => { setError(null); setBooth(true); }}>
              <Camera /> Camera
            </Button>
          </div>
          {value && !busy && (
            <Button type="button" variant="ghost" size="sm" className="rounded-lg text-destructive hover:text-destructive" onClick={() => onChange("")}>
              <Trash2 /> Remove photo
            </Button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-center text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
