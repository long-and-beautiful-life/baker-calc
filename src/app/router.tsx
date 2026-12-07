import { createBrowserRouter, Navigate } from 'react-router'
import { LabelPage } from '../features/label/LabelPage'
import { ProductsPage } from '../features/products/ProductsPage'
import { RecipePage } from '../features/recipes/RecipePage'
import { RecipesIndex } from '../features/recipes/RecipesIndex'
import { SettingsPage } from '../features/settings/SettingsPage'
import { Layout } from './Layout'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/recipes" replace /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'recipes', element: <RecipesIndex /> },
      { path: 'recipes/:id', element: <RecipePage /> },
      { path: 'recipes/:id/label', element: <LabelPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/recipes" replace /> },
    ],
  },
], {
  // '/baker-calc/' на GitHub Pages (base в vite.config.ts)
  basename: import.meta.env.BASE_URL,
})
