import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'shop/product/:id',
    renderMode: RenderMode.Server
  },
  {
    path: 'shop/:category',
    renderMode: RenderMode.Server
  },
  {
    path: 'shop/:category/:department',
    renderMode: RenderMode.Server
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
