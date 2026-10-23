import { Routes } from '@angular/router';
export const routes: Routes = [
  {
    path: '',
    title: 'Photos · Photo Library',
    loadComponent: () => import('./features/photos/photos-page').then((m) => m.PhotosPage),
  },
  {
    path: 'favorites',
    title: 'Favorites · Photo Library',
    loadComponent: () => import('./features/favorites/favorites-page').then((m) => m.FavoritesPage),
  },
  {
    path: 'photos/:id',
    title: 'Photo · Photo Library',
    loadComponent: () =>
      import('./features/photo-details/photo-details-page').then((m) => m.PhotoDetailsPage),
  },
  { path: '**', redirectTo: '' },
];
