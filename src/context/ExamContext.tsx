import { createContext, useContext, useState, ReactNode } from "react";

type ExamMode = "interview" | "coding" | "ended";

interface SuspiciousActivity {
  id: string;
  type: string;
  severity: "low" | "medium" | "high";
  description: string;
  timestamp: Date;
}

interface CodeSubmission {
  id: string;
  code: string;
  language: string;
  timestamp: Date;
}

interface ExamState {
  mode: ExamMode;
  currentQuestion: number;
  timeRemaining: number;
  codeSubmissions: CodeSubmission[];
  suspiciousActivities: SuspiciousActivity[];
  tabSwitches: number;
  copyPasteAttempts: number;
}

interface ExamContextType {
  examState: ExamState;
  startInterview: () => void;
  switchToCoding: () => void;
  endExam: () => void;
  submitCode: (code: string, language: string) => void;
  updateTimeRemaining: (time: number) => void;
  addSuspiciousActivity: (
    activity: Omit<SuspiciousActivity, "id" | "timestamp">
  ) => void;
}

const ExamContext = createContext<ExamContextType | null>(null);

export function ExamProvider({ children }: { children: ReactNode }) {
  const [examState, setExamState] = useState<ExamState>({
    mode: "interview",
    currentQuestion: 1,
    timeRemaining: 3600,
    codeSubmissions: [],
    suspiciousActivities: [],
    tabSwitches: 0,
    copyPasteAttempts: 0,
  });

  const startInterview = () => {
    setExamState((p) => ({ ...p, mode: "interview" }));
  };

  const switchToCoding = () => {
    setExamState((p) => ({ ...p, mode: "coding" }));
  };

  const endExam = () => {
    setExamState((p) => ({ ...p, mode: "ended" }));
  };

  const submitCode = (code: string, language: string) => {
    setExamState((p) => ({
      ...p,
      codeSubmissions: [
        ...p.codeSubmissions,
        {
          id: Date.now().toString(),
          code,
          language,
          timestamp: new Date(),
        },
      ],
    }));
  };

  const updateTimeRemaining = (time: number) => {
    setExamState((p) => ({ ...p, timeRemaining: time }));
  };

  const addSuspiciousActivity = (
    activity: Omit<SuspiciousActivity, "id" | "timestamp">
  ) => {
    const newActivity: SuspiciousActivity = {
      ...activity,
      id: Date.now().toString(),
      timestamp: new Date(),
    };

    setExamState((p) => ({
      ...p,
      suspiciousActivities: [...p.suspiciousActivities, newActivity],
      tabSwitches:
        activity.type === "tab-switch"
          ? p.tabSwitches + 1
          : p.tabSwitches,
      copyPasteAttempts:
        activity.type === "copy-paste"
          ? p.copyPasteAttempts + 1
          : p.copyPasteAttempts,
    }));

    // send event to backend
    fetch("http://localhost:8000/proctor/event", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        studentId: "student_001",
        ...newActivity,
      }),
    }).catch(() => {});
  };

  return (
    <ExamContext.Provider
      value={{
        examState,
        startInterview,
        switchToCoding,
        endExam,
        submitCode,
        updateTimeRemaining,
        addSuspiciousActivity,
      }}
    >
      {children}
    </ExamContext.Provider>
  );
}

export function useExam() {
  const ctx = useContext(ExamContext);
  if (!ctx) throw new Error("useExam must be used inside ExamProvider");
  return ctx;
}