import { useRef, useState } from 'react';

export function useAudioMonitoring(onSoundDetected: () => void) {
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const intervalRef = useRef<number | null>(null);

  const [isAudioActive, setIsAudioActive] = useState(false);

  async function startAudioMonitoring() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;

      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;

      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      intervalRef.current = window.setInterval(() => {
        analyser.getByteFrequencyData(dataArray);

        // average sound level
        const avg =
          dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

        // 🔊 threshold (adjust if needed)
        if (avg > 20) {
          onSoundDetected();
        }
      }, 1500);

      setIsAudioActive(true);
    } catch (e) {
      console.error('Microphone access denied');
    }
  }

  function stopAudioMonitoring() {
    intervalRef.current && clearInterval(intervalRef.current);
    audioStreamRef.current?.getTracks().forEach(t => t.stop());
    audioContextRef.current?.close();
    setIsAudioActive(false);
  }

  return {
    isAudioActive,
    startAudioMonitoring,
    stopAudioMonitoring
  };
}
