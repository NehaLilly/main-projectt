// src/ai/services/aiApi.ts

const BACKEND_URL = 'http://localhost:8000';

export async function sendMediapipeFrame(
  studentId: string,
  base64Image: string
) {
  const res = await fetch(`${BACKEND_URL}/mediapipe_detect`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      studentId,
      image: base64Image,
    }),
  });

  if (!res.ok) {
    throw new Error('Failed to send mediapipe frame');
  }

  return await res.json();
}
