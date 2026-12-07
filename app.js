// ==========================================
// CẤU HÌNH KẾT NỐI GOOGLE SHEETS (TÙY CHỌN)
// Dán URL Web App của Google Apps Script vào đây khi muốn lưu tập trung
// ==========================================
const GOOGLE_APPS_SCRIPT_URL = "";

const STORAGE_KEY = "lms_tracker_data_v1";

const STUDENTS = [
  "HS01 - Nguyễn Minh Anh",
  "HS02 - Trần Gia Huy",
  "HS03 - Lê Bảo Ngọc"
];

const COURSES = [
  {
    id: "bai-1",
    title: "Bài 1: Mạng LAN cơ bản",
    description: "Làm quen thiết bị Switch, cáp xoắn đôi, mô hình kết nối nội bộ và ôn tập tài liệu.",
    notebookUrl: "https://notebooklm.google.com/", // Thay bằng link NotebookLM riêng của Bài 1
    durationSec: 180,
    steps: [
      { id: "s1", label: "Đọc tài liệu & xem sơ đồ kết nối LAN" },
      { id: "s2", label: "Tra cứu & hỏi đáp khái niệm trên NotebookLM" },
      { id: "s3", label: "Hoàn thành phiếu tự đánh giá kiến thức LAN" }
    ],
    quiz: [
      {
        q: "Thiết bị nào dùng để kết nối nhiều máy tính trong cùng một mạng LAN?",
        options: ["Switch", "Modem quang", "Webcam", "UPS"],
        answer: 0
      },
      {
        q: "Chuẩn bấm cáp mạng phổ biến nhất cho mạng LAN Ethernet là gì?",
        options: ["HDMI", "RJ45 (cáp xoắn đôi)", "VGA", "USB-C"],
        answer: 1
      },
      {
        q: "Ưu điểm chính của NotebookLM khi tự học bài này là gì?",
        options: [
          "Tự động cấp phát địa chỉ IP cho máy tính",
          "Hỏi đáp bám sát nguồn tài liệu bài học được nạp vào",
          "Thay thế hoàn toàn bảng điểm của lớp"
        ],
        answer: 1
      }
    ]
  },
  {
    id: "bai-2",
    title: "Bài 2: Chia mạng con IPv4",
    description: "Nắm cấu trúc địa chỉ IPv4, Subnet Mask, tính số host khả dụng và luyện tập chia subnet.",
    notebookUrl: "https://notebooklm.google.com/", // Thay bằng link NotebookLM riêng của Bài 2
    durationSec: 240,
    steps: [
      { id: "s1", label: "Học cấu trúc địa chỉ IPv4 và Subnet Mask" },
      { id: "s2", label: "Luyện ví dụ chia subnet cùng NotebookLM" },
      { id: "s3", label: "Tự kiểm tra cách xác định Network ID & Broadcast" }
    ],
    quiz: [
      {
        q: "Địa chỉ IPv4 phiên bản chuẩn gồm bao nhiêu bit?",
        options: ["16 bit", "32 bit", "64 bit", "128 bit"],
        answer: 1
      },
      {
        q: "Subnet Mask 255.255.255.0 tương ứng với tiền tố CIDR nào?",
        options: ["/8", "/16", "/24", "/30"],
        answer: 2
      },
      {
        q: "Mạng con /30 có tối đa bao nhiêu địa chỉ IP khả dụng cho thiết bị (host)?",
        options: ["2 host", "4 host", "6 host", "8 host"],
        answer: 0
      }
    ]
  }
];

function createDefaultState() {
  const records = {};
  STUDENTS.forEach((student, sIdx) => {
    records[student] = {};
    COURSES.forEach((course, cIdx) => {
      const completedSteps = [];
      // Tạo dữ liệu mẫu ban đầu để xem biểu đồ & bảng báo cáo ngay
      if (sIdx === 0 && cIdx === 0) {
        completedSteps.push("s1", "s2", "s3");
      } else if (sIdx === 0 && cIdx === 1) {
        completedSteps.push("s1", "s2");
      } else if (sIdx === 1 && cIdx === 0) {
        completedSteps.push("s1", "s2", "s3");
      }

      const isComplete = completedSteps.length === course.steps.length;
      const hasInitialScore = isComplete && sIdx === 0 && cIdx === 0;

      records[student][course.id] = {
        completedSteps,
        lastScore: hasInitialScore ? 8.5 : null,
        bestScore: hasInitialScore ? 8.5 : null,
        attempts: hasInitialScore ? 1 : 0,
        updatedAt: new Date().toISOString()
      };
    });
  });

  return {
    currentStudent: STUDENTS[0],
    records
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return JSON.parse(raw);
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
let activeQuizCourse = null;
let timerInterval = null;
let remainingSeconds = 0;
let scoreChartInstance = null;

// Gửi dữ liệu tới Google Apps Script nếu đã cấu hình URL
async function syncToGoogleSheets(payload) {
  if (!GOOGLE_APPS_SCRIPT_URL) {
    return { ok: false, reason: "Chưa cấu hình GOOGLE_APPS_SCRIPT_URL trong app.js" };
  }
  try {
    await fetch(GOOGLE_APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

function getLessonProgress(student, course) {
  const rec = state.records[student]?.[course.id] || { completedSteps: [] };
  const total = course.steps.length;
  const done = rec.completedSteps.filter((id) => course.steps.some((s) => s.id === id)).length;
  const percent = total === 0 ? 100 : Math.round((done / total) * 100);
  return { done, total, percent, isComplete: percent === 100, rec };
}

function getOverallProgress(student) {
  if (!COURSES.length) return 0;
  const sum = COURSES.reduce((acc, c) => acc + getLessonProgress(student, c).percent, 0);
  return Math.round(sum / COURSES.length);
}

function renderStudentSelector() {
  const select = document.getElementById("studentSelect");
  select.innerHTML = STUDENTS.map(
    (s) => `<option value="${s}" ${s === state.currentStudent ? "selected" : ""}>${s}</option>`
  ).join("");
}

function renderOverallProgress() {
  const overall = getOverallProgress(state.currentStudent);
  document.getElementById("overallPercentText").textContent = `${overall}%`;
  document.getElementById("overallProgressBar").style.width = `${overall}%`;
}

function renderLessons() {
  const container = document.getElementById("lessonList");
  const student = state.currentStudent;

  container.innerHTML = COURSES.map((course) => {
    const { percent, isComplete, rec } = getLessonProgress(student, course);
    const statusBadge = isComplete
      ? `<span class="status-pill status-unlocked">Đã mở khóa kiểm tra</span>`
      : `<span class="status-pill status-locked">Chưa đạt 100%</span>`;

    const stepsHtml = course.steps
      .map((step) => {
        const checked = rec.completedSteps.includes(step.id) ? "checked" : "";
        return `
          <li class="step-item">
            <input
              type="checkbox"
              data-course-id="${course.id}"
              data-step-id="${step.id}"
              ${checked}
            />
            <span>${step.label}</span>
          </li>
        `;
      })
      .join("");

    const scoreNote =
      rec.bestScore !== null && rec.bestScore !== undefined
        ? `<p class="muted">Điểm cao nhất: <strong>${rec.bestScore}/10</strong> (${rec.attempts} lần làm)</p>`
        : `<p class="muted">Chưa có điểm kiểm tra</p>`;

    return `
      <article class="lesson-card">
        <div>
          <div class="lesson-top">
            <div>
              <h2>${course.title}</h2>
              <p class="muted">${course.description}</p>
            </div>
            ${statusBadge}
          </div>

          <div style="margin-top: 12px;">
            <div style="display:flex; justify-content:space-between; font-size:0.88rem; margin-bottom:4px;">
              <span>Tiến độ bài học</span>
              <strong>${percent}%</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${percent}%;"></div>
            </div>
          </div>

          <ul class="step-list">${stepsHtml}</ul>
          ${scoreNote}
        </div>

        <div class="card-actions">
          <a
            class="btn btn-outline"
            href="${course.notebookUrl}"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ôn tập với NotebookLM
          </a>
          <button
            class="btn btn-primary start-quiz-btn"
            type="button"
            data-course-id="${course.id}"
            ${isComplete ? "" : "disabled"}
          >
            ${isComplete ? "Làm bài kiểm tra" : "Cần đạt 100% để mở khóa"}
          </button>
        </div>
      </article>
    `;
  }).join("");
}

function renderReport() {
  const rows = [];
  let totalPairs = 0;
  let completed100Count = 0;
  const scores = [];

  STUDENTS.forEach((student) => {
    COURSES.forEach((course) => {
      totalPairs++;
      const { percent, isComplete, rec } = getLessonProgress(student, course);
      if (isComplete) completed100Count++;
      if (rec.lastScore !== null && rec.lastScore !== undefined) {
        scores.push(Number(rec.lastScore));
      }

      rows.push(`
        <tr>
          <td>${student}</td>
          <td>${course.title}</td>
          <td><strong>${percent}%</strong></td>
          <td>
            <span class="status-pill ${isComplete ? "status-unlocked" : "status-locked"}">
              ${isComplete ? "Đã mở khóa" : "Đang khóa"}
            </span>
          </td>
          <td>${rec.lastScore !== null && rec.lastScore !== undefined ? `${rec.lastScore}/10` : "-"}</td>
          <td>${rec.bestScore !== null && rec.bestScore !== undefined ? `${rec.bestScore}/10` : "-"}</td>
          <td>${rec.attempts || 0}</td>
        </tr>
      `);
    });
  });

  document.getElementById("reportTableBody").innerHTML = rows.join("");

  const avgScore = scores.length
    ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)
    : "0.00";
  const rate100 = totalPairs ? Math.round((completed100Count / totalPairs) * 100) : 0;

  document.getElementById("statsSummary").innerHTML = `
    <div class="stat-box">
      <div class="label">Tỷ lệ hoàn thành 100% bài</div>
      <div class="value">${rate100}% (${completed100Count}/${totalPairs})</div>
    </div>
    <div class="stat-box">
      <div class="label">Số lượt đã có điểm</div>
      <div class="value">${scores.length}</div>
    </div>
    <div class="stat-box">
      <div class="label">Điểm trung bình gần nhất</div>
      <div class="value">${avgScore} / 10</div>
    </div>
  `;

  renderScoreChart(scores);
}

function renderScoreChart(scores) {
  const buckets = [0, 0, 0, 0]; // <5, 5-6.9, 7-8.4, >=8.5
  scores.forEach((s) => {
    if (s < 5) buckets[0]++;
    else if (s < 7) buckets[1]++;
    else if (s < 8.5) buckets[2]++;
    else buckets[3]++;
  });

  const ctx = document.getElementById("scoreChart").getContext("2d");
  if (scoreChartInstance) {
    scoreChartInstance.destroy();
  }

  scoreChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Dưới 5.0", "5.0 - 6.9", "7.0 - 8.4", "8.5 - 10"],
      datasets: [
        {
          label: "Số bài kiểm tra",
          data: buckets,
          backgroundColor: ["#ef4444", "#f59e0b", "#3b82f6", "#16a34a"],
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } }
      }
    }
  });
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function openQuiz(courseId) {
  const course = COURSES.find((c) => c.id === courseId);
  if (!course) return;
  const { isComplete } = getLessonProgress(state.currentStudent, course);
  if (!isComplete) return;

  activeQuizCourse = course;
  remainingSeconds = course.durationSec || 180;

  document.getElementById("quizTitle").textContent = `Kiểm tra: ${course.title}`;
  document.getElementById("quizMeta").textContent =
    `Học sinh: ${state.currentStudent} • ${course.quiz.length} câu hỏi`;
  document.getElementById("quizTimer").textContent = formatTime(remainingSeconds);

  document.getElementById("quizForm").innerHTML = course.quiz
    .map((item, idx) => {
      const opts = item.options
        .map(
          (opt, oIdx) => `
            <label>
              <input type="radio" name="q_${idx}" value="${oIdx}" />
              ${opt}
            </label>
          `
        )
        .join("");
      return `
        <div class="question-box">
          <p>Câu ${idx + 1}: ${item.q}</p>
          ${opts}
        </div>
      `;
    })
    .join("");

  document.getElementById("quizModal").classList.remove("hidden");

  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    remainingSeconds--;
    document.getElementById("quizTimer").textContent = formatTime(Math.max(0, remainingSeconds));
    if (remainingSeconds <= 0) {
      submitQuiz();
    }
  }, 1000);
}

function closeQuiz() {
  clearInterval(timerInterval);
  activeQuizCourse = null;
  document.getElementById("quizModal").classList.add("hidden");
}

async function submitQuiz() {
  if (!activeQuizCourse) return;
  const course = activeQuizCourse;
  const totalQ = course.quiz.length;
  let correctCount = 0;

  course.quiz.forEach((item, idx) => {
    const selected = document.querySelector(`input[name="q_${idx}"]:checked`);
    if (selected && Number(selected.value) === item.answer) {
      correctCount++;
    }
  });

  const score = Number(((correctCount / totalQ) * 10).toFixed(1));
  const student = state.currentStudent;
  const rec = state.records[student][course.id];

  rec.lastScore = score;
  rec.bestScore = rec.bestScore === null || rec.bestScore === undefined
    ? score
    : Math.max(Number(rec.bestScore), score);
  rec.attempts = (rec.attempts || 0) + 1;
  rec.updatedAt = new Date().toISOString();

  saveState();
  closeQuiz();
  renderAll();

  alert(`Bạn đạt ${score}/10 điểm (${correctCount}/${totalQ} câu đúng).`);

  await syncToGoogleSheets({
    student,
    courseId: course.id,
    courseTitle: course.title,
    progressPercent: 100,
    score,
    bestScore: rec.bestScore,
    attempts: rec.attempts,
    updatedAt: rec.updatedAt
  });
}

function exportCsv() {
  const headers = [
    "Hoc sinh",
    "Bai hoc",
    "Tien do (%)",
    "Trang thai kiem tra",
    "Diem gan nhat",
    "Diem cao nhat",
    "So lan lam"
  ];
  const lines = [headers.join(",")];

  STUDENTS.forEach((student) => {
    COURSES.forEach((course) => {
      const { percent, isComplete, rec } = getLessonProgress(student, course);
      const row = [
        student,
        course.title,
        percent,
        isComplete ? "Da mo khoa" : "Chua mo khoa",
        rec.lastScore ?? "",
        rec.bestScore ?? "",
        rec.attempts || 0
      ].map((val) => `"${String(val).replaceAll('"', '""')}"`);
      lines.push(row.join(","));
    });
  });

  // Thêm BOM để Excel mở tiếng Việt không lỗi font
  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bao-cao-tien-do-hoc-tap.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function renderAll() {
  renderStudentSelector();
  renderOverallProgress();
  renderLessons();
  renderReport();
}

// Sự kiện giao diện
document.getElementById("studentSelect").addEventListener("change", (e) => {
  state.currentStudent = e.target.value;
  saveState();
  renderAll();
});

document.getElementById("resetDemoBtn").addEventListener("click", () => {
  state = createDefaultState();
  saveState();
  renderAll();
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
    if (btn.dataset.tab === "reportTab") renderReport();
  });
});

document.getElementById("lessonList").addEventListener("change", (e) => {
  if (!e.target.matches('input[type="checkbox"]')) return;
  const courseId = e.target.dataset.courseId;
  const stepId = e.target.dataset.stepId;
  const rec = state.records[state.currentStudent][courseId];

  if (e.target.checked) {
    if (!rec.completedSteps.includes(stepId)) rec.completedSteps.push(stepId);
  } else {
    rec.completedSteps = rec.completedSteps.filter((id) => id !== stepId);
  }
  rec.updatedAt = new Date().toISOString();

  saveState();
  renderOverallProgress();
  renderLessons();
  renderReport();
});

document.getElementById("lessonList").addEventListener("click", (e) => {
  const btn = e.target.closest(".start-quiz-btn");
  if (!btn || btn.disabled) return;
  openQuiz(btn.dataset.courseId);
});

document.getElementById("closeQuizBtn").addEventListener("click", closeQuiz);
document.getElementById("submitQuizBtn").addEventListener("click", submitQuiz);
document.getElementById("exportCsvBtn").addEventListener("click", exportCsv);
document.getElementById("syncCloudBtn").addEventListener("click", () => {
  if (!GOOGLE_APPS_SCRIPT_URL) {
    alert("Hiện đang lưu cục bộ bằng localStorage. Để lưu tập trung lên Google Sheets, hãy gắn URL Google Apps Script vào biến GOOGLE_APPS_SCRIPT_URL ở đầu file app.js.");
  } else {
    alert(`Đã cấu hình endpoint: ${GOOGLE_APPS_SCRIPT_URL}`);
  }
});

renderAll();