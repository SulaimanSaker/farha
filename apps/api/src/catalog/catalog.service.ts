import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Injectable } from '@nestjs/common';
import { apiError } from '../common/api-error.js';
import type { Lang } from './dto/lang.query.js';
import type { ListProductsQuery, Sort } from './dto/list-products.query.js';
import type {
  GiftWrapResponse,
  ProductListResponse,
  ProductResponse,
  TagsResponse,
} from './dto/responses.js';
import { GiftWrap, Product, Tag } from './entities/index.js';
import { productFilter } from './product-filter.js';
import { toGiftWrap, toProduct, toProductSummary, toTag } from './to-response.js';

// The id settles ties, so that a product cannot appear on two pages or on none.
const ORDER = {
  newest: { createdAt: 'desc', id: 'desc' },
  price_asc: { priceFils: 'asc', id: 'asc' },
  price_desc: { priceFils: 'desc', id: 'asc' },
} as const satisfies Record<Sort, object>;

const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;

@Injectable()
export class CatalogService {
  constructor(private readonly em: EntityManager) {}

  async listProducts(query: ListProductsQuery): Promise<ProductListResponse> {
    const { lang, sort, page, pageSize } = query;
    const [products, total] = await this.em.findAndCount(Product, productFilter(query), {
      orderBy: ORDER[sort],
      limit: pageSize,
      offset: (page - 1) * pageSize,
      // One query per relation, however many products there are.
      populate: ['variants', 'images'],
      strategy: 'select-in',
    });
    return {
      items: products.map((product) => toProductSummary(product, lang)),
      total,
      page,
      pageSize,
    };
  }

  /** Inactive products answer the same way as missing ones. */
  async findProduct(slug: string, lang: Lang): Promise<ProductResponse> {
    const product = PRODUCT_SLUG.test(slug)
      ? await this.em.findOne(
          Product,
          { slug, isActive: true },
          { populate: ['variants', 'images', 'tags'], strategy: 'select-in' },
        )
      : null;
    if (!product) {
      throw apiError(HttpStatus.NOT_FOUND, 'PRODUCT_NOT_FOUND', 'Product not found');
    }
    return toProduct(product, lang);
  }

  /** Cheapest first. */
  async listGiftWraps(lang: Lang): Promise<GiftWrapResponse[]> {
    const wraps = await this.em.find(
      GiftWrap,
      { isActive: true },
      { orderBy: { priceFils: 'asc', id: 'asc' } },
    );
    return wraps.map((wrap) => toGiftWrap(wrap, lang));
  }

  async listTags(lang: Lang): Promise<TagsResponse> {
    const tags = await this.em.findAll(Tag, { orderBy: { id: 'asc' } });
    const grouped: TagsResponse = { recipient: [], occasion: [], mood: [] };
    for (const tag of tags) grouped[tag.type].push(toTag(tag, lang));
    return grouped;
  }
}
