# 运动视频来源与核验记录

核验日期：**2026-11-30**。数据文件：[videos.ts](../src/data/videos.ts)。本批共 **10 条 B站公开视频**，未收录抖音；不生成视频下载地址，不抓取登录信息、不保存媒体。

## 结论与边界

- 已核验真实 BV 号、规范页面 URL、原站完整标题、当前投稿者和**完整视频时长**。标题里的“5min / 15min / 30分钟”等训练时长与实际完整片长不同，不直接用来填写 `durationMinutes`。
- 这些是供个人选择的活动资源，不是医疗处方，也不保证减脂。标题照录是为了准确识别视频，不代表认可标题/简介中的“500大卡”“月瘦10斤”“7天马甲线”、局部减脂或人人适用等说法。本库不从这些数字推算热量、目标体重或效果。
- 本次验证的是公开元数据，不是完整观看或逐帧审核；编辑性难度、器械和运动类型标签不是平台认证。没有评估个体健康状况，也不宣称所有中文页面均有全程中文口令。
- `impact: low` 仅表示来源明确无跳跃/低冲击，或运动为拉伸；**低冲击不等于低强度、无负重、关节零风险或适合所有人**。无明确全程无跳跃依据时，保守标记 `moderate`，并在 `notes` 说明不确定性；它不表示已证实一定有跳跃。不得因为“新手友好”“膝盖友好”就标为 `low`。
- 拉伸 `type: stretch` 只能作为舒缓/柔韧活动补充，不能作为完整有氧或力量训练的等价替代。新手可缩短训练、增加休息；胸痛、头晕、异常气促或明显关节疼痛时停止，必要时求助专业人员。
- 外链可能随平台审核、地区、登录要求或删除而变化。本次页面可公开读取不等于今后始终免登录播放，亦不构成转载授权。应用仅提供跳转原平台，不内嵌盗链或复制视频。

## 实际验证方式（包括工具限制）

1. 按任务要求调用了 `web_search`，返回：`configured web provider "ddg" is not registered`。
2. 调用了 `web_fetch` 访问 B站，返回：`configured web provider "fs-quality-fetch" is not registered`。资源服务器 `magpie-web-search` 同样返回 disconnected。**因此不能声称本批由成功的 web_search/web_fetch 响应验证。**
3. 改用独立、未登录的临时浏览器读取 B站公开搜索页；取得搜索卡片的 BV 链接、标题、投稿者和时长作为发现线索。未读取或导出用户 cookies/登录信息。
4. 开启媒体资源拦截，不进行视频播放/下载。首条详情页直接打开，其余条目用浏览器 `fetch(url, { credentials: 'omit' })` 读取**公开 HTML**，返回 HTTP 200。解析页面中的 `script[type="application/ld+json"]`，取 `@type: VideoObject` 的 `name`、`author.name`、`duration`、`url`、`description`；比对 `<h1>` 和 BV URL。仅解析 HTML，不请求播放地址。
5. 下表逐条记录该元数据的 ISO 8601 片长和秒数。搜索结果时长与详情页 `VideoObject.duration` 一致。分类依据来自标题/简介，而非凭印象杜撰；不确定动作细节明确保留限制。
6. 抖音未纳入本轮：未建立可稳定复验的公开详情元数据链路，不用短链猜测、登录抓取或搜索摘要补造视频。这里不代表所有抖音视频不可公开访问。

### 发现用公开检索页

- [B站：站立 低冲击 20分钟](https://search.bilibili.com/all?keyword=%E7%AB%99%E7%AB%8B%20%E4%BD%8E%E5%86%B2%E5%87%BB%2020%E5%88%86%E9%92%9F)
- [B站：韩小四 步行 新手](https://search.bilibili.com/all?keyword=%E9%9F%A9%E5%B0%8F%E5%9B%9B%20%E6%AD%A5%E8%A1%8C%20%E6%96%B0%E6%89%8B)
- [B站：全身 力量 新手 无器械](https://search.bilibili.com/all?keyword=%E5%85%A8%E8%BA%AB%20%E5%8A%9B%E9%87%8F%20%E6%96%B0%E6%89%8B%20%E6%97%A0%E5%99%A8%E6%A2%B0)
- [B站：拉伸 帕梅拉 全身](https://search.bilibili.com/all?keyword=%E6%8B%89%E4%BC%B8%20%E5%B8%95%E6%A2%85%E6%8B%89%20%E5%85%A8%E8%BA%AB)
- [B站：Jo 燃脂走 15](https://search.bilibili.com/all?keyword=Jo%20%E7%87%83%E8%84%82%E8%B5%B0%2015)

## 逐条来源与证据

以下“作者”均为 **该 B站页面的投稿者 / `author.name`**，不是自动把标题中的原训练者当作投稿者。各标题与 `VideoObject.name`、页面 `<h1>` 一致。

| ID / 公开原页 | 原站标题 | 投稿者 | JSON-LD 完整片长 | 秒数 / 显示时长 |
| --- | --- | --- | --- | --- |
| [BV135411J7yX](https://www.bilibili.com/video/BV135411J7yX/) | 8分钟站立无跑跳马甲线运动，膝盖友好，经期也能做！【韩小四April】 | 韩小四AprilHan | `PT00H08M12S` | 492 / 08:12 |
| [BV1q8fiByErS](https://www.bilibili.com/video/BV1q8fiByErS/) | 【Jo的低冲击踏步燃脂】15min 可持续燃脂 膝盖友好 | Jo姐-growwithjo | `PT00H16M54S` | 1014 / 16:54 |
| [BV1BT4y1a7xC](https://www.bilibili.com/video/BV1BT4y1a7xC/) | 【每天1遍,月瘦10斤!】学生党40分钟室内燃脂走, 膝盖友好, 燃烧500大卡！(韩小四) | 韩小四AprilHan | `PT00H40M35S` | 2435 / 40:35 |
| [BV1ZoSxYeELG](https://www.bilibili.com/video/BV1ZoSxYeELG/) | 【Jo的全身锻炼】20min｜新手友好 | Jo姐-growwithjo | `PT00H19M58S` | 1198 / 19:58 |
| [BV1PN4y1c7ma](https://www.bilibili.com/video/BV1PN4y1c7ma/) | 【growingannanas】30分钟低冲击无跳跃HIIT膝盖友好-无深蹲无箭步蹲（2022.5.4） | Pinakini | `PT00H36M01S` | 2161 / 36:01 |
| [BV11T4y1c78p](https://www.bilibili.com/video/BV11T4y1c78p/) | 帕梅拉 - 15min 全身训练 初级新手友好 膝盖友好 无器械 | 帕梅拉PamelaReif | `PT00H17M01S` | 1021 / 17:01 |
| [BV1Ve411j7o8](https://www.bilibili.com/video/BV1Ve411j7o8/) | 无器械全身无氧力量训练｜瘦身塑形提升代谢！ | miss朱zhu | `PT00H13M20S` | 800 / 13:20 |
| [BV1Lf4y1h7jk](https://www.bilibili.com/video/BV1Lf4y1h7jk/) | 【growingannanas】20分钟无重复哑铃手臂＋肩部紧致训练 | wishisnotfar | `PT00H22M02S` | 1322 / 22:02 |
| [BV1Zz4y1o7Vx](https://www.bilibili.com/video/BV1Zz4y1o7Vx/) | 帕梅拉 - 5min 每日拉伸 - 运动后\|睡前\|清晨快速拉伸 无器械 (Pamela Reif Official) | 帕梅拉PamelaReif | `PT00H06M12S` | 372 / 06:12 |
| [BV1gf4y1p78A](https://www.bilibili.com/video/BV1gf4y1p78A/) | 帕梅拉 - 10min 全身拉伸\|运动后全身伸展 有效放松肌肉 增强灵活性 | 帕梅拉PamelaReif | `PT00H10M27S` | 627 / 10:27 |

### 标签依据与限制

- **[8分钟站立条目](https://www.bilibili.com/video/BV135411J7yX/)**：简介原文含“全程站立、无跑跳、零噪音”。可作低冲击短时活动；未据标题声称可局部减脂或经期人人适用。
- **[Jo 低冲击踏步](https://www.bilibili.com/video/BV1q8fiByErS/)**：简介明确“步行训练”“仅采用低冲击动作”“全程无需跳跃”“初学者友好”。仅以这些描述作 walk / low / beginner 标签，未采信同段的卡路里和减重数字。
- **[韩小四40分钟室内走步](https://www.bilibili.com/video/BV1BT4y1a7xC/)**：标题确认室内走步，但详情简介只有“-”，无动作清单。为避免把“膝盖友好”误解为全程无跳跃，标 moderate，较长片长标 intermediate，明确可分段及必要时换片。
- **[Jo 新手全身](https://www.bilibili.com/video/BV1ZoSxYeELG/)**：简介明确“专门为初学者设计”“无需任何器械”，但没写无跳跃，故 beginner / none / moderate。cardio 是全身活动的编辑性归类，不表示所有动作都只有有氧属性。
- **[安娜36分钟低冲击](https://www.bilibili.com/video/BV1PN4y1c7ma/)**：简介明确“无跳跃无深蹲无箭步蹲”“需准备瑜伽垫”“每个动作40s 休息10s”。因片长和间歇形式，保守标 intermediate；低冲击不等于轻松。投稿者 Pinakini；简介给出的原训练者频道为 [growingannanas](https://www.youtube.com/c/growingannanas/videos)，该频道链接仅作原页归属线索，未宣称已核验转载授权。
- **[帕梅拉新手垫上力量](https://www.bilibili.com/video/BV11T4y1c78p/)**：简介明确“全程无需站立，在瑜伽垫上就可以完成”“没有深蹲和跳跃”，列腹部、臀部、背部和核心。strength / mat / low 有直接描述依据。
- **[朱朱徒手力量](https://www.bilibili.com/video/BV1Ve411j7o8/)**：简介明确“徒手自重无氧力量塑形训练”“全程无跳跃”。mat 为编辑性保守准备建议，并非伪称作者要求；beginner 表示可以从缩减动作开始的候选，并非所有新手都能连续完成。
- **[安娜哑铃上肢](https://www.bilibili.com/video/BV1Lf4y1h7jk/)**：标题和英文简介均明确肩臂 / upper body dumbbell workout。投稿者 wishisnotfar，原训练者 growingannanas；未核验全程动作冲击或授权，故 moderate 并注明限制。
- **[帕梅拉短拉伸](https://www.bilibili.com/video/BV1Zz4y1o7Vx/)**、**[帕梅拉全身拉伸](https://www.bilibili.com/video/BV1gf4y1p78A/)**：简介明确运动后舒缓与多部位拉伸，mat 为建议准备。作为 stretch 分类与有氧筛选分开，不承诺治疗酸痛或矫正体态。

## 导出契约与接入注意

[数据模块](../src/data/videos.ts) 导出：`Video` 接口、`VideoPlatform`、`VideoLevel`、`VideoImpact`、`VideoEquipment`、`VideoType` 类型，以及同一数组的两个名字 `videos` / `videoLibrary`。

```ts
interface Video {
  id: string
  title: string
  creator: string
  platform: 'bilibili' | 'douyin'
  url: string
  durationMinutes: number | null
  durationSeconds: number | null
  durationLabel: string | null
  level: 'beginner' | 'intermediate'
  impact: 'low' | 'moderate'
  equipment: 'none' | 'mat' | 'dumbbells'
  type: 'walk' | 'cardio' | 'strength' | 'stretch'
  tags: string[]
  notes: string
  verifiedAt: string
}
```

- 10条均已核验片长，所以本轮无 null；接口保留 null 以容纳未来无法验证的条目。不要把 null 当作 0 分钟或自行从标题补齐。
- `durationMinutes = durationSeconds / 60`，保留真实片长关系。界面优先显示 `durationLabel`；如使用整数分钟，应标“约 N 分钟”并用 `Math.ceil`，避免把 `13:20` 伪显示为精确13分钟。筛选时间预算建议直接比秒数；严格10分钟预算不能自动收进10:27的片子。
- `equipment: mat` 与“无器械”标题不冲突：表示无负重器械但有地面动作或建议用垫。需要“全程站立”的用户不能仅靠低冲击筛选，需结合 `tags` 和 `notes`。
- 卡片应同时提供 `notes` 或明显的效果免责声明。标题的营销数字不能进入热量统计、体重预测或“保证瘦”推荐理由。
- `verifiedAt` 统一为 `2026-11-30`。后续复验应重新检查真实页面；无法确认的时长设 null，失效链接暂时下架，不自行替换为搜索结果页。

## 本地数据检查

已对本模块运行独立 TypeScript 严格类型检查（`tsc --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler src/data/videos.ts`），通过。另用内存执行的断言检查了10条数量、BV ID唯一性与格式、规范URL、统一核验日、秒数/分钟/显示时长一致性、4类覆盖和低冲击新手步行存在性，全部通过；未生成额外测试文件。结果：2条walk、3条cardio、3条strength、2条stretch；7条low、3条moderate；完整片长范围6:12–40:35。这是数据一致性验证，不代替未来的视频可用性复验。
