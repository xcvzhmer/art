
const fs = require("fs");

const file = "data/artworks.json";

// ВСТАВЬ СЮДА СПИСОК ПОДСКАЗОК
// Формат: 108. текст подсказки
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
163. молодушка
164. —
165. —
166. —
167. болезнь пизды
168. дающая?
169. —
170. —
171. —
172. —
173. не знаю как запомнить дюрстеде :(
174. шо вижу то пою
175. вера
176. шо вижу то пою
177. —
178. —
179. —
180. кушають утрам
181. —
182. лудоманы
183. чтонаху
184. утонули
185. снова маша шансон извиняется
186. счастливые) такие)
187. философ которого мы рисовали гипс
188. —
189. пизданул как ...
190. СЛОВО ПАЦАНА ДАДИМ ЧТО МАРАТА НЕ ЗАБУДЕМ
191. —
192. много версий расцветок
193. деловая колбаса
194. пумупмпумп
195. мы на прошлый новыйгод :з
196. шо вижу то пою
197. —
198. египтянка штоль
199. пумупмпупм
200. —`;

// Номер карточки в списке Маши отличается от number в JSON на 4.
const NUMBER_OFFSET = 4;

function parseHints(text) {
    const result = new Map();

    for (const line of text.split(/\r?\n/)) {
        const match = line.match(/^\s*(\d+)\.\s*(.*?)\s*$/);

        if (!match) continue;

        const displayNumber = Number(match[1]);
        const hint = match[2];

        // Прочерк означает: карточку вообще не менять.
        if (hint === "—" || hint === "-") continue;

        const jsonNumber = displayNumber - NUMBER_OFFSET;

        if (result.has(jsonNumber)) {
            throw new Error(`Повторяется номер карточки ${displayNumber}`);
        }

        result.set(jsonNumber, hint);
    }

    return result;
}

function reorderHint(item) {
    const entries = Object.entries(item);
    const hintEntry = entries.find(([key]) => key === "hint");

    if (!hintEntry) {
        throw new Error(`У карточки ${item.number} нет свойства hint`);
    }

    const remaining = entries.filter(([key]) => key !== "hint");

    const styleIndex = remaining.findIndex(([key]) => key === "style");
    const periodIndex = remaining.findIndex(([key]) => key === "period");

    let targetIndex;

    if (String(hintEntry[1] ?? "").trim() !== "") {
        targetIndex = styleIndex !== -1
            ? styleIndex + 1
            : periodIndex !== -1
                ? periodIndex
                : remaining.length;
    } else {
        targetIndex = remaining.length;
    }

    remaining.splice(targetIndex, 0, hintEntry);

    return Object.fromEntries(remaining);
}

function main() {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));

    if (!Array.isArray(data)) {
        throw new Error("artworks.json должен содержать массив");
    }

    const hintsMap = parseHints(hints);

    const missing = [...hintsMap.keys()].filter(number =>
        !data.some(item => Number(item.number) === number)
    );

    if (missing.length) {
        throw new Error(
            `Не найдены карточки JSON: ${missing.join(", ")}`
        );
    }

    const updated = data.map(item => {
        const number = Number(item.number);

        if (hintsMap.has(number)) {
            item = {
                ...item,
                hint: hintsMap.get(number)
            };
        }

        return reorderHint(item);
    });

    fs.writeFileSync(file, JSON.stringify(updated, null, 2) + "\n");

    console.log("Готово!");
    console.log("Новых подсказок записано:", hintsMap.size);
    console.log("Всего карточек обработано:", updated.length);
}

try {
    main();
} catch (error) {
    console.error("Ошибка:", error.message);
    process.exitCode = 1;
}