import { useRef, useState } from "react";
import {
  Camera,
  Search,
  Heart,
  ImagePlus,
  X,
  Check,
  Utensils,
  ExternalLink,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { FoodSearch } from "./FoodSearch";
import type { Food } from "./domain/types";
import {
  foodCalories,
  initialMeasure,
  formatFoodCalories,
  type FoodMeasure,
} from "./domain/foodCatalog";
import { resizePhoto, takePhoto, openNutritionSource } from "./native";
import { uid, type Entry, type Favorite, type Meal } from "./store";
export const MEALS: Record<Meal, string> = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐",
};
export function RecordForm({
  meal,
  date,
  initial,
  favorites,
  busy,
  onSave,
}: {
  meal: Meal;
  date: string;
  initial?: Entry;
  favorites: Favorite[];
  busy: boolean;
  onSave: (entry: Entry, favorite: boolean) => Promise<void>;
}) {
  const [mode, setMode] = useState<"search" | "manual" | "favorites">(
    initial ? "manual" : "search",
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [calories, setCalories] = useState(
    initial ? String(initial.calories) : "",
  );
  const [selected, setSelected] = useState<Food | null>(null);
  const [sourceConfirmed, setSourceConfirmed] = useState(false);
  const [measure, setMeasure] = useState<FoodMeasure>("grams");
  const [amount, setAmount] = useState("100");
  const [savedGrams, setSavedGrams] = useState<number | undefined>(
    initial?.grams,
  );
  const [savedPortion, setSavedPortion] = useState(initial?.portionLabel);
  const [savedFoodId, setSavedFoodId] = useState(initial?.foodId);
  const [photo, setPhoto] = useState(initial?.photo ?? "");
  const [fav, setFav] = useState(false);
  const [err, setErr] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [chosenMeal, setChosenMeal] = useState(meal);
  const file = useRef<HTMLInputElement>(null);
  const actualCalories = selected
    ? foodCalories(selected, measure, Number(amount))
    : calories.trim() === ""
      ? null
      : Number(calories);
  const currentGrams = selected
    ? measure === "grams"
      ? Number(amount)
      : selected.servingGrams !== null
        ? Number((selected.servingGrams * Number(amount)).toFixed(2))
        : undefined
    : savedGrams;
  const needsSourceConfirm =
    !!selected &&
    (selected.source.kind === "secondary" ||
      (!!selected.brand && selected.region !== "中国大陆"));
  const currentPortion = selected
    ? measure === "grams"
      ? `${amount} g`
      : `${amount} × ${selected.servingLabel}`
    : savedPortion;
  function chooseFood(food: Food) {
    const unit = initialMeasure(food);
    setSelected(food);
    setSourceConfirmed(false);
    setMeasure(unit);
    setAmount(unit === "grams" ? String(food.servingGrams ?? 100) : "1");
    setName(food.name);
    setSavedFoodId(food.id);
    setSavedGrams(undefined);
    setSavedPortion(undefined);
    setErr("");
  }
  function manual() {
    setCalories(actualCalories === null ? "" : String(actualCalories));
    setSavedGrams(currentGrams);
    setSavedPortion(currentPortion);
    setSelected(null);
    setMode("manual");
  }
  function chooseMeasure(unit: FoodMeasure) {
    if (unit === measure) return;
    const gramsPerServing = selected?.servingGrams;
    const current = Number(amount);
    setMeasure(unit);
    if (gramsPerServing && Number.isFinite(current) && current > 0)
      setAmount(
        String(
          Number(
            (unit === "grams"
              ? current * gramsPerServing
              : current / gramsPerServing
            ).toFixed(4),
          ),
        ),
      );
    else setAmount(unit === "grams" ? String(gramsPerServing ?? 100) : "1");
  }
  async function choosePhoto() {
    setErr("");
    if (!Capacitor.isNativePlatform()) {
      file.current?.click();
      return;
    }
    setPhotoBusy(true);
    try {
      const p = await takePhoto();
      if (p) setPhoto(p);
    } catch {
      setErr("未获取照片。可以重试，或检查相机／相册权限。");
    } finally {
      setPhotoBusy(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (needsSourceConfirm && !sourceConfirmed) {
      setErr("请先核对所选品牌产品的地区及第三方参考限制。");
      return;
    }
    if (
      !name.trim() ||
      actualCalories === null ||
      !Number.isFinite(actualCalories) ||
      actualCalories < 0 ||
      actualCalories > 10000 ||
      (selected &&
        (!Number.isFinite(Number(amount)) ||
          Number(amount) <= 0 ||
          Number(amount) > (measure === "grams" ? 10000 : 100))) ||
      (currentGrams !== undefined &&
        (!Number.isFinite(currentGrams) ||
          currentGrams < 0.1 ||
          currentGrams > 10000))
    ) {
      setErr("请填写有效名称、份量与热量（0–10000 千卡），份量必须大于零。");
      return;
    }
    await onSave(
      {
        id: initial?.id ?? uid(),
        date: initial?.date ?? date,
        meal: chosenMeal,
        name: name.trim(),
        calories: Math.round(actualCalories),
        ...(currentGrams !== undefined ? { grams: currentGrams } : {}),
        ...(currentPortion ? { portionLabel: currentPortion } : {}),
        ...((selected?.id ?? savedFoodId)
          ? { foodId: selected?.id ?? savedFoodId }
          : {}),
        ...(photo ? { photo } : {}),
        createdAt: initial?.createdAt ?? new Date().toISOString(),
      },
      fav,
    );
  }
  return (
    <form onSubmit={submit} className="record-form">
      <div className="segmented">
        {(["breakfast", "lunch", "dinner"] as Meal[]).map((m) => (
          <button
            type="button"
            key={m}
            className={chosenMeal === m ? "selected" : ""}
            onClick={() => setChosenMeal(m)}
          >
            {MEALS[m]}
          </button>
        ))}
      </div>
      <div className="record-tabs">
        {(
          [
            { key: "search", label: "搜索食物", Icon: Search },
            { key: "manual", label: "手动填写", Icon: Utensils },
            { key: "favorites", label: "常吃餐食", Icon: Heart },
          ] as const
        ).map(({ key, label, Icon }) => (
          <button
            type="button"
            key={key}
            className={mode === key ? "active" : ""}
            onClick={() => (key === "manual" ? manual() : setMode(key))}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>
      {mode === "search" && (
        <FoodSearch
          selectedId={selected?.id}
          onSelect={chooseFood}
          onManual={(query) => {
            setSelected(null);
            setName(query);
            setCalories("");
            setSavedGrams(undefined);
            setSavedPortion(undefined);
            setSavedFoodId(undefined);
            setMode("manual");
          }}
        />
      )}
      {mode === "favorites" && (
        <div className="food-list">
          {favorites.length ? (
            favorites.map((f) => (
              <button
                type="button"
                className="food"
                key={f.id}
                onClick={() => {
                  setSelected(null);
                  setName(f.name);
                  setCalories(String(f.calories));
                  setSavedGrams(f.grams);
                  setSavedPortion(f.portionLabel);
                  setSavedFoodId(f.foodId);
                  setMode("manual");
                  setErr("");
                }}
              >
                <Heart size={18} />
                <span>
                  <strong>{f.name}</strong>
                  <small>
                    {f.portionLabel ??
                      (f.grams ? `${f.grams} g` : "已保存的一份")}{" "}
                    · 轻点载入再确认
                  </small>
                </span>
                <b>{f.calories} 千卡</b>
              </button>
            ))
          ) : (
            <div className="empty compact">
              <Heart />
              <p>保存一份常吃餐食，下次就能快速记录。</p>
            </div>
          )}
        </div>
      )}
      {(mode === "manual" || name) && (
        <div className="entry-fields">
          <label>
            食物名称
            <input
              aria-label="食物名称"
              maxLength={140}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {selected ? (
            <>
              <div className="source-card">
                <div>
                  <strong>
                    {selected.brand ?? "食物成分参考"} · {selected.region}
                  </strong>
                  <span>
                    {selected.source.kind === "brand-official"
                      ? "品牌官方资料"
                      : selected.source.kind === "government"
                        ? "政府公开数据库"
                        : "有来源参考"}
                  </span>
                </div>
                <p>
                  {selected.kcalPer100g !== null
                    ? `${formatFoodCalories(selected.kcalPer100g)} 千卡 / 100 g`
                    : "来源未提供克重，不按克数换算"}
                  {selected.kcalPerServing !== null
                    ? `；${formatFoodCalories(selected.kcalPerServing)} 千卡 / ${selected.servingLabel}`
                    : ""}
                </p>
                {selected.source.kind === "secondary" && (
                  <p className="error">
                    第三方参考，未经当期品牌官方复核，不代表当前门店准确值。
                  </p>
                )}
                <details>
                  <summary>查看数据来源与适用范围</summary>
                  <p>{selected.note}</p>
                  <p>
                    {selected.source.name}
                    {selected.source.publishedAt
                      ? ` · 原资料日期 ${selected.source.publishedAt}`
                      : ""}{" "}
                    · 核验 {selected.source.accessedAt}
                  </p>
                  <p>
                    来源参考值并不保证当前门店或实际菜品完全一致；请以当次包装/门店说明及实际份量为准。
                  </p>
                  <button
                    type="button"
                    className="text-button"
                    onClick={async () => {
                      try {
                        await openNutritionSource(selected.source.url);
                      } catch {
                        setErr("无法打开来源，请检查网络。");
                      }
                    }}
                  >
                    打开原始来源 <ExternalLink size={13} />
                  </button>
                </details>
              </div>
              {needsSourceConfirm && (
                <label className="check-row source-confirm">
                  <input
                    type="checkbox"
                    required
                    checked={sourceConfirmed}
                    onChange={(e) => setSourceConfirmed(e.target.checked)}
                  />
                  <span>
                    我已核对这是{selected.region}的产品
                    {selected.source.kind === "secondary"
                      ? "，并接受第三方参考值的误差"
                      : ""}
                    ，不会当作其他地区或规格的精确值。
                  </span>
                </label>
              )}
              {selected.kcalPer100g !== null &&
                selected.kcalPerServing !== null && (
                  <div className="segmented measure-switch">
                    <button
                      type="button"
                      className={measure === "grams" ? "selected" : ""}
                      onClick={() => chooseMeasure("grams")}
                    >
                      按克数
                    </button>
                    <button
                      type="button"
                      className={measure === "servings" ? "selected" : ""}
                      onClick={() => chooseMeasure("servings")}
                    >
                      按份数
                    </button>
                  </div>
                )}
              <div className="form-grid">
                <label>
                  {measure === "grams"
                    ? "食用重量 · g"
                    : `食用份数 · 每份为${selected.servingLabel}`}
                  <input
                    aria-label={measure === "grams" ? "食用重量" : "食用份数"}
                    type="number"
                    required
                    min={measure === "grams" ? "0.1" : "0.01"}
                    max={measure === "grams" ? "10000" : "100"}
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <div className="calorie-preview">
                  <span>本次估算</span>
                  <strong>
                    {actualCalories ?? "—"}
                    <small> 千卡</small>
                  </strong>
                </div>
              </div>
              <p className="small muted">
                {measure === "servings"
                  ? `0.5 表示半份，2 表示两份；${selected.servingLabel}才是一份。`
                  : "重量按可食部分计算，请核对生熟状态。"}{" "}
                可切换手动填写以包装标签修正。
              </p>
            </>
          ) : (
            <>
              <label>
                本次摄入热量 · 千卡
                <input
                  aria-label="摄入热量"
                  type="number"
                  required
                  min="0"
                  max="10000"
                  step="1"
                  placeholder="如 350"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                />
              </label>
              {(savedPortion || savedGrams) && (
                <p className="small muted">
                  已保存份量：{savedPortion ?? `${savedGrams} g`}
                  ；手动编辑热量不会自动重算份量。
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setSavedGrams(undefined);
                      setSavedPortion(undefined);
                      setSavedFoodId(undefined);
                    }}
                  >
                    清除份量标记
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      )}
      <input
        hidden
        type="file"
        ref={file}
        accept="image/*"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setPhotoBusy(true);
          try {
            setPhoto(await resizePhoto(f));
            setErr("");
          } catch (error) {
            setErr(error instanceof Error ? error.message : "图片读取失败");
          } finally {
            setPhotoBusy(false);
            e.target.value = "";
          }
        }}
      />
      {photo ? (
        <div className="photo-preview">
          <img src={photo} alt="本餐留存照片" />
          <button
            type="button"
            aria-label="移除照片"
            className="icon-button"
            onClick={() => setPhoto("")}
          >
            <X size={18} />
          </button>
          <span>仅保存在本机</span>
        </div>
      ) : (
        <button
          type="button"
          className="photo-button"
          onClick={choosePhoto}
          disabled={photoBusy}
        >
          <Camera size={22} />
          <span>
            <strong>{photoBusy ? "正在处理照片…" : "拍照 / 选择照片"}</strong>
            <small>留住这一餐 · 热量需手动填写，不自动识别</small>
          </span>
          <ImagePlus size={18} />
        </button>
      )}
      <label className="check-row">
        <input
          type="checkbox"
          checked={fav}
          onChange={(e) => setFav(e.target.checked)}
        />
        <span>同时保存为常吃餐食（名称、份量和热量）</span>
      </label>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <button
        type="submit"
        className="primary full"
        disabled={busy || photoBusy || !name}
      >
        <Check size={18} />
        {busy ? "正在保存…" : initial ? "保存修改" : "记下这一餐"}
      </button>
      <p className="small muted center">
        {date} · {MEALS[chosenMeal]} · 照片不会上传
      </p>
    </form>
  );
}
