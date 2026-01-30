// src/ai/hooks/useAIMonitoring.ts
import { useEffect, useRef, useState } from "react";
import { sendMediapipeFrame } from "../services/aiApi";

export function useAIMonitoring(studentId: string) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [micActive, setMicActive] = useState(false);

  // ✅ START camera + mic
  const start = async () => {
    if (streamRef.current) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    streamRef.current = stream;
    setMicActive(true);

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play();
    }
  };

  // ✅ Attach video to UI container
  const attachVideo = () => {
    if (!containerRef.current) return;

    if (!videoRef.current) {
      const video = document.createElement("video");
      video.autoplay = true;
      video.muted = true;
      video.style.width = "100%";
      video.style.height = "100%";
      video.style.objectFit = "cover";

      if (streamRef.current) {
        video.srcObject = streamRef.current;
      }

      containerRef.current.appendChild(video);
      videoRef.current = video;
    }
  };

  // ✅ Send frames to backend (MediaPipe)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!videoRef.current) return;

      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(videoRef.current, 0, 0);
      const base64 = canvas.toDataURL("image/jpeg");

      sendMediapipeFrame(studentId, base64).catch(() => {});
    }, 1500);

    return () => clearInterval(interval);
  }, [studentId]);

  return {
    start,          // 🔥 REQUIRED
    attachVideo,    // 🔥 REQUIRED
    containerRef,
    micActive,
  };
}
