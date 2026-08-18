function formatCurrency(amount, signed = false) {
    const numericAmount = Number(amount) || 0

    const formattedAmount =
        new Intl.NumberFormat('ko-KR').format(
            Math.abs(Math.round(numericAmount)),
        )

    if (signed && numericAmount < 0) {
        return `-${formattedAmount}원`
    }

    return `${formattedAmount}원`
}

function getCurrentMonth() {
    const today = new Date()
    const timezoneOffset =
        today.getTimezoneOffset() * 60000

    return new Date(
        today.getTime() - timezoneOffset,
    )
        .toISOString()
        .slice(0, 7)
}

function getDaysRemaining(selectedMonth) {
    if (selectedMonth !== getCurrentMonth()) {
        return null
    }

    const today = new Date()

    const lastDay = new Date(
        today.getFullYear(),
        today.getMonth() + 1,
        0,
    ).getDate()

    return Math.max(
        lastDay - today.getDate() + 1,
        1,
    )
}

function findMentionedCategory(
    message,
    categoryExpenseData,
    budgetItems,
) {
    const categories = new Set([
        ...categoryExpenseData.map(
            (item) => item.category,
        ),
        ...budgetItems.map(
            (item) => item.category,
        ),
    ])

    return [...categories].find(
        (category) =>
            message.includes(
                category.toLowerCase(),
            ),
    )
}

export function createCoachReply({
    message,
    monthlySummary,
    categoryExpenseData,
    budgetItems,
    budgetSummary,
    selectedMonth,
}) {
    const normalizedMessage = message
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ')

    const hasFinancialData =
        monthlySummary.income > 0 ||
        monthlySummary.expense > 0

    if (!hasFinancialData) {
        return '아직 분석할 거래 데이터가 없어요. 수입이나 지출을 먼저 기록하면 소비 패턴과 예산 상태를 함께 분석해드릴게요.'
    }

    const topCategory =
        categoryExpenseData.length > 0
            ? categoryExpenseData[0]
            : null

    const topCategoryRate =
        topCategory &&
        monthlySummary.expense > 0
            ? Number(
                  (
                      (topCategory.amount /
                          monthlySummary.expense) *
                      100
                  ).toFixed(1),
              )
            : 0

    const overBudgetItems =
        budgetItems.filter(
            (budget) => budget.isOverBudget,
        )

    const warningBudgetItems =
        budgetItems.filter(
            (budget) => budget.isWarning,
        )

    /*
     * 사용자가 특정 카테고리를 언급했는지 확인
     * ex) "쇼핑 얼마나 썼어?"
     */
    const mentionedCategory =
        findMentionedCategory(
            normalizedMessage,
            categoryExpenseData,
            budgetItems,
        )

    if (mentionedCategory) {
        const categoryExpense =
            categoryExpenseData.find(
                (item) =>
                    item.category ===
                    mentionedCategory,
            )

        const categoryBudget =
            budgetItems.find(
                (item) =>
                    item.category ===
                    mentionedCategory,
            )

        const spent =
            categoryExpense?.amount || 0

        if (
            /얼마|썼|지출|사용|소비|예산|남았/.test(
                normalizedMessage,
            )
        ) {
            if (categoryBudget) {
                if (
                    categoryBudget.remaining < 0
                ) {
                    return `${mentionedCategory}에는 이번 달 ${formatCurrency(
                        spent,
                    )}을 사용했어요. 설정 예산은 ${formatCurrency(
                        categoryBudget.amount,
                    )}이고 현재 ${formatCurrency(
                        Math.abs(
                            categoryBudget.remaining,
                        ),
                    )} 초과한 상태예요.`
                }

                return `${mentionedCategory}에는 이번 달 ${formatCurrency(
                    spent,
                )}을 사용했어요. 예산 ${formatCurrency(
                    categoryBudget.amount,
                )} 중 ${categoryBudget.usageRate}%를 사용했고, ${formatCurrency(
                    categoryBudget.remaining,
                )}이 남아 있어요.`
            }

            return `${mentionedCategory}에는 이번 달 ${formatCurrency(
                spent,
            )}을 사용했어요. 아직 ${mentionedCategory} 카테고리의 예산은 설정되어 있지 않아요.`
        }
    }

    /*
     * 절약 / 소비 줄이기 질문
     */
    if (
        /줄이|절약|아껴|아끼|과소비|줄여|줄일/.test(
            normalizedMessage,
        )
    ) {
        if (overBudgetItems.length > 0) {
            const target =
                overBudgetItems[0]

            return `${target.category} 지출부터 점검하는 것을 추천해요. 현재 ${formatCurrency(
                target.spent,
            )}을 사용해 예산 ${formatCurrency(
                target.amount,
            )}을 ${formatCurrency(
                Math.abs(target.remaining),
            )} 초과했어요. 다음 지출에서는 ${target.category} 소비를 우선 줄여보세요.`
        }

        if (
            warningBudgetItems.length > 0
        ) {
            const target =
                warningBudgetItems[0]

            return `${target.category} 지출을 우선 조절해보는 게 좋아요. 현재 예산의 ${target.usageRate}%를 사용했고 남은 예산은 ${formatCurrency(
                target.remaining,
            )}이에요.`
        }

        if (topCategory) {
            return `이번 달에는 ${topCategory.category} 지출이 ${formatCurrency(
                topCategory.amount,
            )}으로 가장 많고 전체 지출의 ${topCategoryRate}%를 차지하고 있어요. 절약을 시작한다면 이 카테고리부터 확인해보는 것을 추천해요.`
        }
    }

    /*
     * 가장 많이 소비한 항목 질문
     */
    if (
        /가장|최다|많이 쓴|많이 사용|소비 비중|어디에/.test(
            normalizedMessage,
        )
    ) {
        if (!topCategory) {
            return '이번 달에는 아직 분석할 지출 데이터가 없어요.'
        }

        return `이번 달 가장 많이 지출한 카테고리는 ${topCategory.category}예요. ${formatCurrency(
            topCategory.amount,
        )}을 사용했고 전체 지출의 ${topCategoryRate}%를 차지하고 있어요.`
    }

    /*
     * 예산 관련 질문
     */
    if (
        /예산|얼마 남|남은 돈|남았/.test(
            normalizedMessage,
        )
    ) {
        if (
            budgetSummary.totalBudget === 0
        ) {
            return '아직 설정된 예산이 없어요. 예산 관리 페이지에서 카테고리별 예산을 설정하면 사용률과 남은 금액까지 분석해드릴 수 있어요.'
        }

        if (overBudgetItems.length > 0) {
            const categories =
                overBudgetItems
                    .map(
                        (budget) =>
                            budget.category,
                    )
                    .join(', ')

            return `이번 달 전체 예산은 ${formatCurrency(
                budgetSummary.totalBudget,
            )}이고 현재 ${formatCurrency(
                budgetSummary.totalSpent,
            )}을 사용했어요. 전체 사용률은 ${budgetSummary.usageRate}%이며 ${categories} 카테고리가 예산을 초과한 상태예요.`
        }

        return `이번 달 전체 예산은 ${formatCurrency(
            budgetSummary.totalBudget,
        )}이고 ${formatCurrency(
            budgetSummary.totalSpent,
        )}을 사용했어요. 현재 ${formatCurrency(
            Math.max(
                budgetSummary.remaining,
                0,
            ),
        )}이 남아 있고 전체 사용률은 ${budgetSummary.usageRate}%예요.`
    }

    /*
     * 수입 / 잔액 / 저축 질문
     */
    if (
        /저축|저축률|잔액|수입|적자|흑자/.test(
            normalizedMessage,
        )
    ) {
        if (monthlySummary.income === 0) {
            return `이번 달 지출은 ${formatCurrency(
                monthlySummary.expense,
            )}이지만 아직 등록된 수입이 없어요. 수입을 기록하면 저축률과 월간 잔액을 계산할 수 있어요.`
        }

        if (monthlySummary.balance < 0) {
            return `이번 달 수입은 ${formatCurrency(
                monthlySummary.income,
            )}, 지출은 ${formatCurrency(
                monthlySummary.expense,
            )}이에요. 현재 잔액은 ${formatCurrency(
                monthlySummary.balance,
                true,
            )}이고 저축률은 ${monthlySummary.savingsRate}%로 적자 상태예요.`
        }

        return `이번 달 수입은 ${formatCurrency(
            monthlySummary.income,
        )}, 지출은 ${formatCurrency(
            monthlySummary.expense,
        )}이에요. 현재 ${formatCurrency(
            monthlySummary.balance,
        )}이 남아 있고 저축률은 ${monthlySummary.savingsRate}%예요.`
    }

    /*
     * 하루 사용 가능 금액 질문
     */
    if (
        /하루|남은 기간|얼마까지|며칠/.test(
            normalizedMessage,
        )
    ) {
        const daysRemaining =
            getDaysRemaining(selectedMonth)

        if (!daysRemaining) {
            return '하루 사용 가능 금액은 현재 진행 중인 달을 기준으로 계산할 수 있어요. 현재 월로 조회하면 남은 기간 기준 금액을 안내해드릴게요.'
        }

        if (
            budgetSummary.totalBudget === 0
        ) {
            return '하루 사용 가능 금액을 계산하려면 먼저 이번 달 예산을 설정해주세요.'
        }

        if (budgetSummary.remaining <= 0) {
            return '현재 남아 있는 예산이 없어서 하루 사용 가능 금액을 계산하기 어려워요. 추가 지출 전에 예산 초과 항목을 먼저 확인해보세요.'
        }

        const dailyBudget = Math.floor(
            budgetSummary.remaining /
                daysRemaining,
        )

        return `이번 달은 ${daysRemaining}일 남았어요. 현재 남은 예산 ${formatCurrency(
            budgetSummary.remaining,
        )}을 기준으로 하루 평균 약 ${formatCurrency(
            dailyBudget,
        )}까지 사용할 수 있어요.`
    }

    /*
     * 기본 답변
     */
    if (monthlySummary.balance < 0) {
        return `이번 달에는 ${formatCurrency(
            monthlySummary.expense,
        )}을 지출했고 현재 수입보다 ${formatCurrency(
            Math.abs(
                monthlySummary.balance,
            ),
        )} 더 사용했어요. ${
            topCategory
                ? `${topCategory.category} 지출 비중이 ${topCategoryRate}%로 가장 높으니 이 항목부터 확인해보는 것을 추천해요.`
                : '지출 내역을 확인해 소비를 조절해보는 것을 추천해요.'
        }`
    }

    if (
        warningBudgetItems.length > 0
    ) {
        const warningBudget =
            warningBudgetItems[0]

        return `전체적인 자금 흐름은 괜찮아요. 다만 ${warningBudget.category} 예산을 ${warningBudget.usageRate}% 사용했기 때문에 남은 기간에는 이 카테고리의 지출을 조금 조절하는 것이 좋아요.`
    }

    return `현재 저축률은 ${monthlySummary.savingsRate}%이고 ${
        topCategory
            ? `가장 많이 사용한 카테고리는 ${topCategory.category}예요.`
            : ''
    } 전체적인 소비 흐름은 안정적인 편이에요.`
}