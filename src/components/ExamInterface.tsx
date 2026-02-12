import { useEffect } from "react";
import { useExam } from "../context/ExamContext";
import ProctorSplitView from "../demo/ProctorSplitView";
import MonacoEditorScreen from "../demo/MonacoEditorScreen";

export default function ExamInterface({ onLogout }: { onLogout: () => void }) {
  const { examState } = useExam();

  useEffect(() => {
    document.documentElement.requestFullscreen().catch(() => {});
  }, []);

  return (
    <div className="min-h-screen w-full flex flex-col">

      {/* TOP BAR */}
      <header className="h-14 bg-white border-b flex items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold">
            EVA Examination Environment
          </span>
          <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-700">
            Interview Mode
          </span>
        </div>

        <button
          onClick={onLogout}
          className="text-sm font-medium text-red-600"
        >
          Exit Exam
        </button>
      </header>

      {/* MAIN */}
      <main className="flex-1">
        {examState.mode === "interview" && <ProctorSplitView />}
        {examState.mode === "coding" && <MonacoEditorScreen />}
      </main>

    </div>
  );
}
