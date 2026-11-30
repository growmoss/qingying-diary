import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Leaf, ArrowRight, ShieldCheck } from "lucide-react";
import { computePlan, addDays, toLocalDate } from "./domain/plan";
import type { Profile } from "./domain/types";
import { TargetPace } from "./TargetPace";
export function Modal({
  title,
  children,
  close,
  notice,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  notice?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="sheet"
    >
      <header className="sheet-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="关闭弹窗"
          onClick={close}
        >
          <X size={22} />
        </button>
      </header>
      {notice && (
        <p className="error" role="alert">
          {notice}
        </p>
      )}
      {children}
    </dialog>
  );
}
export function Empty({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="empty">
      <div>{icon}</div>
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}
const defaults: Profile = {
  age: 30,
  sex: "female",
  heightCm: 165,
  weightKg: 65,
  targetWeightKg: 60,
  targetDate: addDays(toLocalDate(new Date()), 120),
  startDate: toLocalDate(new Date()),
  activity: "light",
  riskFlag: false,
  mealRatios: { breakfast: 30, lunch: 40, dinner: 30 },
};
export function ProfileForm({
  initial,
  onSave,
  busy,
  onImport,
}: {
  initial: Profile | null;
  onSave: (p: Profile) => Promise<void>;
  busy: boolean;
  onImport?: () => void;
}) {
  const [p, setP] = useState<Profile>(initial ?? defaults);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const plan = computePlan(p);
  const update = (patch: Partial<Profile>) => {
    setP((old) => ({ ...old, ...patch }));
    setReview(false);
    setError("");
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (plan.status === "invalid") {
      setError(plan.errors.join("；"));
      return;
    }
    if (!review) {
      setReview(true);
      return;
    }
    await onSave({ ...p, startDate: p.startDate ?? toLocalDate(new Date()) });
  }
  return (
    <form onSubmit={submit} className="profile-form">
      {!initial && (
        <>
          <div className="onboard-mark">
            <Leaf size={32} />
          </div>
          <p className="eyebrow">QINGYING · 轻盈日记</p>
          <h1>
            慢慢来，
            <br />
            也会更靠近自己。
          </h1>
          <p className="muted">
            从认识自己的身体开始，给每一餐一个刚刚好的计划。
          </p>
          <div className="notice">
            以下数值仅为可修改示例，请填写你的实际情况。无需账号，资料只存本机。
          </div>
        </>
      )}
      <h3>关于你的身体</h3>
      <div className="form-grid">
        <label>
          公式所用生理性别
          <select
            value={p.sex}
            onChange={(e) => update({ sex: e.target.value as Profile["sex"] })}
          >
            <option value="female">女性</option>
            <option value="male">男性</option>
          </select>
        </label>
        <label>
          年龄 · 岁
          <input
            aria-label="年龄"
            type="number"
            required
            min="1"
            max="120"
            value={p.age || ""}
            onChange={(e) => update({ age: Number(e.target.value) })}
          />
        </label>
        <label>
          身高 · cm
          <input
            aria-label="身高"
            type="number"
            required
            min="80"
            max="250"
            step="0.1"
            value={p.heightCm || ""}
            onChange={(e) => update({ heightCm: Number(e.target.value) })}
          />
        </label>
        <label>
          当前体重 · kg
          <input
            aria-label="当前体重"
            type="number"
            required
            min="20"
            max="350"
            step="0.1"
            value={p.weightKg || ""}
            onChange={(e) => update({ weightKg: Number(e.target.value) })}
          />
        </label>
      </div>
      <label>
        日常活动水平
        <select
          value={p.activity}
          onChange={(e) =>
            update({ activity: e.target.value as Profile["activity"] })
          }
        >
          <option value="sedentary">久坐 · 日常活动较少</option>
          <option value="light">轻度 · 每周轻运动 1–3 天</option>
          <option value="moderate">中等 · 每周运动 3–5 天</option>
          <option value="active">较高 · 体力活动较多</option>
        </select>
      </label>
      {initial && (
        <label>
          计划开始日期
          <input
            aria-label="计划开始日期"
            type="date"
            max={toLocalDate()}
            value={p.startDate ?? toLocalDate()}
            onChange={(e) => update({ startDate: e.target.value })}
          />
        </label>
      )}
      <h3>想去的方向</h3>
      <div className="form-grid">
        <label>
          目标体重 · kg
          <input
            aria-label="目标体重"
            type="number"
            required
            min="20"
            max="350"
            step="0.1"
            value={p.targetWeightKg || ""}
            onChange={(e) => update({ targetWeightKg: Number(e.target.value) })}
          />
        </label>
        <label>
          希望达成日期
          <input
            aria-label="目标日期"
            type="date"
            required
            value={p.targetDate}
            onChange={(e) => update({ targetDate: e.target.value })}
          />
        </label>
      </div>
      <TargetPace profile={p} />
      <h3>
        把能量分给三餐 <span className="muted small">合计需为 100%</span>
      </h3>
      <div className="form-grid three">
        {(["breakfast", "lunch", "dinner"] as const).map((key, i) => (
          <label key={key}>
            {["早餐", "午餐", "晚餐"][i]} · %
            <input
              aria-label={["早餐比例", "午餐比例", "晚餐比例"][i]}
              type="number"
              min="1"
              max="98"
              required
              value={p.mealRatios[key] || ""}
              onChange={(e) =>
                update({
                  mealRatios: {
                    ...p.mealRatios,
                    [key]: Number(e.target.value),
                  },
                })
              }
            />
          </label>
        ))}
      </div>
      <label className="check-row">
        <input
          type="checkbox"
          checked={p.riskFlag}
          onChange={(e) => update({ riskFlag: e.target.checked })}
        />
        <span>
          我处于孕期／哺乳期，或有饮食障碍史、影响饮食运动的疾病，或医生要求特殊饮食。
        </span>
      </label>
      <p className="privacy-inline">
        <ShieldCheck size={16} /> 未满 18 岁、65
        岁及以上、低体重或有上述情况时仅提供记录，不生成自动减重预算。建议先咨询专业人员。
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {review && (
        <div className="plan-review" aria-live="polite">
          <strong>
            {plan.dailyCalories
              ? `每日估算预算 ${plan.dailyCalories} 千卡`
              : "仅记录模式"}
          </strong>
          {plan.mealCalories && (
            <p>
              早餐 {plan.mealCalories.breakfast} · 午餐{" "}
              {plan.mealCalories.lunch} · 晚餐 {plan.mealCalories.dinner}
            </p>
          )}
          {plan.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
          {plan.isTargetTooFast && plan.suggestedTargetDate && (
            <p>
              预计更温和的目标日期：{plan.suggestedTargetDate}
              （仅估算，不保证达成）。可返回修改。
            </p>
          )}
          <p className="small">
            这是根据公式得出的估算，并非医嘱。体重会随水分等因素波动，请避免过度节食。
          </p>
        </div>
      )}
      <button type="submit" className="primary full" disabled={busy}>
        {busy
          ? "正在保存…"
          : review
            ? initial
              ? "保存我的计划"
              : "开始我的轻盈日记"
            : "查看我的热量计划"}
        <ArrowRight size={18} />
      </button>
      {review && (
        <button
          type="button"
          className="text-button full"
          onClick={() => setReview(false)}
        >
          返回调整
        </button>
      )}
      {!initial && onImport && (
        <button type="button" className="text-button full" onClick={onImport}>
          已有备份？恢复我的记录
        </button>
      )}
    </form>
  );
}
