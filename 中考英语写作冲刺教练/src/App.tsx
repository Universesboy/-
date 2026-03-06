import React, { useState } from "react";
import { GraduationCap, Video, MessageSquare } from "lucide-react";
import ChatTutor from "./components/ChatTutor";
import VeoAnimator from "./components/VeoAnimator";
import { cn } from "./lib/utils";

export default function App() {
  const [activeTab, setActiveTab] = useState<"chat" | "video">("chat");

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-md">
              <GraduationCap size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800 tracking-tight">
                中考英语写作冲刺教练
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                成都中考标准 · 15分满分冲刺
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/60">
            <button
              onClick={() => setActiveTab("chat")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                activeTab === "chat"
                  ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/50"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              )}
            >
              <MessageSquare size={16} />
              AI 辅导
            </button>
            <button
              onClick={() => setActiveTab("video")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200",
                activeTab === "video"
                  ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/50"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/50"
              )}
            >
              <Video size={16} />
              Veo 视频生成
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 lg:p-8 h-[calc(100vh-4rem)]">
        {activeTab === "chat" ? <ChatTutor /> : <VeoAnimator />}
      </main>
    </div>
  );
}

