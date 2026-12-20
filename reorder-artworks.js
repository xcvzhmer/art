
const fs = require("fs");

const file = "data/artworks.json";
const backup = `${file}.backup`;

// true — только проверка, без записи в файл.
// false — применить изменения и создать резервную копию.
const DRY_RUN = false;

// ОКОНЧАТЕЛЬНЫЙ СПИСОК ПОДСКАЗОК
const hints = `
108. молодой красивый (в прайме)
109. молодой красивый автор + женщина
110. молодой красивый
111. столовка на перемене
112. самый фейм автор того времени
113. супер фейм
114. супер фейм
115. -
116. водяной папа в риме
117. лазерна епiляцiя
118. фейм голая женщина
119. очаровала обезглавила чучуть влюбленный взгляд
120. -
121. восхождение маши шансон
122. райская фейм женщина на вписке
123. другая фейм женщина + две версии (собака упала с кровати)
124. сожалеющая маша шансон
125. женятся
126. плаки плаки
127. тромплёй (до фотореализма)
128. иисус старший появился на свет
129. страшно но не суд
130. фейм женщина с ребенком
131. пара 2 супруга
132. полиптих братиков
133. простушка
134. наркомания + что делают на картине
135. наркомания + что кого
136. наркомания + что чего
137. не наркомания (еда vs не еда)
138. кто и где на картине
139. басня о незрячих
140. смотрим на руку и че в ней
141. ГРАВЮРА
142. ГРАВЮРА + святой не босх, церковный писатель
143. ГРАВЮРА + грустн
144. ггм (автор)
145. ггм + на картине философ, педагог
146. ггм + на картине философ, писатель
147. ггм + ГРАВЮРА + я и кто
148. фейм женщина с кем
149. интим
150. краш того времени
151. —
152. —
153. —
154. украли
155. флеш игра wasd и стрелочки дружат
156. —
157. —
158. —
159. —
160. в ноги падает стыдно
161. фейм голая женщина
162. доктор галлюцинация
163. кто и что делает
164. —
165. —
166. —
167. болезнь пизды
168. в руках у неё, пьёт
169. —
170. —
171. —
172. —
173. не знаю как запомнить дюрстеде :(
174. буквально что это
175. еле ходит
176. буквально кто это
177. —
178. —
179. —
180. кушают утрам
181. —
182. лудоманы
183. легче скип
184. утонули на нг
185. снова маша шансон извиняется
186. весёлые родственники
187. философ которого мы рисовали гипс
188. —
189. пизданул как ... (и он умер)
190. СЛОВО ПАЦАНА ДАДИМ ЧТО МАРАТА НЕ ЗАБУДЕМ
191. —
192. много версий расцветок
193. привереда
194. пумупмпумп
195. :з
196. БУКВАЛЬНО
197. —
198. египетская царица
199. пумупмпупм
200. —`;

const NUMBER_OFFSET = 4;

// Разбираем весь список, включая прочерки.
function parseHints(text) {
    const result = new Map();

    for (const line of text.split(/\r?\n/)) {
        const match = line.match(/^\s*(\d+)\.\s*(.*?)\s*$/);
        if (!match) continue;

        const displayNumber = Number(match[1]);
        const jsonNumber = String(displayNumber - NUMBER_OFFSET);
        const hint = match[2];

        if (result.has(jsonNumber)) {
            throw new Error(`Повторяется номер ${displayNumber}`);
        }

        result.set(jsonNumber, {
            displayNumber,
            hint,
            preserve: hint === "—" || hint === "-"
        });
    }

    return result;
}

// Перемещаем свойство hint сразу после style.
function reorderHint(item) {
    const entries = Object.entries(item);
    const hintEntry = entries.find(([key]) => key === "hint");

    if (!hintEntry) {
        throw new Error(`У карточки ${item.number} нет свойства hint`);
    }

    const remaining = entries.filter(([key]) => key !== "hint");
    const styleIndex = remaining.findIndex(([key]) => key === "style");

    const targetIndex = styleIndex !== -1
        ? styleIndex + 1
        : remaining.length;

    remaining.splice(targetIndex, 0, hintEntry);

    return Object.fromEntries(remaining);
}

function main() {
    const original = fs.readFileSync(file, "utf8");
    const data = JSON.parse(original);

    if (!Array.isArray(data)) {
        throw new Error("artworks.json должен содержать массив");
    }

    const hintsMap = parseHints(hints);
    const numbers = data.map(item => String(item.number));

    // Проверяем уникальность номеров карточек.
    if (new Set(numbers).size !== numbers.length) {
        throw new Error("В JSON обнаружены повторяющиеся номера карточек");
    }

    // Проверяем, что список содержит все номера от 108 до 200.
    if (hintsMap.size !== 93) {
        throw new Error(
            `В списке должно быть 93 номера, найдено: ${hintsMap.size}`
        );
    }

    for (let displayNumber = 108; displayNumber <= 200; displayNumber++) {
        const jsonNumber = String(displayNumber - NUMBER_OFFSET);

        if (!hintsMap.has(jsonNumber)) {
            throw new Error(
                `В списке отсутствует номер ${displayNumber}`
            );
        }
    }

    // Проверяем наличие каждой карточки, включая прочерки.
    const missing = [...hintsMap.keys()].filter(number =>
        !numbers.includes(number)
    );

    if (missing.length) {
        throw new Error(
            `Не найдены карточки JSON: ${missing.join(", ")}`
        );
    }

    const originalByNumber = new Map(
        data.map(item => [String(item.number), item])
    );

    // Формируем будущий JSON.
    const updated = data.map(item => {
        const number = String(item.number);
        const entry = hintsMap.get(number);

        if (!entry || entry.preserve) {
            return item;
        }

        return reorderHint({
            ...item,
            hint: entry.hint
        });
    });

    const updatedByNumber = new Map(
        updated.map(item => [String(item.number), item])
    );

    // ПРОВЕРКА ФАКТИЧЕСКОГО РЕЗУЛЬТАТА
    console.log("\n========== ПРОВЕРКА ПОДСКАЗОК ==========\n");

    let newHintCount = 0;
    let preservedCount = 0;

    for (const [jsonNumber, entry] of hintsMap) {
        const result = updatedByNumber.get(jsonNumber);
        const originalItem = originalByNumber.get(jsonNumber);

        if (entry.preserve) {
            if (result.hint !== originalItem.hint) {
                throw new Error(
                    `Карточка ${jsonNumber}: прочерк не сохранил старую подсказку`
                );
            }

            preservedCount++;

            console.log(
                `Список ${entry.displayNumber} → JSON ${jsonNumber}:`,
                `ПРОЧЕРК — сохранено: ${JSON.stringify(result.hint)}`
            );

        } else {
            if (result.hint !== entry.hint) {
                throw new Error(
                    `Карточка ${jsonNumber}: подсказка не совпадает со списком`
                );
            }

            newHintCount++;

            console.log(
                `Список ${entry.displayNumber} → JSON ${jsonNumber}:`,
                result.hint
            );
        }
    }

    console.log("\n========== ИТОГ ==========");
    console.log("Всего карточек в JSON:", updated.length);
    console.log("Всего номеров в списке:", hintsMap.size);
    console.log("Новых подсказок:", newHintCount);
    console.log("Прочерков (сохранено старых):", preservedCount);
    console.log("Проверка соответствия: УСПЕШНО");

    // В режиме проверки файл не изменяется.
    if (DRY_RUN) {
        console.log("\nDRY RUN: файл НЕ изменён.");
        return;
    }

    // Запись с резервной копией.
    if (fs.existsSync(backup)) {
        throw new Error(
            `Резервная копия уже существует: ${backup}`
        );
    }

    const output = JSON.stringify(updated, null, 2) + "\n";

    fs.copyFileSync(file, backup);
    fs.writeFileSync(file, output);

    console.log("\nГотово! Подсказки записаны.");
    console.log("Резервная копия:", backup);
}

try {
    main();
} catch (error) {
    console.error("\nОШИБКА:", error.message);
    process.exitCode = 1;
}