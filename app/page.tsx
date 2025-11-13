"use client";

import { useState } from "react";
import useSWR from "swr";
import { v4 as uuidv4 } from "uuid";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const DURATIONS = [
  { label: "88 seconds", value: 88 },
  { label: "60 seconds", value: 60 },
  { label: "3 minutes", value: 180 },
  { label: "5 minutes", value: 300 },
  { label: "10 minutes", value: 600 },
];

const ASPECTS = [
  { label: "16:9 (Landscape)", value: "16:9" },
  { label: "9:16 (Portrait)", value: "9:16" },
];

export default function Page() {
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState(88);
  const [aspect, setAspect] = useState("16:9");
  const [submitting, setSubmitting] = useState(false);
  const [jobs, setJobs] = useState<string[]>([]);

  const { data: statuses } = useSWR(
    jobs.length ? `/api/status?ids=${jobs.join(",")}` : null,
    fetcher,
    { refreshInterval: 2000 }
  );

  async function submitGenerate(formData?: { prompt?: string; duration?: number; aspect?: string }) {
    const body = {
      prompt: formData?.prompt ?? prompt,
      duration: formData?.duration ?? duration,
      aspect: formData?.aspect ?? aspect,
    };
    setSubmitting(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json?.id) setJobs((j) => [json.id, ...j]);
    } finally {
      setSubmitting(false);
    }
  }

  async function sendChat(message: string) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    const json = await res.json();
    if (json?.action?.type === "generate") {
      await submitGenerate({
        prompt: json.action.prompt,
        duration: json.action.duration,
        aspect: json.action.aspect,
      });
    }
  }

  return (
    <div className="container">
      <div className="header">
        <div className="brand">Agentic Video Generator</div>
        <div className="badge">Modes: 16:9 ? 9:16 ? 88s/60s/3m/5m/10m</div>
      </div>

      <div className="grid">
        <div className="card">
          <div className="toolbar" style={{ marginBottom: 12 }}>
            <span className="label">Text Prompt</span>
          </div>
          <textarea
            className="textarea"
            placeholder="Describe the scene, style, camera, motion..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="row" style={{ marginTop: 12 }}>
            <div>
              <div className="label">Duration</div>
              <select className="select" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {DURATIONS.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>
            <div>
              <div className="label">Aspect Ratio</div>
              <select className="select" value={aspect} onChange={(e) => setAspect(e.target.value)}>
                {ASPECTS.map((a) => (
                  <option key={a.value} value={a.value}>{a.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="footer">
            <div className="small mono">ID: {uuidv4().slice(0, 8)}</div>
            <div className="toolbar">
              <button className="button" onClick={() => submitGenerate()} disabled={!prompt || submitting}>
                {submitting ? "Generating..." : "Generate Video"}
              </button>
            </div>
          </div>
        </div>

        <div className="card chat">
          <div className="messages" id="messages"></div>
          <ChatBox onSend={async (m) => { addMessage("user", m); await sendChat(m); }} />
        </div>
      </div>

      <div style={{ marginTop: 16 }} className="card">
        <div className="label" style={{ marginBottom: 8 }}>Results</div>
        <div className="list">
          {(statuses?.items ?? []).map((it: any) => (
            <VideoItem key={it.id} item={it} />
          ))}
        </div>
      </div>
    </div>
  );
}

function VideoItem({ item }: { item: any }) {
  const aspectStyle = item.aspect === "9:16" ? { maxWidth: 360 } : { maxWidth: 720 };
  return (
    <div className="card" style={{ display: 'grid', gap: 8 }}>
      <div className="small mono">Job {item.id} ? {item.status.toUpperCase()} ? {item.duration}s ? {item.aspect}</div>
      {item.url ? (
        <video className="video" style={aspectStyle as any} controls src={item.url} />
      ) : (
        <div className="small">Waiting for video...</div>
      )}
      {item.error && <div className="small" style={{ color: '#b91c1c' }}>{String(item.error)}</div>}
    </div>
  );
}

function ChatBox({ onSend }: { onSend: (m: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        addMessage("user", text);
        onSend(text);
        setText("");
      }}
      style={{ display: 'flex', gap: 8 }}
    >
      <input className="input" placeholder="Chat commands: generate 60s 16:9 of a sunset" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="button" type="submit">Send</button>
    </form>
  );
}

function addMessage(role: 'user' | 'assistant', content: string) {
  const box = document.getElementById('messages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = `message ${role}`;
  div.textContent = content;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}
