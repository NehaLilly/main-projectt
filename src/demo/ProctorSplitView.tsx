import { useExam } from "../context/ExamContext";
import AIMonitoringPanel from "../components/AIMonitoringPanel";

export default function ProctorSplitView() {
  const { switchToCoding } = useExam();

  return (
    <div className="h-screen w-full flex">

      {/* LEFT: AI PROCTORING CAMERA */}
      <div className="w-1/2 h-full bg-black">
        <AIMonitoringPanel />
      </div>

      {/* RIGHT: AVATAR / PLACEHOLDER */}
      <div className="w-1/2 h-full bg-gray-100 flex flex-col items-center justify-center">
        <div className="text-gray-400 text-center mb-8">
          <p className="text-lg font-medium">Interviewer Avatar</p>
          <p className="text-sm">(to be added later)</p>
        </div>

        <button
          onClick={switchToCoding}
          className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
        >
          Start Coding
        </button>
      </div>

    </div>
  );
}
