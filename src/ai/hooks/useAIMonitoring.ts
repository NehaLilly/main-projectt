import { useRef, useState, useEffect } from "react";
import { emitProctorEvent } from "../events/proctorEventEmitter";
import { useAudioMonitoring } from "./useAudioMonitoring";

const FRAME_INTERVAL_MS = 2000;

export function useAIMonitoring(studentId: string) {

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [micActive, setMicActive] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  // 🔊 AUDIO MONITORING
  const { startAudioMonitoring, stopAudioMonitoring } =
    useAudioMonitoring(() => {
      emitProctorEvent({
        studentId,
        timestamp: Date.now(),
        type: "audio_detected",
        severity: "medium",
      });
    });

  // =========================
  // START CAMERA
  // =========================
  async function start() {
    if (streamRef.current) return;

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720 },
      audio: true,
    });

    streamRef.current = stream;
    setMicActive(stream.getAudioTracks().length > 0);

    // START AUDIO MONITORING
    startAudioMonitoring();

    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;

    await new Promise<void>((res) => {
      video.onloadedmetadata = () => {
        video.play();
        res();
      };
    });

    videoRef.current = video;
    setCameraReady(true);

    attachVideo();
  }

  // =========================
  // ATTACH VIDEO
  // =========================
  function attachVideo() {
    if (!containerRef.current || !videoRef.current) return;

    containerRef.current.innerHTML = "";
    containerRef.current.appendChild(videoRef.current);

    videoRef.current.style.width = "100%";
    videoRef.current.style.height = "100%";
    videoRef.current.style.objectFit = "contain";
  }

  // =========================
  // FULLSCREEN ENFORCEMENT
  // =========================
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) {
        emitProctorEvent({
          studentId,
          timestamp: Date.now(),
          type: "fullscreen_exit",
          severity: "high",
        });

        document.documentElement.requestFullscreen().catch(() => {});
      }
    };

    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [studentId]);

  // =========================
  // TAB SWITCH DETECTION
  // =========================
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) {
        emitProctorEvent({
          studentId,
          timestamp: Date.now(),
          type: "tab_switch",
          severity: "medium",
        });
      }
    };

    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [studentId]);

  // =========================
  // COPY / PASTE DETECTION
  // =========================
  useEffect(() => {
    const handler = (e: ClipboardEvent) => {
      emitProctorEvent({
        studentId,
        timestamp: Date.now(),
        type: "copy_paste",
        severity: e.type === "paste" ? "high" : "medium",
      });
    };

    window.addEventListener("copy", handler, true);
    window.addEventListener("cut", handler, true);
    window.addEventListener("paste", handler, true);

    return () => {
      window.removeEventListener("copy", handler, true);
      window.removeEventListener("cut", handler, true);
      window.removeEventListener("paste", handler, true);
    };
  }, [studentId]);

  // =========================
  // YOLO POLLING
  // =========================
  useEffect(() => {
    if (!cameraReady || !videoRef.current) return;

    const interval = setInterval(async () => {
      const video = videoRef.current;
      if (!video) return;

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(video, 0, 0);

      const frameBase64 = canvas
        .toDataURL("image/jpeg", 0.85)
        .split(",")[1];

      try {
        const res = await fetch("http://localhost:8000/detect_objects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentId,
            image: frameBase64,
          }),
        });

        const data = await res.json();

        if (!Array.isArray(data.detections)) return;

        data.detections.forEach((d: any) => {
          emitProctorEvent({
            studentId,
            timestamp: Date.now(),
            type: d.type,
            severity: d.severity ?? "medium",
            confidence: d.confidence,
            direction: d.direction,
          });
        });

      } catch (err) {
        console.error("AI monitoring error:", err);
      }

    }, FRAME_INTERVAL_MS);

    return () => clearInterval(interval);

  }, [cameraReady, studentId]);

  // =========================
  // CLEANUP
  // =========================
  useEffect(() => {
    return () => {
      stopAudioMonitoring();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  return {
    start,
    containerRef,
    micActive,
    attachVideo,
  };
}