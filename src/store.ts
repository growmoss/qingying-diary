import { get, set } from "idb-keyval";
import type { Profile } from "./domain/types";
import { computePlan, parseLocalDate } from "./domain/plan";
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

export type Meal = "breakfast" | "lunch" | "dinner";
export interface Entry {
  id: string;
  date: string;
  meal: Meal;
  name: string;
  calories: number;
  grams?: number;
  /** Optional v0.2 metadata; old records remain valid and calories never recompute. */
  portionLabel?: string;
  foodId?: string;
  photo?: string;
  createdAt: string;
}
export interface Favorite {
  id: string;
  name: string;
  calories: number;
  grams?: number;
  /** Optional v0.2 metadata; old records remain valid and calories never recompute. */
  portionLabel?: string;
  foodId?: string;
}
export interface Weight {
  date: string;
  kg: number;
}
export interface Workout {
  date: string;
  videoId: string;
  title: string;
  minutes: number;
}
export interface AppData {
  version: 1;
  profile: Profile | null;
  entries: Entry[];
  favorites: Favorite[];
  weights: Weight[];
  workouts: Workout[];
}
export const emptyData = (): AppData => ({
  version: 1,
  profile: null,
  entries: [],
  favorites: [],
  weights: [],
  workouts: [],
});
const KEY = "qingying-diary-v1";
export async function loadData(): Promise<AppData> {
  const data = await get(KEY);
  return data ? validateBackup(data) : emptyData();
}
export async function saveData(data: AppData): Promise<void> {
  const clean = validateBackup(data);
  if (new Blob([JSON.stringify(clean)]).size > MAX_BACKUP_BYTES)
    throw new Error(
      "本机记录已达本版 100 MB 上限。请先导出备份，再移除旧照片或旧记录后重试。",
    );
  await set(KEY, clean);
}
const date = (v: unknown): v is string => parseLocalDate(v) !== null;
const text = (v: unknown, max = 150): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const num = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
export function validateBackup(raw: unknown): AppData {
  if (!raw || typeof raw !== "object")
    throw new Error("不是有效的轻盈日记备份");
  const d = raw as AppData;
  if (
    d.version !== 1 ||
    !Array.isArray(d.entries) ||
    !Array.isArray(d.favorites) ||
    !Array.isArray(d.weights) ||
    !Array.isArray(d.workouts)
  )
    throw new Error("备份格式或版本不受支持");
  if (
    d.entries.length > 30000 ||
    d.favorites.length > 1000 ||
    d.weights.length > 10000 ||
    d.workouts.length > 30000
  )
    throw new Error("备份记录数超出限制");
  if (d.profile !== null) {
    const p = d.profile;
    if (
      !p ||
      !num(p.weightKg, 20, 350) ||
      !num(p.targetWeightKg, 20, 350) ||
      computePlan(p, date(p.startDate) ? p.startDate : new Date()).status ===
        "invalid"
    )
      throw new Error("备份中的计划设置无效，请检查年龄、日期及三餐比例");
  }
  for (const e of d.entries)
    if (
      !e ||
      !text(e.id) ||
      !date(e.date) ||
      !["breakfast", "lunch", "dinner"].includes(e.meal) ||
      !text(e.name) ||
      !num(e.calories, 0, 10000) ||
      !text(e.createdAt) ||
      (e.grams !== undefined && !num(e.grams, 0.1, 10000)) ||
      (e.portionLabel !== undefined && !text(e.portionLabel, 150)) ||
      (e.foodId !== undefined && !text(e.foodId, 180)) ||
      (e.photo !== undefined &&
        (typeof e.photo !== "string" ||
          e.photo.length > 2000000 ||
          !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
            e.photo,
          )))
    )
      throw new Error("备份中存在无效的饮食记录");
  for (const f of d.favorites)
    if (
      !f ||
      !text(f.id) ||
      !text(f.name) ||
      !num(f.calories, 0, 10000) ||
      (f.grams !== undefined && !num(f.grams, 0.1, 10000)) ||
      (f.portionLabel !== undefined && !text(f.portionLabel, 150)) ||
      (f.foodId !== undefined && !text(f.foodId, 180))
    )
      throw new Error("常吃餐食数据无效");
  for (const w of d.weights)
    if (!w || !date(w.date) || !num(w.kg, 20, 350))
      throw new Error("体重记录无效");
  for (const w of d.workouts)
    if (
      !w ||
      !date(w.date) ||
      !text(w.videoId) ||
      !text(w.title, 300) ||
      !num(w.minutes, 1, 240)
    )
      throw new Error("运动记录无效");
  if (
    new Set(d.entries.map((e) => e.id)).size !== d.entries.length ||
    new Set(d.favorites.map((f) => f.id)).size !== d.favorites.length ||
    new Set(d.weights.map((w) => w.date)).size !== d.weights.length ||
    new Set(d.workouts.map((w) => w.date + "|" + w.videoId)).size !==
      d.workouts.length
  )
    throw new Error("备份含重复记录");
  return structuredClone(d);
}
export function uid() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}
