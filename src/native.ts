import { Capacitor } from "@capacitor/core";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Browser } from "@capacitor/browser";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export async function takePhoto(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const image = await Camera.getPhoto({
    quality: 72,
    width: 960,
    height: 960,
    resultType: CameraResultType.DataUrl,
    source: CameraSource.Prompt,
    promptLabelHeader: "留下这顿饭",
    promptLabelPhoto: "从相册选择",
    promptLabelPicture: "拍一张照片",
    correctOrientation: true,
  });
  return image.dataUrl ?? null;
}
export async function resizePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
    throw new Error("请选择 20 MB 以内的图片");
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const factor = Math.min(1, 960 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * factor);
    canvas.height = Math.round(image.height * factor);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("当前设备无法处理图片");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(source);
  }
}
export async function openVideo(url: string): Promise<void> {
  const parsed = new URL(url);
  if (
    parsed.protocol !== "https:" ||
    ![
      "www.bilibili.com",
      "m.bilibili.com",
      "www.douyin.com",
      "v.douyin.com",
    ].includes(parsed.hostname)
  )
    throw new Error("不支持的视频链接");
  if (Capacitor.isNativePlatform())
    await Browser.open({ url, toolbarColor: "#f8f9f5" });
  else window.open(url, "_blank", "noopener,noreferrer");
}
export async function openNutritionSource(url: string): Promise<void> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.username || parsed.password)
    throw new Error("来源链接不安全");
  if (Capacitor.isNativePlatform())
    await Browser.open({ url, toolbarColor: "#f8f9f5" });
  else window.open(url, "_blank", "noopener,noreferrer");
}
let exporting = false;
export async function clearExportCache(olderThanDays = 0): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (exporting) throw new Error("请先完成或取消当前分享，再清理数据");
  const { files } = await Filesystem.readdir({
    path: "",
    directory: Directory.Cache,
  });
  const cutoff = Date.now() - olderThanDays * 86400000;
  for (const file of files) {
    if (
      /^轻盈日记备份-\d+-[a-z0-9]+\.json$/.test(file.name) &&
      file.type === "file" &&
      (olderThanDays === 0 || (file.mtime ?? Date.now()) < cutoff)
    ) {
      await Filesystem.deleteFile({
        path: file.name,
        directory: Directory.Cache,
      });
    }
  }
}
export async function exportBackup(text: string): Promise<void> {
  if (exporting) throw new Error("正在导出，请稍后");
  // Old cache is not a backup; prune only our exact prefix and never active exports.
  await clearExportCache(7);
  if (exporting) throw new Error("正在导出，请稍后");
  exporting = true;
  try {
    const fileName = `轻盈日记备份-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({
        path: fileName,
        data: text,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      // Keep this unique private cache file: a receiving app may read the URI after the share sheet closes.
      // Android may reclaim cache; exported copies are controlled by the user's selected destination.
      await Share.share({
        title: "保存轻盈日记备份",
        url: uri,
        dialogTitle: "请保存到你信任的位置",
      });
    } else {
      const url = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  } finally {
    exporting = false;
  }
}
