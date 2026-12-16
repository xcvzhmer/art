
let artworks = [];
let studyOrder = [];

const $ = (id) => document.getElementById(id);

const screens = {
    home: $("homeScreen"),
    study: $("studyScreen"),
    quiz: $("quizScreen"),
    result: $("resultScreen")
};

const QUIZ_LENGTH = 10;

let currentArtworkIndex = 0;
let quizQuestions = [];
let currentQuestionIndex = 0;
let quizScore = 0;
let questionAnswered = false;

let learnedArtworks = JSON.parse(
    localStorage.getItem("artLearnedArtworks") || "[]"
);

let quizHistory = JSON.parse(
    localStorage.getItem("artQuizHistory") || "[]"
);


// ==========================
// ЭКРАНЫ
// ==========================

function showScreen(name) {
    Object.values(screens).forEach(screen => {
        screen.classList.remove("active");
    });

    screens[name].classList.add("active");
    updateStats();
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
    hashint: Object.prototype.hasOwnProperty.call(item, "hint")
}));

        const description = document.querySelector(".welcome p");

        if (description) {
            description.textContent =
                `${artworks.length} произведений. Изучай, запоминай, проверяй себя.`;
        }

        updateStats();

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
// СТАТИСТИКА
// ==========================

function updateStats() {
    $("learnedCount").textContent = learnedArtworks.length;
    $("quizCount").textContent = quizHistory.length;

    if (quizHistory.length === 0) {
        $("bestScore").textContent = "—";
        return;
    }

    const scores = quizHistory
    .map(item => Number(item.score))
    .filter(score => Number.isFinite(score) && score >= 0 && score <= 100);

const best = scores.length ? Math.max(...scores) : null;

$("bestScore").textContent = best === null ? "—" : `${best}%`;
}


// ==========================
// ИЗУЧЕНИЕ
// ==========================

function startStudy() {
    if (artworks.length === 0) return;

    studyOrder = shuffle(artworks);
currentArtworkIndex = 0;

    showArtwork();
    showScreen("study");
}

function showArtwork() {
    const artwork = studyOrder[currentArtworkIndex];

    $("studyCounter").textContent =
        `${currentArtworkIndex + 1} / ${artworks.length}`;

    // Сброс переворота карточки
    $("artworkFlip").classList.remove("flipped");

    // Оборотная сторона: максимум 3 заполненных поля
    const fields = [
        ["AUTHOR", artwork.author],
        ["TITLE", artwork.title],
        ["STYLE", artwork.style],
        ["PERIOD", artwork.period],
        ["HINT", artwork.hint]
    ];

    const cardFields = $("artworkCardFields");
    cardFields.replaceChildren();

    fields
        .filter(([label, value]) => value && value.trim() !== "")
        .slice(0, 3)
        .forEach(([label, value]) => {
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
}

function revealArtwork() {
    const artwork = studyOrder[currentArtworkIndex];
    const details = $("artworkDetails");

    details.hidden = !details.hidden;

    $("revealButton").textContent = details.hidden
        ? "Показать информацию"
        : "Скрыть информацию";

    if (!details.hidden) {
        const number = artwork.number;

        if (!learnedArtworks.includes(number)) {
            learnedArtworks.push(number);

            localStorage.setItem(
                "artLearnedArtworks",
                JSON.stringify(learnedArtworks)
            );
        }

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
// ВТОРОЙ РЕЖИМ ИЗУЧЕНИЯ
// ==========================

function startQuiz() {
    quizQuestions = shuffle(
        artworks.filter(artwork => artwork.hashint)
    );

    if (quizQuestions.length === 0) {
        console.warn("Нет произведений с полем hint");
        return;
    }

    currentQuestionIndex = 0;

    showScreen("quiz");
    showQuestion();
}

function showQuestion() {
    const artwork = quizQuestions[currentQuestionIndex];

    $("prevQuestion").disabled = currentQuestionIndex === 0;

    $("questionCounter").textContent =
        `ПРОИЗВЕДЕНИЕ ${currentQuestionIndex + 1} / ${quizQuestions.length}`;

    $("progressBar").style.width =
        `${(currentQuestionIndex / quizQuestions.length) * 100}%`;

    $("questionText").textContent =
        "Что ты помнишь об этом произведении?";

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

$("startStudy").addEventListener("click", startStudy);
$("studyButton").addEventListener("click", startStudy);

$("quizButton").addEventListener("click", startQuiz);

$("nextArtwork").addEventListener("click", nextArtwork);
$("prevArtwork").addEventListener("click", prevArtwork);

$("nextQuestion").addEventListener("click", nextQuestion);
$("prevQuestion").addEventListener("click", prevQuestion);

$("retryQuiz").addEventListener("click", startQuiz);

document.querySelectorAll("[data-back]").forEach(button => {
    button.addEventListener("click", () => {
        showScreen("home");
    });
});

$("artworkFlip").addEventListener("click", () => {
    $("artworkFlip").classList.toggle("flipped");
});

// ==========================
// ЗАПУСК
// ==========================

updateStats();
loadArtworks();