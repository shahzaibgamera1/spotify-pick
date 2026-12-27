(function () {
  const HANDLE = "itsMocoAi";
  const STORAGE_KEY = "sofia-spotify-pick";
  const ALLOWED_HOSTS = new Set([
    "x.com",
    "www.x.com",
    "mobile.x.com",
    "twitter.com",
    "www.twitter.com",
    "mobile.twitter.com",
  ]);

  const $ = (id) => document.getElementById(id);

  const state = {
    step: 1,
    tweetId: "",
    postUrl: "",
    followed: false,
    engaged: false,
  };

  function saveState() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      /* ignore quota / private mode */
    }
  }

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return;
      if (typeof data.tweetId === "string" && /^\d+$/.test(data.tweetId)) {
        state.tweetId = data.tweetId;
      }
      if (typeof data.postUrl === "string") state.postUrl = data.postUrl;
      state.followed = !!data.followed;
      state.engaged = !!data.engaged;
      const step = Number(data.step);
      if (step >= 1 && step <= 4) state.step = step;
    } catch (_) {
      /* ignore bad saved state */
    }
  }

  function parsePostLink(raw) {
    const value = String(raw || "").trim();
    if (!value) return { ok: false, reason: "invalid" };

    let candidate = value;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      candidate = "https://" + candidate;
    }

    let url;
    try {
      url = new URL(candidate);
    } catch (_) {
      return { ok: false, reason: "invalid" };
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, reason: "invalid" };
    }

    const host = url.hostname.toLowerCase();
    if (!ALLOWED_HOSTS.has(host)) {
      return { ok: false, reason: "invalid" };
    }

    const parts = url.pathname.split("/").filter(Boolean);
    const looksLikeStatus =
      parts.length >= 3 &&
      parts[1].toLowerCase() === "status" &&
      /^\d+$/.test(parts[2]);

    if (!looksLikeStatus) {
      if (parts.length >= 1 && parts[0].toLowerCase() !== HANDLE.toLowerCase()) {
        return { ok: false, reason: "handle" };
      }
      return { ok: false, reason: "invalid" };
    }

    if (parts[0].toLowerCase() !== HANDLE.toLowerCase()) {
      return { ok: false, reason: "handle" };
    }

    return { ok: true, tweetId: parts[2] };
  }

  function setEngageLinks(tweetId) {
    const like = $("likeBtn");
    const repost = $("repostBtn");
    like.href = "https://x.com/intent/like?tweet_id=" + encodeURIComponent(tweetId);
    repost.href = "https://x.com/intent/retweet?tweet_id=" + encodeURIComponent(tweetId);
  }

  function showError(message) {
    const error = $("postError");
    error.hidden = false;
    error.textContent = message;
    $("postUrl").setAttribute("aria-invalid", "true");
    $("postUrl").focus();
  }

  function clearError() {
    const error = $("postError");
    error.hidden = true;
    error.textContent = "";
    $("postUrl").removeAttribute("aria-invalid");
  }

  function updateProgress(step) {
    document.querySelectorAll(".bar").forEach((bar) => {
      const n = Number(bar.getAttribute("data-bar"));
      bar.classList.toggle("on", n <= step);
    });
    $("progressText").textContent = "Step " + step + " of 4";
  }

  function showStep(step) {
    state.step = step;
    [1, 2, 3, 4].forEach((n) => {
      $("step" + n).classList.toggle("hidden", n !== step);
    });
    updateProgress(step);
    saveState();
    const heading = $("step" + step + "Title");
    if (heading) heading.focus({ preventScroll: true });
  }

  function enableContinue(button, hint, message) {
    button.disabled = false;
    if (hint && message) hint.textContent = message;
  }

  function applyRestoredUi() {
    if (state.postUrl) $("postUrl").value = state.postUrl;
    if (state.tweetId) setEngageLinks(state.tweetId);

    if (state.followed) {
      $("followBtn").classList.add("is-done");
      enableContinue(
        $("step2Continue"),
        $("followHint"),
        "Follow page opened. Continue when you are ready."
      );
    }

    if (state.engaged) {
      enableContinue(
        $("step3Continue"),
        $("engageHint"),
        "Like or Repost opened. Continue when you are ready."
      );
    }

    if (state.step >= 2 && !state.tweetId) state.step = 1;
    if (state.step >= 3 && !state.followed) state.step = 2;
    if (state.step >= 4 && !state.engaged) state.step = 3;

    [1, 2, 3, 4].forEach((n) => {
      const title = $("step" + n + "Title");
      if (title) title.setAttribute("tabindex", "-1");
    });

    showStep(state.step);
  }

  $("step1Continue").addEventListener("click", () => {
    const parsed = parsePostLink($("postUrl").value);
    if (!parsed.ok) {
      if (parsed.reason === "handle") {
        showError("That post isn't from @itsMocoAi — paste a link to one of her posts.");
      } else {
        showError("That doesn't look like an X post link. Paste a full link to one of @itsMocoAi's posts.");
      }
      return;
    }

    clearError();
    state.tweetId = parsed.tweetId;
    state.postUrl = $("postUrl").value.trim();
    setEngageLinks(parsed.tweetId);
    showStep(2);
  });

  $("postUrl").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      $("step1Continue").click();
    }
  });

  $("postUrl").addEventListener("input", () => {
    if (!$("postError").hidden) clearError();
  });

  $("followBtn").addEventListener("click", () => {
    state.followed = true;
    enableContinue(
      $("step2Continue"),
      $("followHint"),
      "Follow page opened. Continue when you are ready."
    );
    saveState();
  });

  $("step2Continue").addEventListener("click", () => {
    if (!state.followed || !state.tweetId) return;
    showStep(3);
  });

  function markEngaged() {
    if (!state.tweetId) return;
    state.engaged = true;
    enableContinue(
      $("step3Continue"),
      $("engageHint"),
      "Like or Repost opened. Continue when you are ready."
    );
    saveState();
  }

  $("likeBtn").addEventListener("click", markEngaged);
  $("repostBtn").addEventListener("click", markEngaged);

  $("step3Continue").addEventListener("click", () => {
    if (!state.engaged || !state.tweetId) return;
    showStep(4);
  });

  loadState();
  applyRestoredUi();
})();
