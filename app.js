const STORAGE_KEY = "lms_student_flow_v2";

const SUBJECT_INFO = {
  code: "TIN-NET",
  name: "Mạng máy tính & Tin học ứng dụng"
};

const COURSES = [
  {
    id: "bai-1",
    title: "Bài 1: Mạng LAN cơ bản",
    description: "Làm quen thiết bị Switch, cáp xoắn đôi RJ45, kết nối nội bộ và ôn tập tài liệu.",
    notebookUrl: "https://notebooklm.google.com/",
    durationSec: 180,
    steps: [
      { id: "s1", label: "Đọc tài liệu & xem sơ đồ kết nối LAN" },
      { id: "s2", label: "Hỏi đáp khái niệm cùng NotebookLM" },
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
        q: "Khi nào bài kiểm tra của bài học này xuất hiện?",
        options: [
          "Ngay khi vừa mở trang web",
          "Khi tiến độ bài học đạt 100%",
          "Sau khi xuất file báo cáo"
        ],
        answer: 1
      }
    ]
  },
  {
    id: "bai-2",
    title: "Bài 2: Chia mạng con IPv4",
    description: "Nắm cấu trúc địa chỉ IPv4, Subnet Mask, tính số host khả dụng và luyện chia subnet.",
    notebookUrl: "https://notebooklm.google.com/",
    durationSec: 240,
    steps: [
      { id: "s1", label: "Học cấu trúc địa chỉ IPv4 và Subnet Mask" },
      { id: "s2", label: "Luyện bài tập chia subnet trên NotebookLM" },
      { id: "s3", label: "Kiểm tra lại cách xác định Network ID & Broadcast" }
    ],
    quiz: [
      {
        q: "Địa chỉ IPv4 chuẩn gồm bao nhiêu bit?",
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

function makeStudentKey(name, className) {
  return `${name.trim().toLowerCase()}__${className.trim().toLowerCase()}`;
}

function createEmptyStudentRecord(name, className) {
  const lessons = {};
  COURSES.forEach((course) => {
    lessons[course.id] = {
      joined: false,
      completedSteps: [],
      lastScore: null,
      bestScore: null,
      attempts: 0,
      updatedAt: null
    };
  });

  return {
    key: makeStudentKey(name, className),
    name: name.trim(),
    className: className.trim(),
    joinedAt: new Date().toISOString(),
    lessons
  };
}

function createDefaultState() {
  const s1 = createEmptyStudentRecord("Nguyễn Minh Anh", "THU1K18");
  s1.lessons["bai-1"].joined = true;
  s1.lessons["bai-1"].completedSteps = ["s1", "s2", "s3"];
  s1.lessons["bai-1"].lastScore = 9.0;
  s1.lessons["bai-1"].bestScore = 9.0;
  s1.lessons["bai-1"].attempts = 1;
  s1.lessons["bai-1"].updatedAt = new Date().toISOString();

  s1.lessons["bai-2"].joined = true;
  s1.lessons["bai-2"].completedSteps = ["s1", "s2"];
  s1.lessons["bai-2"].updatedAt = new Date().toISOString();

  const s2 = createEmptyStudentRecord("Trần Gia Huy", "THU1K18");
  s2.lessons["bai-1"].joined = true;
  s2.lessons["bai-1"].completedSteps = ["s1"];
  s2.lessons["bai-1"].updatedAt = new Date().toISOString();

  return {
    activeStudentKey: null,
    selectedReportStudentKey: s1.key,
    students: {
      [s1.key]: s1,
      [s2.key]: s2
    }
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

function getActiveStudent() {
  if (!state.activeStudentKey) return null;
  return state.students[state.activeStudentKey] || null;
}

function getAllStudentsList() {
  return Object.values(state.students);
}

function getLessonProgress(studentRecord, course) {
  const rec = studentRecord?.lessons?.[course.id] || {
    joined: false,
    completedSteps: [],
    lastScore: null,
    bestScore: null,
    attempts: 0
  };
  const total = course.steps.length;
  const done = rec.completedSteps.filter((id) => course.steps.some((s) => s.id === id)).length;
  const percent = total === 0 ? 100 : Math.round((done / total) * 100);
  const isComplete = percent === 100;
  return { done, total, percent, isComplete, rec };
}

function getOverallProgress(studentRecord) {
  if (!studentRecord || !COURSES.length) return 0;
  const sum = COURSES.reduce((acc, c) => acc + getLessonProgress(studentRecord, c).percent, 0);
  return Math.round(sum / COURSES.length);
}

function getSubjectParticipationStats() {
  const allStudents = getAllStudentsList();
  const totalStudents = allStudents.length;

  const participatedStudents = allStudents.filter((st) =>
    COURSES.some((c) => {
      const rec = st.lessons?.[c.id];
      return Boolean(rec && (rec.joined || (rec.completedSteps && rec.completedSteps.length > 0)));
    })
  ).length;

  const completedAllStudents = allStudents.filter((st) =>
    COURSES.every((c) => getLessonProgress(st, c).isComplete)
  ).length;

  const participationRate = totalStudents
    ? Math.round((participatedStudents / totalStudents) * 100)
    : 0;

  return {
    totalStudents,
    participatedStudents,
    participationRate,
    completedAllStudents
  };
}

function getLessonParticipationStats(course) {
  const allStudents = getAllStudentsList();
  const totalStudents = allStudents.length;
  const joinedCount = allStudents.filter((st) => {
    const rec = st.lessons?.[course.id];
    return Boolean(rec && (rec.joined || (rec.completedSteps && rec.completedSteps.length > 0)));
  }).length;
  const completedCount = allStudents.filter(
    (st) => getLessonProgress(st, course).isComplete
  ).length;
  const rate = totalStudents ? Math.round((joinedCount / totalStudents) * 100) : 0;
  return { totalStudents, joinedCount, completedCount, rate };
}

function renderHeaderAndGate() {
  const student = getActiveStudent();
  const badge = document.getElementById("activeStudentBadge");
  const infoSection = document.getElementById("studentInfoSection");
  const workspace = document.getElementById("learningWorkspace");

  if (!student) {
    badge.textContent = "Chưa nhập thông tin học sinh";
    infoSection.classList.remove("hidden");
    workspace.classList.add("hidden");
    return;
  }

  badge.textContent = `${student.name} - Lớp ${student.className}`;
  infoSection.classList.add("hidden");
  workspace.classList.remove("hidden");

  document.getElementById("currentStudentSummary").textContent =
    `Đang học: ${student.name} | Lớp: ${student.className}`;
}

function renderOverallAndSubjectBanner() {
  const student = getActiveStudent();
  const overall = getOverallProgress(student);
  document.getElementById("overallPercentText").textContent = `${overall}%`;
  document.getElementById("overallProgressBar").style.width = `${overall}%`;

  const pStats = getSubjectParticipationStats();
  document.getElementById("subjectTitleText").textContent = `Môn: ${SUBJECT_INFO.name}`;
  document.getElementById("subjectHeading").textContent = `Môn: ${SUBJECT_INFO.name}`;
  document.getElementById("subjectParticipationBox").innerHTML = `
    <div><strong>Tham gia môn học:</strong> ${pStats.participatedStudents}/${pStats.totalStudents} học sinh (${pStats.participationRate}%)</div>
    <div class="muted">Hoàn thành 100% toàn bộ bài: <strong>${pStats.completedAllStudents}/${pStats.totalStudents}</strong> học sinh</div>
  `;
}

function renderLessons() {
  const student = getActiveStudent();
  if (!student) return;

  const container = document.getElementById("lessonList");
  container.innerHTML = COURSES.map((course) => {
    const { percent, isComplete, rec } = getLessonProgress(student, course);
    const lStats = getLessonParticipationStats(course);

    const statusBadge = isComplete
      ? `<span class="status-pill status-unlocked">Đã đạt 100%</span>`
      : `<span class="status-pill status-locked">Đang học (${percent}%)</span>`;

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

    const scoreInfo =
      rec.lastScore !== null && rec.lastScore !== undefined
        ? `<p class="muted">Điểm gần nhất: <strong>${rec.lastScore}/10</strong> | Cao nhất: <strong>${rec.bestScore}/10</strong> (${rec.attempts} lần làm)</p>`
        : `<p class="muted">Chưa làm bài kiểm tra</p>`;

    const quizSectionHtml = isComplete
      ? `
        <div class="quiz-unlock-box">
          <strong>Bài kiểm tra đã mở ra!</strong>
          <p class="muted">Bạn đã hoàn thành 100% nội dung bài học. Bấm nút bên dưới để làm bài.</p>
          <div style="margin-top: 8px;">
            <button
              class="btn btn-primary start-quiz-btn"
              type="button"
              data-course-id="${course.id}"
            >
              Làm bài kiểm tra (${course.quiz.length} câu)
            </button>
          </div>
        </div>
      `
      : `
        <div class="quiz-lock-note">
          Bài kiểm tra sẽ hiện ra sau khi bạn hoàn thành đủ <strong>100%</strong> các mục của bài học này.
        </div>
      `;

    return `
      <article class="lesson-card card">
        <div>
          <div class="lesson-top">
            <div>
              <h3>${course.title}</h3>
              <p class="muted">${course.description}</p>
            </div>
            ${statusBadge}
          </div>

          <div class="lesson-meta-bar">
            Đã tham gia học bài này: <strong>${lStats.joinedCount}/${lStats.totalStudents}</strong> học sinh (<strong>${lStats.rate}%</strong>)
          </div>

          <div style="margin-top: 12px;">
            <div style="display:flex; justify-content:space-between; font-size:0.88rem; margin-bottom:4px;">
              <span>Tiến độ hoàn thành bài</span>
              <strong>${percent}%</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${percent}%;"></div>
            </div>
          </div>

          <ul class="step-list">${stepsHtml}</ul>
          ${quizSectionHtml}
          <div style="margin-top: 8px;">${scoreInfo}</div>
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
        </div>
      </article>
    `;
  }).join("");
}

function buildStudentReportText(studentRecord) {
  const overall = getOverallProgress(studentRecord);
  const lines = [
    "BÁO CÁO KẾT QUẢ HỌC TẬP CÁ NHÂN",
    "----------------------------------------",
    `Môn học: ${SUBJECT_INFO.name}`,
    `Họ và tên: ${studentRecord.name}`,
    `Lớp: ${studentRecord.className}`,
    `Tiến độ tổng toàn khóa: ${overall}%`,
    `Ngày xuất báo cáo: ${new Date().toLocaleString("vi-VN")}`,
    "",
    "CHI TIẾT TỪNG BÀI HỌC:"
  ];

  COURSES.forEach((course, idx) => {
    const { percent, isComplete, rec } = getLessonProgress(studentRecord, course);
    const quizStatus = isComplete ? "Đã mở khóa" : "Chưa mở khóa (chưa đạt 100%)";
    const lastScoreText = rec.lastScore !== null && rec.lastScore !== undefined ? `${rec.lastScore}/10` : "Chưa có";
    const bestScoreText = rec.bestScore !== null && rec.bestScore !== undefined ? `${rec.bestScore}/10` : "Chưa có";

    lines.push(
      `${idx + 1}. ${course.title}`,
      `   - Tiến độ hoàn thành: ${percent}%`,
      `   - Trạng thái bài kiểm tra: ${quizStatus}`,
      `   - Điểm gần nhất: ${lastScoreText} | Điểm cao nhất: ${bestScoreText} | Số lần làm: ${rec.attempts || 0}`
    );
  });

  return lines.join("\n");
}

function exportSingleStudentReport(studentKey) {
  const studentRecord = state.students[studentKey];
  if (!studentRecord) return;

  const content = buildStudentReportText(studentRecord);
  const safeName = `${studentRecord.name}_${studentRecord.className}`
    .toLowerCase()
    .replace(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ_-]+/gi, "_");

  const blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `bao-cao-${safeName}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportAllCsv() {
  const headers = [
    "Ho va ten",
    "Lop",
    "Mon hoc",
    "Bai hoc",
    "Tien do (%)",
    "Trang thai kiem tra",
    "Diem gan nhat",
    "Diem cao nhat",
    "So lan lam"
  ];
  const lines = [headers.join(",")];

  getAllStudentsList().forEach((st) => {
    COURSES.forEach((course) => {
      const { percent, isComplete, rec } = getLessonProgress(st, course);
      const row = [
        st.name,
        st.className,
        SUBJECT_INFO.name,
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

  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bao-cao-tong-hop-lop.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function renderReport() {
  const allStudents = getAllStudentsList();
  const select = document.getElementById("reportStudentSelect");

  if (!state.selectedReportStudentKey || !state.students[state.selectedReportStudentKey]) {
    state.selectedReportStudentKey = state.activeStudentKey || allStudents[0]?.key || null;
  }

  select.innerHTML = allStudents
    .map(
      (st) =>
        `<option value="${st.key}" ${st.key === state.selectedReportStudentKey ? "selected" : ""}>${st.name} (${st.className})</option>`
    )
    .join("");

  const selectedStudent = state.students[state.selectedReportStudentKey];
  const singleCard = document.getElementById("singleStudentReportCard");

  if (selectedStudent) {
    const overall = getOverallProgress(selectedStudent);
    const itemsHtml = COURSES.map((course) => {
      const { percent, isComplete, rec } = getLessonProgress(selectedStudent, course);
      const scoreText =
        rec.lastScore !== null && rec.lastScore !== undefined
          ? `Điểm gần nhất: <strong>${rec.lastScore}/10</strong> (Cao nhất: <strong>${rec.bestScore}/10</strong>, ${rec.attempts} lần)`
          : "Chưa làm kiểm tra";
      return `
        <li>
          <strong>${course.title}:</strong> ${percent}% —
          ${isComplete ? "Đã mở khóa kiểm tra" : "Chưa đạt 100%"} — ${scoreText}
        </li>
      `;
    }).join("");

    singleCard.innerHTML = `
      <h3>Phiếu thống kê cá nhân: ${selectedStudent.name} — Lớp ${selectedStudent.className} (Tổng tiến độ: ${overall}%)</h3>
      <ul class="single-lesson-list">${itemsHtml}</ul>
    `;
  } else {
    singleCard.innerHTML = `<p class="muted">Chưa có dữ liệu học sinh.</p>`;
  }

  const rows = [];
  const scores = [];
  let totalPairs = 0;
  let completed100Pairs = 0;

  allStudents.forEach((st) => {
    COURSES.forEach((course) => {
      totalPairs++;
      const { percent, isComplete, rec } = getLessonProgress(st, course);
      if (isComplete) completed100Pairs++;
      if (rec.lastScore !== null && rec.lastScore !== undefined) {
        scores.push(Number(rec.lastScore));
      }

      rows.push(`
        <tr>
          <td><strong>${st.name}</strong></td>
          <td>${st.className}</td>
          <td>${course.title}</td>
          <td><strong>${percent}%</strong></td>
          <td>
            <span class="status-pill ${isComplete ? "status-unlocked" : "status-locked"}">
              ${isComplete ? "Đã mở" : "Khóa"}
            </span>
          </td>
          <td>${rec.lastScore !== null && rec.lastScore !== undefined ? `${rec.lastScore}/10` : "-"}</td>
          <td>${rec.bestScore !== null && rec.bestScore !== undefined ? `${rec.bestScore}/10` : "-"}</td>
          <td>${rec.attempts || 0}</td>
          <td>
            <button
              class="btn btn-outline btn-sm export-row-student-btn"
              type="button"
              data-student-key="${st.key}"
            >
              Xuất file
            </button>
          </td>
        </tr>
      `);
    });
  });

  document.getElementById("reportTableBody").innerHTML = rows.join("");

  const pStats = getSubjectParticipationStats();
  const avgScore = scores.length
    ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)
    : "0.00";
  const completionRate = totalPairs ? Math.round((completed100Pairs / totalPairs) * 100) : 0;

  document.getElementById("statsSummary").innerHTML = `
    <div class="stat-box">
      <div class="label">Học sinh tham gia môn</div>
      <div class="value">${pStats.participatedStudents}/${pStats.totalStudents} (${pStats.participationRate}%)</div>
    </div>
    <div class="stat-box">
      <div class="label">Tỷ lệ hoàn thành 100% lượt bài</div>
      <div class="value">${completionRate}% (${completed100Pairs}/${totalPairs})</div>
    </div>
    <div class="stat-box">
      <div class="label">Điểm trung bình các bài đã làm</div>
      <div class="value">${avgScore} / 10</div>
    </div>
  `;

  renderScoreChart(scores);
}

function renderScoreChart(scores) {
  const buckets = [0, 0, 0, 0];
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
  const student = getActiveStudent();
  const course = COURSES.find((c) => c.id === courseId);
  if (!student || !course) return;

  const { isComplete } = getLessonProgress(student, course);
  if (!isComplete) {
    alert("Bạn cần hoàn thành 100% nội dung bài học trước khi làm bài kiểm tra.");
    return;
  }

  activeQuizCourse = course;
  remainingSeconds = course.durationSec || 180;

  document.getElementById("quizTitle").textContent = `Kiểm tra: ${course.title}`;
  document.getElementById("quizMeta").textContent =
    `Học sinh: ${student.name} - Lớp ${student.className} • ${course.quiz.length} câu hỏi`;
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

function submitQuiz() {
  if (!activeQuizCourse) return;
  const student = getActiveStudent();
  if (!student) return;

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
  const rec = student.lessons[course.id];

  rec.joined = true;
  rec.lastScore = score;
  rec.bestScore =
    rec.bestScore === null || rec.bestScore === undefined
      ? score
      : Math.max(Number(rec.bestScore), score);
  rec.attempts = (rec.attempts || 0) + 1;
  rec.updatedAt = new Date().toISOString();

  state.selectedReportStudentKey = student.key;
  saveState();
  closeQuiz();
  renderAll();

  alert(
    `Kết quả của ${student.name} (Lớp ${student.className}): ${score}/10 điểm (${correctCount}/${totalQ} câu đúng).`
  );
}

function renderAll() {
  renderHeaderAndGate();
  renderOverallAndSubjectBanner();
  renderLessons();
  renderReport();
}

document.getElementById("studentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const nameVal = document.getElementById("studentNameInput").value.trim();
  const classVal = document.getElementById("studentClassInput").value.trim();
  const errEl = document.getElementById("studentFormError");

  if (!nameVal || !classVal) {
    errEl.textContent = "Vui lòng nhập đầy đủ cả Họ và tên và Lớp.";
    errEl.classList.remove("hidden");
    return;
  }

  errEl.classList.add("hidden");
  const key = makeStudentKey(nameVal, classVal);

  if (!state.students[key]) {
    state.students[key] = createEmptyStudentRecord(nameVal, classVal);
  } else {
    state.students[key].name = nameVal;
    state.students[key].className = classVal;
  }

  state.activeStudentKey = key;
  state.selectedReportStudentKey = key;
  saveState();
  renderAll();
});

document.getElementById("changeStudentBtn").addEventListener("click", () => {
  const current = getActiveStudent();
  if (current) {
    document.getElementById("studentNameInput").value = current.name;
    document.getElementById("studentClassInput").value = current.className;
  }
  document.getElementById("studentInfoSection").classList.remove("hidden");
});

document.getElementById("resetDemoBtn").addEventListener("click", () => {
  state = createDefaultState();
  saveState();
  document.getElementById("studentNameInput").value = "";
  document.getElementById("studentClassInput").value = "";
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
  const student = getActiveStudent();
  if (!student) return;

  const courseId = e.target.dataset.courseId;
  const stepId = e.target.dataset.stepId;
  const rec = student.lessons[courseId];
  rec.joined = true;

  if (e.target.checked) {
    if (!rec.completedSteps.includes(stepId)) rec.completedSteps.push(stepId);
  } else {
    rec.completedSteps = rec.completedSteps.filter((id) => id !== stepId);
  }
  rec.updatedAt = new Date().toISOString();

  saveState();
  renderOverallAndSubjectBanner();
  renderLessons();
  renderReport();
});

document.getElementById("lessonList").addEventListener("click", (e) => {
  const btn = e.target.closest(".start-quiz-btn");
  if (!btn) return;
  openQuiz(btn.dataset.courseId);
});

document.getElementById("reportStudentSelect").addEventListener("change", (e) => {
  state.selectedReportStudentKey = e.target.value;
  saveState();
  renderReport();
});

document.getElementById("exportSingleStudentBtn").addEventListener("click", () => {
  const key = state.selectedReportStudentKey || state.activeStudentKey;
  if (key) exportSingleStudentReport(key);
});

document.getElementById("reportTableBody").addEventListener("click", (e) => {
  const btn = e.target.closest(".export-row-student-btn");
  if (!btn) return;
  exportSingleStudentReport(btn.dataset.studentKey);
});

document.getElementById("exportAllCsvBtn").addEventListener("click", exportAllCsv);
document.getElementById("closeQuizBtn").addEventListener("click", closeQuiz);
document.getElementById("submitQuizBtn").addEventListener("click", submitQuiz);

renderAll();
