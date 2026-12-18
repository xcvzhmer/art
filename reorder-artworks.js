
const fs = require("fs");

const file = "data/artworks.json";

// Карточки, где HINT нужно поднять выше PERIOD
const hintCards = [
    52, 53, 54,
    56, 57, 58, 59,
    63, 64,
    68, 69, 70, 71, 72, 73, 74, 75,
    76, 77, 78, 79, 80, 81, 82, 83,
    86, 88, 89,
    91, 92, 93,
    96, 97,
    99, 100, 101, 102, 103
];

// Карточка, где COUNTRY нужно поднять выше PERIOD
const countryCards = [51];

function moveBefore(object, property, target) {
    const entries = Object.entries(object);

    const propertyEntry = entries.find(([key]) => key === property);
    const targetExists = entries.some(([key]) => key === target);

    if (!propertyEntry || !targetExists) {
        throw new Error(
            `Не найдены свойства ${property} или ${target}`
        );
    }

    const remaining = entries.filter(([key]) => key !== property);
    const targetIndex = remaining.findIndex(([key]) => key === target);

    remaining.splice(targetIndex, 0, propertyEntry);

    return Object.fromEntries(remaining);
}

function main() {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));

    if (!Array.isArray(data)) {
        throw new Error("artworks.json должен содержать массив");
    }

    const changes = [...hintCards, ...countryCards];
    const missing = changes.filter(number =>
        !data.some(item => Number(item.number) === number)
    );

    if (missing.length > 0) {
        throw new Error(`Не найдены карточки: ${missing.join(", ")}`);
    }

    const updated = data.map(item => {
        const number = Number(item.number);

        if (hintCards.includes(number)) {
            return moveBefore(item, "hint", "period");
        }

        if (countryCards.includes(number)) {
            return moveBefore(item, "country", "period");
        }

        return item;
    });

    const backup = file + ".bak";

    if (fs.existsSync(backup)) {
        throw new Error(
            "Резервная копия уже существует. Не перезаписываю её."
        );
    }

    fs.copyFileSync(file, backup);
    fs.writeFileSync(file, JSON.stringify(updated, null, 2) + "\n");

    console.log("Готово!");
    console.log("Изменено карточек:", changes.length);
    console.log("Резервная копия:", backup);
}

try {
    main();
} catch (error) {
    console.error("Ошибка:", error.message);
    process.exitCode = 1;
}