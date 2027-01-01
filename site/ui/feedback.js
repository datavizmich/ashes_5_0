export function initFeedback(getContext) {
  const selectors = {
    feedbackToggle: "[data-feedback-toggle]",
    feedbackPanel: "[data-feedback-panel]",
    feedbackForm: "[data-feedback-form]",
    feedbackMessage: "[data-feedback-message]",
    feedbackHoneypot: "[data-feedback-honeypot]",
    feedbackStatus: "[data-feedback-status]",
    feedbackSubmit: "[data-feedback-submit]",
  };
  const els = Object.fromEntries(Object.entries(selectors).map(([key, selector]) => [key, document.querySelector(selector)]));
  if (!els.feedbackToggle || !els.feedbackForm) return;

  function setFeedbackStatus(message, kind = "idle") {
    if (!els.feedbackStatus) return;
    els.feedbackStatus.textContent = message;
    els.feedbackStatus.dataset.kind = kind;
  }

  function toggleFeedbackPanel(forceOpen) {
    if (!els.feedbackPanel || !els.feedbackToggle) return;
    const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : els.feedbackPanel.hidden;
    els.feedbackPanel.hidden = !shouldOpen;
    els.feedbackToggle.setAttribute("aria-expanded", String(shouldOpen));
    els.feedbackToggle.textContent = shouldOpen ? "Hide feedback" : "Feedback";
    if (shouldOpen) {
      els.feedbackMessage?.focus();
    } else {
      setFeedbackStatus("");
    }
  }

  function closeFeedbackPanel() {
    toggleFeedbackPanel(false);
  }

  els.feedbackToggle.addEventListener("click", () => {
    toggleFeedbackPanel();
  });

  els.feedbackForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const message = els.feedbackMessage.value.trim();
    const trap = els.feedbackHoneypot.value.trim();

    if (trap) {
      setFeedbackStatus("Thanks for the feedback.", "success");
      els.feedbackForm.reset();
      toggleFeedbackPanel(false);
      return;
    }

    if (message.length < 5) {
      setFeedbackStatus("Please enter a longer message.", "error");
      return;
    }

    els.feedbackSubmit.disabled = true;
    setFeedbackStatus("Sending...", "pending");

    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message, ...getContext() }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Could not send feedback.");
      }

      setFeedbackStatus("Thanks. Your message has been sent.", "success");
      els.feedbackForm.reset();
      els.feedbackHoneypot.value = "";
      window.setTimeout(() => {
        if (els.feedbackStatus?.dataset.kind === "success") {
          closeFeedbackPanel();
        }
      }, 1400);
    } catch (error) {
      console.error("Feedback submission failed:", error);
      setFeedbackStatus(
        error instanceof Error ? error.message : "Could not send feedback.",
        "error",
      );
    } finally {
      els.feedbackSubmit.disabled = false;
    }
  });
}
