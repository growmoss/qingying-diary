import { getTargetPace } from "./domain/targetPace";
import type { Profile } from "./domain/types";

export interface TargetPaceProps {
  profile: Profile;
  now?: Date | string;
  compact?: boolean;
}

function formatPace(value: number): string {
  return value > 0 && value < 0.001 ? "<0.001" : value.toFixed(3);
}

function formatKg(value: number): string {
  return value > 0 && value < 0.001
    ? "<0.001"
    : Number(value.toFixed(3)).toString();
}

/** Pure display: never changes the calorie budget or persists a target. */
export function TargetPace({
  profile,
  now = new Date(),
  compact = false,
}: TargetPaceProps) {
  const pace = getTargetPace(profile, now);
  const hasPace = pace.status === "lose";
  const needsAttention =
    pace.isTargetTooFast ||
    pace.status === "record-only" ||
    pace.status === "invalid";
  const classes = [
    "notice",
    "target-pace",
    compact ? "target-pace--compact" : "",
    needsAttention ? "warning" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      className={classes}
      aria-label="目标要求的平均速度"
      aria-live="polite"
      data-status={pace.status}
    >
      <strong className="target-pace__title">目标要求的平均速度</strong>

      {hasPace && (
        <>
          <div className="form-grid target-pace__metrics">
            <div className="target-pace__metric">
              <span>平均每天</span>{" "}
              <strong className="target-pace__value">
                {formatPace(pace.requiredKgPerDay!)}
              </strong>{" "}
              <span>kg / 天</span>
            </div>
            <div className="target-pace__metric">
              <span>折合每周</span>{" "}
              <strong className="target-pace__value">
                {formatPace(pace.requiredKgPerWeek!)}
              </strong>{" "}
              <span>kg / 周</span>
            </div>
          </div>
          <p className="small target-pace__formula">
            当前 {formatKg(profile.weightKg)} kg − 目标{" "}
            {formatKg(profile.targetWeightKg)} kg = 剩余{" "}
            {formatKg(pace.remainingKg!)} kg；按剩余 {pace.remainingDays}{" "}
            个本地日历天平均分配（不额外计入今天）。
          </p>
          <p className="small target-pace__deadline">
            目标日期 {profile.targetDate}
            ；以当前体重和今天计算，不按最初开始日期。
          </p>
        </>
      )}

      {pace.status === "maintain" && (
        <p className="target-pace__message">
          当前体重已与目标一致，剩余 0 kg，无需继续减重。维持目标要求为 0.000 kg
          / 天（0.000 kg / 周），不需要追赶每日减重指标。
        </p>
      )}

      {pace.status === "record-only" && (
        <>
          <p className="target-pace__message">
            仅记录模式：不展示每日或每周减重速度，也不鼓励追赶减重目标。请先与专业人员确认适合自己的方向。
          </p>
          <ul className="small target-pace__reasons">
            {pace.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </>
      )}

      {(pace.status === "same-day" || pace.status === "expired") && (
        <p className="target-pace__message">
          {pace.status === "same-day" ? "目标日期就是今天" : "目标日期已经过去"}
          ，剩余 0 天；当前与目标仍相差 {formatKg(pace.remainingKg!)}{" "}
          kg，无法计算有效的每日平均速度。请将目标日期延后。
        </p>
      )}

      {pace.status === "invalid" && (
        <p className="target-pace__message">
          暂不计算目标速度。
          {pace.errors.join("；") || "请检查个人资料和目标日期。"}
        </p>
      )}

      {pace.isTargetTooFast && pace.status !== "record-only" && (
        <p className="target-pace__warning">
          目标过快或期限已到：请延长周期，不额外削减热量预算，也不要靠追加运动追赶。
          {hasPace &&
            "上面的目标要求速度超过现有计划的保守范围，并非建议执行的速度。"}
        </p>
      )}
      <p className="muted small target-pace__disclaimer">
        这是目标要求的平均速度，不是每日体重承诺，也不是推荐速度或实际减重速度。
        体重会受水分等因素影响而波动，无需要求自己每天按这个数下降。
      </p>
    </section>
  );
}
