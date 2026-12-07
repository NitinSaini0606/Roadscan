import { useCallback, useEffect, useState } from "react";

import { predictImage } from "../utils/api";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function isAllowedImage(file) {
  return ALLOWED_TYPES.includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
}

export function usePrediction() {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [confidence, setConfidence] = useState(0.15);
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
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

  const selectFile = useCallback((nextFile) => {
    if (!nextFile) return false;
    if (!isAllowedImage(nextFile)) {
      setError("Use a JPG, JPEG, PNG, or WEBP image.");
      return false;
    }
    if (nextFile.size > MAX_FILE_SIZE) {
      setError("Images must be 10 MB or smaller.");
      return false;
    }

    setFile(nextFile);
    setResult(null);
    setError("");
    setStatus("idle");
    return true;
  }, []);

  async function analyse() {
    if (!file || status === "loading") return;

    setStatus("loading");
    setResult(null);
    setError("");
    try {
      const payload = await predictImage(file, confidence);
      setResult(payload);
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
    result,
    selectFile,
    setConfidence,
    status,
  };
}
