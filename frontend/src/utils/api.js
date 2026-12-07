const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export async function predictImage(file, confidence) {
  const formData = new FormData();
  formData.append("image", file);
  formData.append("conf", String(confidence));

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/predict`, {
      method: "POST",
      body: formData,
    });
  } catch (error) {
    throw new Error("RoadScan backend is unavailable. Start Flask and try again.");
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "RoadScan could not process this image.");
  }

  return payload;
}

export async function predictVideo(file, confidence) {
  const formData = new FormData();
  formData.append("video", file);
  formData.append("conf", String(confidence));

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/predict-video`, {
      method: "POST",
      body: formData,
    });
  } catch (error) {
    throw new Error("RoadScan backend is unavailable. Start Flask and try again.");
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || "RoadScan could not process this video.");
  }

  const statsHeader = response.headers.get("X-RoadScan-Video-Stats");
  let stats = {};
  try {
    stats = statsHeader ? JSON.parse(statsHeader) : {};
  } catch (error) {
    throw new Error("RoadScan returned invalid video statistics.");
  }

  return {
    blob: await response.blob(),
    stats,
  };
}
