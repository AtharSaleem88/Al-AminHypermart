import { Routes } from '@angular/router';

/**
 * Readable shop addresses: /shop/grocery, /shop/grocery/bakery-items and /shop/product/almond-rusk-<id>.
 * Anything without a usable name keeps its ID in the address, and the shop page understands both.
 */
interface Named { id:string;name:string; }
interface NamedCategory extends Named { subcategories?:Named[]; }

/** Children of the shop route. The shop page stays open while the address moves between them. */
export const SHOP_CHILD_ROUTES: Routes = [
  { path:'', pathMatch:'full', children:[] },
  { path:':category', children:[] },
  { path:':category/:department', children:[] },
];

const ID=/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function isCatalogId(value:string):boolean { return value.length===36 && ID.test(value); }

function slug(name:string):string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
}

const listKeys=new WeakMap<readonly Named[],Map<string,string>>();
/** Address name of every item by lower-case ID. Of two items with the same name, the later one also carries part of its ID. */
function keysOf(items:readonly Named[]):Map<string,string> {
  let keys=listKeys.get(items);
  if(!keys) {
    keys=new Map();
    // "product" is taken by the product pages.
    const used=new Set(['','product']);
    for(const item of items) {
      const id=item.id.toLowerCase();const name=slug(item.name);
      let key=name;
      if(used.has(key))key=name?`${name}-${id.slice(0,8)}`:id;
      if(used.has(key))key=id;
      used.add(key);keys.set(id,key);
    }
    listKeys.set(items,keys);
  }
  return keys;
}

/** Finds an item by its name in the address or by its ID. */
export function findByAddress<T extends Named>(items:readonly T[]|undefined,value:string):T|undefined {
  if(!items || !value)return undefined;
  const wanted=value.toLowerCase();const keys=keysOf(items);
  return items.find(item=>keys.get(item.id.toLowerCase())===wanted) ?? items.find(item=>item.id.toLowerCase()===wanted);
}

export function shopPath(categories:readonly NamedCategory[],categoryId?:string|null,departmentId?:string|null):string {
  if(!categoryId)return '/shop';
  const id=categoryId.toLowerCase();
  const path='/shop/'+(keysOf(categories).get(id) ?? id);
  if(!departmentId)return path;
  const departments=categories.find(category=>category.id.toLowerCase()===id)?.subcategories ?? [];
  const department=departmentId.toLowerCase();
  return path+'/'+(keysOf(departments).get(department) ?? department);
}

export function productPath(id:string,name=''):string {
  const title=isCatalogId(id)?slug(name):'';
  return '/shop/product/'+(title?title+'-':'')+id;
}
/** The product ID at the end of a product address. */
export function productIdFrom(address:string):string { return ID.exec(address)?.[0] ?? address; }
