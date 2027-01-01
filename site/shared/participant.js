const DAILY_PARTICIPANT_STORAGE_KEY = "ashes-daily-participant-id";

export function loadOrCreateDailyParticipantId() {
  try {
    const existing = window.localStorage.getItem(DAILY_PARTICIPANT_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{12,80}$/u.test(existing)) {
      return existing;
    }
  } catch {}

  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const participantId = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_");
  try {
    window.localStorage.setItem(DAILY_PARTICIPANT_STORAGE_KEY, participantId);
  } catch {}
  return participantId;
}
