import { useEffect, useRef, useState } from "react";
import { App as NativeApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import {
  Leaf,
  LayoutDashboard,
  Footprints,
  ChartNoAxesCombined,
  SlidersHorizontal,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Sunrise,
  Sun,
  Moon,
  Camera,
  Pencil,
  Trash2,
  Download,
  Upload,
  Heart,
  ShieldCheck,
  Check,
  Scale,
  CalendarDays,
  CircleHelp,
} from "lucide-react";
import {
  loadData,
  saveData,
  emptyData,
  validateBackup,
  MAX_BACKUP_BYTES,
  uid,
  type AppData,
  type Entry,
  type Meal,
} from "./store";
import {
  computePlan,
  toLocalDate,
  addDays,
  PLAN_DISCLAIMER,
} from "./domain/plan";
import type { Profile } from "./domain/types";
import { ProfileForm, Modal, Empty } from "./components";
import { RecordForm, MEALS } from "./RecordForm";
import { Exercise } from "./Exercise";
import { TargetPace } from "./TargetPace";
import { FOODS } from "./data/foods";
import { exportBackup, clearExportCache } from "./native";

type Tab = "today" | "move" | "progress" | "settings";
const tabs = [
  { id: "today", label: "今日", Icon: LayoutDashboard },
  { id: "move", label: "运动", Icon: Footprints },
  { id: "progress", label: "进度", Icon: ChartNoAxesCombined },
  { id: "settings", label: "我的", Icon: SlidersHorizontal },
] as const;
export default function App() {
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef<AppData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [today, setToday] = useState(toLocalDate());
  const [date, setDate] = useState(toLocalDate());
  const [tab, setTab] = useState<Tab>("today");
  const [record, setRecord] = useState<{
    meal: Meal;
    date: string;
    entry?: Entry;
  } | null>(null);
  const [editPlan, setEditPlan] = useState(false);
  const [weight, setWeight] = useState(false);
  const [weightValue, setWeightValue] = useState("");
  const [weightDate, setWeightDate] = useState(toLocalDate());
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState<{
    title: string;
    text: string;
    run: () => Promise<void>;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    loadData()
      .then((d) => {
        setData(d);
        dataRef.current = d;
      })
      .catch(() =>
        setLoadError(
          "本地数据暂时无法读取。请先重启应用，不要卸载或清除数据。",
        ),
      );
  }, []);
  useEffect(() => {
    const updateDay = () => {
      const next = toLocalDate();
      setToday((old) => {
        if (old !== next) setDate((d) => (d === old ? next : d));
        return next;
      });
    };
    const timer = setInterval(updateDay, 60000);
    document.addEventListener("visibilitychange", updateDay);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", updateDay);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = NativeApp.addListener("backButton", () => {
      if (record) setRecord(null);
      else if (editPlan) setEditPlan(false);
      else if (weight) setWeight(false);
      else if (confirm) setConfirm(null);
      else if (pendingImport) setPendingImport(null);
      else if (document.querySelector("dialog[open]"))
        document
          .querySelector<HTMLDialogElement>("dialog[open]")
          ?.dispatchEvent(new Event("cancel", { cancelable: true }));
      else if (tab !== "today") setTab("today");
      else NativeApp.minimizeApp();
    });
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [record, editPlan, weight, confirm, pendingImport, tab]);
  async function commit(
    change: (d: AppData) => AppData,
    success?: string,
  ): Promise<boolean> {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    try {
      const next = change(dataRef.current ?? emptyData());
      await saveData(next);
      dataRef.current = next;
      setData(next);
      if (success) setMessage(success);
      return true;
    } catch (error) {
      setMessage(
        `保存失败：${error instanceof Error ? error.message : "请检查设备存储空间后重试"}。原有记录未改动。`,
      );
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  async function saveProfile(profile: Profile) {
    const ok = await commit(
      (d) => ({
        ...d,
        profile,
        weights: [
          ...d.weights.filter((w) => w.date !== today),
          { date: today, kg: profile.weightKg },
        ].sort((a, b) => a.date.localeCompare(b.date)),
      }),
      "计划已保存在本机",
    );
    if (ok) setEditPlan(false);
  }
  async function importFile(file: File) {
    try {
      if (file.size > MAX_BACKUP_BYTES)
        throw new Error("备份文件超过本版 100 MB 限制");
      setPendingImport(validateBackup(JSON.parse(await file.text())));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "备份读取失败");
    }
  }
  const fileInput = (
    <input
      ref={importInput}
      hidden
      type="file"
      accept=".json,application/json"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) void importFile(f);
        e.target.value = "";
      }}
    />
  );
  const importDialog = pendingImport && (
    <Modal
      notice={message.startsWith("保存失败") ? message : undefined}
      title="恢复这份备份？"
      close={() => setPendingImport(null)}
    >
      <div className="modal-body">
        <p>
          将用备份中的 {pendingImport.entries.length} 条饮食、
          {pendingImport.weights.length} 条体重、{pendingImport.workouts.length}{" "}
          条运动记录，<strong>覆盖本机现有数据</strong>
          ，并非合并。请先导出现有备份。
        </p>
        <button
          className="primary full"
          disabled={busy}
          onClick={async () => {
            if (await commit(() => pendingImport, "备份已恢复"))
              setPendingImport(null);
          }}
        >
          确认覆盖并恢复
        </button>
        <button
          className="text-button full"
          onClick={() => setPendingImport(null)}
        >
          取消
        </button>
      </div>
    </Modal>
  );
  if (loadError)
    return (
      <main className="onboarding">
        <Empty
          icon={<ShieldCheck />}
          title="暂时无法打开记录"
          text={loadError}
        />
        <button className="primary full" onClick={() => location.reload()}>
          重新读取
        </button>
      </main>
    );
  if (!data)
    return (
      <main className="loading">
        <Leaf size={36} />
        <p>正在翻开你的日记…</p>
      </main>
    );
  if (!data.profile)
    return (
      <main className="onboarding">
        <ProfileForm
          initial={null}
          onSave={saveProfile}
          busy={busy}
          onImport={() => importInput.current?.click()}
        />
        {fileInput}
        {importDialog}
        {message && (
          <div className="toast" role="status">
            {message}
          </div>
        )}
      </main>
    );
  const profile = data.profile;
  const latestWeight =
    [...data.weights]
      .filter((w) => w.date <= today)
      .sort((a, b) => b.date.localeCompare(a.date))[0]?.kg ?? profile.weightKg;
  const plan = computePlan({ ...profile, weightKg: latestWeight }, today);
  const entries = data.entries.filter((e) => e.date === date);
  const consumed = entries.reduce((n, e) => n + e.calories, 0);
  const budget = plan.dailyCalories;
  const remaining = budget !== null ? budget - consumed : null;
  const percent = budget ? Math.min(100, (consumed / budget) * 100) : 0;
  const workoutMinutes = data.workouts
    .filter((w) => w.date === date)
    .reduce((n, w) => n + w.minutes, 0);
  async function saveEntry(entry: Entry, favorite: boolean) {
    const ok = await commit(
      (d) => ({
        ...d,
        entries: [...d.entries.filter((e) => e.id !== entry.id), entry],
        favorites:
          favorite &&
          !d.favorites.some(
            (f) =>
              f.name === entry.name &&
              f.calories === entry.calories &&
              f.foodId === entry.foodId &&
              f.grams === entry.grams &&
              f.portionLabel === entry.portionLabel,
          )
            ? [
                ...d.favorites,
                {
                  id: uid(),
                  name: entry.name,
                  calories: entry.calories,
                  ...(entry.grams ? { grams: entry.grams } : {}),
                  ...(entry.portionLabel
                    ? { portionLabel: entry.portionLabel }
                    : {}),
                  ...(entry.foodId ? { foodId: entry.foodId } : {}),
                },
              ]
            : d.favorites,
      }),
      "这一餐，记下了",
    );
    if (ok) setRecord(null);
  }
  function confirmDelete(entry: Entry) {
    setConfirm({
      title: "删除这条饮食记录？",
      text: `将删除「${entry.name}」及其照片，此操作无法撤销。`,
      run: async () => {
        if (
          await commit(
            (d) => ({
              ...d,
              entries: d.entries.filter((e) => e.id !== entry.id),
            }),
            "记录已删除",
          )
        )
          setConfirm(null);
      },
    });
  }
  const dateLabel = new Date(date + "T12:00:00").toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });
  return (
    <div className="app-shell">
      <header className="app-header">
        <button
          className="brand"
          onClick={() => setTab("today")}
          aria-label="轻盈日记首页"
        >
          <span>
            <Leaf size={20} />
          </span>
          <b>轻盈日记</b>
        </button>
        <span className="local-badge">
          <span /> 只属于你的日常
        </span>
      </header>
      {tab === "today" && (
        <main className="page">
          <div className="greeting">
            <div>
              <p className="eyebrow">A LITTLE BETTER, EVERY DAY</p>
              <h1>
                {date === today ? "今天，也好好吃饭。" : "翻一页，看看那一天。"}
              </h1>
            </div>
            <div className="greeting-leaf" aria-hidden="true">
              <Leaf size={34} strokeWidth={1.3} />
            </div>
          </div>
          <div className="date-picker">
            <button
              className="icon-button"
              aria-label="前一天"
              onClick={() => setDate(addDays(date, -1))}
            >
              <ChevronLeft size={18} />
            </button>
            <label>
              <CalendarDays size={15} />
              <span>
                {date === today ? "今天 · " : ""}
                {dateLabel}
              </span>
              <input
                aria-label="记录日期"
                type="date"
                max={today}
                value={date}
                onChange={(e) => {
                  if (e.target.value && e.target.value <= today)
                    setDate(e.target.value);
                }}
              />
            </label>
            <button
              className="icon-button"
              aria-label="后一天"
              disabled={date >= today}
              onClick={() => setDate(addDays(date, 1))}
            >
              <ChevronRight size={18} />
            </button>
            {date !== today && (
              <button className="text-button" onClick={() => setDate(today)}>
                回今天
              </button>
            )}
          </div>
          <section className="energy-card">
            <div className="energy-top">
              <h2>今天的能量{date !== today && <small> · 历史记录</small>}</h2>
              <span className="pill">
                {budget ? "三餐有数 · 饮食有度" : "仅记录模式"}
              </span>
            </div>
            <div className="energy-main">
              <div className="energy-stats">
                <span className="muted">已摄入</span>
                <div className="big-number">
                  {consumed}
                  <span>千卡</span>
                </div>
                <p>
                  {budget ? (
                    <>
                      每日预算 <b>{budget}</b> 千卡
                    </>
                  ) : (
                    "记录饮食，不设减重预算"
                  )}
                </p>
                <div className="budget-line">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <small>
                  {remaining === null
                    ? "照顾身体，比数字更重要"
                    : remaining >= 0
                      ? `预算内剩余 ${remaining} 千卡`
                      : `高于估算预算 ${-remaining} 千卡，无需补偿性节食`}
                </small>
              </div>
              <div className="energy-orbit">
                <svg viewBox="0 0 140 140" aria-hidden="true">
                  <circle cx="70" cy="70" r="60" className="ring-track" />
                  <circle
                    cx="70"
                    cy="70"
                    r="60"
                    className="ring-fill"
                    strokeDasharray={`${percent * 3.77} 377`}
                  />
                </svg>
                <div>
                  <Leaf size={28} strokeWidth={1.5} />
                  <strong>
                    {budget
                      ? Math.round((consumed / budget) * 100) + "%"
                      : "记录"}
                  </strong>
                  <small>{budget ? "今日预算" : "每一餐"}</small>
                </div>
              </div>
            </div>
            <div className="energy-footer">
              <span>
                <span className="tiny-dot" /> 不必完美，持续记录就很好
              </span>
              <button
                onClick={() => setEditPlan(true)}
                aria-label="调整热量计划"
              >
                我的计划 <ArrowUpRight size={14} />
              </button>
            </div>
          </section>
          {date !== today && (
            <p className="small muted">
              历史摄入按当天记录展示；预算参考当前计划，并非当日预算快照。
            </p>
          )}
          {plan.isTargetTooFast && (
            <button
              className="notice warning notice-button"
              onClick={() => setEditPlan(true)}
            >
              目标时间偏紧，不再下调预算。建议日期约{" "}
              {plan.suggestedTargetDate ?? "请重新评估"}，点此调整。
            </button>
          )}
          {plan.status === "invalid" && (
            <button
              className="notice warning notice-button"
              onClick={() => setEditPlan(true)}
            >
              计划暂时不可用：{plan.errors.join("；")}
              。记录仍保留，点此修正日期或资料。
            </button>
          )}
          {plan.status === "record-only" && (
            <div className="notice">{plan.warnings[0]}</div>
          )}
          <div className="section-title meals-title">
            <h2>
              我的三餐 <span className="light-title">/ MEALS</span>
            </h2>
            <span className="small muted">{entries.length} 条美味记录</span>
          </div>
          <div className="meal-cards">
            {(["breakfast", "lunch", "dinner"] as Meal[]).map((meal, i) => {
              const list = entries.filter((e) => e.meal === meal);
              const total = list.reduce((s, e) => s + e.calories, 0);
              const mb = plan.mealCalories?.[meal];
              const Icon = [Sunrise, Sun, Moon][i];
              return (
                <section className={`meal-card meal-${meal}`} key={meal}>
                  <div className="meal-head">
                    <div className="meal-symbol">
                      <Icon size={23} strokeWidth={1.6} />
                    </div>
                    <div className="meal-name">
                      <h3>
                        {MEALS[meal]}
                        <small>{["BREAKFAST", "LUNCH", "DINNER"][i]}</small>
                      </h3>
                      <p>
                        {mb ? (
                          <>
                            已摄入 <b>{total}</b> / {mb} 千卡 ·{" "}
                            {mb >= total
                              ? `余 ${mb - total}`
                              : `超 ${total - mb}`}
                          </>
                        ) : (
                          <>已摄入 {total} 千卡</>
                        )}
                      </p>
                    </div>
                    <button
                      className="add-meal"
                      aria-label={`记录${MEALS[meal]}`}
                      onClick={() => setRecord({ meal, date })}
                    >
                      <Plus size={22} />
                    </button>
                  </div>
                  {list.length ? (
                    <div className="entry-list">
                      {list.map((entry) => (
                        <div className="entry" key={entry.id}>
                          {entry.photo ? (
                            <img src={entry.photo} alt={entry.name + "照片"} />
                          ) : (
                            <span className="entry-dot" />
                          )}
                          <button
                            className="entry-name"
                            onClick={() =>
                              setRecord({ meal, date: entry.date, entry })
                            }
                          >
                            <strong>{entry.name}</strong>
                            <small>
                              {entry.portionLabel
                                ? `${entry.portionLabel} · `
                                : entry.grams
                                  ? `${entry.grams} g · `
                                  : ""}
                              {entry.photo ? "含餐食照片" : "点击编辑"}
                            </small>
                          </button>
                          <b>
                            {entry.calories}
                            <small> 千卡</small>
                          </b>
                          <button
                            className="icon-button delete-entry"
                            aria-label={`删除${entry.name}`}
                            onClick={() => confirmDelete(entry)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <button
                      className="meal-empty"
                      onClick={() => setRecord({ meal, date })}
                    >
                      {
                        [
                          "用一份早餐，温柔开启今天",
                          "认真吃午餐，给下午充充电",
                          "好好吃晚餐，让今天慢慢收尾",
                        ][i]
                      }
                      <ChevronRight size={14} />
                    </button>
                  )}
                </section>
              );
            })}
          </div>
          <button className="today-movement" onClick={() => setTab("move")}>
            <div className="movement-icon">
              <Footprints size={25} />
            </div>
            <div>
              <strong>
                {workoutMinutes
                  ? `已经活动 ${workoutMinutes} 分钟`
                  : "吃得好，也动一动"}
              </strong>
              <p>
                {workoutMinutes
                  ? "每一次行动，都值得被记下"
                  : "挑一个适合今天的跟练视频"}
              </p>
            </div>
            <span>
              <ArrowUpRight size={20} />
            </span>
          </button>
          <p className="day-note">一餐不会决定进度，照顾好每一天。</p>
        </main>
      )}
      {tab === "move" && (
        <Exercise
          date={today}
          workouts={data.workouts}
          recordOnly={plan.status === "record-only"}
          onLog={async (w) => {
            const ok = await commit(
              (d) => ({
                ...d,
                workouts: [
                  ...d.workouts.filter(
                    (x) => !(x.date === w.date && x.videoId === w.videoId),
                  ),
                  w,
                ],
              }),
              "运动已记录，今天辛苦了",
            );
            if (!ok) throw new Error("保存失败");
          }}
        />
      )}
      {tab === "progress" && (
        <main className="page">
          <div className="section-intro">
            <p className="eyebrow">EVERY SMALL STEP COUNTS</p>
            <h1>
              看见慢慢的变化<span className="accent">.</span>
            </h1>
            <p className="muted">关注长期趋势，也记得肯定今天的自己。</p>
          </div>
          <section className="weight-card">
            <div>
              <span>最近体重</span>
              <div className="big-number">
                {latestWeight.toFixed(1)}
                <span>kg</span>
              </div>
              <p>
                目标 {profile.targetWeightKg} kg · {profile.targetDate}
              </p>
            </div>
            <button
              className="primary"
              onClick={() => {
                setWeightValue(String(latestWeight));
                setWeightDate(today);
                setWeight(true);
              }}
            >
              <Plus size={16} /> 记体重
            </button>
          </section>
          <TargetPace
            profile={{ ...profile, weightKg: latestWeight }}
            now={today}
            compact
          />
          <WeightChart data={data} />
          <div className="stat-grid">
            <div>
              <span>有记录的日子</span>
              <strong>
                {new Set(data.entries.map((e) => e.date)).size}
                <small> 天</small>
              </strong>
            </div>
            <div>
              <span>累计活动</span>
              <strong>
                {data.workouts.reduce((s, w) => s + w.minutes, 0)}
                <small> 分钟</small>
              </strong>
            </div>
          </div>
          <div className="section-title">
            <h2>最近七天的三餐</h2>
            <span className="small muted">未记录不等于未进食</span>
          </div>
          <div className="week-card">
            {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map(
              (day) => {
                const es = data.entries.filter((e) => e.date === day);
                const n = es.reduce((s, e) => s + e.calories, 0);
                return (
                  <div className="week-row" key={day}>
                    <span>{day.slice(5).replace("-", "/")}</span>
                    <div>
                      {es.length ? (
                        <span
                          style={{
                            width: `${Math.min(100, (n / (budget ?? 2000)) * 100)}%`,
                          }}
                        />
                      ) : (
                        <i />
                      )}
                    </div>
                    <b>{es.length ? `${n} 千卡` : "未记录"}</b>
                  </div>
                );
              },
            )}
          </div>
          <div className="section-title">
            <h2>体重记录</h2>
            <span className="small muted">kg</span>
          </div>
          <div className="history-list">
            {[...data.weights]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 30)
              .map((w) => (
                <div key={w.date}>
                  <span>{w.date}</span>
                  <strong>{w.kg.toFixed(1)}</strong>
                  <button
                    aria-label={`删除${w.date}体重`}
                    className="icon-button"
                    onClick={() =>
                      setConfirm({
                        title: "删除体重记录？",
                        text: `将删除 ${w.date} 的 ${w.kg} kg 记录，删除后无法撤销。`,
                        run: async () => {
                          if (
                            await commit(
                              (d) => ({
                                ...d,
                                weights: d.weights.filter(
                                  (x) => x.date !== w.date,
                                ),
                              }),
                              "体重记录已删除",
                            )
                          )
                            setConfirm(null);
                        },
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
          </div>
          <div className="section-title">
            <h2>最近运动</h2>
          </div>
          {data.workouts.length ? (
            <div className="history-list">
              {[...data.workouts]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 15)
                .map((w) => (
                  <div key={w.date + w.videoId}>
                    <span>
                      {w.date.slice(5)} · {w.title}
                    </span>
                    <strong>{w.minutes} 分钟</strong>
                    <button
                      aria-label={`删除运动${w.title}`}
                      className="icon-button"
                      onClick={() =>
                        setConfirm({
                          title: "删除运动打卡？",
                          text: w.title,
                          run: async () => {
                            if (
                              await commit((d) => ({
                                ...d,
                                workouts: d.workouts.filter(
                                  (x) =>
                                    !(
                                      x.date === w.date &&
                                      x.videoId === w.videoId
                                    ),
                                ),
                              }))
                            )
                              setConfirm(null);
                          },
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
            </div>
          ) : (
            <p className="muted">跟练完成后打卡，记录会出现在这里。</p>
          )}
          <p className="small muted">
            体重波动很正常，单次变化不代表脂肪变化。显示最近 30 条体重和 15
            条运动，完整记录保存在备份中。
          </p>
        </main>
      )}
      {tab === "settings" && (
        <main className="page">
          <div className="section-intro">
            <p className="eyebrow">MADE FOR YOUR EVERYDAY</p>
            <h1>
              我的轻盈计划<span className="accent">.</span>
            </h1>
            <p className="muted">按自己的节奏，随时调整。</p>
          </div>
          <section className="settings-plan">
            <div className="section-title">
              <h2>目标与热量</h2>
              <button className="text-button" onClick={() => setEditPlan(true)}>
                <Pencil size={14} /> 调整
              </button>
            </div>
            <div className="plan-numbers">
              <div>
                <span>当前体重</span>
                <strong>
                  {latestWeight}
                  <small> kg</small>
                </strong>
              </div>
              <span>→</span>
              <div>
                <span>目标体重</span>
                <strong>
                  {profile.targetWeightKg}
                  <small> kg</small>
                </strong>
              </div>
            </div>
            <p>希望达成 {profile.targetDate}</p>
            <TargetPace
              profile={{ ...profile, weightKg: latestWeight }}
              now={today}
            />
            <div className="plan-details">
              <span>每日估算预算</span>
              <strong>{budget ? `${budget} 千卡` : "仅记录"}</strong>
            </div>
            {plan.bmr !== null && (
              <>
                <div className="plan-details">
                  <span>基础代谢估算 BMR</span>
                  <strong>{Math.round(plan.bmr)} 千卡</strong>
                </div>
                <div className="plan-details">
                  <span>每日消耗估算 TDEE</span>
                  <strong>{Math.round(plan.tdee!)} 千卡</strong>
                </div>
              </>
            )}
            <details>
              <summary>
                <CircleHelp size={15} /> 预算如何计算？
              </summary>
              <p>
                Mifflin–St Jeor 公式估算基础代谢，再乘以活动系数。以目标差值 ×
                7700 ÷ 剩余天数粗估所需赤字；每日赤字不超过 500 千卡与估算消耗
                20% 中的较小值，且预算不低于基础代谢及本产品下限。
              </p>
              <p>
                按 {profile.mealRatios.breakfast}% / {profile.mealRatios.lunch}%
                / {profile.mealRatios.dinner}%
                分给三餐。预算会随当前日期与最近体重重新估算；运动不抵扣摄入。
              </p>
              {plan.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
              <p>{PLAN_DISCLAIMER}</p>
            </details>
          </section>
          <div className="section-title">
            <h2>常吃餐食</h2>
            <Heart size={18} />
          </div>
          {data.favorites.length ? (
            <div className="favorite-list">
              {data.favorites.map((f) => (
                <div key={f.id}>
                  <Heart size={17} />
                  <span>
                    <b>{f.name}</b>
                    <small>
                      {f.calories} 千卡
                      {f.portionLabel
                        ? ` · ${f.portionLabel}`
                        : f.grams
                          ? ` · ${f.grams} g`
                          : ""}
                    </small>
                  </span>
                  <button
                    className="icon-button"
                    aria-label={`移除常吃${f.name}`}
                    onClick={() =>
                      setConfirm({
                        title: "移除常吃餐食？",
                        text: "只移除快捷条目，已经记录的饮食不会改变。",
                        run: async () => {
                          if (
                            await commit((d) => ({
                              ...d,
                              favorites: d.favorites.filter(
                                (x) => x.id !== f.id,
                              ),
                            }))
                          )
                            setConfirm(null);
                        },
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">
              记餐时勾选「保存为常吃餐食」，下次就不用重新填写。
            </p>
          )}
          <div className="section-title">
            <h2>数据与隐私</h2>
            <ShieldCheck size={18} />
          </div>
          <div className="settings-list">
            <button
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                try {
                  await exportBackup(JSON.stringify(data));
                  setMessage("已打开保存／分享，请确认备份已保存");
                } catch {
                  setMessage("导出未完成。请重试并选择备份保存位置。");
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download size={20} />
              <span>
                <b>导出本地备份</b>
                <small>包含计划、记录与照片</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button onClick={() => importInput.current?.click()}>
              <Upload size={20} />
              <span>
                <b>从备份恢复</b>
                <small>恢复前需要确认，覆盖本机数据</small>
              </span>
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="safety-note">
            <strong>你的日记，只留在你的设备</strong>
            <p>
              无需账号，不接入统计广告，不上传体重、照片或饮食。数据存储在应用本地数据库中，关闭再打开仍保留；卸载、清除应用数据或浏览器数据会丢失，请定期导出。
            </p>
            <p>
              本版含照片的总数据上限为 100
              MB，接近上限时请先导出备份再清理旧记录。备份是未加密
              JSON，包含健康资料和餐食照片，请只保存到信任的位置。打开
              B站视频时将离开本应用并联网，受平台自己的隐私政策约束。
            </p>
            <p>
              第一版照片仅用于留存，<b>不含 AI 食物识别</b>
              。离线食物库目前 {FOODS.length.toLocaleString()}{" "}
              项，来源和地区可在选中食物后查看。品牌规格不同不能混用，实际以当次包装或门店信息为准。
            </p>
          </div>
          <button
            className="danger-button"
            onClick={() =>
              setConfirm({
                title: "清除本机全部数据？",
                text: "计划、三餐、体重、运动、常吃餐食及照片及本应用导出缓存都将删除，无法撤销；已保存到其他位置的备份不受影响。请确认已有备份。",
                run: async () => {
                  try {
                    await clearExportCache();
                  } catch {
                    setMessage("保存失败：请先完成分享，再重试清除本机数据。");
                    return;
                  }
                  if (await commit(() => emptyData(), "本机数据已清除")) {
                    setConfirm(null);
                    setTab("today");
                  }
                },
              })
            }
          >
            <Trash2 size={16} /> 清除本机全部数据
          </button>
          <div className="app-about">
            <Leaf size={22} />
            <strong>轻盈日记</strong>
            <span>0.2.0 · 食物库与目标速度升级版</span>
            <p>少一点负担，多一点日常。</p>
          </div>
        </main>
      )}
      <nav className="bottom-nav" aria-label="主导航">
        {tabs.map(({ id, label, Icon }) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => {
              setTab(id);
              window.scrollTo(0, 0);
            }}
            aria-current={tab === id ? "page" : undefined}
          >
            <span>
              <Icon size={21} strokeWidth={tab === id ? 2 : 1.7} />
            </span>
            {label}
          </button>
        ))}
      </nav>
      {record && (
        <Modal
          notice={message.startsWith("保存失败") ? message : undefined}
          title={record.entry ? "编辑这一餐" : "记下好好吃饭的时刻"}
          close={() => setRecord(null)}
        >
          <RecordForm
            meal={record.meal}
            date={record.date}
            initial={record.entry}
            favorites={data.favorites}
            busy={busy}
            onSave={saveEntry}
          />
        </Modal>
      )}
      {editPlan && (
        <Modal
          notice={message.startsWith("保存失败") ? message : undefined}
          title="调整我的计划"
          close={() => setEditPlan(false)}
        >
          <ProfileForm
            initial={{ ...profile, weightKg: latestWeight }}
            onSave={saveProfile}
            busy={busy}
          />
        </Modal>
      )}
      {weight && (
        <Modal
          notice={message.startsWith("保存失败") ? message : undefined}
          title="记录体重"
          close={() => setWeight(false)}
        >
          <form
            className="modal-body"
            onSubmit={async (e) => {
              e.preventDefault();
              const kg = Number(weightValue);
              if (!Number.isFinite(kg) || kg < 20 || kg > 350) return;
              if (
                await commit(
                  (d) => ({
                    ...d,
                    weights: [
                      ...d.weights.filter((w) => w.date !== weightDate),
                      { date: weightDate, kg },
                    ].sort((a, b) => a.date.localeCompare(b.date)),
                  }),
                  "体重已记录",
                )
              )
                setWeight(false);
            }}
          >
            <label>
              记录日期
              <input
                aria-label="体重日期"
                type="date"
                max={today}
                value={weightDate}
                required
                onChange={(e) => {
                  if (e.target.value && e.target.value <= today)
                    setWeightDate(e.target.value);
                }}
              />
            </label>
            <label>
              体重 · kg
              <input
                aria-label="记录体重数值"
                type="number"
                min="20"
                max="350"
                step="0.1"
                required
                value={weightValue}
                onChange={(e) => setWeightValue(e.target.value)}
              />
            </label>
            <p className="small muted">
              每天保留一条，同一天再次保存会更新。建议在相近时间、相似条件下称重。
            </p>
            <button className="primary full" disabled={busy}>
              保存体重
            </button>
          </form>
        </Modal>
      )}
      {confirm && (
        <Modal
          notice={message.startsWith("保存失败") ? message : undefined}
          title={confirm.title}
          close={() => setConfirm(null)}
        >
          <div className="modal-body">
            <p>{confirm.text}</p>
            <button
              className="danger-button full"
              disabled={busy}
              onClick={confirm.run}
            >
              确认{confirm.title.includes("清除") ? "清除" : "删除"}
            </button>
            <button
              className="text-button full"
              onClick={() => setConfirm(null)}
            >
              取消
            </button>
          </div>
        </Modal>
      )}
      {fileInput}
      {importDialog}
      {message && (
        <div className="toast" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
    </div>
  );
}
function WeightChart({ data }: { data: AppData }) {
  const points = [...data.weights]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);
  if (points.length < 2)
    return (
      <div className="chart-card">
        <Empty
          icon={<Scale size={28} />}
          title="变化，需要一点时间"
          text="再记录一次体重，就能看到你的趋势曲线。"
        />
      </div>
    );
  const min = Math.min(...points.map((p) => p.kg)) - 1;
  const max = Math.max(...points.map((p) => p.kg)) + 1;
  const coords = points.map(
    (p, i) =>
      `${35 + i * (290 / (points.length - 1))},${145 - ((p.kg - min) / (max - min)) * 105}`,
  );
  return (
    <div className="chart-card">
      <div className="section-title">
        <h3>体重趋势</h3>
        <span className="small muted">最近 {points.length} 次 · kg</span>
      </div>
      <svg
        className="weight-chart"
        viewBox="0 0 360 190"
        role="img"
        aria-label={`体重趋势，从${points[0].kg}到${points.at(-1)!.kg}公斤`}
      >
        <defs>
          <linearGradient id="chartFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#78977f" stopOpacity=".22" />
            <stop offset="1" stopColor="#78977f" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[40, 90, 140].map((y, i) => (
          <g key={y}>
            <line
              x1="35"
              x2="325"
              y1={y}
              y2={y}
              stroke="#e8ece7"
              strokeDasharray="4 4"
            />
            <text x="0" y={y + 4} fill="#8c978e" fontSize="10">
              {(max - ((max - min) * i) / 2).toFixed(1)}
            </text>
          </g>
        ))}
        <polygon
          points={`35,155 ${coords.join(" ")} 325,155`}
          fill="url(#chartFade)"
        />
        <polyline
          points={coords.join(" ")}
          fill="none"
          stroke="#597d62"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c, i) => (
          <circle
            key={i}
            cx={c.split(",")[0]}
            cy={c.split(",")[1]}
            r="3.5"
            fill="#597d62"
            stroke="white"
            strokeWidth="2"
          />
        ))}
        <text x="35" y="180" fill="#8c978e" fontSize="11">
          {points[0].date.slice(5)}
        </text>
        <text x="325" y="180" textAnchor="end" fill="#8c978e" fontSize="11">
          {points.at(-1)!.date.slice(5)}
        </text>
      </svg>
    </div>
  );
}
