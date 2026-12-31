export function isLocalPreviewEnabled(nodeEnv, configuredValue) {
  return nodeEnv !== "production" && configuredValue?.trim().toLowerCase() === "true";
}
