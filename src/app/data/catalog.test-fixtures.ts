import { CatalogProduct, registerLiveProducts } from './catalog';
export const CATALOG:CatalogProduct[]=[
 {id:'beverage-kinnow-250ml',title:'Unavailable test product',department:'test-beverages',brand:'Test brand',price:100,oldPrice:120,image:'',rating:0,inStock:false},
 {id:'fixture-available-one',title:'Available test product one',department:'test-beverages',brand:'Test brand',price:250,oldPrice:300,image:'',rating:0,inStock:true},
 {id:'fixture-available-two',title:'Available test product two',department:'test-beverages',brand:'Test brand',price:500,oldPrice:500,image:'',rating:0,inStock:true}
];
registerLiveProducts(CATALOG);
