import { useEffect, useRef, useState } from 'react';
import { sendMediapipeFrame } from '../services/aiApi';

export function useAIMonitoring() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<any>(null);

  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isModelLoaded] = useState(true);

  const [detectionResult, setDetectionResult] = useState<any>(null);

  const STUDENT_ID = 'student-1';

  async function startMonitoring() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      intervalRef.current = setInterval(captureFrame, 1500);
      setIsActive(true);
    } catch (e) {
      setError('Camera access denied');
    }
  }

  function stopMonitoring() {
    intervalRef.current && clearInterval(intervalRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    setIsActive(false);
  }

  async function captureFrame() {
    if (!videoRef.current) return;

    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0);
    const base64 = canvas.toDataURL('image/jpeg').split(',')[1];

    try {
      const res = await sendMediapipeFrame(STUDENT_ID, base64);

      if (res.events && res.events.length > 0) {
        const e = res.events[0];

        setDetectionResult({
          suspiciousActivity: true,
          faceDetected: e.type !== 'face_not_detected',
          confidence: e.confidence ?? 0.7,
          gazeDirection: { x: 0, y: 0 },
          headPose: { yaw: 0, pitch: 0 },
          handsVisible: 1,
          type: e.type
        });
      } else {
        setDetectionResult({
          suspiciousActivity: false,
          faceDetected: true,
          confidence: 0.2,
          gazeDirection: { x: 0, y: 0 },
          headPose: { yaw: 0, pitch: 0 },
          handsVisible: 1
        });
      }
    } catch (err) {
      console.error(err);
    }
  }

  function getVideoElement() {
    return videoRef.current;
  }

  return {
    isActive,
    detectionResult,
    error,
    isModelLoaded,
    startMonitoring,
    stopMonitoring,
    getVideoElement
  };
}
