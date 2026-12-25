# Transformers: нормализация товаров

Transformers переводят пять несовместимых прайс-листов в одну модель шин и
дисков. Они не загружают данные и не сохраняют каталог: их граница — чистое
синхронное преобразование raw object/rows в массив plain objects.

Сеть и форматы источников описаны в
[Получении данных поставщиков](./supplier-adapters.md), а серверная сборка
результата — в [Создании snapshot](../06-catalog-sync/yandex-catalog-sync.md).

## Статус кода

### ACTIVE production

Реализации находятся в:

- `src/services/suppliers/shinservice/transformers.js`;
- `src/services/suppliers/semisotnov/transformers.js`;
- `src/services/suppliers/4tochki/transformers.js`;
- `src/services/suppliers/ShinaSu/transformers.js`;
- `src/services/suppliers/Vershina/transformers.js`.

`yandex/catalog-sync/src/suppliers/transforms.js` не копирует эту логику, а
реэкспортирует те же функции под supplier-specific именами. `esbuild` включает
их в Node.js bundle Cloud Function. Поэтому эти frontend-каталоги файлов,
несмотря на путь `src/`, являются единым production source of truth для
нормализации snapshot.

Браузерного оркестратора в репозитории нет: нет `supplierOrchestrator.js`,
`*/index.js` и `*/request.js`. Трансформеры вызывает только облачный `loadAll.js`.

### HELPERS

- `src/config/stores.js` — реестр профилей магазина: имя, телефон, списки брендов, `tyreMargins` и `discMargin`;
- `src/services/dataTransformers.js` — `getMargin(brand, storeId?)` и `getDiscMargin(storeId?)` читают профиль, `calculateSellingPrice` считает цену;
- `src/services/suppliers/shared/brandCanonical.js` — `BRAND_CANON`, `resolveCanonicalBrand`, `collectUnknownBrands`;
- `src/services/suppliers/shared/modelCanonical.js` — `resolveCanonicalTyreModel`, `collectUnknownTyreModels`; справочники в `shared/tyreModelCatalog/<brand>/summer|winter.js`;
- `src/services/suppliers/shared/finalizeTyreIdentity.js` — `finalizeTyreIdentity`, единственная запись имени каталога шины;
- `src/services/suppliers/shared/deriveModel.js` — model/title helpers;
- локальные `parse*`, `normalize*`, `clean*` внутри transformer-файлов —
  supplier-specific helpers для размера, сезона, модели и типа диска. Написание бренда задаёт общий канон.

`supplier-proxy` не участвует в преобразовании и не является путем cloud
catalog-sync. Он нужен браузерному legacy-коду и URL изображений.

## Общий поток

```mermaid
flowchart LR
    Raw[JSON object / XML object / XLSX rows]
    Raw --> V[проверка корневой структуры]
    V --> F[filter, если источник смешанный]
    F --> M[map каждой позиции]
    M --> N[brand/model/size/type normalization]
    N --> P[цена и наценка]
    P --> Items["CatalogItem[]"]
    Items --> SV[валидация snapshot в браузере]
```

Важное разделение обязанностей:

1. supplier transformer делает предметное сопоставление полей;
2. `snapshotCommands.js` решает `replace/keepPrevious/purge`;
3. браузерный `catalogSnapshotValidation.js` выполняет строгую wire-валидацию и
   консервативную повторную нормализацию перед IndexedDB.

## Контракт экспортируемых функций

У каждого поставщика есть:

```js
transformTyres(rawData: unknown, storeId?: string): TireItem[]
transformDiscs(rawData: unknown, storeId?: string): DiscItem[]
```

**Роль.** Проверить ожидаемый корневой массив, затем сопоставить каждую запись с
общей моделью. `storeId` задаёт профиль маржи из `src/config/stores.js`;
`catalog-sync` передаёт `STORE_ID` / `getStoreId()`. Без аргумента helpers
падают на профиль `ElistaIvanor`.

**Async.** Нет: обе функции синхронные.

**Side effects.** Сети, storage и мутации raw нет. Функции создают новые
массивы и объекты. ШинаСу один раз за прогон категории пишет `console.warn`,
если пропущены строки без обязательного поля: счётчик и имя поля, без самих
строк и URL. Остальные трансформеры не логируют.

**Transaction/commit boundary.** Отсутствует. Результат существует только в
памяти. Commit появляется намного позже — при одной IndexedDB-транзакции на
клиенте.

**Callers.**

- ACTIVE: `yandex/catalog-sync/src/suppliers/loadAll.js` через реэкспорты
  `transforms.js`. Сразу после `transform`, только для шин, `loadSupplierData`
  вызывает `finalizeTyreIdentity`. Title трансформера — черновик. При применении
  снимка то же имя ещё раз записывает браузерный `normalizeTire`.

**Callees.** `resolveCanonicalBrand`, `resolveCanonicalTyreModel` (только шины), общие price/model helpers и локальные parser/normalizer-функции.

**Ошибки.** При неверной корневой структуре бросается supplier-specific `Error`.
Ошибка внутри преобразования строки отклоняет всю категорию, а в active
адаптере — всего поставщика. Поэлементного карантина нет, кроме ШинаСу: строка
без обязательного поля пропускается, а битая структура и сеть по-прежнему
отклоняют поставщика целиком. У остальных четырёх поставщиков поэлементного
карантина нет.

**Гарантии и ограничения.**

- успешный результат — массив plain objects;
- `id` строится как `<supplierKey>_<upstream code>`, что снижает риск коллизий
  между поставщиками;
- transformer не гарантирует тип каждого числового поля: некоторые источники
  оставляют strings; браузерная wire-валидация приводит допустимые числа;
- transformer не проверяет уникальность `id`; это делает snapshot validator;
- неизвестные значения часто превращаются в `null`, `''`, `0` либо остаются как
  raw — политика неоднородна и зависит от поставщика.

## Общая выходная модель

### Шина

```js
{
  id, code, supplier,
  brand, model, title, sizeTitle,
  width, profile, diameter,
  season, spikes, runflat?,
  loadIndex, speedIndex,
  amount,
  price, websitePrice?, sellingPrice,
  photoUrl
}
```

Ожидаемые значения после клиентской валидации: `season` — `'s' | 'w' | null`,
`spikes`/`runflat` — boolean или `null`, diameter — `R16`, `R13C`, `R17.5` и
подобные однозначные формы. `loadIndex` и `speedIndex` в строку каталога пишет `finalizeTyreIdentity`, не каждый трансформер.

### Имя каталога шины

Модуль: `src/services/suppliers/shared/finalizeTyreIdentity.js`.

`finalizeTyreIdentity(item)` — единственное место, которое записывает имя каталога в строку шины. Канон бренда в трансформере остаётся до `getMargin`: маржа зависит от display. Канон модели в трансформере тоже можно оставить, повторный вызов идемпотентен. Отдельную формулу title в пяти трансформерах не заводят: черновик finalize затирает.

Один и тот же вызов:

- облако: `loadSupplierData`, сразу после `supplier.transform`, только массив `tyres`;
- браузер: конец `normalizeTire`, после нормализации `season`. `normalizeCommonCatalogItem` к этому моменту уже подрезал `brand`, `model` и `title`.

Диски функция не обрабатывает.

В строку пишется:

- `brand` — `display` из `resolveCanonicalBrand`;
- `model` — `display` из `resolveCanonicalTyreModel(model, { brand: уже канонический, season })` для брендов со справочником (Ikon, Yokohama, Pirelli, Formula, …);
- `loadIndex` и `speedIndex` — уже лежащие поля, иначе один разбор хвоста сырого title через `resolveCatalogLoadIndex` / `resolveCatalogSpeedIndex`. Если черновик заканчивается словом «год», разбор смотрит на индекс перед этим словом;
- `title` — `{brand} {model} {нагрузка}{скорость}` без пробела между индексами: `Ikon Character Eco 88H`. Пустой индекс в хвост не подставляется. Если черновик заканчивается словом «год», оно остаётся последним: `Yokohama V105T 105T год`. По этому слову в имени видно, что резина старая. Индекс читается с токена перед «год», буква скорости и нагрузка не теряются.

`sizeTitle`, ширина, профиль и диаметр в title не склеиваются: размер идёт отдельной строкой под именем. У Форточек `height` по-прежнему пишется в `profile`. Скобки вроде `(Nordman SX3)` и «Tyres» не входят в title, если справочник знает это написание. `Nordman SX3` как отдельная модель остаётся `Nordman SX3`.

Повторный вызов по уже готовой строке ничего не меняет. Карточка, модалка, корзина и группировка это имя не собирают и справочник алиасов не вызывают.

**Тесты:** `finalizeTyreIdentity.test.js`, `loadAll.test.js`.

### Диск

```js
{
  id, code, supplier,
  brand, model, title, sizeTitle,
  diameter, width, pn, pcd, et, cb,
  diskType, color,
  amount,
  price, websitePrice?, sellingPrice,
  photoUrl
}
```

После wire-валидации `diskType` допускает только `Литой`, `Штампованный` или
`null`; геометрические поля — number/null.

## Пошаговая нормализация по поставщикам

### Шинсервис

**Input.** `rawData.tyre[]` и `rawData.disk[]` из двух JSON.

**Шины.**

1. Проверить `rawData.tyre`.
2. Нормализовать diameter: начальную `r` в `R`, конечную `c` в `C`.
3. Trim модели через `normalizeModelText`; `applyRunflatToModelText` выставляет
   `runflat` и снимает маркеры Run Flat / RF из `model` до канона (см. общий helper).
4. Собрать черновик title из brand/model/load/speed и `sizeTitle`. Итоговое имя запишет `finalizeTyreIdentity`.
5. Рассчитать brand margin и selling price.
6. Выбрать остаток `amountDetailed[0]?.total ?? amountTotal`.

**Диски.** Строка diameter вида `16 / 6.5J` разбирается в `R16` и `6.5`;
`type` делится на тип/цвет, `Стальной` становится `Штампованный`. Поле `brand`
и у шин, и у дисков — `display` из `resolveCanonicalBrand`.

**Ограничения.** `tyre.diameter.replace` и `diameterString.match` предполагают
строки. Неожиданный `null` приведёт к исключению. Нераспознанная геометрия диска
даёт `undefined` в полях и неполный `sizeTitle`, но сама по себе не бросает.

### Семисотнов

**Input.** XML objects:
`Выгрузка_Шины.Шина[]` и `Выгрузка_Диски.Диск[]`.

Это наиболее насыщенная очистка:

- понимает metric, flotation, `R` и дефисные размеры;
- из названия убирает размер, «шип.», «без шипа», «нешипуемая», «б/к», «кам.» и повтор бренда;
- код из поля `Модель` не режется, даже если он похож на индекс (`V107`, `V105S`, `AE51H`, `H750A`, `TS 830P`). По сверке прайса такой хвост не является индексом: индекс — отдельный токен `Наименование`;
- индекс — последний токен вида `91H`, `104Q`, `118/115Q` в `Наименование`. Метки после него (`RF`, `XL`, `Белая надпись`, `8PR`, `EC`) его не закрывают. Слово «год» индексом не считается и остаётся в конце имени. `Т` → `T`, `Н` → `H`. Отдельных полей `loadIndex` / `speedIndex` transform не пишет: их снимает `finalizeTyreIdentity` с хвоста title, глядя на токен перед «год». Если в строке нет такого токена, индекс пустой, вторая цифра или буква не дописывается;
- в карточку берётся очищенное `Модель`. `Наименование` подставляет модель только когда поле пустое: более длинный хвост (страна, `б/к`, OE, размер) к коду не приклеивается. После сборки кандидата модели `applyRunflatToModelText` (флаг из сырых полей + маркеры в строке модели); `RF10` / `RF11` не режутся;
- бренд шин и дисков берёт из общего канона;
- слово «год» из `Наименование` остаётся в имени каталога после бренда, модели и индекса (`Hankook H750A 108V год`). Размер в это имя не входит;
- декодирует базовые HTML entities у дисков;
- удаляет из модели диска размер, PCD, ET, DIA, артикулы и повтор бренда;
- определяет stamped/литой по allowlist брендов.

- `runflat`: `RUNFLAT` / `Run Flat` в `Модель` или `Наименование`, либо
  отдельный токен `RF` в этих полях; иначе `false` (`runflatFromSupplierText`).

**Ограничения.** `parseSeason(season)` и `parseSpikes(spikes)` вызывают
`.includes` без null guard. Неизвестный размер не бросает, но даёт
`width: 0`, `profile: 0`, `diameter: ''`; позднее validator преобразует
неоднозначные значения в `null` с warning.

### Форточки

**Input.** Один JSON: `tires[]` и `rims[]`.

- бренд шин и дисков проходит через общий канон;
- `rest_krd` понимает number, numeric string и «более N»;
- diameter шин очищает от `Z`, а ведущий дефис заменяет на `R`;
- runflat в колонке — по `ДА`; итог и срез `model` через `applyRunflatToModelText`;
- для дисков собирает цвет из `color` и `rim_base_color`;
- selling price дисков — `calculateSellingPrice(price_krd, discMargin)` профиля магазина (Иванор: 20).

**Ограничение.** Любое season, отличное от точной строки `Зимняя`, становится
летним; любое thorn, отличное от `Да`, становится `false`.

### ШинаСу

**Input.** Плоский `object[]` первого XLSX-листа.

Один raw-массив используется дважды:

- шины: только строки с группой `Легковые шины` и непустым `Код`;
- диски: только строки с группой `Диски` и непустым `Код`.

Колонка `Бренд` проходит через общий канон до `getMargin`. Цена берётся как
целая часть строки до точки. Коммерческая шина определяется по
`(C)` в поле `Номенклатура`; diameter получает суффикс `C`. Для дисков
десятичная запятая DIA/PCD заменяется точкой, а тип диска берётся из значения
или inferred по stamped-brand set.

- `runflat`: `Run Flat` / `RunFlat` в `Модель` или `Номенклатура` (не в
  `Описание`; `FR` — фрикционная, не runflat); иначе из колонки `false`.
  `applyRunflatToModelText` на колонке `Модель`: маркер в модели поднимает
  `runflat` в `true`, затем срез до канона.

Строка с другой группой или без `Код` по-прежнему не наша: в категорию не
попадает и пропуском не считается.

Строка нашей группы с кодом, но без обязательного поля, пропускается. Остальные
строки категории остаются. Значение по умолчанию не подставляется.

Обязательные поля шин: `Сезонность`, `Цена`, `Индекс нагрузки`, `Индекс скорости`.
У дисков обязательно только `Цена`. Нет ключа, `null`, `undefined` или пустая
строка после trim — пропуск. Пустая `Сезонность` не читается как лето.

Если пропуски были, на прогон категории один `console.warn`: счётчик строк и
имя поля. Сами строки и URL не пишутся. Проверка явная, без try/catch вокруг
преобразования: ошибка в коде не маскируется под битую строку.

`rawData` не массив по-прежнему бросает ошибку. `loadSupplierData` помечает
поставщика `rejected`: в этот прогон не попадают ни шины, ни диски. HTTP,
timeout и битый xlsx по-прежнему отказ поставщика в catalog-sync, не в
трансформере. Пустой массив после пропусков не делает purge: пустой upstream
разбирает `resolveCategoryCommand`.

**Ограничения.** Непустое поле по-прежнему разбирается как раньше: `parsePrice`
и индексы ждут строку. Иная непустая ячейка может уронить всю категорию.
`amount` для шин намеренно остаётся строкой до wire-валидации.

**Тесты:** `ShinaSu/transformers.test.js`.

### Вершина

**Input.** XML objects `data.tyres[]` и `data.rims[]`.

- бренд проходит через общий канон; неизвестное написание остаётся как в прайсе после trim, без title case;
- модель шин — как в прайсе после `normalizeModelText` (trim и пробелы), регистр не меняется; как у дисков Вершины;
- `commercial === 'Да'` добавляет `C` к diameter;
- остатки двух складов складываются;
- runflat в колонке — по `ДА`; итог и срез `model` через `applyRunflatToModelText`;
- в черновик title индекс из `load_speed_index` без суффикса `XL`, либо из
  `load_index` + буква `speed_index` (у Вершины в speed_index часто `Y XL`);
- тип диска приводится к `Литой` / `Штампованный`; бренд — через общий канон.

**Ограничения.** Оператор `+` не принуждает складские остатки к number. Если XML
parser даст строки, возможно склеивание (`"2" + "3" → "23"`), которое поздняя
валидация примет как число 23. Это существенный риск изменения parser options.

## Общие helpers

### Run Flat в модели

Модуль: `src/services/suppliers/shared/runflatFromSupplierText.js`.

`applyRunflatToModelText(modelText, runflatFromField)` — единый шаг перед
`resolveCanonicalTyreModel` у шин всех поставщиков:

- срез `Run Flat` / `RUNFLAT` / `RUN FLAT✩` и токена `RF` (как у Семисотнова)
  только если итоговый `runflat === true`;
- итоговый `runflat`: колонка/строка поставщика **или** маркер в `modelText`
  (`Run Flat` в названии при `Нет` в колонке → `runflat: true`, затем срез);
- `FR` (фрикционная) и коды `RF10` / `RF11` не считаются runflat.

У ШинаСу и Семисотнова флаг из сырых полей по-прежнему считают
`runflatFromShinaSuTyreRow` / `runflatFromSemisotnovTyreRow` (в т.ч. по
номенклатуре), затем передают в `applyRunflatToModelText`.

### Канон бренда

Модуль: `src/services/suppliers/shared/brandCanonical.js`.

Справочник `BRAND_CANON`: у записи `key` (стабильный lower-ключ, латиница),
`display` (строка в `item.brand` и в `getMargin`) и `aliases` (другие написания
из прайсов). `display` брендов из профиля маржи совпадает с
`russianBrands` / `importBrands` в `src/config/stores.js` (`Кама`, `Ikon`,
`Nokian Tyres`, …). Один регистр в справочник не копируется: сравнение идёт
по строке после trim, схлопывания пробелов и `toLowerCase`.

```js
resolveCanonicalBrand(rawBrand: unknown): { key, display, known }
```

- нестрока или пустая строка после trim → `{ key: null, display: null, known: false }`. Сама функция не бросает. `getMargin(null)` по-прежнему падает на `.trim()`;
- известное написание → `display` канона, `known: true`;
- неизвестное → `display` равен trim исходной строки, `key` — та же строка в lower с одним пробелом, `known: false`. Позиция в каталоге остаётся.

Каждый `transformTyres` / `transformDiscs` читает своё сырое поле (`tyre.brand`,
`disc.brand`, `Бренд`, колонка Excel) и пишет в товар `brand: result.display`.
`getMargin` вызывается уже с `display`. У дисков Семисотнова перед резолвом
декодируются HTML-entities XML — это чтение поля, не отдельная карта брендов.
Очистка модели диска по-прежнему снимает сырые и канонические токены из названия.

Неизвестные написания смотрят локально, без сети:

```text
node scripts/report-unknown-brands.mjs brands.txt
node scripts/report-unknown-brands.mjs brands.json
```

Текстовый файл — одна raw-строка на линию. JSON — массив строк. В stdout
уникальные trim-написания с `known: false`, отсортированные. Скрипт читает тот
же модуль, отдельной копии справочника нет.

### Канон модели (шины)

API: `src/services/suppliers/shared/modelCanonical.js`. Данные по папкам:
`src/services/suppliers/shared/tyreModelCatalog/<brand>/summer.js` и
`winter.js` (`README.md` в той же папке).

Сейчас подключены **Ikon** (`IKON_SUMMER_TYRE_MODELS`, `IKON_WINTER_TYRE_MODELS`),
**Yokohama** (`YOKOHAMA_SUMMER_TYRE_MODELS`, `YOKOHAMA_WINTER_TYRE_MODELS`),
**Pirelli** (`PIRELLI_SUMMER_TYRE_MODELS`, `PIRELLI_WINTER_TYRE_MODELS`),
**Formula** (`FORMULA_SUMMER_TYRE_MODELS`, `FORMULA_WINTER_TYRE_MODELS`) и
**Gislaved** (`GISLAVED_SUMMER_TYRE_MODELS`, `GISLAVED_WINTER_TYRE_MODELS`).
У записи `key`, `display` (в `item.model` и `title`) и `aliases` (сырые строки
после transform, если не совпадают с `display` по lower-case). Сравнение: trim,
один пробел, без регистра. Отдельные карточки, например `Autograph Eco C3` и
`Autograph Eco C3 (2023-2024)`, не сливаются; у Formula летом отдельно
`Energy` и `Energy (2023-2024)` (`ENERGY 2023-2024` → display с годом;
`ROSSO` сходится к `Rosso` через регистр). Зимой у Formula отдельно
`Ice` и `Ice FR` (`ICE FRICTION`, `Ice Friction нешип` → `Ice FR`;
`ICE` сходится к `Ice` через регистр), `Ice FR (2024-2025)` и
`For Winter (2022)` (`FOR WINTER`, `Winter` из прайсов → display с годом).
У Gislaved летом восемь модельных линеек Control / One: `ActiveControl`,
`ACTIVECONTROL` и `Active Control` → `Active Control`; аналогично Eco, Premium,
Terra, Terra ATR и Ultra; `ONE C` / `ONE HT` сходятся к `One C` / `One HT`
через регистр. Зимой линейки Control, Nord/Soft Frost, One W и VanControl;
`NORD*FROST 200` и `NORD*FROST 200 HD` (Вершина) → `Nord Frost 200`;
`NORD*FROST 200 SUV` → `Nord Frost 200 SUV`; варианты Van 2 и `SOFT*FROST`
из прайсов — по aliases в `gislaved/winter.js`.
У Yokohama отдельно
`BluEarth E70N` и `dB E70N`, `iceGUARD IG50` и `iceGUARD IG50 PLUS`,
`iceGUARD G075` / `IceGUARD G075 SUV` / `iceGUARD G075 (2016-2020)`.
У Pirelli летом `Cinturato P1 Verde`, `P1cintVerde` и `CINTURATO P1 VERDE`
пишутся как `Cinturato P1`. `P7cint` → `Cinturato P7`. `Cinturato P7 NEW`,
`P7C2cint`, `Cinturato P7 (P7C2)` и `CINTURATO-P7 (P7C2)` →
`Cinturato P7 New (P7C2)`. `CINTURATO P7 elt` сходится к
`Cinturato P7 ELT` через регистр. `POWERGY` → `Powergy`. OEM-хвосты Вершины
`P ZERO (MO)`, `(MOE)`, `(N0)`, `(N1)`, `(RO1)` и `P ZERO ✩` пишутся как
`P Zero`. `PZ4`, `P-ZERO (PZ4)`, `P-ZERO (PZ4)(KS)` и `P-ZERO (PZ4) elt`
пишутся как `P Zero (PZ4)`. `P ZERO PZ4 LUXURY SALOON`, `P Zero Luxury Saloon` и
`P Zero L.S. (Luxury Saloon)` пишутся как `P Zero (PZ4) Luxury Saloon`.
`P ZERO PZ4 SPORTS CAR` и `P Zero Sports Car` пишутся как
`P Zero (PZ4) Sports Car`. `PZ4 Noise cancelling system`, `P ZERO ncs`,
`P-ZERO (PZ4) ncs` и `P-ZERO (PZ4) ncs (KS)` пишутся как
`P Zero (PZ4) Noise cancelling system`. `P-ZERO (PZ4) (2019)` пишется как
`P Zero (PZ4) (2019)`. `SCORPION` пишется как `Scorpion` (через регистр; отдельно от `Scorpion Verde`).
`S-VERD`, `SCORPION VERDE (MO)`,
`SCORPION VERDE (VOL)` и `SCORPION VERDE s-i` пишутся как
`Scorpion Verde` (`SCORPION VERDE` сходится к display через регистр).
`S-A/T +`, `SCORPION All Terrain +`, `SCORPION A/T+` и
`SCORPION A/T+ (KS)` пишутся как `Scorpion All Terrain Plus`.
`S-ATR` пишется как `Scorpion ATR` (`SCORPION ATR` сходится к display через регистр).
`SCORPION MS` пишется как `Scorpion MS` (через регистр).
`S-VEas`, `SCORPION VERDE ALL SEASON`, `Scorpion Verde All-Season`, `SCORPION VERDE ALL SEASON (KS)` и `(LR)` пишутся как `Scorpion Verde All Season` (отдельно от `Scorpion Verde`).
`P ZERO ROSSO` пишется как `P Zero Rosso` (через регистр; отдельно от `P Zero` и `P Zero (PZ4)`).
`CARRIER` пишется как `Carrier` (через регистр).
`CINTURATO ALL SEASON SF 2` пишется как `Cinturato All Season SF 2` (через регистр; отдельно от `Cinturato P1` / `P7`).
`S-ZERO` и `S-ZERO (MO1)` пишутся как `Scorpion Zero`; `S-ZERO a` — как `Scorpion Zero Asimmetrico` (`Scorpion Zero Asimmetrico` сходится к display через регистр).
`Scorpion Zero All-Season` пишется как `Scorpion Zero All Season` (лето и зима; отдельно от `Scorpion Zero` / Asimmetrico).
`Scorpion Zero All Season Noise cancelling system` — отдельная модель (лето и зима), не сливается с базовой Zero All Season.
`Cinturato P7`, `Cinturato P7 New (P7C2)` и `Cinturato P7 ELT`
не сливаются. `P Zero`, `P Zero (PZ4)`, `P Zero (PZ4) Luxury Saloon`,
`P Zero (PZ4) Sports Car`, `P Zero (PZ4) Noise cancelling system`
и `P Zero (PZ4) (2019)` не сливаются.
Карточки с другим размером или индексом не сливаются: ключ группы читает
уже записанные `model` и индексы.

```js
resolveCanonicalTyreModel(rawModel, { brand, season? }): { key, display, known }
```

- применяется в `transformTyres` всех пяти поставщиков **после** supplier-specific
  извлечения модели (`normalizeModelText`, `pickTyreModel`);
- вне scope (бренд без справочника в `tyreModelCatalog`) строка модели не
  переписывается (`known: false`, display как пришла после trim);
- `season` `'s'` / `'w'` выбирает летний или зимний справочник; при прочем
  значении — сначала лето, затем зима;
- пустая модель → `{ key: null, display: null, known: false }`;
- диски канон модели не используют.

`collectUnknownTyreModels(rawModels, { brand, season })` — для отчёта по
неизвестным моделям внутри scope (по аналогии с брендами).

### `getMargin(brand, storeId?)`

```js
getMargin(brand: string, storeId?: string): number
```

Синхронная чистая функция: trim/lowercase, затем точное сравнение со списками
`russianBrands` / `importBrands` профиля магазина. Для `ElistaIvanor` это
15 / 23 / default 18. `null` brand вызовет ошибку на `.trim()`. Неизвестный
`storeId` (кроме `demo`) берёт fallback-профиль Иванора; `demo` не является
tenant-профилем, но pricing-helpers всё равно падают на Иванора, чтобы
трансформация snapshot не падала.

### `getDiscMargin(storeId?)`

```js
getDiscMargin(storeId?: string): number
```

Возвращает `pricing.discMargin` профиля. У Иванора одна ставка 20 на литые и
штампованные; отдельной ставки на штампы нет. Все пять `transformDiscs` считают
`sellingPrice` через `calculateSellingPrice(price, getDiscMargin(storeId))`.

### `calculateSellingPrice(price, margin)`

```js
calculateSellingPrice(price: number, margin: number): number
```

При falsy или `price <= 0` возвращает `0`; иначе округляет
`price * (1 + margin / 100)` через `Math.round`. Приведение numeric strings
происходит неявно. Для Иванора `calculateSellingPrice(price, 20)` совпадает с
прежним `Math.round(price * 1.2)`. Смена маржи — новый cloud sync, не клиентский
пересчёт `sellingPrice` в IndexedDB.

### Model helpers

- `normalizeModelText(model) → string | null`: trim и пустое в `null`;
- `joinBrandAndModel(brand, model) → string`: не дублирует brand в начале model;
- `extractLoadSpeedFromTitle(title) → { indices, rest }`: снимает хвост вроде
  `92H`, включая кириллическую `Т → T`;
- `deriveModelFromTitle(...)` — helper UI fallback; сами текущие supplier
  transformers его напрямую не вызывают.

Helpers синхронны, чисты и не имеют commit boundary.

## Input/output пример

```json
{
  "cae": "123",
  "brand": "Kama",
  "model": "Breeze",
  "width": 205,
  "height": 55,
  "diameter": "-16",
  "season": "Летняя",
  "thorn": "Нет",
  "price_krd": 5000,
  "rest_krd": "более 20"
}
```

```json
{
  "id": "fourtochki_123",
  "code": "123",
  "supplier": "Форточки",
  "brand": "Кама",
  "model": "Breeze",
  "width": 205,
  "profile": 55,
  "diameter": "R16",
  "season": "s",
  "spikes": false,
  "amount": 20,
  "price": 5000,
  "sellingPrice": 5750,
  "title": "Кама Breeze",
  "sizeTitle": "205/55R16"
}
```

Пример сокращён: реальный title Форточек также добавляет load/speed indices, а
неуказанные поля зависят от raw.

## Ошибки, тесты и риски изменения

`dataTransformers.test.js` фиксирует `getMargin` (Кама 15, Michelin/Ikon 23,
неизвестный 18, trim/регистр), `getDiscMargin` / `calculateSellingPrice(1000, 20) → 1200`,
изоляцию второго тестового storeId и отсутствие литерала `* 1.2` в пяти
`transformDiscs`. `brandCanonical.test.js` фиксирует `resolveCanonicalBrand`
(`IKON TYRES` / `KAMA` / `Кама Евро`, неизвестный бренд, пустое значение),
попадание `display` в те же проценты маржи и `item.brand` канона после transform.
`modelCanonical.test.js` — Ikon: алиасы (`Magnetar AT`, `NORDMAN SC`,
скобочные Nordman/Character, `Tyres …`), отдельная `Autograph Eco C3 (2023-2024)`.
`semisotnov/transformers.test.js` фиксирует, что код модели не режется, а индекс
берётся из последнего токена `Наименование`. `ShinaSu/transformers.test.js`
фиксирует пропуск строки без обязательного поля: пустая `Сезонность` не
становится летом, нет `Цены` у шины и диска, не-массив по-прежнему бросает
ошибку. Полного golden-разбора XLSX ШинаСу по-прежнему нет.

Downstream-тесты в `catalogSnapshotValidation.test.js` подтверждают принимаемый
результат: identity, supplier match, числовые строки/запятые, amount, diameter,
season/spikes/runflat, PCD/ET, diskType, дубликаты и snapshot до 10 000 позиций.
Они не доказывают правильность конкретного upstream mapping.

Риски изменения:

1. Поле `id`, `code` или `supplier` — fatal contract: ошибка отвергнет весь
   snapshot до commit.
2. Написание бренда меняется только в `BRAND_CANON`. От этого зависят фильтры, наценка и reconcilliation UI. Неизвестный бренд остаётся строкой прайса и получает default-маржу.
3. Изменение `model`, `title`, `sizeTitle` влияет на поиск и отображение.
4. Изменение XML parser options может поменять string/number и арифметику.
5. Замена пустого результата на допустимый `[]` не должна автоматически
   означать удаление: snapshot-builder трактует пустоту как degraded.
6. Новое значение season/diskType нужно согласовать с wire validator.

## Связанные страницы

- [Получение данных поставщиков](./supplier-adapters.md)
- [Создание snapshot](../06-catalog-sync/yandex-catalog-sync.md)
- [Хранение и выдача snapshot](../06-catalog-sync/snapshot-storage-serving.md)
- [Протокол и проверка snapshot](../06-catalog-sync/snapshot-protocol-validation.md)
