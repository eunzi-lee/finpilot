import { useEffect, useMemo, useState } from 'react'
import BudgetContext from './BudgetContext'
import useTransactions from '../hooks/useTransactions'

const STORAGE_KEY = 'finpilot-budgets'

function getSavedBudgets() {
    try {
        const savedBudgets = localStorage.getItem(STORAGE_KEY)

        if (!savedBudgets) {
            return []
        }

        const parsedBudgets = JSON.parse(savedBudgets)

        return Array.isArray(parsedBudgets)
            ? parsedBudgets
            : []
    } catch (error) {
        console.error(
            '예산 데이터를 불러오지 못했습니다.',
            error,
        )

        return []
    }
}

function createBudgetId() {
    if (
        typeof crypto !== 'undefined' &&
        typeof crypto.randomUUID === 'function'
    ) {
        return crypto.randomUUID()
    }

    return `${Date.now()}-${Math.random()}`
}

function BudgetProvider({ children }) {
    const {
        selectedMonth,
        monthlyTransactions,
    } = useTransactions()

    const [budgets, setBudgets] = useState(
        getSavedBudgets,
    )

    useEffect(() => {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(budgets),
        )
    }, [budgets])

    /*
     * 예산 저장
     *
     * - id가 있으면 기존 예산 수정
     * - 같은 월/카테고리 예산이 이미 있다면 금액 수정
     * - 없다면 새로운 예산 생성
     */
    const saveBudget = (budgetData) => {
        const normalizedAmount = Number(
            budgetData.amount,
        )

        if (
            Number.isNaN(normalizedAmount) ||
            normalizedAmount < 0
        ) {
            return
        }

        if (budgetData.id) {
            setBudgets((previousBudgets) =>
                previousBudgets.map((budget) => {
                    if (budget.id !== budgetData.id) {
                        return budget
                    }

                    return {
                        ...budget,
                        amount: normalizedAmount,
                        updatedAt: new Date().toISOString(),
                    }
                }),
            )

            return
        }

        setBudgets((previousBudgets) => {
            const existingBudget =
                previousBudgets.find(
                    (budget) =>
                        budget.month === selectedMonth &&
                        budget.category ===
                            budgetData.category,
                )

            if (existingBudget) {
                return previousBudgets.map(
                    (budget) => {
                        if (
                            budget.id !==
                            existingBudget.id
                        ) {
                            return budget
                        }

                        return {
                            ...budget,
                            amount: normalizedAmount,
                            updatedAt:
                                new Date().toISOString(),
                        }
                    },
                )
            }

            const newBudget = {
                id: createBudgetId(),
                month: selectedMonth,
                category: budgetData.category,
                amount: normalizedAmount,
                createdAt: new Date().toISOString(),
                updatedAt: null,
            }

            return [
                newBudget,
                ...previousBudgets,
            ]
        })
    }

    /*
     * 예산 삭제
     */
    const deleteBudget = (budgetId) => {
        setBudgets((previousBudgets) =>
            previousBudgets.filter(
                (budget) => budget.id !== budgetId,
            ),
        )
    }

    /*
     * 현재 선택한 월의 예산
     */
    const selectedMonthBudgets = useMemo(() => {
        return budgets
            .filter(
                (budget) =>
                    budget.month === selectedMonth,
            )
            .sort(
                (first, second) =>
                    second.amount - first.amount,
            )
    }, [budgets, selectedMonth])

    /*
     * 현재 월 지출을 카테고리별로 합산
     *
     * 거래 추가/수정/삭제 시 monthlyTransactions가
     * 변경되므로 자동으로 다시 계산된다.
     */
    const expenseByCategory = useMemo(() => {
        return monthlyTransactions
            .filter(
                (transaction) =>
                    transaction.type === 'expense',
            )
            .reduce((totals, transaction) => {
                const category =
                    transaction.category || '기타'

                const amount =
                    Number(transaction.amount) || 0

                totals[category] =
                    (totals[category] || 0) +
                    amount

                return totals
            }, {})
    }, [monthlyTransactions])

    /*
     * 이번 달 전체 실제 지출
     *
     * 예산 설정 여부와 관계없이 모든 지출 거래를 계산한다.
     */
    const monthlyExpenseTotal = useMemo(() => {
        return monthlyTransactions
            .filter(
                (transaction) =>
                    transaction.type === 'expense',
            )
            .reduce(
                (total, transaction) =>
                    total +
                    (Number(transaction.amount) || 0),
                0,
            )
    }, [monthlyTransactions])

    /*
     * 카테고리별 예산 사용 현황
     */
    const budgetItems = useMemo(() => {
        return selectedMonthBudgets
            .map((budget) => {
                const spent =
                    expenseByCategory[
                        budget.category
                    ] || 0

                const remaining =
                    Number(budget.amount) - spent

                const usageRate =
                    budget.amount > 0
                        ? Number(
                              (
                                  (spent /
                                      Number(
                                          budget.amount,
                                      )) *
                                  100
                              ).toFixed(1),
                          )
                        : 0

                return {
                    ...budget,
                    amount: Number(budget.amount),
                    spent,
                    remaining,
                    usageRate,

                    isWarning:
                        usageRate >= 80 &&
                        usageRate <= 100,

                    isOverBudget:
                        usageRate > 100,
                }
            })
            .sort(
                (first, second) =>
                    second.usageRate -
                    first.usageRate,
            )
    }, [
        expenseByCategory,
        selectedMonthBudgets,
    ])

    /*
     * 전체 예산 요약
     */
    const budgetSummary = useMemo(() => {
        const totalBudget =
            selectedMonthBudgets.reduce(
                (total, budget) =>
                    total +
                    (Number(budget.amount) || 0),
                0,
            )

        /*
         * 예산을 설정하지 않은 카테고리까지 포함한
         * 실제 이번 달 전체 지출
         */
        const totalSpent = monthlyExpenseTotal

        const remaining =
            totalBudget > 0
                ? totalBudget - totalSpent
                : 0

        const usageRate =
            totalBudget > 0
                ? Number(
                      (
                          (totalSpent /
                              totalBudget) *
                          100
                      ).toFixed(1),
                  )
                : 0

        const overBudgetCount =
            budgetItems.filter(
                (budget) =>
                    budget.isOverBudget,
            ).length

        const warningCount =
            budgetItems.filter(
                (budget) =>
                    budget.isWarning,
            ).length

        return {
            totalBudget,
            totalSpent,
            remaining,
            usageRate,
            overBudgetCount,
            warningCount,
        }
    }, [
        budgetItems,
        monthlyExpenseTotal,
        selectedMonthBudgets,
    ])

    const contextValue = {
        budgets,
        selectedMonthBudgets,
        budgetItems,
        budgetSummary,
        saveBudget,
        deleteBudget,
    }

    return (
        <BudgetContext.Provider
            value={contextValue}
        >
            {children}
        </BudgetContext.Provider>
    )
}

export default BudgetProvider