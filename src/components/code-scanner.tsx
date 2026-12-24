"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "./ui";

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorClass = new (options: { formats: string[] }) => Detector;
const detectorClass = () => (typeof window === "undefined" ? undefined : (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector);

/** Read labels with the phone's camera, where the browser can (Chrome on Android). The same code twice in a row counts once. */
export function CodeScanner({ onCode }: { onCode: (code: string) => void }) {
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const tell = useRef(onCode);
  useEffect(() => { tell.current = onCode; }, [onCode]);
  useEffect(() => {
    if (!on) return;
    let stream: MediaStream | null = null, timer = 0, stopped = false, last = "";
    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped || !video.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.current.srcObject = stream;
        await video.current.play();
        const detector = new (detectorClass()!)({ formats: ["qr_code", "code_128", "code_39", "ean_13"] });
        const look = async () => {
          if (stopped || !video.current) return;
          const seen = await detector.detect(video.current).catch(() => []);
          const code = seen[0]?.rawValue;
          if (code && code !== last) { last = code; navigator.vibrate?.(60); tell.current(code); }
          timer = window.setTimeout(() => void look(), 300);
        };
        void look();
      } catch { setProblem("The camera couldn't be opened. Allow it for this site, or type the number."); setOn(false); }
    };
    void start();
    return () => { stopped = true; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [on]);
  const toggle = () => {
    if (!on && (!detectorClass() || !navigator.mediaDevices)) { setProblem("This browser can't read codes. Use your phone's own camera to open a label, a USB scanner, or type the number."); return; }
    setProblem(""); setOn(!on);
  };
  return (
    <div className="space-y-2">
      <Button type="button" variant="secondary" onClick={toggle}>{on ? "Stop the camera" : "Scan with the camera"}</Button>
      {on && <video ref={video} muted playsInline className="aspect-video w-full max-w-md rounded-md bg-black object-cover" />}
      {problem && <p className="text-sm text-amber-700">{problem}</p>}
    </div>
  );
}
