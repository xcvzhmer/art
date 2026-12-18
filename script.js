
let artworks = [];
let studyOrder = [];

const $ = (id) => document.getElementById(id);

const screens = {
    home: $("homeScreen"),
    study: $("studyScreen"),
    quiz: $("quizScreen"),
    result: $("resultScreen"),
    review: $("reviewScreen")
};

const QUIZ_LENGTH = 10;

let currentArtworkIndex = 0;
let quizQuestions = [];
let currentQuestionIndex = 0;
let quizScore = 0;
let questionAnswered = false;

const PROGRESS_KEY = "artLearningProgress";

let currentMode = "home";

function saveProgress() {
    const state = {
    mode: currentMode,
    studyOrder: studyOrder.map(artwork => artwork.number),
    currentArtworkIndex,
    quizQuestions: quizQuestions.map(artwork => artwork.number),
    currentQuestionIndex,
    quizScore,
    reviewOrder: reviewOrder.map(artwork => artwork.number),
    reviewIndex
};

    localStorage.setItem(PROGRESS_KEY, JSON.stringify(state));
}

function restoreProgress() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(PROGRESS_KEY) || "null"
        );

        if (!saved) return false;

        const artworkMap = new Map(
            artworks.map(artwork => [artwork.number, artwork])
        );
        // Восстанавливаем очереди карточек и проверки независимо от экрана
if (Array.isArray(saved.studyOrder)) {
    const restoredStudyOrder = saved.studyOrder.map(
        number => artworkMap.get(number)
    );

    if (
        restoredStudyOrder.length > 0 &&
        restoredStudyOrder.every(Boolean)
    ) {
        studyOrder = restoredStudyOrder;

        currentArtworkIndex = Math.min(
            Math.max(0, Number(saved.currentArtworkIndex) || 0),
            studyOrder.length - 1
        );
    }
}

if (Array.isArray(saved.quizQuestions)) {
    const restoredQuestions = saved.quizQuestions.map(
        number => artworkMap.get(number)
    );

    if (
        restoredQuestions.length > 0 &&
        restoredQuestions.every(artwork => artwork && artwork.hashint)
    ) {
        quizQuestions = restoredQuestions;

        currentQuestionIndex = Math.min(
            Math.max(0, Number(saved.currentQuestionIndex) || 0),
            quizQuestions.length - 1
        );

        quizScore = Number(saved.quizScore) || 0;
    }
}
            // Восстанавливаем очередь Review независимо от экрана
        if (Array.isArray(saved.reviewOrder)) {
            const restoredReviewOrder = saved.reviewOrder.map(
                number => artworkMap.get(number)
            );

            if (
                restoredReviewOrder.length === artworks.length &&
                restoredReviewOrder.every(Boolean)
            ) {
                reviewOrder = restoredReviewOrder;

                reviewIndex = Math.min(
                    Math.max(0, Number(saved.reviewIndex) || 0),
                    reviewOrder.length - 1
                );
            }
        }

        if (saved.mode === "study") {
            const restoredOrder = saved.studyOrder.map(
                number => artworkMap.get(number)
            );

            if (
                restoredOrder.length === 0 ||
                restoredOrder.some(artwork => !artwork)
            ) {
                return false;
            }

            studyOrder = restoredOrder;

            currentArtworkIndex = Math.min(
                Math.max(0, saved.currentArtworkIndex || 0),
                studyOrder.length - 1
            );

            showScreen("study");
            showArtwork();

            return true;
        }

        if (saved.mode === "quiz") {
            const restoredQuestions = saved.quizQuestions.map(
                number => artworkMap.get(number)
            );

            if (
                restoredQuestions.length === 0 ||
                restoredQuestions.some(artwork => !artwork || !artwork.hashint)
            ) {
                return false;
            }

                        quizQuestions = restoredQuestions;

            currentQuestionIndex = Math.min(
                Math.max(0, saved.currentQuestionIndex || 0),
                quizQuestions.length - 1
            );

            quizScore = Number(saved.quizScore) || 0;

            showScreen("quiz");
            showQuestion();

            return true;
        }

        if (saved.mode === "review") {
            showScreen("review");
            showReviewQuestion();

            return true;
        }

        return false;

    } catch (error) {
        console.error("Не удалось восстановить прогресс:", error);
        return false;
    }
}

let learnedArtworks = JSON.parse(
    localStorage.getItem("artLearnedArtworks") || "[]"
);

let quizHistory = JSON.parse(
    localStorage.getItem("artQuizHistory") || "[]"
);

let todayLearned = JSON.parse(
    localStorage.getItem("artTodayLearned") || '{"date":"","artworks":[]}'
);


// ==========================
// ЭКРАНЫ
// ==========================

function showScreen(name) {
    Object.values(screens).forEach(screen => {
        screen.classList.remove("active");
    });

    screens[name].classList.add("active");

    currentMode = name;

    if (name === "home") {
        $("welcomeView").hidden = false;
        $("modeBackView").hidden = true;
        $("modeView").hidden = true;
    }

    updateStats();
    saveProgress();
}


// ==========================
// ЗАГРУЗКА ПРОИЗВЕДЕНИЙ
// ==========================

async function loadArtworks() {
    try {
        const response = await fetch("data/artworks.json");

        if (!response.ok) {
            throw new Error("Не удалось загрузить artworks.json");
        }

        const data = await response.json();

        if (!Array.isArray(data) || data.length === 0) {
            throw new Error("Файл artworks.json пустой или имеет неправильный формат");
        }

        artworks = data.map(item => ({
    number: String(item.number),
    image: String(item.image || ""),
    author: String(item.author || ""),
    title: String(item.title || ""),
    style: String(item.style || ""),
    period: String(item.period || ""),
    country: String(item.country || ""),
    hint: String(item.hint ?? ""),
    hashint: Object.prototype.hasOwnProperty.call(item, "hint"),
    fieldOrder: Object.keys(item).filter(key =>
    ["author", "title", "country", "style", "period", "hint"].includes(key)
)
}));

                if (!restoreProgress()) {
            updateStats();
        }

        console.log(`Загружено произведений: ${artworks.length}`);

    } catch (error) {
        console.error(error);

        const description = document.querySelector(".welcome p");

        if (description) {
            description.textContent =
                "Ошибка загрузки произведений. Проверь файл data/artworks.json.";
        }
    }
}

// ==========================
// REVIEW — ФОРМИРОВАНИЕ ОТВЕТА
// ==========================

function formatReviewAnswer(artwork) {
    const fields = [
        { value: artwork.author, enabled: reviewSettings.author },
        { value: artwork.title, enabled: reviewSettings.title },
        { value: artwork.style, enabled: reviewSettings.style },
        { value: artwork.period, enabled: reviewSettings.period }
    ];

    const selectedFields = fields
        .filter(field => field.enabled && field.value?.trim())
        .map(field => field.value);

    // Если выбранные поля не дали ответа,
    // берём первое доступное поле по приоритету
    if (selectedFields.length === 0) {
        const fallback = fields.find(field => field.value?.trim());

        return fallback ? fallback.value : "";
    }

    return selectedFields.join(", ");
}

// REVIEW — ЧИСЛОВОЙ НОМЕР

function getReviewNumber(artwork) {
    return parseInt(artwork.number, 10);
}

// REVIEW — ГЕНЕРАЦИЯ ВАРИАНТОВ

function generateReviewOptions(correctArtwork) {
    const currentNumber = getReviewNumber(correctArtwork);
    const correctAuthor = (correctArtwork.author || "").trim().toLowerCase();

    let wrongAnswers = [];

    // Постепенно расширяем диапазон поиска
    for (let range = 15; range <= 305; range += 5) {
        const candidates = artworks.filter(artwork => {
            const number = getReviewNumber(artwork);
            const author = (artwork.author || "").trim().toLowerCase();

            return (
                artwork !== correctArtwork &&
                author !== "" &&
                author !== correctAuthor &&
                Math.abs(number - currentNumber) >= 4 &&
                Math.abs(number - currentNumber) <= range
            );
        });

        // Сортируем по близости к текущему произведению
        candidates.sort((a, b) =>
            Math.abs(getReviewNumber(a) - currentNumber) -
            Math.abs(getReviewNumber(b) - currentNumber)
        );

        // Выбираем трёх ближайших авторов без повторений
        const usedAuthors = new Set(
            correctAuthor ? [correctAuthor] : []
        );

        wrongAnswers = [];

        for (const artwork of candidates) {
            const author = artwork.author.trim().toLowerCase();

            if (usedAuthors.has(author)) continue;

            usedAuthors.add(author);
            wrongAnswers.push(artwork);

            if (wrongAnswers.length === 3) break;
        }

        if (wrongAnswers.length === 3) break;
    }

    if (wrongAnswers.length < 3) {
        throw new Error(
            `Недостаточно разных авторов для произведения №${currentNumber}`
        );
    }

    // Формируем четыре варианта
    const options = [
        correctArtwork,
        ...wrongAnswers
    ].map(artwork => ({
        artwork,
        answer: formatReviewAnswer(artwork),
        isCorrect: artwork === correctArtwork
    }));

    // Перемешиваем варианты
    for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
    }

    return options;
}

// ==========================
// REVIEW — ПЕРВЫЙ ВОПРОС
// ==========================

let reviewOrder = [];
let reviewIndex = 0;
let reviewAnswered = false;
let reviewHadMistake = false;


// ==============================
// REVIEW SETTINGS STATE
// ==============================

const REVIEW_SETTINGS_KEY = "art_review_settings_v1";

const defaultReviewSettings = {
    author: true,
    title: true,
    style: true,
    period: true
};

let reviewSettings = { ...defaultReviewSettings };

// Загружаем сохранённые настройки
try {
    const savedSettings = JSON.parse(
        localStorage.getItem(REVIEW_SETTINGS_KEY)
    );

    if (savedSettings) {
        reviewSettings = {
            author: savedSettings.author !== false,
            title: savedSettings.title !== false,
            style: savedSettings.style === true,
            period: savedSettings.period === true
        };
    }
} catch (error) {
    reviewSettings = { ...defaultReviewSettings };
}

// Автор или Название должны быть включены
if (!reviewSettings.author && !reviewSettings.title) {
    reviewSettings.author = true;
}

// Связываем настройки с переключателями
const reviewFieldToggles = {
    author: $("reviewAuthorToggle"),
    title: $("reviewTitleToggle"),
    style: $("reviewStyleToggle"),
    period: $("reviewPeriodToggle")
};

// Выставляем сохранённые состояния
function updateReviewToggles() {
    Object.entries(reviewFieldToggles).forEach(([field, toggle]) => {
        toggle.checked = reviewSettings[field];

        // Нельзя выключить последнее основное поле
        toggle.disabled =
            (field === "author" && !reviewSettings.title) ||
            (field === "title" && !reviewSettings.author);
    });
}

updateReviewToggles();

Object.entries(reviewFieldToggles).forEach(([field, toggle]) => {
    toggle.addEventListener("change", () => {
        reviewSettings[field] = toggle.checked;

        updateReviewToggles();

        localStorage.setItem(
            REVIEW_SETTINGS_KEY,
            JSON.stringify(reviewSettings)
        );

        if (reviewOrder.length > 0) {
            showReviewQuestion();
        }
    });
});


function startReview() {
    currentMode = "review";

    // Создаём очередь только при первом запуске
    if (reviewOrder.length === 0) {
        reviewOrder = [...artworks];

        for (let i = reviewOrder.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [reviewOrder[i], reviewOrder[j]] =
                [reviewOrder[j], reviewOrder[i]];
        }

        reviewIndex = 0;
    }

    showScreen("review");
    showReviewQuestion();
}

function showReviewQuestion() {
    const artwork = reviewOrder[reviewIndex];

    reviewAnswered = false;
    reviewHadMistake = false;

    // Изображение
    const image = $("reviewImage");
    image.src = artwork.image;
    image.alt = formatReviewAnswer(artwork);

    // Прогресс
    $("reviewCounter").textContent =
        `${reviewIndex + 1} / ${reviewOrder.length}`;

    $("reviewProgressBar").style.width =
        `${((reviewIndex + 1) / reviewOrder.length) * 100}%`;

    // Кнопки
    $("reviewPrev").disabled = reviewIndex === 0;
    $("reviewNext").disabled = true;

    // Генерируем варианты
    const options = generateReviewOptions(artwork);
    const container = $("reviewOptions");

    container.replaceChildren();

    options.forEach(option => {
        const button = document.createElement("button");

        button.className = "review-option";
        button.type = "button";
        button.textContent = option.answer;

                button.addEventListener("click", () => {
            if (reviewAnswered) return;

            if (option.isCorrect) {
                button.classList.add("correct");
                reviewAnswered = true;

                if (!reviewHadMistake) {
                    markArtworkLearned(artwork.number);
                }

                container.querySelectorAll("button").forEach(
                    answerButton => answerButton.disabled = true
                );

                $("reviewNext").disabled = false;
                saveProgress();

            } else {
                button.classList.add("wrong");
                reviewHadMistake = true;

                $("reviewNext").disabled = false;
                saveProgress();
            }
        });

        container.append(button);
    });

    saveProgress();
}

// ==========================
// REVIEW — НАВИГАЦИЯ
// ==========================

function nextReviewQuestion() {
    if (reviewIndex < reviewOrder.length - 1) {
        reviewIndex++;
        showReviewQuestion();
    } else {
        document.getElementById("reviewCard").hidden = true;

        document.getElementById("reviewCompleteCount").textContent =
            `${learnedArtworks.length} / ${artworks.length}`;

        document.getElementById("reviewComplete").hidden = false;
    }
}

function prevReviewQuestion() {
    if (reviewIndex > 0) {
        reviewIndex--;
        showReviewQuestion();
    }
}

$("reviewNext").addEventListener("click", nextReviewQuestion);
$("reviewPrev").addEventListener("click", prevReviewQuestion);

$("reviewCompleteBack").addEventListener("click", () => {
    $("reviewComplete").hidden = true;
    $("reviewCard").hidden = false;

    showReviewQuestion();
});

const EXAM_DATETIME = "2026-12-23T09:00:00+03:00";
const EXAM_HOURS_THRESHOLD = 48;

// ==============================
// REVIEW SETTINGS PANEL
// ==============================

const reviewSettingsButton = $("reviewSettingsButton");
const reviewSettingsPanel = $("reviewSettings");

reviewSettingsButton.addEventListener("click", () => {
    const isOpen = !reviewSettingsPanel.hidden;

    reviewSettingsPanel.hidden = isOpen;
    reviewSettingsButton.setAttribute(
        "aria-expanded",
        String(!isOpen)
    );
});

// ==========================
// СТАТИСТИКА
// ==========================

function getRussianPlural(number, forms) {
    const n = Math.abs(number) % 100;
    const lastDigit = n % 10;

    if (n >= 11 && n <= 14) return forms[2];
    if (lastDigit === 1) return forms[0];
    if (lastDigit >= 2 && lastDigit <= 4) return forms[1];

    return forms[2];
}

function getMoscowDate() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Moscow",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = Object.fromEntries(
        parts.map(part => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}`;
}

function getTodayLearnedData() {
    const today = getMoscowDate();

    if (
        todayLearned.date !== today ||
        !Array.isArray(todayLearned.artworks)
    ) {
        todayLearned = {
            date: today,
            artworks: []
        };

        localStorage.setItem(
            "artTodayLearned",
            JSON.stringify(todayLearned)
        );
    }

    return todayLearned;
}

function markArtworkLearnedToday(artworkNumber) {
    const data = getTodayLearnedData();
    const number = String(artworkNumber);

    if (!data.artworks.includes(number)) {
        data.artworks.push(number);

        localStorage.setItem(
            "artTodayLearned",
            JSON.stringify(data)
        );

        updateStats();
    }
}

function markArtworkLearned(artworkNumber) {
    const number = String(artworkNumber);

    const learnedNumbers = learnedArtworks.map(String);

    if (learnedNumbers.includes(number)) return;

    learnedArtworks.push(number);

    localStorage.setItem(
        "artLearnedArtworks",
        JSON.stringify(learnedArtworks)
    );

    markArtworkLearnedToday(number);
}

function getDaysUntilExam() {
    const today = getMoscowDate();
    const examDate = EXAM_DATETIME.slice(0, 10);

    const todayUTC = Date.parse(`${today}T00:00:00Z`);
    const examUTC = Date.parse(`${examDate}T00:00:00Z`);

    return Math.max(
        0,
        Math.ceil((examUTC - todayUTC) / 86400000)
    );
}

function updateExamCountdown() {
    const countdown = $("examCountdown");
    const label = $("examCountdownLabel");

    const remaining = new Date(EXAM_DATETIME).getTime() - Date.now();

    countdown.classList.remove("exam-finished");

    if (remaining <= 0) {
        countdown.textContent = "!!!";
        countdown.classList.add("exam-finished");
        label.textContent = "Экзамен позади!";
        return;
    }

    const hoursRemaining = remaining / 3600000;

    if (hoursRemaining <= EXAM_HOURS_THRESHOLD) {
        const hours = Math.ceil(hoursRemaining);

        countdown.textContent = hours;
        label.textContent = getRussianPlural(
            hours,
            ["Час до экзамена", "Часа до экзамена", "Часов до экзамена"]
        );
    } else {
        const days = getDaysUntilExam();

        countdown.textContent = days;
        label.textContent = getRussianPlural(
            days,
            ["День до экзамена", "Дня до экзамена", "Дней до экзамена"]
        );
    }
}

// ==========================
// СТАТИСТИКА
// ==========================

function updateStats() {
    $("learnedCount").textContent = learnedArtworks.length;

    updateExamCountdown();

    $("todayLearnedCount").textContent =
        getTodayLearnedData().artworks.length;
}
setInterval(updateStats, 60 * 1000);

// ==========================
// 1 РЕЖИМ. Карточки
// ==========================

function startStudy() {
    if (artworks.length === 0) return;

    // Создаём очередь только при первом запуске
    if (studyOrder.length === 0) {
        studyOrder = [...artworks];
        currentArtworkIndex = 0;
    }

    showArtwork();
    showScreen("study");
}

function showArtwork() {
    const artwork = studyOrder[currentArtworkIndex];

    const flip = $("artworkFlip");
    flip.classList.add("changing-artwork");
    flip.classList.remove("flipped");
    void flip.offsetWidth;

    createProgressCounter(
    $("studyCounter"),
    currentArtworkIndex + 1,
    artworks.length,
    page => {
        currentArtworkIndex = page - 1;
        showArtwork();
    }
);

    $("studyProgressBar").style.width =
    `${((currentArtworkIndex + 1) / studyOrder.length) * 100}%`;

    // Оборотная сторона: максимум 3 заполненных поля
const fieldLabels = {
    author: "AUTHOR",
    title: "TITLE",
    style: "STYLE",
    period: "PERIOD",
    hint: "HINT",
    country: "COUNTRY"
};

const fields = artwork.fieldOrder.map(key => [
    fieldLabels[key],
    artwork[key]
]);

const cardFields = $("artworkCardFields");
cardFields.replaceChildren();

const visibleFields = fields
    .filter(([label, value]) => value && value.trim() !== "")
    .slice(0, 3);

visibleFields.forEach(([label, value]) => {
    const fieldLabel = document.createElement("span");
    fieldLabel.className = "artwork-card-label";
    fieldLabel.textContent = label;

    const bubble = document.createElement("span");
    bubble.className = "artwork-card-bubble";
    bubble.textContent = value;

    cardFields.append(fieldLabel, bubble);
});

    // Лицевая сторона
    const imageContainer = $("artworkImage");
    imageContainer.replaceChildren();

    if (artwork.image) {
        const image = document.createElement("img");

        image.src = artwork.image;
        image.alt = artwork.title || `Произведение № ${artwork.number}`;

        image.style.maxWidth = "100%";
        image.style.maxHeight = "70vh";
        image.style.objectFit = "contain";
        image.style.display = "block";
        image.style.margin = "0 auto";

        image.onerror = () => {
            imageContainer.textContent = "Не удалось загрузить изображение";
        };

        imageContainer.appendChild(image);
        } else {
        imageContainer.textContent = "Изображение отсутствует";
    }
        flip.classList.remove("changing-artwork");
    saveProgress();
}

function revealArtwork() {
    const artwork = studyOrder[currentArtworkIndex];
    const details = $("artworkDetails");

    details.hidden = !details.hidden;

    $("revealButton").textContent = details.hidden
        ? "Показать информацию"
        : "Скрыть информацию";

        if (!details.hidden) {
        updateStats();
    }
}

function nextArtwork() {
    if (currentArtworkIndex < artworks.length - 1) {
        currentArtworkIndex++;
        showArtwork();
    } else {
        showScreen("home");
    }
}

function prevArtwork() {
    if (currentArtworkIndex > 0) {
        currentArtworkIndex--;
        showArtwork();
    }
}


// ==========================
// ПЕРЕМЕШИВАНИЕ
// ==========================

function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}

// ==========================
// 2 РЕЖИМ. Проверь себя
// ==========================

function startQuiz() {
    // Создаём очередь только при первом запуске
    if (quizQuestions.length === 0) {
        quizQuestions = artworks.filter(artwork => artwork.hashint);
        currentQuestionIndex = 0;
    }

    if (quizQuestions.length === 0) {
        console.warn("Нет произведений с полем hint");
        return;
    }

    showScreen("quiz");
    showQuestion();
}

function showQuestion() {
    const artwork = quizQuestions[currentQuestionIndex];

    $("prevQuestion").disabled = currentQuestionIndex === 0;

    createProgressCounter(
    $("questionCounter"),
    currentQuestionIndex + 1,
    quizQuestions.length,
    page => {
        currentQuestionIndex = page - 1;
        showQuestion();
    }
);

    $("progressBar").style.width =
    `${((currentQuestionIndex + 1) / quizQuestions.length) * 100}%`;

    $("questionText").textContent =
        "Помощь тебе под спойлерами";

    $("answerFeedback").textContent = "";
    $("nextQuestion").hidden = false;

    $("nextQuestion").textContent =
        currentQuestionIndex === quizQuestions.length - 1
            ? "Завершить изучение"
            : "Следующее произведение →";

        // Изображение

    let quizFrame = $("quizImageFrame");

    if (!quizFrame) {
        quizFrame = document.createElement("div");
        quizFrame.id = "quizImageFrame";

        quizFrame.style.width = "100%";
        quizFrame.style.height = "320px";
        quizFrame.style.display = "flex";
        quizFrame.style.alignItems = "center";
        quizFrame.style.justifyContent = "center";
        quizFrame.style.margin = "20px auto";

        const quizImage = document.createElement("img");
        quizImage.id = "quizArtworkImage";

        quizImage.style.width = "auto";
        quizImage.style.height = "240px";
        quizImage.style.maxWidth = "100%";
        quizImage.style.maxHeight = "100%";
        quizImage.style.objectFit = "contain";

        quizFrame.appendChild(quizImage);
        $("questionText").before(quizFrame);
    }

    const quizImage = $("quizArtworkImage");

    quizImage.src = artwork.image;
    quizImage.alt = `Произведение № ${artwork.number}`;

    // Пузыри с информацией

    const fields = [
    ["AUTHOR", artwork.author],
    ["TITLE", artwork.title],
    ["STYLE", artwork.style],
    ["PERIOD", artwork.period],
    ["COUNTRY", artwork.country],
    ["HINT", artwork.hint]
];

    const container = $("answerOptions");
    container.replaceChildren();

    fields
    .filter(([label, value]) => value && value.trim() !== "")
    .forEach(([label, value]) => {
        const bubble = document.createElement("button");
        bubble.className = "answer-option spoiler-bubble";

        const fieldLabel = document.createElement("span");
        fieldLabel.className = "artwork-card-label";
        fieldLabel.textContent = label;

        const content = document.createElement("span");
        content.className = "spoiler-content";
        content.textContent = value;

        bubble.append(fieldLabel, content);

        bubble.addEventListener("click", () => {
            bubble.classList.toggle("revealed");
        });

                container.appendChild(bubble);
    });
    saveProgress();
}

function nextQuestion() {
    currentQuestionIndex++;

    if (currentQuestionIndex < quizQuestions.length) {
        showQuestion();
    } else {
        showScreen("home");
    }
}

function prevQuestion() {
    if (currentQuestionIndex > 0) {
        currentQuestionIndex--;
        showQuestion();
    }
}

function finishQuiz() {
    const percentage = Math.round(
        (quizScore / quizQuestions.length) * 100
    );

    quizHistory.push({
        score: percentage,
        date: new Date().toISOString()
    });

    localStorage.setItem(
        "artQuizHistory",
        JSON.stringify(quizHistory)
    );

    $("resultScore").textContent =
        `${quizScore} / ${quizQuestions.length}`;

    $("resultMessage").textContent =
        `Правильных ответов: ${percentage}%`;

    updateStats();
    showScreen("result");
}

// ==========================
// КНОПКИ
// ==========================

$("startStudy").addEventListener("click", () => {
    $("welcomeView").hidden = true;
    $("modeBackView").hidden = false;
    $("modeView").hidden = false;
});

$("backToWelcome").addEventListener("click", () => {
    $("modeBackView").hidden = true;
    $("modeView").hidden = true;
    $("welcomeView").hidden = false;
});

$("studyButton").addEventListener("click", startStudy);
$("quizButton").addEventListener("click", startQuiz);

$("reviewButton").addEventListener("click", startReview);

$("nextArtwork").addEventListener("click", nextArtwork);
$("prevArtwork").addEventListener("click", prevArtwork);

$("nextQuestion").addEventListener("click", nextQuestion);
$("prevQuestion").addEventListener("click", prevQuestion);

$("retryQuiz").addEventListener("click", startQuiz);

document.querySelectorAll("[data-back]").forEach(button => {
    button.addEventListener("click", () => {
        showScreen("home");

        $("welcomeView").hidden = true;
        $("modeBackView").hidden = false;
        $("modeView").hidden = false;
    });
});

$("artworkFlip").addEventListener("click", () => {
    $("artworkFlip").classList.toggle("flipped");
});

function createProgressCounter(element, current, total, onJump) {
    element.replaceChildren();

    const wrapper = document.createElement("span");
    wrapper.className = "progress-counter";

    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = 1;
    input.max = total;
    input.value = current;
    input.setAttribute("aria-label", "Номер");

    const suffix = document.createElement("span");
suffix.className = "progress-counter-total";
suffix.textContent = `/ ${total}`;

    function applyValue() {
        const value = Number(input.value);

        if (
            Number.isInteger(value) &&
            value >= 1 &&
            value <= total
        ) {
            if (value !== current) {
                onJump(value);
            }
        } else {
            input.value = current;
        }
    }

    // Подтверждение при потере фокуса
    input.addEventListener("blur", applyValue);

    // Enter тоже закрывает клавиатуру и запускает blur
    input.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            input.blur();
        }
    });

    wrapper.append(input, suffix);
    element.appendChild(wrapper);
}

// ==========================
// ЗАПУСК
// ==========================

updateStats();
loadArtworks();