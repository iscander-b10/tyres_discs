import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import CatalogItemCard from './CatalogItemCard';
import { groupTyreSearchItems } from '../../../catalog/search/tyreProductGroup';

jest.mock('../AddToCartControl/AddToCartControl', () => (props) => (
  <button
    type="button"
    data-testid="add-to-cart"
    data-item-id={props.item?.id ?? ''}
    aria-label={
      props.nameSuffix ? `В корзину${props.nameSuffix}` : 'Добавить в корзину'
    }
  >
    В корзину
  </button>
));
jest.mock('../CatalogPriceStrip/CatalogPriceStrip', () => (props) => (
  <div data-testid="price-strip" data-item-id={props.item?.id ?? ''} />
));
jest.mock('../CatalogItemPromoBadges/CatalogItemPromoBadges', () => () => null);
jest.mock('../HoverTooltip', () => ({ children }) => children);
jest.mock('../../../icons/Van.svg', () => ({ ReactComponent: () => null }));
jest.mock('../../../icons/runflat.jpg', () => 'runflat.jpg');
jest.mock('../../../utils/fetchSupplier', () => ({
  resolvePhotoUrl: (url) => (url ? String(url) : ''),
}));

const baseItem = {
  title: 'Test Tyre',
  photoUrl: 'https://example.com/tyre.jpg',
  supplier: 'demo',
  amount: 4,
};

describe('CatalogItemCard photo', () => {
  let container;
  let root;

  beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test('пустой photoUrl: рамка без img и без via.placeholder.com', async () => {
    await act(async () => {
      root.render(
        <CatalogItemCard
          item={{ ...baseItem, photoUrl: '' }}
          category="tyres"
        />
      );
    });

    expect(container.querySelector('.item-image-frame')).not.toBeNull();
    expect(container.querySelector('img.item-image')).toBeNull();
    expect(container.innerHTML).not.toContain('via.placeholder.com');
    expect(container.innerHTML).not.toContain('placeholder.com');
  });

  test('ошибка загрузки: убирает img, не ставит via.placeholder.com', async () => {
    await act(async () => {
      root.render(<CatalogItemCard item={baseItem} category="tyres" />);
    });

    const img = container.querySelector('img.item-image');
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe(baseItem.photoUrl);
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(container.querySelector('.product-modal-overlay')).toBeNull();

    await act(async () => {
      img.dispatchEvent(new Event('error'));
    });

    expect(container.querySelector('img.item-image')).toBeNull();
    expect(container.innerHTML).not.toContain('via.placeholder.com');
    expect(container.querySelector('.item-image-frame')).not.toBeNull();
  });
});

const tyreOffer = (overrides) => ({
  id: 'offer-a',
  title: 'Michelin Pilot Sport 4 91H',
  brand: 'Michelin',
  model: 'Pilot Sport 4',
  supplier: 'Шинсервис',
  amount: 4,
  sellingPrice: 5100,
  price: 4000,
  width: 205,
  profile: 55,
  diameter: 'R16',
  season: 's',
  spikes: false,
  runflat: false,
  loadIndex: '91',
  speedIndex: 'H',
  photoUrl: 'https://example.com/a.jpg',
  code: 'SKU-A',
  ...overrides,
});

function OfferModal({ item, isOpen }) {
  if (!isOpen || !item) return null;
  return <div className="offer-modal">{item.id}</div>;
}

describe('CatalogItemCard tyre offers', () => {
  let container;
  let root;

  beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  test('одно предложение остаётся одной карточкой без списка офферов', async () => {
    const [group] = groupTyreSearchItems([tyreOffer()]);

    await act(async () => {
      root.render(
        <CatalogItemCard item={group} category="tyres" ModalComponent={OfferModal} />
      );
    });

    expect(container.querySelector('.item-offers')).toBeNull();
    expect(container.querySelectorAll('[data-testid="add-to-cart"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="add-to-cart"]').getAttribute('data-item-id')).toBe(
      'offer-a'
    );
    expect(container.textContent).toContain('Michelin Pilot Sport 4 91H');
    expect(container.textContent).toContain('Код: SKU-A');
  });

  test('несколько предложений — своя кнопка корзины и модалка по кликнутому id', async () => {
    const offers = [
      tyreOffer({ id: 'offer-a', supplier: 'Шинсервис', amount: 4, sellingPrice: 5100 }),
      tyreOffer({
        id: 'offer-b',
        supplier: 'Форточки',
        amount: 0,
        sellingPrice: 4500,
        photoUrl: '',
        code: 'SKU-B',
      }),
      tyreOffer({
        id: 'offer-c',
        supplier: 'Шинсервис',
        amount: 2,
        sellingPrice: 5300,
        photoUrl: '',
        code: 'SKU-C',
      }),
    ];
    const [group] = groupTyreSearchItems(offers);

    await act(async () => {
      root.render(
        <CatalogItemCard item={group} category="tyres" ModalComponent={OfferModal} />
      );
    });

    const carts = [...container.querySelectorAll('[data-testid="add-to-cart"]')];
    expect(carts).toHaveLength(3);
    expect(carts.map((node) => node.getAttribute('data-item-id'))).toEqual([
      'offer-a',
      'offer-c',
      'offer-b',
    ]);
    expect(carts[0].getAttribute('aria-label')).toContain('Шинсервис');
    expect(carts[1].getAttribute('aria-label')).toContain('Шинсервис');
    expect(carts[2].getAttribute('aria-label')).toContain('Форточки');
    expect(container.textContent).toContain('Michelin Pilot Sport 4 91H');
    expect(container.textContent).toContain('Код: SKU-A');
    expect(container.textContent).not.toContain('Код: SKU-B');
    expect(container.textContent).not.toContain('Код: SKU-C');
    expect(container.querySelectorAll('[data-testid="price-strip"]')).toHaveLength(3);

    const openB = [...container.querySelectorAll('.item-offer__open')].find((node) =>
      node.getAttribute('aria-label').includes('Форточки')
    );
    await act(async () => {
      openB.click();
    });
    expect(container.querySelector('.offer-modal').textContent).toBe('offer-b');
  });

  test('в режиме клиента имя поставщика не попадает в список и в имя кнопки', async () => {
    const [group] = groupTyreSearchItems([
      tyreOffer({ id: 'offer-a', supplier: 'Шинсервис', amount: 4 }),
      tyreOffer({
        id: 'offer-b',
        supplier: 'Форточки',
        amount: 2,
        sellingPrice: 5200,
        photoUrl: '',
      }),
    ]);

    await act(async () => {
      root.render(
        <CatalogItemCard
          item={group}
          category="tyres"
          isClientMode
          ModalComponent={OfferModal}
        />
      );
    });

    expect(container.textContent).not.toContain('Шинсервис');
    expect(container.textContent).not.toContain('Форточки');
    const carts = [...container.querySelectorAll('[data-testid="add-to-cart"]')];
    expect(carts).toHaveLength(2);
    for (const cart of carts) {
      expect(cart.getAttribute('aria-label')).not.toContain('Шинсервис');
      expect(cart.getAttribute('aria-label')).not.toContain('Форточки');
      expect(cart.getAttribute('aria-label')).toContain('руб');
    }
    const openers = [...container.querySelectorAll('.item-offer__open')];
    expect(openers).toHaveLength(2);
    for (const opener of openers) {
      expect(opener.getAttribute('aria-label')).not.toContain('Шинсервис');
      expect(opener.getAttribute('aria-label')).toContain('В наличии');
    }
  });
});
