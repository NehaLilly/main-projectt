import * as tf from "@tensorflow/tfjs";

export interface DetectionResult {
  gazeDirection: { x: number; y: number };
  faceDetected: boolean;
  handsVisible: number;
  headPose: { pitch: number; yaw: number; roll: number };
  suspiciousActivity: boolean;
  confidence: number;
  reason?: string;
}

export class CheatDetectionModel {
  private model: tf.LayersModel | null = null;
  private isInitialized = false;

  // ⏱ timers (proctoring-grade)
  private lookAwaySince: number | null = null;
  private faceMissingSince: number | null = null;

  async initialize() {
    try {
      this.model = await tf.loadLayersModel(
        "/models/cheat_detection_model.json"
      );
      this.isInitialized = true;
      console.log("Cheat detection model loaded");
    } catch {
      console.warn("ML model missing, using rule-based detection");
      this.isInitialized = true;
    }
  }

  // =================================================
  // MAIN ENTRY POINT (CALLED EVERY FRAME / TICK)
  // =================================================
  processFrame(
    faceLandmarks: any | null,
    handsVisible: number
  ): DetectionResult {
    const now = Date.now();
    const faceDetected = !!faceLandmarks;

    // ---------------- FACE MISSING ----------------
    if (!faceDetected) {
      if (!this.faceMissingSince) this.faceMissingSince = now;
    } else {
      this.faceMissingSince = null;
    }

    // ---------------- ANALYTICS ----------------
    const gazeDirection = this.calculateGazeDirection(faceLandmarks);
    const headPose = this.calculateHeadPose(faceLandmarks);

    const lookingAway =
      Math.abs(gazeDirection.x) > 0.35 ||
      Math.abs(gazeDirection.y) > 0.35 ||
      Math.abs(headPose.yaw) > 30;

    // ---------------- LOOK-AWAY TIMER ----------------
    if (lookingAway && faceDetected) {
      if (!this.lookAwaySince) this.lookAwaySince = now;
    } else {
      this.lookAwaySince = null;
    }

    const lookAwayTooLong =
      this.lookAwaySince !== null &&
      now - this.lookAwaySince > 2500;

    const faceMissingTooLong =
      this.faceMissingSince !== null &&
      now - this.faceMissingSince > 2000;

    const tooManyHands = handsVisible > 2;

    // ---------------- FINAL DECISION ----------------
    let suspicious = false;
    let reason = "";

    if (faceMissingTooLong) {
      suspicious = true;
      reason = "Face not visible";
    } else if (lookAwayTooLong) {
      suspicious = true;
      reason = "Looking away from screen";
    } else if (tooManyHands) {
      suspicious = true;
      reason = "Multiple hands detected";
    }

    const confidence = this.calculateConfidence(
      gazeDirection,
      headPose,
      handsVisible,
      faceDetected
    );

    return {
      gazeDirection,
      faceDetected,
      handsVisible,
      headPose,
      suspiciousActivity: suspicious,
      confidence,
      reason,
    };
  }

  // =================================================
  // ANALYTICS
  // =================================================

  private calculateGazeDirection(faceLandmarks: any) {
    if (!faceLandmarks) return { x: 0, y: 0 };

    const leftEye = faceLandmarks[33];
    const rightEye = faceLandmarks[263];
    const nose = faceLandmarks[1];

    const centerEyeX = (leftEye.x + rightEye.x) / 2;
    const centerEyeY = (leftEye.y + rightEye.y) / 2;

    return {
      x: centerEyeX - nose.x,
      y: centerEyeY - nose.y,
    };
  }

  private calculateHeadPose(faceLandmarks: any) {
    if (!faceLandmarks) return { pitch: 0, yaw: 0, roll: 0 };

    const leftEar = faceLandmarks[234];
    const rightEar = faceLandmarks[454];
    const chin = faceLandmarks[175];
    const forehead = faceLandmarks[10];

    const yaw =
      ((rightEar.x - leftEar.x) / (rightEar.z - leftEar.z + 1e-6)) *
      45;

    const pitch =
      ((forehead.y - chin.y) / (forehead.z - chin.z + 1e-6)) *
      45;

    const roll =
      ((rightEar.y - leftEar.y) / (rightEar.x - leftEar.x + 1e-6)) *
      45;

    return { pitch, yaw, roll };
  }

  // =================================================
  // CONFIDENCE
  // =================================================
  private calculateConfidence(
    gaze: any,
    head: any,
    handsVisible: number,
    faceDetected: boolean
  ) {
    let c = 0.4;

    if (!faceDetected) c += 0.3;
    if (Math.abs(gaze.x) > 0.35) c += 0.2;
    if (Math.abs(gaze.y) > 0.35) c += 0.2;
    if (Math.abs(head.yaw) > 30) c += 0.15;
    if (handsVisible > 2) c += 0.15;

    return Math.min(c, 1);
  }

  dispose() {
    this.model?.dispose();
  }
}
