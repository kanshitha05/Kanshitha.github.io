(function () {
  const TRACK_SKILLS = {
    "data-analytics-ai": "Excel, SQL, Power BI, Python (Pandas/NumPy), Gemini API, Prompt Engineering, Git/GitHub",
    "fde-intern": "Python, FastAPI/REST APIs, SQL & Data Pipelines, Gemini/LLM APIs, Automation, Cloud Deployment",
    "custom": "Uses your own role title and job description (works for any stream)"
  };

  const $ = (id) => document.getElementById(id);
  const form = $("analyzeForm");
  const trackInput = $("trackInput");
  const customRoleBox = $("customRoleBox");
  const customRoleInput = $("customRoleInput");
  const customJdInput = $("customJdInput");
  const fileInput = $("resumeInput");
  const dropzone = $("dropzone");
  const fileTitle = $("fileTitle");
  const fileSub = $("fileSub");
  const submitBtn = $("submitBtn");
  const statusMsg = $("statusMsg");
  const resultsSection = $("resultsSection");

  function setStatus(el, msg, isError = false) {
    el.textContent = msg;
    el.classList.toggle("error", isError);
  }

  trackInput.addEventListener("change", () => {
    $("trackSkills").textContent = TRACK_SKILLS[trackInput.value] || "";
    const isCustom = trackInput.value === "custom";
    if (customRoleBox) customRoleBox.hidden = !isCustom;
    if (customRoleInput) customRoleInput.required = isCustom;
    if (customJdInput) customJdInput.required = isCustom;
  });

  function updateFile(file) {
    if (file) {
      const mb = (file.size / (1024 * 1024)).toFixed(2);
      fileTitle.textContent = `Selected: ${file.name}`;
      fileSub.textContent = `PDF ready (${mb} MB). Click Summarize & Analyze Resume below.`;
      dropzone.classList.add("has-file");
    } else {
      fileTitle.textContent = "Tap or click to upload your PDF resume";
      fileSub.textContent = "Drag and drop supported on desktop. Avoid scanned or image-only PDFs.";
      dropzone.classList.remove("has-file");
    }
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus(statusMsg, "Please upload a PDF file only.", true);
      fileInput.value = "";
      updateFile(null);
      return;
    }
    if (file && file.size > 4 * 1024 * 1024) {
      setStatus(statusMsg, "PDF must be 4 MB or smaller.", true);
      fileInput.value = "";
      updateFile(null);
      return;
    }
    setStatus(statusMsg, "");
    updateFile(file);
  });

  ["dragenter", "dragover"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  });
  ["dragleave", "drop"].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove("dragover"); });
  });
  dropzone.addEventListener("drop", (e) => {
    if (e.dataTransfer?.files?.length) {
      fileInput.files = e.dataTransfer.files;
      fileInput.dispatchEvent(new Event("change"));
    }
  });

  function fillChips(container, items, cls, fallback) {
    container.textContent = "";
    if (!items || !items.length) {
      const span = document.createElement("span");
      span.style.color = "#5b6778";
      span.style.fontSize = "13px";
      span.textContent = fallback;
      container.appendChild(span);
      return;
    }
    items.forEach((item) => {
      const span = document.createElement("span");
      span.className = `chip ${cls}`;
      span.textContent = item;
      container.appendChild(span);
    });
  }

  function fillList(container, items) {
    container.textContent = "";
    (items || []).forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      container.appendChild(li);
    });
  }

  function renderResult(payload) {
    const r = payload.result;
    const score = Number(r.match_score) || 0;
    const matched = r.matched_skills || [];
    const missing = r.missing_skills || [];

    $("resCandidate").textContent = payload.candidate;
    $("resTrack").textContent = payload.track_label;
    $("resSummary").textContent = r.summary;
    $("scoreVal").textContent = score;
    $("fitPctText").textContent = `${score}%`;
    $("kpiMatched").textContent = matched.length;
    $("kpiMissing").textContent = missing.length;

    const ring = $("scoreRing");
    ring.style.setProperty("--pct", score);
    const fill = $("fitFill");
    const badge = $("verdictBadge");
    badge.textContent = r.verdict;
    badge.className = "verdict";

    if (score >= 75) {
      ring.style.setProperty("--ring-color", "#2dd4bf");
      fill.style.background = "#2dd4bf";
      $("kpiTier").textContent = "Strong";
    } else if (score >= 45) {
      ring.style.setProperty("--ring-color", "#fbbf24");
      fill.style.background = "#fbbf24";
      badge.classList.add("amber");
      $("kpiTier").textContent = "Partial";
    } else {
      ring.style.setProperty("--ring-color", "#f87171");
      fill.style.background = "#f87171";
      badge.classList.add("red");
      $("kpiTier").textContent = "Early";
    }

    requestAnimationFrame(() => {
      fill.style.width = `${score}%`;
    });

    fillChips($("matchedChips"), matched, "match", "No required skills detected yet.");
    fillChips($("missingChips"), missing, "miss", "No major gaps detected!");
    fillList($("strengthsList"), r.strengths);
    fillList($("tipsList"), r.improvement_suggestions);

    const statusBits = [];
    if (payload.is_sample) {
      statusBits.push("Sample preview report (not saved)");
    } else {
      statusBits.push(payload.email_sent === "Yes" ? "Email report sent" : "Email not sent (check SMTP setup)");
      statusBits.push(payload.sheet_saved ? "Saved to Google Sheet" : "Sheet save skipped (configure webhook)");
    }
    $("metaStatus").textContent = `${statusBits.join(" · ")} · ${payload.timestamp} IST`;

    lastCopyText = [
      `Resume Summary — ${payload.candidate}`,
      `Track: ${payload.track_label}`,
      `Match Score: ${score}/100 (${r.verdict})`,
      "",
      "Executive Summary:",
      r.summary,
      "",
      `Matched Skills: ${matched.join(", ") || "None"}`,
      `Skills to Add: ${missing.join(", ") || "None"}`,
      "",
      "Key Strengths:",
      ...(r.strengths || []).map((s) => `- ${s}`),
      "",
      "Actionable Next Steps:",
      ...(r.improvement_suggestions || []).map((t) => `- ${t}`)
    ].join("\n");

    resultsSection.hidden = false;
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  let lastCopyText = "";

  $("sampleBtn").addEventListener("click", () => {
    renderResult({
      is_sample: true,
      candidate: "Ananya Reddy (Sample)",
      track_label: "Data Analytics with AI Full Stack Intern",
      timestamp: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      result: {
        match_score: 86,
        verdict: "Strong Match",
        matched_skills: ["Excel", "SQL", "Power BI", "Python (Pandas/NumPy)", "Gemini API", "Prompt Engineering", "Git/GitHub"],
        missing_skills: ["FastAPI/Flask"],
        strengths: [
          "Strong end-to-end analytics stack across Excel, SQL, Power BI, and Python.",
          "Hands-on Gemini API prompting paired with a clean GitHub portfolio."
        ],
        improvement_suggestions: [
          "Build one small FastAPI endpoint to turn a notebook model into a live web app.",
          "Add quantified outcomes (e.g. % time saved or records cleaned) to top project bullets.",
          "Include a live deployed link next to each GitHub project on your resume."
        ],
        summary: "Ananya shows strong readiness for the Data Analytics with AI Full Stack Intern track, covering nearly every core tool including SQL, Power BI, Python data libraries, and Gemini API prompting. Adding a lightweight FastAPI deployment will make this profile stand out even further."
      }
    });
    setStatus(statusMsg, "Showing a sample Resume Summary Dashboard.");
  });

  $("copyBtn").addEventListener("click", async () => {
    if (!lastCopyText) return;
    const btn = $("copyBtn");
    try {
      await navigator.clipboard.writeText(lastCopyText);
      const old = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => { btn.textContent = old; }, 1600);
    } catch {
      setStatus(statusMsg, "Could not copy automatically — please select and copy the summary text.", true);
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;

    submitBtn.disabled = true;
    setStatus(statusMsg, "Reading your PDF and building your summary dashboard...");

    try {
      const response = await fetch("/analyze", {
        method: "POST",
        body: new FormData(form)
      });
      const rawText = await response.text();
      let data = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }
      if (!response.ok) {
        const fallback = rawText
          ? `Server error (HTTP ${response.status}): ${rawText.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180)}`
          : `Analysis failed (HTTP ${response.status}). Please check your inputs and try again.`;
        throw new Error(data.detail || fallback);
      }
      renderResult(data);
      setStatus(statusMsg, "Done! Scroll down to view your Resume Summary Dashboard.");
    } catch (err) {
      setStatus(statusMsg, err.message || "Something went wrong. Please try again.", true);
    } finally {
      submitBtn.disabled = false;
    }
  });

  $("printBtn").addEventListener("click", () => window.print());
  $("resetBtn").addEventListener("click", () => {
    form.reset();
    updateFile(null);
    trackInput.dispatchEvent(new Event("change"));
    setStatus(statusMsg, "");
    $("fitFill").style.width = "0%";
    resultsSection.hidden = true;
    $("formCard").scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
