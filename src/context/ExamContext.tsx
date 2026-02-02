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
  });

  const addSuspiciousActivity = (activity: {
    type: string;
    severity: "low" | "medium" | "high";
    description: string;
  }) => {
    const event = {
      id: Date.now().toString(),
      timestamp: new Date(),
      ...activity,
    };

    setExamState((p) => ({
      ...p,
      suspiciousActivities: [...p.suspiciousActivities, event],
    }));

    // 🔥 SEND TO BACKEND (ADMIN DASHBOARD)
    fetch("http://localhost:8000/proctor/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: "student_001",
        ...event,
      }),
    }).catch(() => {});
  };

  return (
    <ExamContext.Provider
      value={{
        examState,
        startInterview: () =>
          setExamState((p) => ({ ...p, mode: "interview" })),
        switchToCoding: () =>
          setExamState((p) => ({ ...p, mode: "coding" })),
        endExam: () =>
          setExamState((p) => ({ ...p, mode: "ended" })),
        submitCode: (code, language) =>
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
          })),
        updateTimeRemaining: (time) =>
          setExamState((p) => ({ ...p, timeRemaining: time })),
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
