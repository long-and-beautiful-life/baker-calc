import { createBrowserRouter, Navigate } from 'react-router'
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
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/recipes" replace /> },
    ],
  },
], {
  // '/baker-calc/' на GitHub Pages (base в vite.config.ts)
  basename: import.meta.env.BASE_URL,
})
