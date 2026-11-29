import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Camera, Flashlight, RefreshCw, SwitchCamera, X } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/common/Input';

export interface CameraBarcodeScannerProps {
  onDetected: (code: string, formatName?: string) => void;
  onCancel: () => void;
}

const SUPPORTED_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.ITF,
  BarcodeFormat.QR_CODE,
];

export function CameraBarcodeScanner({ onDetected, onCancel }: CameraBarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const detectedOnceRef = useRef(false);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceIndex, setSelectedDeviceIndex] = useState(0);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [starting, setStarting] = useState(true);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    controlsRef.current = null;
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    detectedOnceRef.current = false;
    setErrorMsg(null);
    setStarting(true);

    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setErrorMsg(
        'Camera access requires HTTPS or localhost. Please use HTTPS or enter the barcode manually below.',
      );
      setStarting(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Camera is not supported in this browser. Use manual entry or external scanner.');
      setStarting(false);
      return;
    }

    try {
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, SUPPORTED_FORMATS);
      const reader = new BrowserMultiFormatReader(hints);

      if (!videoRef.current) return;

      const onResult = (result: { getText: () => string; getBarcodeFormat: () => unknown } | undefined) => {
        if (result && !detectedOnceRef.current) {
          detectedOnceRef.current = true;
          const text = result.getText();
          const fmt = String(result.getBarcodeFormat());
          stopCamera();
          onDetected(text, fmt);
        }
      };

      let controls: IScannerControls;
      if (selectedDeviceIndex === 0) {
        controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
            },
            audio: false,
          },
          videoRef.current,
          (result) => onResult(result),
        );
      } else {
        const videoDevices = await BrowserMultiFormatReader.listVideoInputDevices();
        setDevices(videoDevices);
        const deviceId =
          videoDevices.length > 0
            ? videoDevices[selectedDeviceIndex % videoDevices.length].deviceId
            : undefined;
        controls = await reader.decodeFromVideoDevice(
          deviceId,
          videoRef.current,
          (result) => onResult(result),
        );
      }

      controlsRef.current = controls;

      // Enumerate cameras after permission is granted so Switch Camera works on mobile
      try {
        const videoDevices = await BrowserMultiFormatReader.listVideoInputDevices();
        setDevices(videoDevices);
      } catch {
        // Ignore enumeration errors
      }

      // Check torch capability on active video track
      const stream = videoRef.current?.srcObject as MediaStream | null;
      const track = stream?.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() as MediaTrackCapabilities & { torch?: boolean };
      setTorchSupported(Boolean(caps?.torch));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (/permission|notallowed|denied/i.test(msg)) {
        setErrorMsg(
          'Camera permission was denied. Allow camera access in your browser settings or enter the barcode manually.',
        );
      } else {
        setErrorMsg(
          msg || 'Unable to access camera. Check if another app is using it or enter barcode manually.',
        );
      }
    } finally {
      setStarting(false);
    }
  }, [onDetected, selectedDeviceIndex, stopCamera]);

  useEffect(() => {
    void startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const toggleTorch = async () => {
    const stream = videoRef.current?.srcObject as MediaStream | null;
    const track = stream?.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Ignore if device rejects torch
    }
  };

  return (
    <div className="space-y-4">
      <div className="relative rounded-2xl overflow-hidden bg-black border border-neutral-800 aspect-[4/3] sm:aspect-video flex items-center justify-center">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />

        {/* Scan Reticle Overlay */}
        {!errorMsg && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-[72%] max-w-[280px] aspect-[16/10] border-2 border-brand-yellow/85 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] relative">
              <div className="absolute inset-x-3 top-1/2 h-[2px] bg-brand-yellow/80" />
            </div>
          </div>
        )}

        {starting && !errorMsg && (
          <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-2 text-white text-xs">
            <Camera className="w-6 h-6 text-brand-yellow animate-pulse" />
            <span>Starting camera preview...</span>
          </div>
        )}

        {errorMsg && (
          <div className="absolute inset-0 bg-[#111317] p-5 flex flex-col items-center justify-center text-center gap-3">
            <Camera className="w-8 h-8 text-status-warning" />
            <p className="text-xs sm:text-sm text-neutral-200 max-w-sm">{errorMsg}</p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {typeof window !== 'undefined' && window.location.protocol === 'http:' && (
                <Button
                  size="sm"
                  onClick={() => {
                    window.location.href = window.location.href.replace(/^http:/, 'https:');
                  }}
                >
                  Open in HTTPS
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => void startCamera()}
              >
                Retry Camera
              </Button>
            </div>
          </div>
        )}

        {/* Camera Controls */}
        <div className="absolute top-3 right-3 flex items-center gap-2">
          {torchSupported && (
            <button
              type="button"
              onClick={() => void toggleTorch()}
              aria-label="Toggle flashlight"
              className="p-2 rounded-full bg-black/65 text-white border border-white/20 hover:border-brand-yellow"
            >
              <Flashlight className={torchOn ? 'w-4 h-4 text-brand-yellow' : 'w-4 h-4'} />
            </button>
          )}
          {devices.length > 1 && (
            <button
              type="button"
              onClick={() => setSelectedDeviceIndex((i) => i + 1)}
              aria-label="Switch camera"
              className="p-2 rounded-full bg-black/65 text-white border border-white/20 hover:border-brand-yellow"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onCancel();
            }}
            aria-label="Close scanner"
            className="p-2 rounded-full bg-black/65 text-white border border-white/20 hover:border-status-danger"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Manual Barcode Fallback */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!manualCode.trim()) return;
          stopCamera();
          onDetected(manualCode.trim(), 'MANUAL');
        }}
        className="flex gap-2 items-end"
      >
        <div className="flex-1">
          <Input
            label="Manual Barcode / SKU Fallback"
            placeholder="Type barcode or SKU and press Enter..."
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!manualCode.trim()}>
          Lookup
        </Button>
      </form>
    </div>
  );
}

