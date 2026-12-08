import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, HelpCircle, Image as ImageIcon, Video, X, Zap } from "lucide-react";
import { SafeImage } from "../components/SafeImage";
import { useApp } from "../context/AppContext";
import { DESIGN_IMAGES } from "../data/sampleData";

export const SnapCamera: React.FC = () => {
  const { navigate, products, shop, setPendingAiJob, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string>("image/jpeg");
  const [cameraActive, setCameraActive] = useState(false);
  const [flashLight, setFlashLight] = useState(false);
  const [showTips, setShowTips] = useState(false);

  const sampleList = products.filter((p) => p.imageUrl || p.emoji);
  const activeSample = sampleList[selectedSampleIdx] ?? {
    name: products[0]?.name || shop.whatYouSell || `${shop.shopName} Special`,
    imageUrl: DESIGN_IMAGES.icedCoffee,
    emoji: products[0]?.emoji || "✨",
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startLiveCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Camera preview unavailable here — upload or snap a sample item.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setUploadedDataUrl(null);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      showToast("Camera permission needed — or tap Gallery to upload a photo.");
    }
  };

  const stopLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopLiveCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === "string" ? reader.result : null;
      if (!rawDataUrl) return;

      // Normalize & downscale uploaded photos to <= 1024px JPEG so Gemini Vision is fast & within payload limits
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setUploadedDataUrl(canvas.toDataURL("image/jpeg", 0.82));
          setUploadedMime("image/jpeg");
        } else {
          setUploadedDataUrl(rawDataUrl);
          setUploadedMime(file.type || "image/jpeg");
        }
      };
      img.onerror = () => {
        setUploadedDataUrl(rawDataUrl);
        setUploadedMime(file.type || "image/jpeg");
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSnap = () => {
    let capturedBase64: string | undefined;
    let previewUrl: string | undefined = uploadedDataUrl || activeSample.imageUrl;

    if (cameraActive && videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 640;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        capturedBase64 = dataUrl;
        previewUrl = dataUrl;
      }
      stopLiveCamera();
    } else if (uploadedDataUrl) {
      capturedBase64 = uploadedDataUrl;
    }

    setPendingAiJob({
      mode: "snap",
      imageBase64: capturedBase64,
      mimeType: uploadedMime,
      previewImageUrl: previewUrl,
      productNameHint: uploadedDataUrl || cameraActive ? undefined : activeSample.name,
    });
    navigate("ai-processing");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 max-w-md md:max-w-xl mx-auto w-full px-5 py-6 flex flex-col justify-between gap-4">
        {/* Top Controls */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              stopLiveCamera();
              navigate("home");
            }}
            className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-2 font-semibold text-sm cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={2} />
            <span>Back</span>
          </button>

          <span className="px-4 py-2 rounded-full bg-peach text-on-peach border-2 border-light-outline font-semibold text-sm truncate">
            Place your product here
          </span>

          <button
            type="button"
            onClick={() => setShowTips(true)}
            className="min-h-12 px-4 rounded-full bg-light-surface border-2 border-light-outline inline-flex items-center gap-1.5 font-semibold text-sm cursor-pointer"
          >
            <HelpCircle className="w-5 h-5" strokeWidth={2} />
            <span>Tips</span>
          </button>
        </header>

        {/* Friendly Rounded Viewfinder Frame */}
        <section
          className={`relative flex-1 min-h-88 rounded-[32px] border-4 border-light-outline overflow-hidden shadow-[0_6px_0_rgba(27,31,75,0.14)] bg-light-surface ${
            flashLight ? "brightness-110 ring-4 ring-marigold" : ""
          }`}
        >
          {cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full min-h-88 object-cover"
            />
          ) : uploadedDataUrl ? (
            <img
              src={uploadedDataUrl}
              alt="Uploaded product"
              className="w-full h-full min-h-88 object-cover"
            />
          ) : (
            <SafeImage
              src={activeSample.imageUrl}
              alt={activeSample.name}
              fallbackEmoji={activeSample.emoji || "🧋"}
              className="w-full h-full min-h-88 object-cover"
              fallbackClassName="w-full h-full min-h-88"
            />
          )}

          {/* Friendly corner guides */}
          <div className="absolute inset-6 border-2 border-dashed border-marigold rounded-[28px] pointer-events-none" />

          {/* Switch camera / sample bar */}
          <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={cameraActive ? stopLiveCamera : startLiveCamera}
              className="min-h-10 px-3.5 rounded-full bg-light-surface/95 border-2 border-light-outline font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Video className="w-4 h-4" />
              <span>{cameraActive ? "Stop camera" : "Use live camera"}</span>
            </button>
            {!cameraActive && !uploadedDataUrl && sampleList.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setSelectedSampleIdx((i) => (i + 1) % sampleList.length)
                }
                className="min-h-10 px-3.5 rounded-full bg-light-surface/95 border-2 border-light-outline font-semibold text-xs cursor-pointer"
              >
                Try next item ({activeSample.name})
              </button>
            )}
          </div>

          <div className="absolute bottom-4 inset-x-4 flex justify-center">
            <span className="px-4 py-2 rounded-full bg-light-surface/95 border-2 border-light-outline font-semibold text-sm text-center">
              Tap the big orange button to snap
            </span>
          </div>
        </section>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Bottom Capture Controls with Labels */}
        <footer className="flex items-center justify-between px-4 pb-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center gap-1 min-w-12 cursor-pointer"
          >
            <span className="w-12 h-12 rounded-full bg-light-surface border-2 border-light-outline flex items-center justify-center">
              <ImageIcon className="w-6 h-6" strokeWidth={2} />
            </span>
            <span className="font-semibold text-sm">Gallery</span>
          </button>

          <button
            type="button"
            onClick={handleSnap}
            aria-label="Take photo"
            className="flex flex-col items-center gap-1 cursor-pointer"
          >
            <span className="w-20 h-20 rounded-full bg-marigold border-4 border-light-outline shadow-[0_6px_0_#1B1F4B] flex items-center justify-center active:translate-y-1 transition-all">
              <Camera className="w-9 h-9 text-on-marigold" strokeWidth={2} />
            </span>
            <span className="font-semibold text-sm">Snap photo</span>
          </button>

          <button
            type="button"
            onClick={() => setFlashLight((f) => !f)}
            className="flex flex-col items-center gap-1 min-w-12 cursor-pointer"
          >
            <span
              className={`w-12 h-12 rounded-full border-2 border-light-outline flex items-center justify-center ${
                flashLight ? "bg-marigold text-on-marigold" : "bg-light-surface"
              }`}
            >
              <Zap className="w-6 h-6" strokeWidth={2} />
            </span>
            <span className="font-semibold text-sm">Light</span>
          </button>
        </footer>
      </main>

      {/* Pre-Snap Checklist Modal */}
      {showTips && (
        <div
          className="fixed inset-0 bg-[#1B1F4B]/45 z-50 flex items-end sm:items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Photo tips"
        >
          <div className="max-w-md w-full bg-light-surface rounded-[32px] border-2 border-light-outline shadow-[0_6px_0_#1B1F4B] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">
                3 quick photo tips
              </h2>
              <button
                type="button"
                onClick={() => setShowTips(false)}
                aria-label="Close tips"
                className="min-h-11 min-w-11 rounded-full bg-light-background border-2 border-light-outline flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-3 text-base">
              <li className="flex items-center gap-3 p-3 rounded-[18px] bg-peach border-2 border-light-outline">
                <Check className="w-5 h-5 text-leaf shrink-0" strokeWidth={2.5} />
                <span>Stand near bright shop light or daylight.</span>
              </li>
              <li className="flex items-center gap-3 p-3 rounded-[18px] bg-sky border-2 border-light-outline">
                <Check className="w-5 h-5 text-leaf shrink-0" strokeWidth={2.5} />
                <span>Keep the table or counter tidy behind the item.</span>
              </li>
              <li className="flex items-center gap-3 p-3 rounded-[18px] bg-leaf-soft border-2 border-light-outline">
                <Check className="w-5 h-5 text-leaf shrink-0" strokeWidth={2.5} />
                <span>Put one main product inside the orange dashed box.</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowTips(false)}
              className="w-full min-h-12 rounded-full bg-marigold text-on-marigold border-2 border-light-outline shadow-[0_4px_0_#1B1F4B] font-semibold text-base cursor-pointer"
            >
              Got it, ready to snap
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
