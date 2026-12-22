import toast from "react-hot-toast";

/** Running as the installed app (no browser tabs to open a PDF in). */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: fullscreen)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function nameFrom(disposition: string | null): string | undefined {
  if (!disposition) return undefined;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (star) return decodeURIComponent(star[1].replace(/"/g, ""));
  return /filename="?([^";]+)"?/i.exec(disposition)?.[1];
}

/** Hand a file to the phone or computer: Share on an iPhone (Save to Files, WhatsApp...), else a normal download. */
export async function saveBlob(blob: Blob, filename: string): Promise<void> {
  if (isIos() && typeof navigator.share === "function") {
    const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return; } catch (e) {
        if ((e as Error).name === "AbortError") return;  // they closed the share sheet
      }
    }
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 60_000);  // revoking at once cancels the download in some browsers
}

/**
 * Open or download a file the API serves (a PDF, an Excel sheet). In a browser on a computer a PDF opens in a new
 * tab as before; in the installed app and on phones, which can't show a PDF in a new window, it is downloaded
 * (or shared, on an iPhone). `url` is the full /api/backend/... address.
 */
export async function openFile(url: string, filename?: string, init?: RequestInit): Promise<void> {
  const phone = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  if (!init && !isInstalledApp() && !phone) {
    window.open(url, "_blank", "noopener");
    return;
  }
  const busy = toast.loading("Preparing the file...");
  try {
    const res = await fetch(url, { credentials: "include", ...init });
    if (!res.ok) {
      const body = await res.json().catch(() => undefined) as { detail?: string } | undefined;
      throw new Error(body?.detail || "The file couldn't be downloaded. Try again.");
    }
    const blob = await res.blob();
    await saveBlob(blob, filename || nameFrom(res.headers.get("content-disposition")) || "download.pdf");
    toast.dismiss(busy);
  } catch (e) {
    toast.error((e as Error).message, { id: busy });
  }
}
