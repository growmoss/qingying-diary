import { useMemo, useState } from "react";
import { Search, Database, ChevronDown } from "lucide-react";
import { FOODS, FOOD_CATEGORIES, FOOD_DATA_NOTE } from "./data/foods";
import type { Food, FoodCategory } from "./domain/types";
import {
  findFoods,
  foodDisplayCalories,
  formatFoodCalories,
} from "./domain/foodCatalog";
export function FoodSearch({
  onSelect,
  onManual,
  selectedId,
}: {
  onSelect: (food: Food) => void;
  onManual: (name: string) => void;
  selectedId?: string;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FoodCategory | "all">("all");
  const [includeSecondary, setIncludeSecondary] = useState(false);
  const [region, setRegion] = useState("all");
  const [brand, setBrand] = useState("all");
  const [limit, setLimit] = useState(30);
  const regions = useMemo(() => [...new Set(FOODS.map((f) => f.region))], []);
  const brands = useMemo(
    () => [
      ...new Set(FOODS.map((f) => f.brand).filter((b): b is string => !!b)),
    ],
    [],
  );
  const result = useMemo(
    () =>
      findFoods(
        FOODS.filter((f) => includeSecondary || f.source.kind !== "secondary"),
        query,
        category,
        region,
        brand,
      ),
    [query, category, region, brand, includeSecondary],
  );
  const reset = () => setLimit(30);
  return (
    <section className="food-search">
      <div className="catalog-summary">
        <Database size={15} />
        <span>{FOODS.length.toLocaleString()} 项离线食物 · 逐项可查来源</span>
      </div>
      <div className="search-field">
        <Search size={18} />
        <input
          aria-label="搜索食物"
          placeholder="食物、品牌，如鸡蛋 / 麦当劳"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            reset();
          }}
        />
      </div>
      <div className="catalog-filters">
        <label>
          分类
          <select
            aria-label="食物分类"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as FoodCategory | "all");
              reset();
            }}
          >
            <option value="all">全部分类</option>
            {FOOD_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          地区 / 数据参考
          <select
            aria-label="食物地区"
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              reset();
            }}
          >
            <option value="all">全部（留意地区）</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          品牌
          <select
            aria-label="食物品牌"
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              reset();
            }}
          >
            <option value="all">全部品牌 / 非品牌</option>
            {brands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="check-row secondary-toggle">
        <input
          type="checkbox"
          checked={includeSecondary}
          onChange={(e) => {
            setIncludeSecondary(e.target.checked);
            reset();
          }}
        />
        <span>包含第三方参考（非官方，默认关闭）</span>
      </label>
      {(brand === "肯德基" || /肯德基|kfc/i.test(query)) && (
        <p className="notice warning">
          暂未核验到中国大陆肯德基当前官方热量。可选第三方库仅为中国台湾配方，不能代替大陆产品；如吃的是大陆餐品，请依据门店或包装资料手动填写。
        </p>
      )}
      <p className="catalog-count" aria-live="polite">
        找到 {result.length.toLocaleString()} 项
        {result.length > limit ? `，先显示 ${limit} 项` : ""}
      </p>
      <div className="food-list">
        {result.slice(0, limit).map((f) => {
          const display = foodDisplayCalories(f);
          return (
            <button
              type="button"
              key={f.id}
              className={selectedId === f.id ? "food chosen" : "food"}
              onClick={() => onSelect(f)}
              data-food-id={f.id}
            >
              <span className="food-icon">
                {f.brand
                  ? "B"
                  : f.category === "水果"
                    ? "◒"
                    : f.category === "蔬菜"
                      ? "❋"
                      : "◓"}
              </span>
              <span className="food-description">
                <strong>{f.name}</strong>
                <small>
                  {f.region} ·{" "}
                  {f.source.kind === "brand-official"
                    ? "品牌官方"
                    : f.source.kind === "government"
                      ? "政府成分参考"
                      : "第三方参考·非官方"}
                </small>
                <small>
                  {f.brand ? f.servingLabel : "每100克可食部 · 请核对生熟状态"}
                </small>
              </span>
              <span className="food-kcal">
                {formatFoodCalories(display.calories)}
                <small>千卡 / {display.unit}</small>
              </span>
            </button>
          );
        })}
        {!result.length && (
          <div className="empty compact">
            <p>当前条件没有匹配。可以切换分类、地区或品牌，或手动填写。</p>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setCategory("all");
                setRegion("all");
                setBrand("all");
                reset();
              }}
            >
              重置筛选
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => onManual(query.trim())}
            >
              手动添加{query.trim() ? `「${query.trim()}」` : ""}
            </button>
          </div>
        )}
        {result.length > limit && (
          <button
            type="button"
            className="text-button full"
            onClick={() => setLimit((n) => n + 30)}
          >
            再显示 30 项 <ChevronDown size={16} />
          </button>
        )}
      </div>
      <details className="food-note">
        <summary>数据使用说明</summary>
        <p>{FOOD_DATA_NOTE}</p>
        <p>
          完整库离线可用；查看原始来源需联网。品牌不同地区、尺寸及配方不能直接替代。套餐请确认组成，不要同时把套餐与其中单品重复入账。
        </p>
      </details>
    </section>
  );
}
