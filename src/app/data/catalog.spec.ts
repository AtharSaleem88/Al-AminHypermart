import { CATALOG, CatalogFilters, filterCatalog } from './catalog';
import { CATALOG as fixtures } from './catalog.test-fixtures';
describe('Catalogue filtering with live inventory',()=>{
 const defaults:CatalogFilters={category:'',brands:[],min:0,max:100000,q:'',sort:'popular',offers:false};
 it('does not ship demo products',()=>expect(CATALOG).toEqual([]));
 it('combines category brand price and query filters',()=>{const p=fixtures[1];expect(filterCatalog(fixtures,{...defaults,category:p.department,brands:[p.brand],min:p.price,max:p.price,q:'available one'})).toEqual([p]);expect(filterCatalog(fixtures,{...defaults,category:'other'})).toEqual([]);});
 it('sorts without mutating source inventory',()=>{const before=fixtures.map(p=>p.id);const rows=filterCatalog(fixtures,{...defaults,sort:'price-asc'});expect(rows[0].price).toBe(100);expect(fixtures.map(p=>p.id)).toEqual(before);});
});
