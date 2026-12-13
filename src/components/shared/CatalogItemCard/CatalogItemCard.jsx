import React, { useEffect, useMemo, useState, memo } from 'react';
import { Card, Divider, Flex, Typography } from 'antd';
import runflatIcon from '../../../icons/runflat.jpg';
import { ReactComponent as VanIcon } from '../../../icons/Van.svg';
import { resolvePhotoUrl } from '../../../utils/fetchSupplier';
import HoverTooltip from '../HoverTooltip';
import AddToCartControl from '../AddToCartControl/AddToCartControl';
import CatalogPriceStrip from '../CatalogPriceStrip/CatalogPriceStrip';
import CatalogItemPromoBadges from '../CatalogItemPromoBadges/CatalogItemPromoBadges';
import {
  formatCatalogSizeDisplay,
  formatCatalogStockDisplay,
  formatPriceDisplay,
} from '../catalogCopy';
import './CatalogItemCard.scss';

const { Meta } = Card;
const { Text } = Typography;

function pickHeaderOffer(offers) {
  for (const offer of offers) {
    if (resolvePhotoUrl(offer?.photoUrl, offer?.supplier)) return offer;
  }
  return offers[0] ?? null;
}

function offerCartNameSuffix(offer, isClientMode) {
  const price = formatPriceDisplay(offer?.sellingPrice ?? offer?.price);
  const stock = formatCatalogStockDisplay(offer?.amount) || 'нет в наличии';
  const parts = [];
  if (!isClientMode && offer?.supplier) parts.push(String(offer.supplier));
  parts.push(price, stock);
  return `, ${parts.join(', ')}`;
}

function offerOpenLabel(offer, isClientMode) {
  const stock = formatCatalogStockDisplay(offer?.amount);
  if (!isClientMode && offer?.supplier) {
    return ['Открыть', offer.supplier, stock].filter(Boolean).join(', ');
  }
  return ['Открыть', 'В наличии', stock].filter(Boolean).join(', ');
}

const CatalogItemCard = ({
  item,
  category,
  isClientMode = false,
  cardClassName = 'item-card',
  ModalComponent,
  modalItemPropName = 'item',
}) => {
  const sourceOffers = Array.isArray(item?.offers) ? item.offers : null;
  const isMultiOffer = Boolean(sourceOffers && sourceOffers.length > 1);
  const viewItem = sourceOffers?.length === 1 ? sourceOffers[0] : item;
  const headerOffer = useMemo(
    () => (isMultiOffer ? pickHeaderOffer(sourceOffers) : null),
    [isMultiOffer, sourceOffers]
  );
  const photoItem = isMultiOffer ? headerOffer : viewItem;

  const [modalItem, setModalItem] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);

  const supplierName = photoItem?.supplier || null;
  const supplierTooltip = supplierName ? `Поставщик: ${supplierName}` : null;

  const photoSrc = useMemo(
    () => resolvePhotoUrl(photoItem?.photoUrl, photoItem?.supplier),
    [photoItem?.photoUrl, photoItem?.supplier]
  );

  useEffect(() => {
    setImageFailed(false);
  }, [photoSrc]);

  const titleText = isMultiOffer
    ? (item?.title || headerOffer?.title || '')
    : (viewItem?.title || '');
  const sizeSource = isMultiOffer ? headerOffer : viewItem;
  const sizeDisplay = useMemo(
    () => formatCatalogSizeDisplay(sizeSource),
    [sizeSource]
  );
  const stockDisplay = useMemo(
    () => formatCatalogStockDisplay(viewItem?.amount),
    [viewItem?.amount]
  );

  const openModal = (offer) => {
    if (!offer) return;
    setModalItem(offer);
  };
  const handleCloseModal = () => setModalItem(null);

  if (!item) return null;
  if (!isMultiOffer && !viewItem) return null;

  const modalProps = modalItem
    ? {
        isOpen: true,
        onClose: handleCloseModal,
        isClientMode,
        category,
        [modalItemPropName]: modalItem,
      }
    : null;

  return (
    <>
      <Card
        className={cardClassName}
        hoverable
        cover={
          <Flex
            className="item-image-frame"
            data-supplier={supplierName || undefined}
            onClick={() => openModal(photoItem)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openModal(photoItem);
              }
            }}
            aria-label={`Открыть ${titleText}`}
          >
            {photoSrc && !imageFailed ? (
              <img
                className="item-image"
                src={photoSrc}
                alt={titleText}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
              />
            ) : null}
            {(photoItem?.code || photoItem?.runflat) ? (
              <Flex
                className="item-code-overlay"
                vertical
                gap={4}
                align="flex-start"
              >
                {photoItem?.code ? (
                  <Text className="item-code-text" ellipsis>
                    Код: {photoItem.code}
                  </Text>
                ) : null}
                {photoItem?.runflat ? (
                  <img
                    className="item-runflat-icon"
                    src={runflatIcon}
                    alt="Runflat"
                  />
                ) : null}
              </Flex>
            ) : null}
            <CatalogItemPromoBadges item={photoItem} variant="card" />
          </Flex>
        }
      >
        <Meta
          title={
            <Flex className="item-title-wrapper" vertical>
              <Text
                className="item-title-text"
                ellipsis={{ tooltip: titleText }}
              >
                {titleText}
              </Text>
              {sizeDisplay ? (
                <Text
                  className="item-size-text"
                  ellipsis={{ tooltip: sizeDisplay }}
                >
                  {sizeDisplay}
                </Text>
              ) : null}
              {sizeSource?.color ? (
                <Text
                  className="item-color-text"
                  type="secondary"
                  ellipsis={{ tooltip: sizeSource.color }}
                >
                  {sizeSource.color}
                </Text>
              ) : null}
            </Flex>
          }
          description={
            isMultiOffer ? (
              <Flex className="item-details" vertical>
                <Divider className="item-detail-divider" />
                <ul className="item-offers" aria-label="Предложения">
                  {sourceOffers.map((offer, index) => {
                    const offerStock = formatCatalogStockDisplay(offer?.amount);
                    const offerKey =
                      offer?.id != null && String(offer.id) !== ''
                        ? String(offer.id)
                        : `offer-${index}`;
                    return (
                      <li key={offerKey} className="item-offer">
                        <button
                          type="button"
                          className="item-offer__open"
                          onClick={() => openModal(offer)}
                          aria-label={offerOpenLabel(offer, isClientMode)}
                        >
                          {!isClientMode && offer?.supplier ? (
                            <span className="item-offer__supplier">{offer.supplier}</span>
                          ) : (
                            <span className="detail-label">В наличии</span>
                          )}
                          {offerStock ? (
                            <span className="stock-value">{offerStock}</span>
                          ) : null}
                        </button>
                        <Divider className="item-detail-divider" />
                        <CatalogPriceStrip
                          item={offer}
                          isClientMode={isClientMode}
                          className="item-price-strip"
                        />
                        <AddToCartControl
                          item={offer}
                          category={category}
                          className="item-cart-control"
                          nameSuffix={offerCartNameSuffix(offer, isClientMode)}
                        />
                      </li>
                    );
                  })}
                </ul>
              </Flex>
            ) : (
              <Flex className="item-details" vertical>
                <Divider className="item-detail-divider" />

                {!isClientMode && supplierName ? (
                  <>
                    <Flex className="item-supplier" justify="space-between" align="center">
                      <Text className="detail-label">Поставщик:</Text>
                      <Text
                        className="stock-value supplier-name"
                        ellipsis={{ tooltip: supplierName }}
                      >
                        {supplierName}
                      </Text>
                    </Flex>
                    <Divider className="item-detail-divider" />
                  </>
                ) : null}

                <Flex className="item-stock" justify="space-between" align="center">
                  <Text className="detail-label">В наличии:</Text>
                  <Flex className="item-stock__value-row" align="center" gap={8}>
                    {stockDisplay ? (
                      <Text className="stock-value">{stockDisplay}</Text>
                    ) : null}
                    {isClientMode && supplierName ? (
                      <HoverTooltip title={supplierTooltip} placement="top">
                        <span
                          className="supplier-icon"
                          aria-label={supplierTooltip}
                        >
                          <VanIcon className="supplier-icon__svg" />
                        </span>
                      </HoverTooltip>
                    ) : null}
                  </Flex>
                </Flex>

                <Divider className="item-detail-divider" />

                <CatalogPriceStrip
                  item={viewItem}
                  isClientMode={isClientMode}
                  className="item-price-strip"
                />

                <AddToCartControl
                  item={viewItem}
                  category={category}
                  className="item-cart-control"
                />
              </Flex>
            )
          }
        />
      </Card>

      {modalProps && ModalComponent ? <ModalComponent {...modalProps} /> : null}
    </>
  );
};

export default memo(CatalogItemCard);
