import { useEffect, useRef, useState } from 'react';
import { Sheet, Input, Button } from './ui';

/**
 * Reads a barcode with the phone camera (browsers with the BarcodeDetector API: Chrome and Edge on
 * Android, Samsung Internet). Elsewhere, or if the camera is refused, the code can be typed; a USB or
 * Bluetooth scanner also "types" the code and presses Enter.
 */
export default function Scanner({ open, onClose, onCode, title = 'Scan a barcode' }: { open: boolean; onClose: () => void; onCode: (code: string) => void; title?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState('');
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) return;
    setProblem('');
    setTyped('');
    const Detector = (window as any).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) { setProblem("This browser can't read barcodes with the camera. Type the code instead."); return; }
    let stream: MediaStream | null = null;
    let stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stop) return;
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'itf'] });
        const tick = async () => {
          if (stop) return;
          try {
            const codes = await detector.detect(v);
            if (codes[0]?.rawValue) { navigator.vibrate?.(60); onCode(codes[0].rawValue); return; }
          } catch { /* keep trying */ }
          setTimeout(tick, 180);
        };
        tick();
      } catch {
        setProblem('The camera could not be opened. Allow camera access, or type the code.');
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [open, onCode]);

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {!problem ? (
        <div className="relative overflow-hidden rounded-2xl bg-black">
          <video ref={video} className="aspect-[4/3] w-full object-cover" muted playsInline />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80 shadow-[0_0_12px_red]" />
        </div>
      ) : <p className="rounded-xl bg-secondary-container p-3 text-sm text-on-secondary-container">{problem}</p>}
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) onCode(typed.trim()); }}>
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type the barcode / SKU" inputMode="numeric" autoFocus={!!problem} aria-label="Barcode" />
        <Button type="submit" disabled={!typed.trim()}>Find</Button>
      </form>
    </Sheet>
  );
}
