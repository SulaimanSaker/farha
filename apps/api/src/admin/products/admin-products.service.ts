import { EntityManager } from '@mikro-orm/postgresql';
import { Injectable } from '@nestjs/common';
import type { Lang } from '../../catalog/dto/lang.query.js';
import type { ListAdminProductsQuery } from './dto/list-products.query.js';
import type { ChangeProductBody, CreateProductBody } from './dto/product-details.body.js';
import type { AdminProductListResponse, AdminProductResponse } from './dto/responses.js';
import type { ChangeVariantBody, NewVariantBody } from './dto/variant.body.js';
import { findProduct, listProducts } from './read-products.js';
import { changeProduct, createProduct, setVisible } from './save-product.js';
import { addVariant, changeStock, changeVariant } from './save-variant.js';

/** Every change answers with the product as it is afterwards. */
@Injectable()
export class AdminProductsService {
  constructor(private readonly em: EntityManager) {}

  list(query: ListAdminProductsQuery): Promise<AdminProductListResponse> {
    return listProducts(this.em.fork(), query);
  }

  find(slug: string, lang: Lang): Promise<AdminProductResponse> {
    return findProduct(this.em.fork(), slug, lang);
  }

  async create(body: CreateProductBody, lang: Lang): Promise<AdminProductResponse> {
    return this.find(await createProduct(this.em, body), lang);
  }

  async change(slug: string, body: ChangeProductBody, lang: Lang): Promise<AdminProductResponse> {
    await changeProduct(this.em, slug, body);
    return this.find(slug, lang);
  }

  async setVisible(slug: string, visible: boolean, lang: Lang): Promise<AdminProductResponse> {
    await setVisible(this.em, slug, visible);
    return this.find(slug, lang);
  }

  async addVariant(slug: string, body: NewVariantBody, lang: Lang): Promise<AdminProductResponse> {
    await addVariant(this.em, slug, body);
    return this.find(slug, lang);
  }

  async changeVariant(
    slug: string,
    sku: string,
    body: ChangeVariantBody,
    lang: Lang,
  ): Promise<AdminProductResponse> {
    await changeVariant(this.em, slug, sku, body);
    return this.find(slug, lang);
  }

  async changeStock(
    slug: string,
    sku: string,
    change: number,
    lang: Lang,
  ): Promise<AdminProductResponse> {
    await changeStock(this.em, slug, sku, change);
    return this.find(slug, lang);
  }
}
