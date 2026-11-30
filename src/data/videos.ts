/**
 * 精选公开运动视频；本文件不包含播放器、下载地址或登录信息。
 * title / creator 保留原站元数据，不代表本应用认可标题中的功效承诺。
 * 核验方式、完整片长和限制见 docs/video-sources.md。
 */
export type VideoPlatform = "bilibili" | "douyin";
export type VideoLevel = "beginner" | "intermediate";
export type VideoImpact = "low" | "moderate";
export type VideoEquipment = "none" | "mat" | "dumbbells";
export type VideoType = "walk" | "cardio" | "strength" | "stretch";

export interface Video {
  /** 平台真实视频 ID（B站 BV号），不是自行生成的推荐编号。 */
  id: string;
  /** 原站准确标题；营销性词句只作为引文保留。 */
  title: string;
  /** 当前链接的站内投稿者；转载的原训练者在 notes 另行说明。 */
  creator: string;
  platform: VideoPlatform;
  url: string;
  /** 完整视频秒数 / 60，非标题宣传的训练分钟数；无法核验时为 null。 */
  durationMinutes: number | null;
  durationSeconds: number | null;
  /** 核实的完整片长，如 08:12；无法核验时为 null。 */
  durationLabel: string | null;
  /** 编辑性建议，非平台认证或医学处方。 */
  level: VideoLevel;
  /** low=来源明确无跳跃/低冲击，或拉伸；不是低强度或零风险保证。 */
  impact: VideoImpact;
  /** mat 表示含/建议地面练习，仍可属于无负重器械训练。 */
  equipment: VideoEquipment;
  type: VideoType;
  tags: string[];
  notes: string;
  /** 元数据核验日，不代表逐帧审查或永久可播放保证。 */
  verifiedAt: string;
}

export const videos: Video[] = [
  {
    id: "BV135411J7yX",
    title: "8分钟站立无跑跳马甲线运动，膝盖友好，经期也能做！【韩小四April】",
    creator: "韩小四AprilHan",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV135411J7yX/",
    durationMinutes: 492 / 60,
    durationSeconds: 492,
    durationLabel: "08:12",
    level: "beginner",
    impact: "low",
    equipment: "none",
    type: "cardio",
    tags: ["站立", "无跑跳", "短时活动", "无器械"],
    notes:
      "简介明确全程站立、无跑跳，适合作为短时活动候选，并非完整全身有氧处方。标题中的马甲线、膝盖友好及经期可做不是效果或医疗安全保证；按自身舒适度缩小动作，不适即停。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1q8fiByErS",
    title: "【Jo的低冲击踏步燃脂】15min 可持续燃脂 膝盖友好",
    creator: "Jo姐-growwithjo",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1q8fiByErS/",
    durationMinutes: 1014 / 60,
    durationSeconds: 1014,
    durationLabel: "16:54",
    level: "beginner",
    impact: "low",
    equipment: "none",
    type: "walk",
    tags: ["室内踏步", "无跳跃", "低冲击", "无器械"],
    notes:
      "简介明确为无跳跃的低冲击步行训练，但节奏较快，可减速或随时休息。原介绍中的热量消耗及减重案例不作个人效果预测；完整片长16:54，不是精确15分钟。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1BT4y1a7xC",
    title:
      "【每天1遍,月瘦10斤!】学生党40分钟室内燃脂走, 膝盖友好, 燃烧500大卡！(韩小四)",
    creator: "韩小四AprilHan",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1BT4y1a7xC/",
    durationMinutes: 2435 / 60,
    durationSeconds: 2435,
    durationLabel: "40:35",
    level: "intermediate",
    impact: "moderate",
    equipment: "none",
    type: "walk",
    tags: ["室内走步", "较长时段", "无器械", "可分段"],
    notes:
      "适合已有连续活动基础者考虑，初练可分段完成。该页简介未列动作，不能仅凭“膝盖友好”保证全程低冲击，因此保守标为moderate；如出现跳跃，选择踏步或换片。标题“月瘦10斤”“500大卡”均不是本应用认可的事实或承诺。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1ZoSxYeELG",
    title: "【Jo的全身锻炼】20min｜新手友好",
    creator: "Jo姐-growwithjo",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1ZoSxYeELG/",
    durationMinutes: 1198 / 60,
    durationSeconds: 1198,
    durationLabel: "19:58",
    level: "beginner",
    impact: "moderate",
    equipment: "none",
    type: "cardio",
    tags: ["全身活动", "新手", "无器械"],
    notes:
      "简介明确为初学者设计且无需器械，但没有明确全程无跳跃，因此不标低冲击。新手也应按体能休息；需要严格无跳跃时优先选择库内明确low的站立或踏步条目。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1PN4y1c7ma",
    title:
      "【growingannanas】30分钟低冲击无跳跃HIIT膝盖友好-无深蹲无箭步蹲（2022.5.4）",
    creator: "Pinakini",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1PN4y1c7ma/",
    durationMinutes: 2161 / 60,
    durationSeconds: 2161,
    durationLabel: "36:01",
    level: "intermediate",
    impact: "low",
    equipment: "mat",
    type: "cardio",
    tags: ["无跳跃", "低冲击", "间歇", "含地面动作", "较长时段"],
    notes:
      "UP主为Pinakini，原训练者为growingannanas，简介给出原频道。简介明确无跳跃、无深蹲、无箭步蹲且需瑜伽垫，训练40秒/休息10秒。低冲击不等于低强度，可延长休息；含热身与拉伸，完整片长36:01，不按标题30分钟计算。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV11T4y1c78p",
    title: "帕梅拉 - 15min 全身训练 初级新手友好 膝盖友好 无器械",
    creator: "帕梅拉PamelaReif",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV11T4y1c78p/",
    durationMinutes: 1021 / 60,
    durationSeconds: 1021,
    durationLabel: "17:01",
    level: "beginner",
    impact: "low",
    equipment: "mat",
    type: "strength",
    tags: ["自重力量", "核心", "无跳跃", "垫上", "新手"],
    notes:
      "简介说明全程在瑜伽垫上完成、没有深蹲和跳跃，锻炼腹部、臀部、背部和核心。无器械指无负重器械，仍建议瑜伽垫。地面支撑对手腕/肩仍有要求，不适时停止，不把“膝盖友好”当作适用于所有人。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1Ve411j7o8",
    title: "无器械全身无氧力量训练｜瘦身塑形提升代谢！",
    creator: "miss朱zhu",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1Ve411j7o8/",
    durationMinutes: 800 / 60,
    durationSeconds: 800,
    durationLabel: "13:20",
    level: "beginner",
    impact: "low",
    equipment: "mat",
    type: "strength",
    tags: ["自重力量", "无跳跃", "无负重器械", "建议瑜伽垫"],
    notes:
      "简介明确徒手自重力量训练、全程无跳跃。垫子为保守准备建议，不代表原作者宣称必须使用器械；未逐帧审核动作，初练减少幅度/组数，先保证动作质量。标题中的瘦身及提升代谢不作为效果保证。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1Lf4y1h7jk",
    title: "【growingannanas】20分钟无重复哑铃手臂＋肩部紧致训练",
    creator: "wishisnotfar",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1Lf4y1h7jk/",
    durationMinutes: 1322 / 60,
    durationSeconds: 1322,
    durationLabel: "22:02",
    level: "intermediate",
    impact: "moderate",
    equipment: "dumbbells",
    type: "strength",
    tags: ["哑铃", "上肢力量", "肩部", "无重复"],
    notes:
      "站内投稿者为wishisnotfar，原训练者为growingannanas。标题及英文简介确认哑铃上肢训练；未核验全程冲击细节，保守标moderate，不代表该片必然含跳跃。先用可控的轻重量，肩部疼痛时不强撑；完整片长22:02。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1Zz4y1o7Vx",
    title:
      "帕梅拉 - 5min 每日拉伸 - 运动后|睡前|清晨快速拉伸 无器械 (Pamela Reif Official)",
    creator: "帕梅拉PamelaReif",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1Zz4y1o7Vx/",
    durationMinutes: 372 / 60,
    durationSeconds: 372,
    durationLabel: "06:12",
    level: "beginner",
    impact: "low",
    equipment: "mat",
    type: "stretch",
    tags: ["短时拉伸", "运动后", "舒缓", "建议瑜伽垫"],
    notes:
      "适合作为放松补充，不代替完整有氧或力量训练。简介列身体两侧、腿部、腹部与髋部活动；按舒适范围拉伸，不弹震、不追求疼痛。完整片长6:12，标题5min不是完整播放时间。",
    verifiedAt: "2026-11-30",
  },
  {
    id: "BV1gf4y1p78A",
    title: "帕梅拉 - 10min 全身拉伸|运动后全身伸展 有效放松肌肉 增强灵活性",
    creator: "帕梅拉PamelaReif",
    platform: "bilibili",
    url: "https://www.bilibili.com/video/BV1gf4y1p78A/",
    durationMinutes: 627 / 60,
    durationSeconds: 627,
    durationLabel: "10:27",
    level: "beginner",
    impact: "low",
    equipment: "mat",
    type: "stretch",
    tags: ["全身拉伸", "运动后", "舒缓", "建议瑜伽垫"],
    notes:
      "简介列腿部、髋部、腹部、背胸部等拉伸，作为训练后的舒缓补充，不计作完整有氧替代。轻柔呼吸，只到轻微牵拉感；急性伤痛或不适时停止。",
    verifiedAt: "2026-11-30",
  },
];

/** 同一份数据的语义别名，便于推荐模块接入。 */
export const videoLibrary = videos;
