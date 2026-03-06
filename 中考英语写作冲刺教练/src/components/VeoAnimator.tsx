import React, { useState, useRef, useEffect } from "react";
import { Upload, Image as ImageIcon, Video, Loader2, PlayCircle, AlertCircle, Key } from "lucide-react";
import { fileToBase64, cn } from "../lib/utils";

// Add global type for window.aistudio
declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export default function VeoAnimator() {
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16">("16:9");
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progressMessage, setProgressMessage] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
      } else {
        // If not in AI Studio environment, assume key is provided via env
        setHasKey(true);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      await window.aistudio.openSelectKey();
      // Assume success to mitigate race condition
      setHasKey(true);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        setError("请上传图片文件");
        return;
      }
      setImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setError(null);
      setVideoUrl(null);
    }
  };

  const handleGenerate = async () => {
    if (!image) {
      setError("请先上传图片");
      return;
    }

    setIsGenerating(true);
    setError(null);
    setVideoUrl(null);
    setProgressMessage("正在初始化视频生成任务...");

    try {
      const base64Data = await fileToBase64(image);

      setProgressMessage("正在上传图片并请求生成...");
      
      const initResponse = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBytes: base64Data,
          mimeType: image.type,
          prompt,
          aspectRatio
        })
      });
      
      if (!initResponse.ok) {
        const errData = await initResponse.json();
        throw new Error(errData.error || "Failed to start video generation");
      }
      
      const { operationName } = await initResponse.json();

      setProgressMessage("视频生成中，这可能需要几分钟时间，请耐心等待...");
      
      // Poll for completion
      let downloadLink = null;
      while (true) {
        await new Promise((resolve) => setTimeout(resolve, 10000));
        setProgressMessage("视频生成中，请耐心等待... (正在轮询状态)");
        
        const statusResponse = await fetch(`/api/video/status?operationName=${encodeURIComponent(operationName)}`);
        if (!statusResponse.ok) {
           const errData = await statusResponse.json();
           throw new Error(errData.error || "Failed to check status");
        }
        
        const statusData = await statusResponse.json();
        if (statusData.done) {
          downloadLink = statusData.downloadLink;
          break;
        }
      }

      if (!downloadLink) {
        throw new Error("未能获取到视频链接");
      }

      setProgressMessage("正在获取视频...");
      
      // Fetch via proxy
      const videoResponse = await fetch(`/api/video/download?url=${encodeURIComponent(downloadLink)}`);
      
      if (!videoResponse.ok) {
        throw new Error("下载视频失败");
      }

      const blob = await videoResponse.blob();
      const url = URL.createObjectURL(blob);
      setVideoUrl(url);
      setProgressMessage("");
    } catch (err: any) {
      console.error("Video generation error:", err);
      setError(err.message || "生成视频时发生错误");
    } finally {
      setIsGenerating(false);
    }
  };

  if (hasKey === false) {
    return (
      <div className="flex flex-col h-full bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm p-6 md:p-8 items-center justify-center">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto">
            <Key size={32} />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-slate-800">需要 API Key</h2>
            <p className="text-slate-500">
              使用 Veo 视频生成功能需要您提供自己的 Google Cloud API Key。请确保该 Key 关联了已启用计费的项目。
            </p>
            <a
              href="https://ai.google.dev/gemini-api/docs/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="text-indigo-600 hover:underline text-sm inline-block mt-2"
            >
              了解更多关于计费的信息
            </a>
          </div>
          <button
            onClick={handleSelectKey}
            className="w-full py-3 px-4 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
          >
            <Key size={18} />
            选择 API Key
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm p-6 md:p-8">
      <div className="max-w-3xl mx-auto w-full space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-semibold text-slate-800 flex items-center justify-center gap-2">
            <Video className="text-indigo-600" />
            Veo 视频生成器
          </h2>
          <p className="text-slate-500">
            上传一张图片，让 Veo 为你生成一段生动的视频，激发你的写作灵感。
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Left Column: Controls */}
          <div className="space-y-6">
            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                1. 上传参考图片
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors",
                  imagePreview
                    ? "border-indigo-300 bg-indigo-50/50"
                    : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50"
                )}
              >
                {imagePreview ? (
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                      <span className="text-white text-sm font-medium flex items-center gap-2">
                        <Upload size={16} /> 更换图片
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 py-8">
                    <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                      <ImageIcon size={24} />
                    </div>
                    <div className="text-sm text-slate-600">
                      点击或拖拽上传图片
                    </div>
                    <div className="text-xs text-slate-400">
                      支持 JPG, PNG 格式
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  accept="image/*"
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                2. 视频提示词 (可选)
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="描述你希望视频中发生什么（例如：一只猫在草地上奔跑）..."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none h-24"
              />
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                3. 视频比例
              </label>
              <div className="flex gap-4">
                <button
                  onClick={() => setAspectRatio("16:9")}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl border text-sm font-medium transition-colors flex items-center justify-center gap-2",
                    aspectRatio === "16:9"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  <div className="w-6 h-4 border-2 border-current rounded-sm" />
                  16:9 (横屏)
                </button>
                <button
                  onClick={() => setAspectRatio("9:16")}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl border text-sm font-medium transition-colors flex items-center justify-center gap-2",
                    aspectRatio === "9:16"
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  <div className="w-4 h-6 border-2 border-current rounded-sm" />
                  9:16 (竖屏)
                </button>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={!image || isGenerating}
              className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  生成中...
                </>
              ) : (
                <>
                  <PlayCircle size={18} />
                  生成视频
                </>
              )}
            </button>

            {error && (
              <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-start gap-3 text-sm border border-red-100">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}
          </div>

          {/* Right Column: Result */}
          <div className="flex flex-col bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden min-h-[400px]">
            <div className="p-4 border-b border-slate-200 bg-white">
              <h3 className="font-medium text-slate-800 flex items-center gap-2">
                生成结果
              </h3>
            </div>
            <div className="flex-1 p-6 flex items-center justify-center">
              {videoUrl ? (
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  loop
                  className={cn(
                    "rounded-lg shadow-md max-h-[500px] bg-black",
                    aspectRatio === "16:9" ? "w-full aspect-video" : "h-full aspect-[9/16]"
                  )}
                />
              ) : isGenerating ? (
                <div className="text-center space-y-4">
                  <div className="relative w-16 h-16 mx-auto">
                    <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-indigo-600 font-medium">正在生成视频</p>
                    <p className="text-sm text-slate-500 max-w-[250px] mx-auto">
                      {progressMessage}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-center text-slate-400 space-y-3">
                  <Video size={48} className="mx-auto opacity-20" />
                  <p>视频将在这里显示</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
