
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
            info: String(item.info || ""),
            image: String(item.image || "")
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

    const numberElement = $("artworkNumber");

numberElement.replaceChildren();
numberElement.append("ПРОИЗВЕДЕНИЕ № ");

const spoiler = document.createElement("span");
spoiler.className = "spoiler";
spoiler.textContent = artwork.number;
spoiler.title = "Нажми, чтобы раскрыть";

spoiler.onclick = () => {
    spoiler.classList.toggle("revealed");
};

numberElement.appendChild(spoiler);

    $("artworkTitle").textContent =
        "Попробуй вспомнить";

    $("artworkAuthor").textContent = "";

    $("artworkDetails").textContent = artwork.info;
    $("artworkDetails").hidden = true;

    $("revealButton").textContent = "Показать информацию";

    const imageContainer = $("artworkImage");
    imageContainer.replaceChildren();

    if (artwork.image) {
        const image = document.createElement("img");

        image.src = artwork.image;
        image.alt = `Произведение № ${artwork.number}`;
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
// ТЕСТ
// ==========================

function startQuiz() {
    if (artworks.length < 4) return;

    quizQuestions = shuffle(artworks).slice(
        0,
        Math.min(QUIZ_LENGTH, artworks.length)
    );

    currentQuestionIndex = 0;
    quizScore = 0;

    showScreen("quiz");
    showQuestion();
}

function showQuestion() {
    questionAnswered = false;

    const artwork = quizQuestions[currentQuestionIndex];

    $("questionCounter").textContent =
        `ВОПРОС ${currentQuestionIndex + 1} / ${quizQuestions.length}`;

    $("progressBar").style.width =
        `${(currentQuestionIndex / quizQuestions.length) * 100}%`;

    $("questionText").textContent =
        "Какое описание соответствует этому изображению?";

    $("answerFeedback").textContent = "";
    $("nextQuestion").hidden = true;

    // Фотография произведения

    let quizImage = $("quizArtworkImage");

    if (!quizImage) {
        quizImage = document.createElement("img");
        quizImage.id = "quizArtworkImage";

        quizImage.style.display = "block";
        quizImage.style.maxWidth = "100%";
        quizImage.style.maxHeight = "320px";
        quizImage.style.objectFit = "contain";
        quizImage.style.margin = "20px auto";

        $("questionText").before(quizImage);
    }

    quizImage.src = artwork.image;
    quizImage.alt = `Произведение № ${artwork.number}`;

    // Варианты ответов

    const wrongAnswers = shuffle(
        artworks.filter(item => item.number !== artwork.number)
    ).slice(0, 3);

    const options = shuffle([
        artwork,
        ...wrongAnswers
    ]);

    const container = $("answerOptions");
    container.replaceChildren();

    options.forEach(option => {
        const button = document.createElement("button");

        button.className = "answer-option";
        button.textContent = option.info;
button.dataset.correct = String(option.number === artwork.number);

        button.addEventListener("click", () => {
            checkAnswer(button, option.number, artwork.number);
        });

        container.appendChild(button);
    });
}

function checkAnswer(button, selectedNumber, correctNumber) {
    if (questionAnswered) return;

    questionAnswered = true;

    const buttons = $("answerOptions").querySelectorAll("button");

    buttons.forEach(item => {
        item.disabled = true;

        if (item.dataset.correct === "true") {
    item.classList.add("correct");
}
    });

    if (selectedNumber === correctNumber) {
        quizScore++;

        $("answerFeedback").textContent = "Верно!";
        $("answerFeedback").className = "answer-feedback correct";
    } else {
        button.classList.add("incorrect");

        $("answerFeedback").textContent =
            `Неверно. Правильный ответ: № ${correctNumber}`;

        $("answerFeedback").className = "answer-feedback incorrect";
    }

    $("progressBar").style.width =
        `${((currentQuestionIndex + 1) / quizQuestions.length) * 100}%`;

    $("nextQuestion").hidden = false;

    $("nextQuestion").textContent =
        currentQuestionIndex === quizQuestions.length - 1
            ? "Завершить тест"
            : "Следующий вопрос →";
}

function nextQuestion() {
    currentQuestionIndex++;

    if (currentQuestionIndex < quizQuestions.length) {
        showQuestion();
    } else {
        finishQuiz();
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

$("revealButton").addEventListener("click", revealArtwork);

$("nextArtwork").addEventListener("click", nextArtwork);
$("prevArtwork").addEventListener("click", prevArtwork);

$("nextQuestion").addEventListener("click", nextQuestion);

$("retryQuiz").addEventListener("click", startQuiz);

document.querySelectorAll("[data-back]").forEach(button => {
    button.addEventListener("click", () => {
        showScreen("home");
    });
});


// ==========================
// ЗАПУСК
// ==========================

updateStats();
loadArtworks();