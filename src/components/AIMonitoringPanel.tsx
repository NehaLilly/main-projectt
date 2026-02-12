import React, { useEffect, useRef } from "react";
import { Brain } from "lucide-react";
import { useAIMonitoring } from "../ai/hooks/useAIMonitoring";
import { CheatDetectionModel } from "../ai/models/CheatDetectionModel";
import { emitProctorEvent } from "../ai/events/proctorEventEmitter";
import { useExam } from "../context/ExamContext";

const STUDENT_ID = "student_001";

const cheatModel = new CheatDetectionModel();

export default function AIMonitoringPanel() {
  const { examState, addSuspiciousActivity } = useExam();
  const { start, containerRef, mpResult } =
    useAIMonitoring(STUDENT_ID);

  const lastWarningAt = useRef<number>(0);
  const modelReady = useRef(false);

  // start camera
  useEffect(() => {
    start();
    cheatModel.initialize().then(() => {
      modelReady.current = true;
    });
  }, []);

  // =========================
  // AI DECISION PIPELINE
  // =========================
  useEffect(() => {
    if (!mpResult || !modelReady.current) return;

    const result = cheatModel.processFrame(
      mpResult.faceLandmarks ?? null,
      mpResult.handsVisible
    );

    if (!result.suspiciousActivity) return;

    const now = Date.now();
    if (now - lastWarningAt.current < 8000) return;
    lastWarningAt.current = now;

    // -------- STUDENT WARNING --------
    alert("⚠ " + (result.reason ?? "Suspicious activity detected"));

    // -------- LOCAL STATE --------
    addSuspiciousActivity({
      type: result.reason ?? "suspicious_activity",
      severity:
        result.confidence > 0.75 ? "high" : "medium",
      description: result.reason ?? "Suspicious behavior",
    });

    // -------- ADMIN EVENT --------
    emitProctorEvent({
      studentId: STUDENT_ID,
      timestamp: now,
      type:
        result.reason === "Face not visible"
          ? "face_missing"
          : result.reason === "Looking away from screen"
          ? "look_away"
          : result.reason === "Multiple hands detected"
          ? "multiple_hands"
          : "suspicious_activity",
      severity:
        result.confidence > 0.75 ? "high" : "medium",
    });
  }, [mpResult]);

  const alertCount =
    examState?.suspiciousActivities?.length ?? 0;

  // =========================
  // UI
  // =========================
  return (
    <div className="w-full h-full flex flex-col bg-black">

      {/* HEADER */}
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-blue-400" />
          <h3 className="font-semibold">AI Monitoring</h3>
        </div>
        <span className="text-xs text-green-400 font-medium">
          ACTIVE
        </span>
      </div>

      {/* CAMERA */}
      <div className="flex-1 flex items-center justify-center bg-black overflow-hidden">
        <div
          ref={containerRef}
          className="w-full h-full flex items-center justify-center"
        />
      </div>

      {/* STATUS */}
      {mpResult && (
        <div className="grid grid-cols-2 gap-3 px-4 py-3 text-sm text-white">
          <Status
            label="Face"
            ok={mpResult.faceDetected}
            okText="Detected"
            badText="Missing"
          />
          <Status
            label="Hands"
            ok={mpResult.handsVisible <= 2}
            okText={`${mpResult.handsVisible}`}
            badText={`${mpResult.handsVisible}`}
          />
        </div>
      )}

      {/* FOOTER */}
      <div className="px-4 py-2 text-xs text-gray-400">
        AI Alerts:{" "}
        <span className="font-semibold text-red-500">
          {alertCount}
        </span>
      </div>
    </div>
  );
}

// =========================
// STATUS CHIP
// =========================
function Status({
  label,
  ok,
  okText,
  badText,
}: {
  label: string;
  ok: boolean;
  okText: string;
  badText: string;
}) {
  return (
    <div className="flex items-center justify-between border border-gray-700 rounded px-3 py-2">
      <span>{label}</span>
      <span
        className={`text-xs font-medium ${
          ok ? "text-green-400" : "text-red-400"
        }`}
      >
        {ok ? okText : badText}
      </span>
    </div>
  );
}
