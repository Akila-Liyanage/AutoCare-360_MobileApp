import { apiClient } from './apiClient';
import { vehiclesService } from './vehicles.service';
import {
  CreateExpensePayload,
  Expense,
  ExpenseSummary,
  UpdateExpensePayload,
} from '../types/domain.types';

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
}

const EMPTY_SUMMARY: ExpenseSummary = {
  totalExpense: 0,
  totalExpenses: 0,
  serviceExpenseTotal: 0,
  manualExpenseTotal: 0,
  expenseCount: 0,
  categoryBreakdown: [],
  monthlyBreakdown: [],
};

const mergeExpenseSummaries = (summaries: ExpenseSummary[]): ExpenseSummary => {
  let totalExpense = 0;
  let serviceExpenseTotal = 0;
  let manualExpenseTotal = 0;
  let expenseCount = 0;
  const catMap: Record<string, { total: number; count: number }> = {};
  const monthMap: Record<string, { total: number; count: number }> = {};

  for (const s of summaries) {
    totalExpense += Number(s.totalExpense) || 0;
    serviceExpenseTotal += Number(s.serviceExpenseTotal) || 0;
    manualExpenseTotal += Number(s.manualExpenseTotal) || 0;
    expenseCount += Number(s.expenseCount) || 0;
    for (const c of s.categoryBreakdown || []) {
      const prev = catMap[c.category] || { total: 0, count: 0 };
      catMap[c.category] = {
        total: prev.total + (Number(c.total) || 0),
        count: prev.count + (Number(c.count) || 0),
      };
    }
    for (const m of s.monthlyBreakdown || []) {
      const prev = monthMap[m.month] || { total: 0, count: 0 };
      monthMap[m.month] = {
        total: prev.total + (Number(m.total) || 0),
        count: prev.count + (Number(m.count) || 0),
      };
    }
  }

  return {
    totalExpense,
    totalExpenses: totalExpense,
    serviceExpenseTotal,
    manualExpenseTotal,
    expenseCount,
    categoryBreakdown: Object.entries(catMap)
      .map(([category, v]) => ({ category, total: v.total, count: v.count }))
      .sort((a, b) => b.total - a.total),
    monthlyBreakdown: Object.entries(monthMap)
      .map(([month, v]) => ({ month, total: v.total, count: v.count }))
      .sort((a, b) => b.month.localeCompare(a.month)),
  };
};

export const expensesService = {
  async getExpenseSummary(vehicleId?: string): Promise<ExpenseSummary> {
    if (vehicleId) {
      const res = await apiClient.get<ApiEnvelope<{ summary: ExpenseSummary }>>(
        `/api/expenses/summary/${encodeURIComponent(vehicleId)}`
      );
      return res?.data?.summary ?? EMPTY_SUMMARY;
    }

    // Authoritative backend requires vehicleId on /api/expenses/summary; aggregate across owner's vehicles
    const vehicles = await vehiclesService.getVehicles();
    if (vehicles.length === 0) return EMPTY_SUMMARY;
    const settled = await Promise.allSettled(
      vehicles.map((v) => expensesService.getExpenseSummary(v._id))
    );
    const summaries = settled
      .filter((r): r is PromiseFulfilledResult<ExpenseSummary> => r.status === 'fulfilled')
      .map((r) => r.value);
    return mergeExpenseSummaries(summaries);
  },

  async getExpenses(params?: {
    vehicleId?: string;
    category?: string;
  }): Promise<Expense[]> {
    if (params?.vehicleId) {
      const res = await apiClient.get<ApiEnvelope<{ expenses: Expense[] }>>(
        '/api/expenses',
        { query: params }
      );
      return Array.isArray(res?.data?.expenses) ? res.data.expenses : [];
    }

    const vehicles = await vehiclesService.getVehicles();
    if (vehicles.length === 0) return [];
    const settled = await Promise.allSettled(
      vehicles.map((v) => expensesService.getVehicleExpenses(v._id))
    );
    const merged: Expense[] = [];
    for (const item of settled) {
      if (item.status === 'fulfilled') {
        merged.push(...item.value);
      }
    }
    const filtered = params?.category
      ? merged.filter((e) => e.category === params.category)
      : merged;
    return filtered.sort(
      (a, b) =>
        new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime()
    );
  },

  async getVehicleExpenses(vehicleId: string): Promise<Expense[]> {
    const res = await apiClient.get<ApiEnvelope<{ expenses: Expense[] }>>(
      `/api/vehicles/${encodeURIComponent(vehicleId)}/expenses`
    );
    return Array.isArray(res?.data?.expenses) ? res.data.expenses : [];
  },

  async createExpense(payload: CreateExpensePayload): Promise<Expense> {
    const res = await apiClient.post<ApiEnvelope<{ expense: Expense }>>(
      '/api/expenses',
      payload
    );
    return res.data.expense;
  },

  async getExpenseById(expenseId: string): Promise<Expense> {
    const res = await apiClient.get<ApiEnvelope<{ expense: Expense }>>(
      `/api/expenses/${encodeURIComponent(expenseId)}`
    );
    return res.data.expense;
  },

  async updateExpense(
    expenseId: string,
    payload: UpdateExpensePayload
  ): Promise<Expense> {
    const res = await apiClient.patch<ApiEnvelope<{ expense: Expense }>>(
      `/api/expenses/${encodeURIComponent(expenseId)}`,
      payload
    );
    return res.data.expense;
  },

  async deleteExpense(expenseId: string): Promise<void> {
    await apiClient.delete<ApiEnvelope<Record<string, unknown>>>(
      `/api/expenses/${encodeURIComponent(expenseId)}`
    );
  },
};
