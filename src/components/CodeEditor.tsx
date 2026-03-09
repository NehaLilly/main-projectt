import Editor from "@monaco-editor/react";
import { LANGUAGES } from "../constants/languages";
import { emitProctorEvent } from "../events/proctorEventEmitter";

export default function CodeEditor({
  language,
  code,
  onChange,
}: {
  language: keyof typeof LANGUAGES;
  code: string;
  onChange: (v: string) => void;
}) {
  return (
    <Editor
      height="100%"
      language={LANGUAGES[language].monaco}
      value={code}
      theme="vs-dark"
      onChange={(v) => onChange(v || "")}

      // 🔥 THIS IS THE FIX
      onMount={(editor) => {
        // COPY
        editor.addCommand(
          editor.constructor.prototype._keybindingService._resolveKeybinding(
            2048 | 31 // Ctrl/Cmd + C
          )[0],
          () => {
            emitProctorEvent({
              studentId: "student_001",
              timestamp: Date.now(),
              type: "copy_paste",
              severity: "medium",
            });
          }
        );

        // PASTE
        editor.addCommand(
          editor.constructor.prototype._keybindingService._resolveKeybinding(
            2048 | 52 // Ctrl/Cmd + V
          )[0],
          () => {
            emitProctorEvent({
              studentId: "student_001",
              timestamp: Date.now(),
              type: "copy_paste",
              severity: "high",
            });
          }
        );
      }}

      options={{
        fontSize: 14,
        minimap: { enabled: false },
        automaticLayout: true,

        // IMPORTANT
        contextmenu: false, // disables right‑click paste
      }}
    />
  );
}
