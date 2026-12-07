import { useCallback, useEffect, useState } from "react";

import { predictVideo } from "../utils/api";

const MAX_VIDEO_SIZE = 100 * 1024 * 1024;

function isAllowedVideo(file) {
  return file?.type === "video/mp4" || /\.mp4$/i.test(file?.name || "");
}

export function useVideoPrediction() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [resultUrl, setResultUrl] = useState("");
  const [confidence, setConfidence] = useState(0.15);
  const [status, setStatus] = useState("idle");
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const selectFile = useCallback((nextFile) => {
    if (!nextFile) return false;
    if (!isAllowedVideo(nextFile)) {
      setError("Use an MP4 video file.");
      return false;
    }
    if (nextFile.size > MAX_VIDEO_SIZE) {
      setError("Videos must be 100 MB or smaller.");
      return false;
    }

    setFile(nextFile);
    setStats(null);
    setError("");
    setStatus("idle");
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl("");
    }
    return true;
  }, [resultUrl]);

  const reset = useCallback(() => {
    setFile(null);
    setStats(null);
    setError("");
    setStatus("idle");
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl("");
    }
  }, [resultUrl]);

  async function analyse() {
    if (!file || status === "loading") return;

    setStatus("loading");
    setStats(null);
    setError("");
    try {
      const payload = await predictVideo(file, confidence);
      const nextResultUrl = URL.createObjectURL(payload.blob);
      setResultUrl(nextResultUrl);
      setStats(payload.stats);
      setStatus("success");
    } catch (requestError) {
      setStatus("error");
      setError(requestError.message);
    }
  }

  return {
    analyse,
    confidence,
    error,
    file,
    isLoading: status === "loading",
    previewUrl,
    reset,
    resultUrl,
    selectFile,
    setConfidence,
    stats,
    status,
  };
}
