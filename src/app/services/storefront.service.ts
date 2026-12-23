import { Injectable, inject, signal } from '@angular/core';
import { CustomerApiService, loadErrorMessage } from './customer-api.service';
import { CatalogProduct, registerLiveProducts } from '../data/catalog';
/** The catalogue stores imported goods under two brand names. */
export const IMPORTED_BRANDS = ['Imported', 'IMPORT'];
export interface StoreCategory { id: string; name: string; image: string; productCount: number; subcategories: StoreCategory[]; }
export function departmentImageUrl(department:{name:string;image?:string|null}):string {
 return department.image && !department.image.includes('/no-image.') ? department.image : 'https://images.al-aminhypermart.com/Department/'+encodeURIComponent(department.name.trim())+'.png';
}
// Shop links keep their short query names; the products API uses its own names for the same filters.
const API_FILTER_NAMES: Record<string, string> = { category: 'categoryId', subcategory: 'departmentId', q: 'query', min: 'minPrice', max: 'maxPrice' };
function productSearchParams(query: URLSearchParams): URLSearchParams {
 const params = new URLSearchParams();
 query.forEach((value, key) => params.set(API_FILTER_NAMES[key] ?? key, value));
 return params;
}
@Injectable({providedIn: 'root'})
export class StorefrontService {
 private api = inject(CustomerApiService);
 readonly categories = signal<StoreCategory[]>([]);
 /** The category open on the mobile categories page, kept so returning from the shop restores it. */
 readonly selectedCategoryId = signal('');
 readonly loading = signal(false);
 readonly error = signal('');
 private pending?: Promise<void>; private loaded = false;
 loadCategories(): Promise<void> {
  if(this.loaded) return Promise.resolve();
  if(this.pending) return this.pending;
  this.loading.set(true); this.error.set('');
  this.pending = this.api.request<StoreCategory[]>('categories/tree', undefined, undefined, 'GET').then(rows => { this.categories.set(rows); this.loaded=true; }).catch(e => this.error.set(loadErrorMessage(e))).finally(() => {this.loading.set(false);this.pending=undefined;});
  return this.pending;
 }
 categoryId(alias:string): string | null {
  const terms:Record<string,string[]>={vegetables:['produce','vegetable'],fruits:['produce'],drinks:['beverage','drink'],frozen:['frozen'],dairy:['dairy','milk'],pantry:['grocery','pantry']};
  return this.categories().find(c=> (terms[alias] ?? [alias]).some(term=>c.name.toLowerCase().includes(term)))?.id ?? null;
 }
 category(id:string):Promise<StoreCategory> {
  return this.api.request<StoreCategory>('categories/'+encodeURIComponent(id)+'/details',undefined,undefined,'GET');
 }
 async products(query: URLSearchParams, signal?: AbortSignal, quiet = false): Promise<{data: CatalogProduct[]; total: number; brands: {name:string;count:number}[]}> {
  const response = await this.api.request<any>('products/search?'+productSearchParams(query).toString(),undefined,undefined,'GET',signal,quiet);
  const data = response.data.map((p:any) => this.mapProduct(p)); registerLiveProducts(data);
  return {...response,data};
 }
 async product(id:string): Promise<CatalogProduct> { const p=this.mapProduct(await this.api.request<any>('products/'+encodeURIComponent(id)+'/details',undefined,undefined,'GET'));registerLiveProducts([p]);return p; }
 async alternatives(source:CatalogProduct): Promise<CatalogProduct[]> {
  const response=await this.products(new URLSearchParams({category:source.department,inStock:'true',pageSize:'4',page:'1'}));
  return response.data.filter(p=>p.id!==source.id && p.department===source.department && p.inStock===true).slice(0,3);
 }
 private mapProduct(p:any): CatalogProduct { return {id:p.id,title:p.title,image:p.image ?? '',price:p.price,oldPrice:p.oldPrice ?? p.price,department:p.categoryId,categoryName:p.categoryName,subcategoryId:p.departmentId,subcategoryName:p.departmentName,brand:p.brand?.trim() || '',rating:0,inStock:p.inStock}; }
}
