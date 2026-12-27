// CampusMate: all records are stored locally in this browser.

const $ = (id) => document.getElementById(id);
const KEY = "campusMateDataV2";

const defaults = {
    name: "Student",
    tasks: [],
    notes: [],
    subjects: [],
    testSubjects: ["Mathematics", "Physics", "Programming"],
    tests: [],
    sessions: []
};

let data = loadData();

let taskFilter = "all";
let selectedTestSubject = data.testSubjects[0] || "";

let timerTotal = 3600;
let secondsLeft = 3600;
let timerInterval = null;
let timerRunning = false;

let charts = {};


// ==========================================
// 1. LOCAL STORAGE AND BASIC FUNCTIONS
// ==========================================

function loadData() {
    try {
        return {
            ...defaults,
            ...JSON.parse(localStorage.getItem(KEY) || "{}")
        };
    } catch {
        return {
            ...defaults
        };
    }
}

function saveData() {
    localStorage.setItem(KEY, JSON.stringify(data));
}

function escapeHTML(s = "") {
    return String(s).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[c]));
}

function uid() {
    return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 7);
}

function toast(msg) {
    const el = $("toast");

    el.textContent = msg;
    el.classList.add("show");

    clearTimeout(toast.t);

    toast.t = setTimeout(
        () => el.classList.remove("show"),
        2500
    );
}

function initials() {
    return (data.name || "S")
        .trim()
        .charAt(0)
        .toUpperCase();
}

function updateProfile() {
    ["sideName", "settingsCurrentName"].forEach(
        id => $(id).textContent = data.name
    );

    ["sideAvatar", "topAvatar", "settingsAvatar"].forEach(
        id => $(id).textContent = initials()
    );

    $("helloName").innerHTML =
        `Welcome back, ${escapeHTML(data.name)} <span>✦</span>`;
}

function localDate(d = new Date()) {
    return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}


// ==========================================
// 2. PAGE NAVIGATION
// ==========================================

function showPage(page) {

    document.querySelectorAll(".page").forEach(p =>
        p.classList.toggle("active", p.id === `page-${page}`)
    );

    document.querySelectorAll(".nav-link[data-page]").forEach(b =>
        b.classList.toggle("active", b.dataset.page === page)
    );

    const labels = {
        dashboard: "Dashboard",
        tasks: "My Tasks",
        pomodoro: "Focus Timer",
        notes: "Study Notes",
        exam: "Exam Preparation",
        history: "Study History",
        tests: "Test Marks Record",
        analytics: "Analytics",
        settings: "Settings"
    };

    $("pageTitle").textContent = labels[page] || "Dashboard";

    $("sidebar").classList.remove("open");

    if (page === "analytics") {
        renderAnalytics();
    }

    if (page === "tests") {
        renderTests();
    }

    if (page === "dashboard") {
        renderDashboard();
    }
}

document.addEventListener("click", e => {

    const nav = e.target.closest("[data-page]");

    if (nav) {
        e.preventDefault();
        showPage(nav.dataset.page);
    }

    const go = e.target.closest("[data-go]");

    if (go) {
        showPage(go.dataset.go);
    }
});

$("mobileMenu").addEventListener("click", () =>
    $("sidebar").classList.toggle("open")
);

$("datePill").textContent = new Date().toLocaleDateString(
    "en-IN",
    {
        weekday: "short",
        day: "numeric",
        month: "short"
    }
);

$("todayLabel").textContent = new Date().toLocaleDateString(
    "en-IN",
    {
        weekday: "long",
        month: "long",
        day: "numeric"
    }
).toUpperCase();


// ==========================================
// 3. DAILY WELCOME POPUP
// ==========================================

// Welcome: no name prompt; name is managed in Settings.
// Once per day.

const quotes = [
    "Your future is created by what you do today.",
    "Little by little, a little becomes a lot.",
    "Stay patient and trust your progress.",
    "You don't have to be perfect; just keep showing up.",
    "Focus on progress, not perfection."
];

const dayNumber = Math.floor(Date.now() / 86400000);

$("welcomeQuote").textContent =
    quotes[dayNumber % quotes.length];

$("dashboardQuote").textContent =
    quotes[(dayNumber + 2) % quotes.length];

if (
    localStorage.getItem("campusWelcomeDate") !==
    new Date().toDateString()
) {
    $("welcomeOverlay").classList.remove("hidden");
}

function closeWelcome() {
    $("welcomeOverlay").classList.add("hidden");

    localStorage.setItem(
        "campusWelcomeDate",
        new Date().toDateString()
    );
}

$("closeWelcome").addEventListener("click", closeWelcome);

$("enterDashboard").addEventListener("click", closeWelcome);


// ==========================================
// 4. TASK MANAGEMENT
// ==========================================

// Tasks: add, edit, complete, delete.
// Completed date is retained.

function resetTaskForm() {

    $("taskForm").reset();

    $("taskEditId").value = "";

    $("taskSubmit").innerHTML =
        '<i class="fa-solid fa-plus"></i> Add task';

    $("cancelTaskEdit").classList.add("hidden");
}


$("taskForm").addEventListener("submit", e => {

    e.preventDefault();

    const id = $("taskEditId").value;
    const title = $("taskTitle").value.trim();

    if (!title) {
        return;
    }

    if (id) {

        const t = data.tasks.find(x => x.id === id);

        if (t) {
            t.title = title;
            t.due = $("taskDue").value;
            t.priority = $("taskPriority").value;
        }

    } else {

        data.tasks.unshift({
            id: uid(),
            title,
            due: $("taskDue").value,
            priority: $("taskPriority").value,
            done: false,
            created: new Date().toISOString(),
            completedAt: null
        });

    }

    saveData();

    resetTaskForm();

    renderTasks();
    renderDashboard();

    toast(id ? "Task updated" : "Task added");
});


$("cancelTaskEdit").addEventListener(
    "click",
    resetTaskForm
);


document.querySelectorAll("[data-task-filter]").forEach(b =>
    b.addEventListener("click", () => {

        taskFilter = b.dataset.taskFilter;

        document.querySelectorAll("[data-task-filter]").forEach(x =>
            x.classList.toggle("active", x === b)
        );

        renderTasks();
    })
);


function renderTasks() {

    const list = $("taskList");

    let arr = data.tasks.filter(t =>
        taskFilter === "all" ||
        (taskFilter === "completed" ? t.done : !t.done)
    );

    $("taskPageCount").textContent = data.tasks.length;

    if (!arr.length) {

        list.innerHTML =
            '<div class="empty-state">No tasks here yet. Add a task above to get started ✨</div>';

        return;
    }

    list.innerHTML = arr.map(t => `
        <div class="task-row ${t.done ? "done" : ""}">

            <input
                class="task-check"
                type="checkbox"
                data-complete="${t.id}"
                ${t.done ? "checked" : ""}
                aria-label="Mark complete"
            >

            <div class="task-main">

                <strong>${escapeHTML(t.title)}</strong>

                <small>
                    ${
                        t.due
                            ? `Due ${escapeHTML(t.due)}`
                            : "No due date"
                    }

                    ${
                        t.done && t.completedAt
                            ? ` · Completed ${localDate(new Date(t.completedAt))}`
                            : ""
                    }
                </small>

            </div>

            <span class="priority ${t.priority}">
                ${escapeHTML(t.priority)}
            </span>

            <div class="row-actions">

                <button
                    class="icon-btn"
                    data-edit-task="${t.id}"
                    title="Edit"
                >
                    <i class="fa-solid fa-pen"></i>
                </button>

                <button
                    class="icon-btn"
                    data-delete-task="${t.id}"
                    title="Delete"
                >
                    <i class="fa-solid fa-trash"></i>
                </button>

            </div>

        </div>
    `).join("");
}


$("taskList").addEventListener("change", e => {

    const id = e.target.dataset.complete;

    if (!id) {
        return;
    }

    const t = data.tasks.find(x => x.id === id);

    if (t) {

        t.done = e.target.checked;

        t.completedAt = t.done
            ? new Date().toISOString()
            : null;

        saveData();

        renderTasks();
        renderDashboard();
        renderHistory();

        toast(
            t.done
                ? "Task marked complete"
                : "Task moved to pending"
        );
    }
});


$("taskList").addEventListener("click", e => {

    const edit = e.target.closest("[data-edit-task]")
        ?.dataset.editTask;

    const del = e.target.closest("[data-delete-task]")
        ?.dataset.deleteTask;


    if (edit) {

        const t = data.tasks.find(x => x.id === edit);

        if (!t) {
            return;
        }

        $("taskEditId").value = t.id;
        $("taskTitle").value = t.title;
        $("taskDue").value = t.due || "";
        $("taskPriority").value = t.priority;

        $("taskSubmit").innerHTML =
            '<i class="fa-solid fa-floppy-disk"></i> Update task';

        $("cancelTaskEdit").classList.remove("hidden");

        $("taskTitle").focus();
    }


    if (del && confirm("Delete this task?")) {

        data.tasks = data.tasks.filter(t => t.id !== del);

        saveData();

        renderTasks();
        renderDashboard();
        renderHistory();

        toast("Task deleted");
    }
});


// ==========================================
// 5. FOCUS TIMER
// ==========================================

// Custom hours/minutes.
// Completed sessions are recorded only on natural completion.

function formatTime(s) {

    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;

    return [h, m, sec]
        .map(n => String(n).padStart(2, "0"))
        .join(":");
}


function updateTimer() {

    $("timerDisplay").textContent = formatTime(secondsLeft);

    const deg = timerTotal
        ? 360 * (1 - secondsLeft / timerTotal)
        : 0;

    $("timerProgress").style.background =
        `conic-gradient(#9475ff 0deg,#3eb8ff ${deg}deg,#26324d ${deg}deg)`;
}


function stopTimer() {

    clearInterval(timerInterval);

    timerInterval = null;
    timerRunning = false;
}


function setDuration(total) {

    stopTimer();

    timerTotal = total;
    secondsLeft = total;

    updateTimer();

    $("timerStatus").textContent =
        "Duration set. Ready when you are.";
}


function applyDuration() {

    let h = Number($("focusHours").value);
    let m = Number($("focusMinutes").value);

    if (
        !Number.isInteger(h) ||
        !Number.isInteger(m) ||
        h < 0 ||
        h > 12 ||
        m < 0 ||
        m > 59 ||
        h * 60 + m < 1
    ) {
        toast("Choose a valid duration (1 minute to 12 hours).");
        return;
    }

    setDuration((h * 60 + m) * 60);
}


$("applyDuration").addEventListener(
    "click",
    applyDuration
);


document.querySelectorAll("[data-minutes]").forEach(b =>
    b.addEventListener("click", () => {

        const mins = Number(b.dataset.minutes);

        $("focusHours").value = Math.floor(mins / 60);
        $("focusMinutes").value = mins % 60;

        setDuration(mins * 60);
    })
);


$("timerStart").addEventListener("click", () => {

    if (timerRunning) {
        return;
    }

    if (secondsLeft <= 0) {
        setDuration(timerTotal);
    }

    timerRunning = true;

    $("timerStatus").textContent =
        "You're in focus mode. Keep going!";

    timerInterval = setInterval(() => {

        secondsLeft--;

        updateTimer();

        if (secondsLeft <= 0) {

            stopTimer();

            data.sessions.unshift({
                id: uid(),
                date: new Date().toISOString(),
                seconds: timerTotal,
                type: "Focus"
            });

            saveData();

            renderHistory();
            renderDashboard();

            toast("Focus session completed. Great work! 🎉");

            $("timerStatus").textContent =
                "Session completed. Take a short break.";
        }

    }, 1000);
});


$("timerPause").addEventListener("click", () => {

    if (timerRunning) {

        stopTimer();

        $("timerStatus").textContent =
            "Paused. Resume whenever you're ready.";
    }
});


$("timerReset").addEventListener("click", () => {

    setDuration(timerTotal);

    $("timerStatus").textContent = "Timer reset.";
});
// ==========================================
// 6. STUDY NOTES
// ==========================================

$("noteForm").addEventListener("submit", e => {

    e.preventDefault();

    data.notes.unshift({
        id: uid(),
        title: $("noteTitle").value.trim(),
        body: $("noteBody").value.trim(),
        date: new Date().toISOString()
    });

    saveData();

    $("noteForm").reset();

    renderNotes();

    toast("Note saved");
});


function renderNotes() {

    $("notesGrid").innerHTML = data.notes.length
        ? data.notes.map(n => `
            <article class="note-card">

                <h3>${escapeHTML(n.title)}</h3>

                <p>${escapeHTML(n.body)}</p>

                <div class="row-actions">

                    <small class="muted">
                        ${localDate(new Date(n.date))}
                    </small>

                    <button
                        class="icon-btn"
                        data-delete-note="${n.id}"
                        title="Delete note"
                    >
                        <i class="fa-solid fa-trash"></i>
                    </button>

                </div>

            </article>
        `).join("")

        : '<div class="empty-state">No notes saved yet.</div>';
}


$("notesGrid").addEventListener("click", e => {

    const id = e.target.closest("[data-delete-note]")
        ?.dataset.deleteNote;

    if (id && confirm("Delete this note?")) {

        data.notes = data.notes.filter(n => n.id !== id);

        saveData();

        renderNotes();

        toast("Note deleted");
    }
});


// ==========================================
// 7. EXAM PREPARATION
// ==========================================

// Subjects and topic checklists.

$("subjectForm").addEventListener("submit", e => {

    e.preventDefault();

    const name = $("subjectName").value.trim();

    if (!name) {
        return;
    }

    if (
        data.subjects.some(
            s => s.name.toLowerCase() === name.toLowerCase()
        )
    ) {
        toast("Subject already exists");
        return;
    }

    data.subjects.push({
        id: uid(),
        name,
        topics: []
    });

    saveData();

    $("subjectForm").reset();

    renderSubjects();
    renderDashboard();

    toast("Subject added");
});


function renderSubjects() {

    $("subjectGrid").innerHTML = data.subjects.length

        ? data.subjects.map(s => {

            const done = s.topics.filter(t => t.done).length;
            const total = s.topics.length;

            const pct = total
                ? Math.round(done / total * 100)
                : 0;

            return `
                <article class="subject-card">

                    <div class="subject-card-top">

                        <h3>${escapeHTML(s.name)}</h3>

                        <button
                            class="icon-btn"
                            data-delete-subject="${s.id}"
                            title="Delete subject"
                        >
                            <i class="fa-solid fa-trash"></i>
                        </button>

                    </div>

                    <p>
                        ${done} of ${total} topics completed · ${pct}%
                    </p>

                    <div class="bar-track">
                        <div
                            class="bar-fill"
                            style="width:${pct}%"
                        ></div>
                    </div>

                    <form
                        class="topic-add"
                        data-topic-form="${s.id}"
                    >

                        <input
                            name="topic"
                            required
                            placeholder="Add chapter / topic"
                        >

                        <button
                            class="icon-btn"
                            title="Add topic"
                        >
                            <i class="fa-solid fa-plus"></i>
                        </button>

                    </form>

                    <div class="topic-list">

                        ${s.topics.map(t => `
                            <label class="topic-row">

                                <input
                                    type="checkbox"
                                    data-topic-check="${s.id}|${t.id}"
                                    ${t.done ? "checked" : ""}
                                >

                                <span>${escapeHTML(t.name)}</span>

                                <button
                                    type="button"
                                    data-delete-topic="${s.id}|${t.id}"
                                    aria-label="Delete topic"
                                >
                                    ×
                                </button>

                            </label>
                        `).join("")}

                    </div>

                </article>
            `;

        }).join("")

        : '<div class="empty-state">Add your first subject to start tracking your syllabus.</div>';
}


$("subjectGrid").addEventListener("submit", e => {

    const form = e.target.closest("[data-topic-form]");

    if (!form) {
        return;
    }

    e.preventDefault();

    const s = data.subjects.find(
        x => x.id === form.dataset.topicForm
    );

    const name = new FormData(form).get("topic").trim();

    if (s && name) {

        s.topics.push({
            id: uid(),
            name,
            done: false
        });

        saveData();

        renderSubjects();
        renderDashboard();

        toast("Topic added");
    }
});


$("subjectGrid").addEventListener("change", e => {

    const v = e.target.dataset.topicCheck;

    if (!v) {
        return;
    }

    const [sid, tid] = v.split("|");

    const s = data.subjects.find(x => x.id === sid);

    const t = s?.topics.find(x => x.id === tid);

    if (t) {

        t.done = e.target.checked;

        saveData();

        renderSubjects();
        renderDashboard();
    }
});


$("subjectGrid").addEventListener("click", e => {

    const sd = e.target.closest("[data-delete-subject]")
        ?.dataset.deleteSubject;

    const td = e.target.closest("[data-delete-topic]")
        ?.dataset.deleteTopic;


    if (sd && confirm("Delete this subject and its topics?")) {

        data.subjects = data.subjects.filter(
            s => s.id !== sd
        );

        saveData();

        renderSubjects();
        renderDashboard();
    }


    if (td) {

        const [sid, tid] = td.split("|");

        const s = data.subjects.find(x => x.id === sid);

        if (s) {

            s.topics = s.topics.filter(
                t => t.id !== tid
            );

            saveData();

            renderSubjects();
            renderDashboard();
        }
    }
});


// ==========================================
// 8. SUBJECT-WISE TEST RECORDS
// ==========================================

$("newTestSubjectForm").addEventListener("submit", e => {

    e.preventDefault();

    const name = $("newTestSubject").value.trim();

    if (!name) {
        return;
    }

    if (
        data.testSubjects.some(
            s => s.toLowerCase() === name.toLowerCase()
        )
    ) {
        toast("Subject already exists");
        return;
    }

    data.testSubjects.push(name);

    selectedTestSubject = name;

    saveData();

    $("newTestSubject").value = "";

    renderTests();

    toast("Test subject added");
});


function renderTests() {

    const subjects = data.testSubjects;

    $("testSubjectList").innerHTML = subjects.length

        ? subjects.map(s => `
            <button
                class="subject-choice ${s === selectedTestSubject ? "active" : ""}"
                data-select-test-subject="${escapeHTML(s)}"
            >

                ${escapeHTML(s)}

                <span class="muted">
                    (${data.tests.filter(t => t.subject === s).length})
                </span>

            </button>
        `).join("")

        : '<p class="muted">Add a subject to begin.</p>';


    const all = data.tests;

    const avg = all.length
        ? all.reduce((a, t) => a + t.score, 0) / all.length
        : null;

    $("testTotal").textContent = all.length;

    $("testAverage").textContent =
        avg === null ? "—" : avg.toFixed(1) + "%";

    $("testBest").textContent =
        all.length
            ? Math.max(...all.map(t => t.score)).toFixed(1) + "%"
            : "—";


    $("selectedTestSubject").textContent =
        selectedTestSubject || "Select a subject";

    $("selectedSubjectEyebrow").textContent =
        selectedTestSubject
            ? selectedTestSubject.toUpperCase() + " RECORD"
            : "SUBJECT RECORD";


    const rows = all
        .filter(t => t.subject === selectedTestSubject)
        .sort((a, b) => b.date.localeCompare(a.date));


    $("testRows").innerHTML = rows.length

        ? rows.map(t => `
            <tr>

                <td>
                    ${escapeHTML(t.name)}

                    ${
                        t.remarks
                            ? `<br><small class="muted">${escapeHTML(t.remarks)}</small>`
                            : ""
                    }
                </td>

                <td>${escapeHTML(t.date)}</td>

                <td>${t.obtained}/${t.total}</td>

                <td>
                    <b>${t.score.toFixed(1)}%</b>
                </td>

                <td>

                    <button
                        class="icon-btn"
                        data-edit-test="${t.id}"
                        title="Edit"
                    >
                        <i class="fa-solid fa-pen"></i>
                    </button>

                    <button
                        class="icon-btn"
                        data-delete-test="${t.id}"
                        title="Delete"
                    >
                        <i class="fa-solid fa-trash"></i>
                    </button>

                </td>

            </tr>
        `).join("")

        : '<tr><td colspan="5">No tests recorded for this subject yet.</td></tr>';


    drawSubjectChart(rows);
}


$("testSubjectList").addEventListener("click", e => {

    const b = e.target.closest("[data-select-test-subject]");

    if (b) {

        selectedTestSubject = b.dataset.selectTestSubject;

        resetTestForm();

        renderTests();
    }
});


function resetTestForm() {

    $("testForm").reset();

    $("testEditId").value = "";

    $("testDate").value = new Date().toISOString().slice(0, 10);

    $("testSubmit").textContent = "Save test";

    $("cancelTestEdit").classList.add("hidden");
}


$("testDate").value = new Date().toISOString().slice(0, 10);


$("testForm").addEventListener("submit", e => {

    e.preventDefault();

    if (!selectedTestSubject) {
        toast("Select a subject first");
        return;
    }

    const obtained = Number($("marksObtained").value);
    const total = Number($("totalMarks").value);

    if (total <= 0 || obtained < 0 || obtained > total) {

        toast("Marks obtained must be between 0 and total marks.");

        return;
    }

    const id = $("testEditId").value;

    const obj = {
        name: $("testName").value.trim(),
        date: $("testDate").value,
        obtained,
        total,
        score: obtained / total * 100,
        remarks: $("testRemarks").value.trim(),
        subject: selectedTestSubject
    };


    if (id) {

        const i = data.tests.findIndex(t => t.id === id);

        if (i >= 0) {
            data.tests[i] = {
                ...data.tests[i],
                ...obj
            };
        }

    } else {

        data.tests.push({
            id: uid(),
            ...obj
        });
    }


    saveData();

    resetTestForm();

    renderTests();
    renderDashboard();
    renderAnalytics();

    toast(id ? "Test record updated" : "Test record saved");
});


$("cancelTestEdit").addEventListener(
    "click",
    resetTestForm
);


$("testRows").addEventListener("click", e => {

    const edit = e.target.closest("[data-edit-test]")
        ?.dataset.editTest;

    const del = e.target.closest("[data-delete-test]")
        ?.dataset.deleteTest;


    if (edit) {

        const t = data.tests.find(x => x.id === edit);

        if (!t) {
            return;
        }

        $("testEditId").value = t.id;
        $("testName").value = t.name;
        $("testDate").value = t.date;
        $("marksObtained").value = t.obtained;
        $("totalMarks").value = t.total;
        $("testRemarks").value = t.remarks || "";

        $("testSubmit").textContent = "Update test";

        $("cancelTestEdit").classList.remove("hidden");

        $("testName").focus();
    }


    if (del && confirm("Delete this test record?")) {

        data.tests = data.tests.filter(t => t.id !== del);

        saveData();

        renderTests();
        renderDashboard();
        renderAnalytics();

        toast("Test record deleted");
    }
});


function drawSubjectChart(rows) {

    drawChart(
        "subjectTestChart",
        "line",
        rows.slice().reverse().map(t => ({
            label: t.name.length > 12
                ? t.name.slice(0, 12) + "…"
                : t.name,

            value: t.score
        })),
        "Score (%)"
    );
}
// ==========================================
// 9. ANALYTICS AND DASHBOARD CHARTS
// ==========================================

function chartBase() {

    return {
        responsive: true,
        maintainAspectRatio: false,

        plugins: {
            legend: {
                labels: {
                    color: "#9eabc8",
                    font: {
                        size: 10
                    }
                }
            }
        },

        scales: {

            x: {
                ticks: {
                    color: "#8290ad",
                    font: {
                        size: 9
                    }
                },

                grid: {
                    color: "rgba(150,165,220,.08)"
                }
            },

            y: {
                beginAtZero: true,

                ticks: {
                    color: "#8290ad",
                    font: {
                        size: 9
                    }
                },

                grid: {
                    color: "rgba(150,165,220,.08)"
                }
            }
        }
    };
}


function drawChart(id, type, points, label) {

    if (typeof Chart === "undefined") {
        return;
    }

    const canvas = $(id);

    if (!canvas) {
        return;
    }

    if (charts[id]) {
        charts[id].destroy();
    }

    charts[id] = new Chart(canvas, {

        type,

        data: {

            labels: points.map(p => p.label),

            datasets: [
                {
                    label,

                    data: points.map(p => p.value),

                    borderColor: "#9a7cff",

                    backgroundColor:
                        type === "line"
                            ? "rgba(91,164,255,.16)"
                            : "rgba(145,113,255,.65)",

                    borderWidth: 2,

                    tension: 0.35,

                    fill: type === "line",

                    borderRadius: 5,

                    pointBackgroundColor: "#54c5ff"
                }
            ]
        },

        options: {

            ...chartBase(),

            plugins: {
                ...chartBase().plugins,

                legend: {
                    display: false
                }
            }
        }
    });
}


function renderAnalytics() {

    const done = data.tasks.filter(t => t.done).length;

    const pending = data.tasks.length - done;


    // Task completion chart

    drawChart(
        "taskChart",
        "bar",

        [
            {
                label: "Completed",
                value: done
            },
            {
                label: "Pending",
                value: pending
            }
        ],

        "Tasks"
    );


    // Exam preparation chart

    const exam = data.subjects.map(s => ({

        label: s.name,

        value: s.topics.length
            ? Math.round(
                s.topics.filter(t => t.done).length /
                s.topics.length * 100
            )
            : 0

    }));

    drawChart(
        "examChart",
        "bar",
        exam,
        "Completion (%)"
    );


    // Test performance chart

    const tests = data.tests
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date));

    drawChart(
        "testChart",
        "line",

        tests.map(t => ({
            label: t.date.slice(5) + " · " + t.subject,
            value: t.score
        })),

        "Score (%)"
    );


    // Weekly focus hours chart

    const days = [];

    for (let i = 6; i >= 0; i--) {

        const d = new Date();

        d.setDate(d.getDate() - i);

        const key = d.toDateString();

        const secs = data.sessions
            .filter(s =>
                new Date(s.date).toDateString() === key
            )
            .reduce((a, s) => a + s.seconds, 0);

        days.push({

            label: d.toLocaleDateString(
                "en-IN",
                {
                    weekday: "short"
                }
            ),

            value: +(secs / 3600).toFixed(2)

        });
    }

    drawChart(
        "focusChart",
        "bar",
        days,
        "Focus hours"
    );
}


// ==========================================
// 10. DASHBOARD
// ==========================================

function renderDashboard() {

    const done = data.tasks.filter(t => t.done).length;

    const pending = data.tasks.length - done;

    const total = data.tasks.length;


    // Calculate total focus time

    const focus = data.sessions.reduce(
        (a, s) => a + s.seconds,
        0
    );


    // Calculate exam preparation progress

    const topics = data.subjects.flatMap(
        s => s.topics
    );

    const topicDone = topics.filter(
        t => t.done
    ).length;


    // Calculate average test score

    const avg = data.tests.length
        ? data.tests.reduce(
            (a, t) => a + t.score,
            0
        ) / data.tests.length
        : null;


    // Update dashboard statistics

    $("dashCompleted").textContent = done;

    $("taskStatHint").textContent =
        `${total} tasks in total`;

    $("dashFocus").textContent =
        `${Math.floor(focus / 3600)}h ${Math.floor(focus % 3600 / 60)}m`;

    $("dashExam").textContent =
        (topics.length
            ? Math.round(topicDone / topics.length * 100)
            : 0) + "%";

    $("dashAverage").textContent =
        avg === null
            ? "—"
            : avg.toFixed(1) + "%";


    $("pendingCount").textContent = pending;

    $("completedCount").textContent = done;


    // Calculate task completion percentage

    $("taskPercent").textContent =
        (total
            ? Math.round(done / total * 100)
            : 0) + "%";


    // Update circular task progress indicator

    $("taskRing").style.background =
        `conic-gradient(
            #987bff 0deg,
            #42baff ${total ? done / total * 360 : 0}deg,
            #26324e ${total ? done / total * 360 : 0}deg
        )`;


    // Display recent test performance

    const recent = data.tests
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(-6);

    drawChart(
        "dashboardTestChart",
        "line",

        recent.map(t => ({
            label: t.date.slice(5),
            value: t.score
        })),

        "Score (%)"
    );
}


// ==========================================
// 11. STUDY HISTORY
// ==========================================

function renderHistory() {

    const sessions = data.sessions
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date));


    // Calculate total study time

    const total = sessions.reduce(
        (a, s) => a + s.seconds,
        0
    );


    // Update history statistics

    $("focusSessionCount").textContent =
        sessions.length;

    $("historySessions").textContent =
        sessions.length;

    $("historyHours").textContent =
        (total / 3600).toFixed(1) + "h";

    $("historyTasks").textContent =
        data.tasks.filter(t => t.done).length;


    // Generate study session table rows

    const rows = sessions.map(s => `
        <tr>

            <td>
                ${new Date(s.date).toLocaleString("en-IN")}
            </td>

            <td>
                ${Math.floor(s.seconds / 60)} min
            </td>

            <td>
                ${escapeHTML(s.type)}
            </td>

        </tr>
    `).join("");


    $("focusHistoryRows").innerHTML =
        rows ||
        '<tr><td colspan="3">No completed focus sessions yet.</td></tr>';


    $("historyRows").innerHTML =
        rows ||
        '<tr><td colspan="3">No study history yet.</td></tr>';


    // Display completed tasks

    const done = data.tasks.filter(t => t.done);

    $("completedTaskHistory").innerHTML = done.length

        ? done.map(t => `
            <div class="history-task">

                <span>
                    ${escapeHTML(t.title)}
                </span>

                <small class="muted">
                    ${
                        t.completedAt
                            ? localDate(new Date(t.completedAt))
                            : "Completed"
                    }
                </small>

            </div>
        `).join("")

        : '<div class="empty-state">Completed tasks will appear here.</div>';
}


// ==========================================
// 12. SETTINGS
// ==========================================

// Name is entered/changed here, never prompted on page load.

$("settingsForm").addEventListener("submit", e => {

    e.preventDefault();

    const name = $("settingsName").value.trim();

    if (!name) {

        toast("Please enter your name");

        return;
    }

    data.name = name;

    saveData();

    updateProfile();

    $("settingsMessage").textContent =
        "Profile updated successfully.";

    toast("Your name has been updated");
});


// Reset all application data

$("resetData").addEventListener("click", () => {

    if (!confirm(
        "This will permanently clear all CampusMate data in this browser. Continue?"
    )) {
        return;
    }

    localStorage.removeItem(KEY);

    data = {
        ...defaults
    };

    selectedTestSubject = data.testSubjects[0];

    updateProfile();

    renderAll();

    $("settingsName").value = "";

    toast("Application data reset");
});


// ==========================================
// 13. ANIMATED PARTICLE BACKGROUND
// ==========================================

// Glitter canvas background

(function particles() {

    const c = $("particles");

    const ctx = c.getContext("2d");

    let w, h, dots = [];


    // Adjust canvas size

    function resize() {

        w = c.width = innerWidth * devicePixelRatio;

        h = c.height = innerHeight * devicePixelRatio;

        c.style.width = innerWidth + "px";

        c.style.height = innerHeight + "px";


        // Generate particles

        dots = Array.from(
            {
                length: Math.min(
                    95,
                    Math.floor(innerWidth / 12)
                )
            },

            () => ({

                x: Math.random() * w,

                y: Math.random() * h,

                r: (
                    Math.random() * 1.5 + 0.35
                ) * devicePixelRatio,

                v: (
                    Math.random() * 0.22 + 0.06
                ) * devicePixelRatio,

                a: Math.random() * 0.55 + 0.15,

                phase: Math.random() * 6

            })
        );
    }


    // Animate particles

    function frame() {

        ctx.clearRect(0, 0, w, h);

        dots.forEach(p => {

            p.y -= p.v;

            p.phase += 0.025;


            // Restart particle when it leaves the screen

            if (p.y < 0) {

                p.y = h;

                p.x = Math.random() * w;
            }


            const alpha =
                p.a * (0.55 + 0.45 * Math.sin(p.phase));


            ctx.beginPath();

            ctx.arc(
                p.x,
                p.y,
                p.r,
                0,
                Math.PI * 2
            );


            ctx.fillStyle =
                `rgba(
                    ${Math.random() > 0.5
                        ? "158,139,255"
                        : "103,196,255"},
                    ${alpha}
                )`;


            ctx.shadowBlur =
                8 * devicePixelRatio;

            ctx.shadowColor = "#8b78ff";

            ctx.fill();

        });


        requestAnimationFrame(frame);
    }


    // Start animation

    addEventListener("resize", resize);

    resize();

    frame();

})();


// ==========================================
// 14. FINAL INITIALIZATION
// ==========================================

function renderAll() {

    updateProfile();


    $("settingsName").value =
        data.name === "Student"
            ? ""
            : data.name;


    renderTasks();

    renderNotes();

    renderSubjects();

    renderTests();

    renderHistory();

    renderDashboard();

    renderAnalytics();

    updateTimer();


    $("focusHours").value = 1;

    $("focusMinutes").value = 0;
}


// Start CampusMate

renderAll();