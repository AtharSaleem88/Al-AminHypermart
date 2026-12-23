export interface CatalogProduct {
  inStock?:boolean;
  id:string;title:string;image:string;price:number;oldPrice:number;
  department:string;brand:string;rating:number;
  categoryName?:string;subcategoryId?:string;subcategoryName?:string;
}
// Compatibility exports for older views; storefront inventory only comes from the API.
export const DEPARTMENTS: {id:string;name:string;image:string}[] = [];
export const CATALOG: CatalogProduct[] = [];
export interface CatalogFilters {
  category: string; brands: string[]; min: number; max: number | null; q: string; sort: string; offers: boolean;
}
export function filterCatalog(products: CatalogProduct[], filters: CatalogFilters): CatalogProduct[] {
  const words = filters.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const result = products.filter(p =>
    (!filters.category || p.department === filters.category) &&
    (!filters.brands.length || filters.brands.includes(p.brand)) &&
    p.price >= filters.min && p.price <= (filters.max ?? Infinity) &&
    (!filters.offers || p.oldPrice > p.price) &&
    words.every(word => `${p.title} ${p.brand} ${p.department}`.toLowerCase().includes(word))
  );
  if (filters.sort === 'price-asc') result.sort((a, b) => a.price - b.price);
  else if (filters.sort === 'price-desc') result.sort((a, b) => b.price - a.price);
  else if (filters.sort === 'name') result.sort((a, b) => a.title.localeCompare(b.title));
  else result.sort((a, b) => b.rating - a.rating);
  return result;
}

const liveProducts = new Map<string, CatalogProduct>();
export function registerLiveProducts(products: CatalogProduct[]): void { products.forEach(p => liveProducts.set(p.id,p)); }

export function findCatalogProduct(id?: string | number, name = ''): CatalogProduct | undefined {
  return liveProducts.get(String(id)) ?? [...liveProducts.values()].find(product => !!name && product.title.toLowerCase() === name.toLowerCase());
}
export function isProductAvailable(id?: string | number, name = ''): boolean {
  return findCatalogProduct(id, name)?.inStock !== false;
}
export function productAlternatives(id?: string | number, name = ''): CatalogProduct[] {
  const source = findCatalogProduct(id, name);
  if (!source) return [];
  return [...liveProducts.values()].filter(product => product.id !== source.id && product.inStock !== false && product.department === source.department)
    .sort((a, b) => Number(b.brand === source.brand) - Number(a.brand === source.brand) || Math.abs(a.price - source.price) - Math.abs(b.price - source.price)).slice(0, 3);
}
