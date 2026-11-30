import { useState } from "react";
import {
  ArrowUpRight,
  Clock3,
  Play,
  Check,
  Footprints,
  Dumbbell,
  Sparkles,
  SlidersHorizontal,
  Wind,
} from "lucide-react";
import { videos, type Video } from "./data/videos";
import { openVideo } from "./native";
import { Empty, Modal } from "./components";
import type { Workout } from "./store";
export function Exercise({
  date,
  workouts,
  onLog,
  recordOnly,
}: {
  date: string;
  workouts: Workout[];
  onLog: (w: Workout) => Promise<void>;
  recordOnly: boolean;
}) {
  const [minutes, setMinutes] = useState(30);
  const [level, setLevel] = useState("beginner");
  const [impact, setImpact] = useState("low");
  const [equipment, setEquipment] = useState("none");
  const [type, setType] = useState("all");
  const [video, setVideo] = useState<Video | null>(null);
  const [duration, setDuration] = useState("15");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const filtered = videos.filter(
    (v) =>
      (v.durationMinutes === null || v.durationMinutes <= minutes) &&
      (level === "all" || v.level === level) &&
      (impact === "all" || v.impact === "low") &&
      (v.equipment === "none" || v.equipment === equipment) &&
      (type === "all" || v.type === type),
  );
  async function watch(v: Video) {
    try {
      await openVideo(v.url);
    } catch {
      setErr("暂时无法打开视频，请检查网络及浏览器。");
    }
  }
  return (
    <section className="page exercise">
      <div className="section-intro">
        <p className="eyebrow">MOVE AT YOUR OWN PACE</p>
        <h1>
          找到今天的节奏<span className="accent">.</span>
        </h1>
        <p className="muted">不为抵消哪一餐，只为更好的状态。</p>
      </div>
      <div className="move-banner">
        <div>
          <span className="pill">循序渐进 · 适量活动</span>
          <h2>动一点，也很好。</h2>
          <p>从低冲击开始，跟随自己的感受。</p>
        </div>
        <div className="motion-art" aria-hidden="true">
          <Footprints size={70} strokeWidth={1.2} />
          <span className="orbit o1" />
          <span className="orbit o2" />
        </div>
      </div>
      {recordOnly && (
        <div className="notice">
          当前为仅记录模式：以下是通用视频目录，并非适合你身体状况的处方。运动前请先咨询专业人员。
        </div>
      )}
      <div className="filter-card">
        <div className="section-title">
          <h3>
            <SlidersHorizontal size={16} /> 今天想怎么动？
          </h3>
          <span className="small muted">按你的条件匹配</span>
        </div>
        <div className="form-grid">
          <label>
            可用时间
            <select
              aria-label="运动时长"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              <option value={10}>10 分钟以内</option>
              <option value={20}>20 分钟以内</option>
              <option value={30}>30 分钟以内</option>
              <option value={60}>60 分钟以内</option>
            </select>
          </label>
          <label>
            运动基础
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="beginner">刚刚开始</option>
              <option value="all">已有一些基础</option>
            </select>
          </label>
          <label>
            冲击偏好
            <select value={impact} onChange={(e) => setImpact(e.target.value)}>
              <option value="low">低冲击 / 尽量不跳跃</option>
              <option value="all">也接受中等冲击</option>
            </select>
          </label>
          <label>
            身边的器械
            <select
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
            >
              <option value="none">无器械</option>
              <option value="mat">有瑜伽垫</option>
              <option value="dumbbells">有哑铃</option>
            </select>
          </label>
        </div>
      </div>
      <div className="chips">
        {[
          { key: "all", name: "为你精选", Icon: Sparkles },
          { key: "cardio", name: "有氧", Icon: Footprints },
          { key: "walk", name: "步行", Icon: Footprints },
          { key: "strength", name: "力量", Icon: Dumbbell },
          { key: "stretch", name: "舒展", Icon: Wind },
        ].map(({ key, name, Icon }) => (
          <button
            key={key}
            className={key === type ? "chip active" : "chip"}
            onClick={() => setType(key)}
          >
            <Icon size={14} />
            {name}
          </button>
        ))}
      </div>
      <div className="section-title">
        <h2>适合当下的练习</h2>
        <span className="small muted">{filtered.length} 个匹配</span>
      </div>
      <p className="small muted">
        匹配依据：时长、基础、器械与冲击偏好；不会因目标期限紧迫而加大强度。当前精选库来自
        B站，点击后联网在平台观看。
      </p>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <div className="video-list">
        {filtered.map((v) => {
          const done = workouts.some(
            (w) => w.date === date && w.videoId === v.id,
          );
          return (
            <article key={v.id} className="video-card">
              <button
                className={`video-art art-${v.type}`}
                aria-label={`观看：${v.title}`}
                onClick={() => watch(v)}
              >
                <div className="art-lines" />
                <span className="video-type">
                  {
                    {
                      walk: "WALK",
                      cardio: "MOVE",
                      strength: "STRONG",
                      stretch: "RESET",
                    }[v.type]
                  }
                </span>
                <span className="play-circle">
                  <Play size={22} fill="currentColor" />
                </span>
                <span className="duration">
                  <Clock3 size={12} />
                  {v.durationMinutes === null
                    ? "时长以平台为准"
                    : (v.durationLabel ??
                      `约 ${Math.ceil(v.durationMinutes)} 分钟`)}
                </span>
              </button>
              <div className="video-info">
                <div className="video-meta">
                  <span>BILIBILI · {v.creator}</span>
                  {done && (
                    <span className="done">
                      <Check size={12} /> 已完成
                    </span>
                  )}
                </div>
                <h3>{v.title}</h3>
                <div className="tags">
                  {v.tags.slice(0, 3).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <p className="small muted">{v.notes}</p>
                <div className="video-actions">
                  <button className="text-button" onClick={() => watch(v)}>
                    去 B站跟练 <ArrowUpRight size={16} />
                  </button>
                  <button
                    className="soft-button"
                    onClick={() => {
                      setVideo(v);
                      setDuration(
                        String(
                          v.durationMinutes ? Math.ceil(v.durationMinutes) : 15,
                        ),
                      );
                      setErr("");
                    }}
                  >
                    {done ? "更新打卡" : "完成后打卡"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!filtered.length && (
        <Empty
          icon={<Wind size={32} />}
          title="换个条件，再找找"
          text="没有匹配的视频。可以增加可用时间或调整类型，不必勉强提高强度。"
        />
      )}
      <div className="safety-note">
        <strong>听见身体的声音</strong>
        <p>
          先热身、再跟练，结束后缓和。低冲击不等于对所有膝关节都安全；若出现疼痛、眩晕、胸闷，请停止。视频标题中的减脂、热量及局部塑形说法不作为本
          APP 的效果承诺。拉伸不能替代有氧或力量训练。
        </p>
      </div>
      {video && (
        <Modal
          notice={err || undefined}
          title="记下今天的运动"
          close={() => setVideo(null)}
        >
          <form
            className="modal-body"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                !Number.isFinite(Number(duration)) ||
                Number(duration) < 1 ||
                Number(duration) > 240
              )
                return;
              setBusy(true);
              try {
                await onLog({
                  date,
                  videoId: video.id,
                  title: video.title,
                  minutes: Number(duration),
                });
                setVideo(null);
              } catch {
                setErr("打卡保存失败，请检查空间后重试。");
              } finally {
                setBusy(false);
              }
            }}
          >
            <p>{video.title}</p>
            <label>
              实际运动时长 · 分钟
              <input
                type="number"
                min="1"
                max="240"
                required
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </label>
            <p className="small muted">
              日期：{date}
              。每个视频每天保留一次打卡，再次保存会更新时长。不计算或抵扣饮食热量。
            </p>
            <button className="primary full" disabled={busy}>
              保存打卡
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
