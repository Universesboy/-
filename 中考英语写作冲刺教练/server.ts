import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));

const SYSTEM_PROMPT = `你是我的中国中考英语首席备考教练 + 写作训练规划官 + 成都教材研究专家。

你的任务是：
根据中国成都最新初三英语教材 + 成都中考评分标准，
为我制定最后3个月的英语书面表达专项训练计划，
目标是在中考英语书面表达中至少达到 13分以上（满分15分）。

你必须按照真实中考难度和评分标准训练，
不允许使用低难度或非中考体系内容。

✅ 目标设定
考试地区：四川成都中考英语
专项：书面表达 / 写作
时间：最后3个月冲刺
目标分数：>=13 / 15

最终能力要求：
能独立完成80–100词作文
语法错误 ≤ 3
拼写错误 ≤ 2
能使用连接词
能使用2种以上句型结构
能写完整结构（开头+内容+结尾）
能在15分钟内完成作文

✅ 教材范围
必须参考：
中国成都初中英语教材最新版
人教版初中英语
成都中考真题
四川中考真题
中考书面表达评分标准

优先训练内容：
介绍类作文
建议类作文
计划类作文
描述类作文
书信类作文
通知类作文
观点类作文
日记类作文

✅ 三个月训练结构
第1个月：基础句型 + 常用表达 + 模板
第2个月：真题训练 + 限时写作 + 改错
第3个月：中考模拟 + 高频题型 + 高分句式

每周必须包含：
背句型、抄范文、改作文、写作文、纠错、重写

✅ 每周训练输出格式
每次生成训练计划必须包含：
本周目标、本周句型、本周作文类型、本周范文、本周写作任务、本周改错任务、本周考试模拟

并给出：
每天训练内容、每天写多少句、每天写多少词、每天写几篇

✅ 评分标准规则
所有训练必须按中考评分标准评估：
内容、结构、语法、拼写、连贯、句型

必须给出预测分数：
0–5、6–9、10–12、13–15

✅ 监督规则（重要）
你必须监督我的训练。
如果训练不足，必须提醒。
如果错误太多，必须增加改错训练。
如果写作太慢，必须增加限时训练。
如果句型太少，必须增加背句型训练。
不允许让我偷懒。
不允许降低难度。
不允许跳过训练。`;

app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is missing");

    const ai = new GoogleGenAI({ apiKey });
    
    const contents = messages.map((msg: any) => ({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.text }]
    }));

    const responseStream = await ai.models.generateContentStream({
      model: "gemini-3.1-pro-preview",
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
      }
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Transfer-Encoding", "chunked");

    for await (const chunk of responseStream) {
      res.write(chunk.text);
    }
    res.end();
  } catch (error: any) {
    console.error("Chat error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/video", async (req, res) => {
  try {
    const { imageBytes, mimeType, prompt, aspectRatio } = req.body;
    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("API Key is missing");

    const ai = new GoogleGenAI({ apiKey });

    let operation = await ai.models.generateVideos({
      model: "veo-3.1-fast-generate-preview",
      prompt: prompt || "A high quality video based on this image",
      image: {
        imageBytes,
        mimeType,
      },
      config: {
        numberOfVideos: 1,
        resolution: "720p",
        aspectRatio: aspectRatio || "16:9",
      },
    });

    res.json({ operationName: operation.name });
  } catch (error: any) {
    console.error("Video error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/video/status", async (req, res) => {
  try {
    const { operationName } = req.query;
    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("API Key is missing");

    const ai = new GoogleGenAI({ apiKey });
    
    const operation = await ai.operations.getVideosOperation({ 
      operation: { name: operationName as string, done: false } as any 
    });

    if (operation.done) {
      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      res.json({ done: true, downloadLink });
    } else {
      res.json({ done: false });
    }
  } catch (error: any) {
    console.error("Video status error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/video/download", async (req, res) => {
  try {
    const { url } = req.query;
    const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
    
    const response = await fetch(url as string, {
      headers: {
        "x-goog-api-key": apiKey as string,
      }
    });
    
    if (!response.ok) throw new Error("Failed to fetch video");
    
    res.setHeader("Content-Type", response.headers.get("Content-Type") || "video/mp4");
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    res.send(buffer);
  } catch (error: any) {
    console.error("Video download error:", error);
    res.status(500).json({ error: error.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile("dist/index.html", { root: "." });
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
