import test from "node:test";
import assert from "node:assert/strict";
import { videos, videoLibrary } from "../src/data/videos";
import { parseLocalDate } from "../src/domain/plan";

/** Offline regression checks, not claims of current playback availability or medical suitability. */
const TYPES = ["walk", "cardio", "strength", "stretch"] as const;
const LEVELS = ["beginner", "intermediate"] as const;
const IMPACTS = ["low", "moderate"] as const;
const EQUIPMENT = ["none", "mat", "dumbbells"] as const;

function byId(id: string) {
  const video = videos.find((item) => item.id === id);
  assert.ok(video, `Missing previously verified video: ${id}`);
  return video;
}

test("video catalogue is populated, uses unique identifiers and exposes the same alias", () => {
  assert.ok(
    videos.length >= 8,
    "The starter catalogue should retain useful variety",
  );
  assert.equal(new Set(videos.map((video) => video.id)).size, videos.length);
  assert.equal(new Set(videos.map((video) => video.url)).size, videos.length);
  assert.equal(videoLibrary, videos);
});

test("every video has complete display metadata, notes and a valid verification date", () => {
  for (const video of videos) {
    for (const field of ["id", "title", "creator", "notes"] as const) {
      assert.equal(typeof video[field], "string", `${video.id}: ${field}`);
      assert.ok(video[field].trim().length > 0, `${video.id}: empty ${field}`);
      assert.equal(
        video[field],
        video[field].trim(),
        `${video.id}: padded ${field}`,
      );
    }
    assert.ok(
      video.title.length <= 300,
      `${video.id}: title must fit persisted workout validation`,
    );
    assert.ok(
      video.notes.length >= 20,
      `${video.id}: explain editorial classification and caveats`,
    );
    assert.ok(
      parseLocalDate(video.verifiedAt),
      `${video.id}: invalid verification calendar date`,
    );
    assert.ok(
      Array.isArray(video.tags) && video.tags.length >= 1,
      `${video.id}: missing tags`,
    );
    assert.equal(
      new Set(video.tags).size,
      video.tags.length,
      `${video.id}: duplicate tags`,
    );
    for (const tag of video.tags)
      assert.ok(typeof tag === "string" && tag.trim().length > 0);
  }
});

test("video links are direct HTTPS platform pages without tracking, credentials or mismatched IDs", () => {
  for (const video of videos) {
    const url = new URL(video.url);
    assert.equal(url.protocol, "https:", video.id);
    assert.equal(url.username, "", `${video.id}: credentials in public URL`);
    assert.equal(url.password, "", `${video.id}: credentials in public URL`);
    assert.equal(url.port, "", `${video.id}: unexpected port`);
    assert.equal(
      url.search,
      "",
      `${video.id}: use a clean permalink rather than a tracking URL`,
    );
    assert.equal(url.hash, "", `${video.id}: unexpected fragment`);
    if (video.platform === "bilibili") {
      assert.ok(
        ["www.bilibili.com", "m.bilibili.com"].includes(url.hostname),
        video.id,
      );
      assert.match(
        video.id,
        /^BV[1-9A-HJ-NP-Za-km-z]{10}$/,
        `${video.id}: malformed BV identifier`,
      );
      assert.equal(
        url.pathname.replace(/\/$/, ""),
        `/video/${video.id}`,
        video.id,
      );
    } else {
      assert.equal(
        video.platform,
        "douyin",
        `${video.id}: unsupported platform`,
      );
      assert.equal(
        url.hostname,
        "www.douyin.com",
        `${video.id}: avoid unverifiable short-link redirects`,
      );
      assert.match(
        video.id,
        /^\d+$/,
        `${video.id}: malformed Douyin identifier`,
      );
      assert.equal(
        url.pathname.replace(/\/$/, ""),
        `/video/${video.id}`,
        video.id,
      );
    }
  }
});

test("duration fields are all unknown or agree exactly with complete-video seconds", () => {
  for (const video of videos) {
    const {
      durationSeconds: seconds,
      durationMinutes: minutes,
      durationLabel: label,
    } = video;
    if (seconds === null || minutes === null || label === null) {
      assert.equal(seconds, null, `${video.id}: partial duration metadata`);
      assert.equal(minutes, null, `${video.id}: partial duration metadata`);
      assert.equal(label, null, `${video.id}: partial duration metadata`);
      continue;
    }
    assert.ok(
      Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 24 * 60 * 60,
      video.id,
    );
    assert.ok(Number.isFinite(minutes) && minutes > 0, video.id);
    assert.ok(
      Math.abs(minutes - seconds / 60) < 1e-10,
      `${video.id}: minutes must not use a title's rounded claim`,
    );
    assert.match(
      label,
      /^\d{2,}:[0-5]\d$/,
      `${video.id}: expected total-minute MM:SS label`,
    );
    const [labelMinutes, labelSeconds] = label.split(":").map(Number);
    assert.equal(
      labelMinutes * 60 + labelSeconds,
      seconds,
      `${video.id}: displayed duration differs from full video`,
    );
  }
});

test("classification values are valid and every supported exercise family is represented", () => {
  for (const video of videos) {
    assert.ok(
      TYPES.includes(video.type),
      `${video.id}: unknown exercise family`,
    );
    assert.ok(
      LEVELS.includes(video.level),
      `${video.id}: unknown experience level`,
    );
    assert.ok(
      IMPACTS.includes(video.impact),
      `${video.id}: unknown impact category`,
    );
    assert.ok(
      EQUIPMENT.includes(video.equipment),
      `${video.id}: unknown equipment category`,
    );
  }
  for (const type of TYPES)
    assert.ok(
      videos.some((video) => video.type === type),
      `Missing family: ${type}`,
    );
  for (const equipment of EQUIPMENT)
    assert.ok(
      videos.some((video) => video.equipment === equipment),
      `Missing equipment: ${equipment}`,
    );
  assert.ok(
    videos.some(
      (video) =>
        video.level === "beginner" &&
        video.impact === "low" &&
        video.equipment === "none" &&
        video.durationMinutes !== null &&
        video.durationMinutes <= 10,
    ),
    "Retain a short low-impact standing option for the default filters",
  );
});

test("known complete durations do not regress to promotional minutes in the titles", () => {
  const verifiedSeconds: Record<string, number> = {
    BV135411J7yX: 492,
    BV1q8fiByErS: 1014,
    BV1BT4y1a7xC: 2435,
    BV1ZoSxYeELG: 1198,
    BV1PN4y1c7ma: 2161,
    BV11T4y1c78p: 1021,
    BV1Ve411j7o8: 800,
    BV1Lf4y1h7jk: 1322,
    BV1Zz4y1o7Vx: 372,
    BV1gf4y1p78A: 627,
  };
  for (const [id, seconds] of Object.entries(verifiedSeconds)) {
    assert.equal(
      byId(id).durationSeconds,
      seconds,
      `${id}: re-verify and update this fixture if the source changes`,
    );
  }
  assert.ok(
    byId("BV1PN4y1c7ma").durationMinutes! > 30,
    "30-minute title is actually 36:01 including the full routine",
  );
  assert.ok(
    byId("BV1gf4y1p78A").durationMinutes! > 10,
    "10-minute title must not pass a strict 10-minute filter",
  );
  assert.ok(
    byId("BV1q8fiByErS").durationMinutes! > 15,
    "15-minute title is actually 16:54",
  );
});

test("conservative classifications keep uncertain impact and floor equipment explicit", () => {
  for (const id of ["BV1BT4y1a7xC", "BV1ZoSxYeELG", "BV1Lf4y1h7jk"]) {
    assert.equal(
      byId(id).impact,
      "moderate",
      `${id}: no unsupported all-low-impact assumption`,
    );
  }
  for (const id of [
    "BV1PN4y1c7ma",
    "BV11T4y1c78p",
    "BV1Ve411j7o8",
    "BV1Zz4y1o7Vx",
    "BV1gf4y1p78A",
  ]) {
    assert.equal(
      byId(id).equipment,
      "mat",
      `${id}: no-equipment title must not hide floor-work preparation`,
    );
  }
  assert.equal(byId("BV1Lf4y1h7jk").equipment, "dumbbells");
  assert.equal(byId("BV1Lf4y1h7jk").level, "intermediate");
  assert.equal(
    byId("BV1PN4y1c7ma").level,
    "intermediate",
    "low impact does not automatically imply beginner intensity",
  );
  assert.equal(byId("BV1Zz4y1o7Vx").type, "stretch");
  assert.equal(byId("BV1gf4y1p78A").type, "stretch");
});

test("original uploaders and practical caveats remain distinct from effect promises", () => {
  assert.equal(byId("BV1PN4y1c7ma").creator, "Pinakini");
  assert.equal(byId("BV1Lf4y1h7jk").creator, "wishisnotfar");
  assert.match(byId("BV1PN4y1c7ma").notes, /原训练者为growingannanas/);
  assert.match(byId("BV1Lf4y1h7jk").notes, /原训练者为growingannanas/);
  assert.match(byId("BV1BT4y1a7xC").notes, /不是本应用认可的事实或承诺/);
  assert.match(byId("BV135411J7yX").notes, /不是效果或医疗安全保证/);
  for (const video of videos.filter((item) => item.type === "stretch")) {
    assert.match(
      video.notes,
      /不代替|不计作.*替代/,
      `${video.id}: stretching must not be presented as full cardio replacement`,
    );
  }
});
