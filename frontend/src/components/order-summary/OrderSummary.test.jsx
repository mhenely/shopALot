import { test, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { configureStore } from '@reduxjs/toolkit'
import { MemoryRouter } from 'react-router-dom'

import OrderSummary from './OrderSummary'

test('total is the sum of item prices, matching the Stripe charge', () => {
  const items = [
    { id: '1', name: 'Soccer', category: 'sports', price: 11, quantity: 2, imageUrl: ['a.jpg'] },
    { id: '2', name: 'Hockey', category: 'sports', price: 6, quantity: 1, imageUrl: ['b.jpg'] },
  ]
  const store = configureStore({ reducer: { cartItems: () => ({ items }) } })

  render(
    <Provider store={store}>
      <MemoryRouter>
        <OrderSummary />
      </MemoryRouter>
    </Provider>
  )

  expect(screen.getByText('Total').nextSibling).toHaveTextContent('$28.00')
  expect(screen.queryByText('Shipping')).toBeNull()
  expect(screen.queryByText('Taxes')).toBeNull()
})
