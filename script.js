(() => {
  const HISTORY_STORAGE_KEY = "hitung_kelulusan_riwayat_v1";
  const PASSING_THRESHOLD = 70;

  const WEIGHTS = {
    task: 0.2,     // 20%
    uts: 0.3,      // 30%
    uas: 0.4,      // 40%
    practice: 0.1  // 10%
  };

  let historyList = [];

  // Elemen DOM
  const form = document.getElementById("graduation-form");
  const alertBox = document.getElementById("form-alert");
  const alertText = document.getElementById("form-alert-text");

  const nameInput = document.getElementById("student-name");
  const idInput = document.getElementById("student-id");
  const classInput = document.getElementById("student-class");
  const taskInput = document.getElementById("score-task");
  const utsInput = document.getElementById("score-uts");
  const uasInput = document.getElementById("score-uas");
  const practiceInput = document.getElementById("score-practice");

  const emptyResultBox = document.getElementById("empty-result");
  const resultContentBox = document.getElementById("result-content");
  const statusBanner = document.getElementById("status-banner");

  const historyTbody = document.getElementById("history-tbody");

  const escapeHTML = (str = "") =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const formatScore = (num) => Number(num).toFixed(2);

  const loadHistory = () => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      historyList = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(historyList)) historyList = [];
    } catch {
      historyList = [];
    }
  };

  const saveHistory = () => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyList));
    } catch {
      // Abaikan jika kuota penyimpanan penuh
    }
  };

  const setFieldError = (inputEl, errId, message) => {
    const errEl = document.getElementById(errId);
    if (inputEl) inputEl.classList.toggle("input-error", Boolean(message));
    if (errEl) errEl.textContent = message;
  };

  const clearAllErrors = () => {
    alertBox.classList.add("hidden");
    alertText.textContent = "";
    [
      [nameInput, "err-name"],
      [idInput, "err-id"],
      [classInput, "err-class"],
      [taskInput, "err-task"],
      [utsInput, "err-uts"],
      [uasInput, "err-uas"],
      [practiceInput, "err-practice"]
    ].forEach(([el, errId]) => setFieldError(el, errId, ""));
  };

  const validateScoreField = (inputEl, errId, label, isOptional = false) => {
    const rawVal = inputEl.value.trim();

    if (rawVal === "") {
      if (isOptional) {
        setFieldError(inputEl, errId, "");
        return { valid: true, value: 0, isDefaulted: true };
      }
      setFieldError(inputEl, errId, `${label} wajib diisi.`);
      return { valid: false, value: null, isDefaulted: false };
    }

    const numVal = Number(rawVal);
    if (Number.isNaN(numVal) || numVal < 0 || numVal > 100) {
      setFieldError(inputEl, errId, `${label} harus berupa angka antara 0 sampai 100.`);
      return { valid: false, value: null, isDefaulted: false };
    }

    setFieldError(inputEl, errId, "");
    return { valid: true, value: numVal, isDefaulted: false };
  };

  const validateForm = () => {
    clearAllErrors();
    let isAllValid = true;
    const missingMessages = [];

    const nameVal = nameInput.value.trim();
    const idVal = idInput.value.trim();
    const classVal = classInput.value.trim();

    if (!nameVal) {
      setFieldError(nameInput, "err-name", "Nama siswa atau mahasiswa wajib diisi.");
      missingMessages.push("Nama siswa/mahasiswa");
      isAllValid = false;
    }

    if (!idVal) {
      setFieldError(idInput, "err-id", "NIM atau NIS wajib diisi.");
      missingMessages.push("NIM/NIS");
      isAllValid = false;
    }

    if (!classVal) {
      setFieldError(classInput, "err-class", "Program studi atau kelas wajib diisi.");
      missingMessages.push("Program studi/kelas");
      isAllValid = false;
    }

    const taskCheck = validateScoreField(taskInput, "err-task", "Nilai tugas", false);
    if (!taskCheck.valid) {
      if (taskInput.value.trim() === "") missingMessages.push("Nilai tugas");
      isAllValid = false;
    }

    const utsCheck = validateScoreField(utsInput, "err-uts", "Nilai UTS", false);
    if (!utsCheck.valid) {
      if (utsInput.value.trim() === "") missingMessages.push("Nilai UTS");
      isAllValid = false;
    }

    const uasCheck = validateScoreField(uasInput, "err-uas", "Nilai UAS", false);
    if (!uasCheck.valid) {
      if (uasInput.value.trim() === "") missingMessages.push("Nilai UAS");
      isAllValid = false;
    }

    const practiceCheck = validateScoreField(practiceInput, "err-practice", "Nilai praktik", true);
    if (!practiceCheck.valid) {
      isAllValid = false;
    }

    if (!isAllValid) {
      alertBox.classList.remove("hidden");
      alertText.textContent = missingMessages.length
        ? `Data belum lengkap atau belum sesuai pada: ${missingMessages.join(", ")}. Periksa kolom yang ditandai.`
        : "Terdapat nilai di luar rentang 0 sampai 100. Perbaiki input terlebih dahulu.";
      return null;
    }

    return {
      studentName: nameVal,
      studentId: idVal,
      studentClass: classVal,
      task: taskCheck.value,
      uts: utsCheck.value,
      uas: uasCheck.value,
      practice: practiceCheck.value,
      practiceIsDefaulted: practiceCheck.isDefaulted
    };
  };

  const calculateGraduation = (data) => {
    const finalScore =
      data.task * WEIGHTS.task +
      data.uts * WEIGHTS.uts +
      data.uas * WEIGHTS.uas +
      data.practice * WEIGHTS.practice;

    const roundedScore = Number(finalScore.toFixed(2));
    const isPassed = roundedScore >= PASSING_THRESHOLD;

    return {
      ...data,
      finalScore: roundedScore,
      status: isPassed ? "LULUS" : "TIDAK LULUS",
      isPassed,
      timestamp: Date.now()
    };
  };

  const renderResult = (record) => {
    emptyResultBox.classList.add("hidden");
    resultContentBox.classList.remove("hidden");

    statusBanner.classList.remove("status-pass", "status-fail");
    statusBanner.classList.add(record.isPassed ? "status-pass" : "status-fail");

    const practiceDisplay = record.practiceIsDefaulted
      ? `${formatScore(record.practice)} (Opsional)`
      : formatScore(record.practice);

    document.getElementById("res-status").textContent = record.status;
    document.getElementById("res-final-score").textContent = formatScore(record.finalScore);

    document.getElementById("res-name").textContent = record.studentName;
    document.getElementById("res-id").textContent = record.studentId;
    document.getElementById("res-class").textContent = record.studentClass;
    document.getElementById("res-task").textContent = formatScore(record.task);
    document.getElementById("res-uts").textContent = formatScore(record.uts);
    document.getElementById("res-uas").textContent = formatScore(record.uas);
    document.getElementById("res-practice").textContent = practiceDisplay;
    document.getElementById("res-final-detail").textContent = formatScore(record.finalScore);

    const statusDetailEl = document.getElementById("res-status-detail");
    statusDetailEl.textContent = record.status;
    statusDetailEl.style.color = record.isPassed ? "#15803d" : "#b91c1c";
  };

  const renderHistory = () => {
    if (!historyList.length) {
      historyTbody.innerHTML = `
        <tr>
          <td colspan="11" class="empty-history-cell">Belum ada riwayat perhitungan tersimpan.</td>
        </tr>`;
      return;
    }

    historyTbody.innerHTML = historyList
      .map((item, idx) => {
        const badgeClass = item.isPassed ? "badge-pass" : "badge-fail";
        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHTML(item.studentName)}</strong></td>
            <td>${escapeHTML(item.studentId)}</td>
            <td>${escapeHTML(item.studentClass)}</td>
            <td>${formatScore(item.task)}</td>
            <td>${formatScore(item.uts)}</td>
            <td>${formatScore(item.uas)}</td>
            <td>${formatScore(item.practice)}</td>
            <td><strong>${formatScore(item.finalScore)}</strong></td>
            <td><span class="${badgeClass}">${escapeHTML(item.status)}</span></td>
            <td>
              <button type="button" class="btn btn-danger-soft btn-sm" data-delete-id="${escapeHTML(item.id)}" aria-label="Hapus riwayat ${escapeHTML(item.studentName)}">
                <i class="fa-solid fa-trash"></i> Hapus
              </button>
            </td>
          </tr>`;
      })
      .join("");
  };

  const resetFormAndResult = (focusName = false) => {
    form.reset();
    clearAllErrors();
    resultContentBox.classList.add("hidden");
    emptyResultBox.classList.remove("hidden");
    if (focusName) {
      nameInput.focus();
    }
  };

  // Event Listeners
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const validData = validateForm();
    if (!validData) return;

    const computed = calculateGraduation(validData);
    renderResult(computed);

    const entry = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...computed
    };
    historyList.unshift(entry);
    saveHistory();
    renderHistory();
  });

  document.getElementById("reset-form-btn").addEventListener("click", () => {
    resetFormAndResult(true);
  });

  document.getElementById("recalculate-btn").addEventListener("click", () => {
    clearAllErrors();
    taskInput.focus();
    taskInput.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  document.getElementById("print-result-btn").addEventListener("click", () => {
    if (resultContentBox.classList.contains("hidden")) return;
    window.print();
  });

  historyTbody.addEventListener("click", (e) => {
    const delBtn = e.target.closest("[data-delete-id]");
    if (!delBtn) return;
    const targetId = delBtn.getAttribute("data-delete-id");
    historyList = historyList.filter((item) => item.id !== targetId);
    saveHistory();
    renderHistory();
  });

  document.getElementById("clear-all-history-btn").addEventListener("click", () => {
    if (!historyList.length) return;
    historyList = [];
    saveHistory();
    renderHistory();
  });

  // Inisialisasi awal
  document.getElementById("year").textContent = String(new Date().getFullYear());
  loadHistory();
  renderHistory();
})();