# Компоненты каталога

Композиция карточки товара, модального окна, полосы цен, фильтра поставщика, добавления в корзину и пагинированного списка результатов.

## Дерево shared-компонентов

```mermaid
flowchart TB
  Search["Tires/DiscsSearchParameters"]
  Search --> Showcase["CatalogShowcase"]
  Search --> List["PaginatedCardsList"]
  Search --> EmptyHint["CatalogSearchEmptyHint"]

  Showcase --> Shelf["ShowcaseShelf"]
  Showcase --> Chips["ShowcaseSizeChips"]

  EmptyHint --> EmptyBlock["CatalogSearchEmpty"]
  EmptyHint --> Chips
  List --> EmptyBlock

  List --> Card["CatalogItemCard"]
  Shelf --> Card

  Card --> Modal["CatalogItemModalWindow"]
  Card --> Price["CatalogPriceStrip"]
  Card --> Cart["AddToCartControl"]
  Modal --> Price
  Modal --> Cart

  Search --> Supplier["SupplierFilterSelect"]
  Cart --> Qty["CartQtyControls"]
```

---

## React-компонент: `CatalogItemCard`

**Путь:** `src/components/shared/CatalogItemCard/CatalogItemCard.jsx`

### Назначение

Компактная карточка товара каталога для grid, полки showcase и списка поиска.

Для шин поиск передаёт группу `{ offers, title, sortPrice }`. Диск и полка витрины передают одну строку IDB без `offers`. Одно предложение (нет `offers` или длина 1) рисуется как раньше: одна цена, один `AddToCartControl`, без второй строки под шапкой.

Несколько предложений: шапка одна (первое непустое фото, `title` группы — сохранённый title строки, например `Ikon Character Eco 88H` или `Yokohama V105T 105T год`, размер, код и runflat/бейджи той строки, чьё фото взято). Карточка, модалка и корзина это имя не собирают. Ключ группы читает готовые `brand`, `model`, размер и индексы и справочник алиасов не открывает. Шапка без индексов больше не появляется. Код поставщика на каждое предложение не повторяется. Ниже список. У строки: поставщик (только не client mode), остаток, `CatalogPriceStrip`, свой `AddToCartControl` с `item` этого предложения. Порядок списка задаёт группировка: сначала в наличии, затем розница по возрастанию. Клик по фото открывает предложение с фото. Клик по строке открывает это предложение. В корзину кладётся его `id`, не абстрактная шина.

### Props

| Prop | Тип | Default | Описание |
| --- | --- | --- | --- |
| `item` | object | — | строка IDB или группа шин с `offers` |
| `category` | `'tyres' \| 'discs'` | — | для корзины |
| `isClientMode` | boolean | `false` | скрывает имя поставщика, меняет price strip. В списке предложений имя тоже скрыто, цены и остаток остаются |
| `cardClassName` | string | `'item-card'` | CSS class |
| `ModalComponent` | React component | — | usually CatalogItemModalWindow |
| `modalItemPropName` | string | `'item'` | prop name для item в модалке |

### Context и hooks

Нет Context. `useMemo` для photoSrc, sizeDisplay, stockDisplay и предложения, чьё фото стоит в шапке группы.

### Локальное состояние

`modalItem: object | null` — предложение, для которого открыта модалка.
`imageFailed: boolean` — сброс при смене `photoSrc`; при `true` `<img>` не рендерится.

### Обработчики

- клик и Enter/Space на cover → модалка предложения с фото
- кнопка строки предложения → модалка этой строки. Имя кнопки: поставщик и остаток; в client mode поставщика в имени нет
- у каждого предложения свой `AddToCartControl` с `nameSuffix` (поставщик, цена, остаток; у клиента без поставщика)

### Ветви рендеринга

- `!item` → null
- одно предложение: cover, title строки, size, color, supplier (manager only), stock, price, cart — как раньше
- несколько предложений: та же шапка; вместо одного блока поставщик/остаток/цена — `ul.item-offers`. Имя поставщика в строке видно менеджеру и скрыто у клиента
- cover: `.item-image-frame` всегда; `<img class="item-image" loading="lazy" decoding="async">` только при непустом `photoSrc` и без ошибки загрузки; иначе пустая рамка (фон карточки), без внешнего placeholder
- overlay: code + runflat icon + promo badges шапки, не на каждой строке
- `ModalComponent` монтируется только пока выбрано предложение

### Ant Design

`Card`, `Meta`, `Flex`, `Typography.Text`, `Divider`. Фото — native `<img>`, не Ant Design `Image`.

### Связь с сервисами

`resolvePhotoUrl(item.photoUrl, item.supplier)` — URL фото поставщика. Пустой результат или `onError` у `<img>` → картинку не показывают; рамка остаётся.

### Пример

Клик по фото одной строки открывает модалку. Если в карточке несколько предложений, клик по строке открывает модалку этого предложения. «В корзину» в строке и в модалке кладёт в корзину id этой строки. Алиасы вроде Ikon проверяют отпечаток, карточка их не разбирает.

### Типичные ошибки

- Передавать `ModalComponent={null}` — модалка недоступна
- Hardcode category — ломает reconciliation корзины

---

## React-комponent: `CatalogItemModalWindow`

**Путь:** `src/components/shared/CatalogItemModalWindow/CatalogItemModalWindow.jsx`

### Назначение

Полноэкранная модалка товара через React portal.

### Props

| Prop | Тип | Описание |
| --- | --- | --- |
| `isOpen` | boolean | видимость |
| `onClose` | function | закрытие |
| `item` | object | товар |
| `category` | string | tyres/discs |
| `isClientMode` | boolean | скрывает supplier в meta |

### Effects

1. **Open/close:** `body.overflow`, focus на close button, restore focus on close.
2. **Keydown:** Escape → close; Tab trap внутри dialog.
3. **Photo:** сброс `imageFailed` при смене `photoSrc`.

### Вычисляемые данные

`metaFields` — массив `{ key, label, value }` из item: brand, model, size (лейбл «Размер»), для `category === 'discs'` — color (лейбл «Цвет», пустое значение → «—»), load/speed index, code, stock, supplier.

### Ant Design

`Button` (close), `@ant-design/icons` CloseOutlined

### Loading / empty / error

`!isOpen || !item` → null (ничего не рендерится).

Нет `photoUrl` / пустой `resolvePhotoUrl` / ошибка `<img>` → `.product-modal__frame` без картинки, без внешнего placeholder и без текста «No Image».

### Async

Нет.

### Пример

Открыта модалка → Escape → focus возвращается на карточку.

---

## React-компонент: `CatalogPriceStrip`

**Путь:** `src/components/shared/CatalogPriceStrip/CatalogPriceStrip.jsx`

### Назначение

Компактное отображение цен: B2B / Internet / магазин (manager) или только магазин (client).

### Props

| Prop | Тип | Default |
| --- | --- | --- |
| `item` | object | — |
| `isClientMode` | boolean | `false` |
| `className` | string | `''` |

### Вычисляемые данные

`getCatalogPriceStripItems(item, { isClientMode })` → массив `{ key, label, value, primary }`.

### Ветви

`!item || cells.length === 0` → null.

### Ant Design

Нет (custom div tiles).

### Пример (manager)

Три плитки: «B2B», «Интернет», «Магазин» (primary).

---

## React-компонент: `SupplierFilterSelect`

**Путь:** `src/components/shared/SupplierFilterSelect/SupplierFilterSelect.jsx`

### Назначение

Select поставщика в форме поиска. В client mode скрывает имя в закрытом селекторе (blur), но Form value остаётся реальным.

### Props

| Prop | Тип | Default |
| --- | --- | --- |
| `isClientMode` | boolean | `false` |
| `loading` | boolean | `false` |
| `options` | string[] | `[]` |
| `value`, `onChange` | — | от Form.Item |

### Ant Design

`Select` + `Option`, `allowClear`, `loading`.

### Client mode UX

Обёртка `HoverTooltip` с полным именем поставщика; CSS class `filter-select--supplier-client`.

### Async

Нет (options приходят из parent loadAvailableParameters).

---

## React-компонент: `AddToCartControl`

**Путь:** `src/components/shared/AddToCartControl/AddToCartControl.jsx`

### Назначение

Кнопка «В корзину» или блок qty + «Перейти в корзину» если товар уже в корзине.

### Props

| Prop | Тип | Default |
| --- | --- | --- |
| `item` | object | — |
| `category` | string | — |
| `onGoToCart` | function | — |
| `className` | string | `''` |
| `block` | boolean | `true` |
| `nameSuffix` | string | `''` | хвост доступного имени. Пустая строка сохраняет «Добавить в корзину» / «Нет в наличии». Список предложений передаёт `, поставщик, цена, остаток` (у клиента без поставщика) |

### Context

- `useAuth()` — workspace readiness
- `useCart()` — addItem, getItem, increment, decrement, removeItem, isLoaded
- `useNavigate()` — PATHS.basket

### Локальное состояние

Нет (derived from cart line by key).

### Async: `handleAdd`

1. Guard workspace + sellable.
2. `indexedDBService.readCartCatalogItems([...])` — fresh catalog row.
3. Workspace/store guard после await.
4. `addItem(currentItem, category)`.

**Side effects:** IDB read, CartContext mutation, optional navigate.

### Ветви рендеринга

- `cartLine` exists → CartQtyControls + «Перейти в корзину»
- else → primary Button disabled if !canAdd

### Ant Design

`Button`, `ShoppingCartOutlined`

### Loading / empty / error

- `!canAdd` → disabled button, aria-label «Нет в наличии»
- IDB error → log, **не** добавляет stale item

### Тесты

Покрытие через cart integration tests; см. [Домен корзины](/09-cart/cart-domain-and-storage).

### Типичные ошибки

- `addItem(item)` без fresh read — устаревший amount/price в корзине
- Не stopPropagation на click — открывается модалка под кнопкой

---

## React-компонент: `PaginatedCardsList`

**Путь:** `src/components/shared/PaginatedCardsList/PaginatedCardsList.jsx`

### Назначение

Grid результатов поиска с client-side title filter, сортировкой, пагинацией.

### Props

| Prop | Тип | Default |
| --- | --- | --- |
| `items` | array \| null | — |
| `error` | string \| null | — |
| `isClientMode` | boolean | — |
| `renderCard` | function | — |
| `onResetFilters` | function \| undefined | — |
| `itemsPerPage` | number | `20` |
| `containerClassName`, `gridClassName` | string | — |
| `searchResetKey` | number | `0` |

### Локальное состояние

| State | Назначение |
| --- | --- |
| `currentPage` | текущая страница |
| `sortMode` | default/price/alphabet |
| `itemsPerPage` | из localStorage |
| `searchQuery`, `debouncedQuery` | title filter |
| `paginationStuck` | sticky pagination CSS |

### Effects

- Debounce search 600ms
- Reset page on items/sort/query/pageSize change
- Reset title filter on searchResetKey
- IntersectionObserver для pagination sticky

### Обработчики

- `handleSearchChange`, `handleSearchClear`
- Dropdown sort / page size
- `handlePageChange` + scroll to top

### Ветви рендеринга

```
error → Alert
!items → null
hasVisibleItems → grid + pagination
isTitleFilterEmpty → CatalogSearchEmpty (`.empty-state`) + «Очистить поиск»
else → CatalogSearchEmpty (`.empty-state`) + onResetFilters
```

Обе empty-ветки списка: `min-height: 420px`, контент в верхней трети — тот же ритм, что у `CatalogSearchEmptyHint`. Title-filter empty чистит локальный поиск по названию (`handleSearchClear`), не форму фильтров. Сетка и title-filter empty меняются через `CatalogResultsFade` (opacity 50ms на весь блок, без stagger карточек). Toolbar «Поиск по названию» не анимируется.

Пустой source (`items = []`) — запасной путь: родители обычно показывают `CatalogSearchEmptyHint` вместо списка.

### Ant Design

`Alert`, `Dropdown`, `Flex`, `Input`, `Pagination` (+ `Button` внутри `CatalogSearchEmpty`)

### Side effects

`localStorage` для page size; `window.scrollTo`.

### Sort modes

| Mode | Ключ |
| --- | --- |
| По умолчанию | порядок массива `items`. У шин это группы, не строки IDB |
| Цена ↑/↓ | если у элемента есть `sortPrice` — оно (группа шин). Иначе `sellingPrice ?? price ?? cost` |
| Алфавит ↑/↓ | title localeCompare ru. Поиск по названию у группы смотрит ещё titles предложений |

---

## React-компонент: `CatalogSearchEmpty`

**Путь:** `src/components/shared/CatalogShowcase/CatalogSearchEmpty.jsx`

Переиспользуемый empty-блок поиска (не Ant Design `Empty`): иконка `FileSearchOutlined` в мягком круге, заголовок «Ничего не найдено», muted description, CTA «Сбросить фильтры» (`Reset.svg` + `onResetFilters`).

| Prop | Тип | Default |
| --- | --- | --- |
| `title` | string | `Ничего не найдено` |
| `description` | string | про фильтры / размер ниже |
| `onResetFilters` | function \| undefined | — |
| `resetLabel` | string | `Сбросить фильтры` |
| `actionIcon` | ReactNode | `Reset.svg` |
| `className` | string | `''` |

Enter: stagger opacity + translateY (~100ms), только при `prefers-reduced-motion: no-preference`. Стили: `CatalogSearchEmpty.scss` (токены).

---

## React-компонент: `CatalogSearchEmptyHint`

**Путь:** `src/components/shared/CatalogShowcase/CatalogSearchEmptyHint.jsx`

Empty state **после поиска** (`searchResults.length === 0`): `CatalogSearchEmpty` + чипы альтернативных размеров (`ShowcaseSizeChips`).

| Prop | Тип | Default |
| --- | --- | --- |
| `kind` | `'tires'` \| `'discs'` | `'tires'` |
| `onResetFilters` | function | — |
| `onChipClick` | function | — |

Зона `__search-empty-main`: `min-height: 420px`, контент в верхней трети (`padding-top: 72px`), gap до чипов как у витрины. `onResetFilters` — тот же `handleResetFilters`, что и красная кнопка сброса в форме.

Пока foreground-поиск идёт, витрина или прошлый список не размонтируются в blank (кнопка «Найти» в `loading`).

Ant Design: `Button` (внутри `CatalogSearchEmpty`); иконка `@ant-design/icons` `FileSearchOutlined`.

---

## Сквозной сценарий: карточка → модалка → корзина

```mermaid
sequenceDiagram
  participant User
  participant Card as CatalogItemCard
  participant Modal as CatalogItemModalWindow
  participant Cart as AddToCartControl
  participant IDB as IndexedDB
  participant Ctx as CartContext

  User->>Card: click image
  Card->>Modal: isOpen=true
  User->>Modal: «В корзину»
  Modal->>Cart: handleAdd
  Cart->>IDB: readCartCatalogItems
  IDB-->>Cart: fresh item
  Cart->>Ctx: addItem
  Cart->>Cart: re-render qty controls
  User->>Cart: «Перейти в корзину»
  Cart->>Modal: onGoToCart → close
  Cart->>User: navigate /basket
```

---

## Типичные ошибки при изменении (сводка)

| Компонент | Риск |
| --- | --- |
| CatalogItemCard | забыть keyboard a11y на cover |
| Modal | не restore focus → ловушка фокуса |
| PriceStrip | не учесть clientMode → leak B2B цен |
| SupplierFilterSelect | показать имя в client closed state |
| AddToCartControl | add без IDB read |
| PaginatedCardsList | sort ломает stable id keys |

---

## Связанные страницы

- [Сквозной поток](/08-search-showcase/end-to-end-flow)
- [Поиск шин и дисков](/08-search-showcase/tire-and-disc-search)
- [Алгоритм showcase](/08-search-showcase/showcase-selection)
- [Корзина и режим клиента](/10-ui/basket-and-client-mode)
- [Домен корзины](/09-cart/cart-domain-and-storage)
