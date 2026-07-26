import { apiRequest } from './client';
import type { OrderResponse, Page } from './types';

export function createOrder(listingId: string, quantityBags: number, message?: string) {
  return apiRequest<OrderResponse>(`/listings/${listingId}/orders`, {
    method: 'POST',
    body: { quantityBags, message },
  });
}

export function myOrders(page = 0, size = 50) {
  return apiRequest<Page<OrderResponse>>('/orders', { query: { page, size } });
}

export function getOrder(id: string) {
  return apiRequest<OrderResponse>(`/orders/${id}`);
}

export function acceptOrder(id: string) {
  return apiRequest<OrderResponse>(`/orders/${id}/accept`, { method: 'POST' });
}

export function rejectOrder(id: string) {
  return apiRequest<OrderResponse>(`/orders/${id}/reject`, { method: 'POST' });
}

export function cancelOrder(id: string) {
  return apiRequest<OrderResponse>(`/orders/${id}/cancel`, { method: 'POST' });
}

export function completeOrder(id: string) {
  return apiRequest<OrderResponse>(`/orders/${id}/complete`, { method: 'POST' });
}
