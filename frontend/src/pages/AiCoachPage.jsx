import { useNavigate } from 'react-router'
import useTransactions from '../hooks/useTransactions'
import useBudgets from '../hooks/useBudgets'
import AiCoachChat from '../components/ai/AiCoachChat'

function formatCurrency(amount) {
    return `${new Intl.NumberFormat('ko-KR').format(
        Math.round(Math.abs(amount)),
    )}원`
}

function formatSignedCurrency(amount) {
    const formattedAmount =
        new Intl.NumberFormat('ko-KR').format(
            Math.abs(Math.round(amount)),
        )

    return amount < 0
        ? `-${formattedAmount}원`
        : `${formattedAmount}원`
}

function formatMonth(selectedMonth) {
    const [year, month] = selectedMonth.split('-')

    return `${year}년 ${Number(month)}월`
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

function AiCoachPage() {
    const navigate = useNavigate()

    const {
        monthlyTransactions,
        monthlySummary,
        categoryExpenseData,
        selectedMonth,
        setSelectedMonth,
    } = useTransactions()

    const {
        budgetItems,
        budgetSummary,
    } = useBudgets()

    const selectedMonthText =
        formatMonth(selectedMonth)

    const expenseTransactions =
        monthlyTransactions.filter(
            (transaction) =>
                transaction.type === 'expense',
        )

    const hasTransactions =
        monthlyTransactions.length > 0

    const hasExpense =
        monthlySummary.expense > 0

    const topCategory =
        categoryExpenseData.length > 0
            ? categoryExpenseData[0]
            : null

    const topCategoryRate =
        topCategory && monthlySummary.expense > 0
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

    const daysRemaining =
        getDaysRemaining(selectedMonth)

    const dailyAvailableBudget =
        daysRemaining &&
        budgetSummary.remaining > 0
            ? Math.floor(
                  budgetSummary.remaining /
                      daysRemaining,
              )
            : 0

    /*
     * 현재 금융 상태 판단
     */
    let status = '분석 대기'
    let statusClass =
        'coach-status-waiting'

    let coachMessage =
        '거래를 기록하면 소비 패턴을 분석해 맞춤 코칭을 제공할게요.'

    if (hasTransactions) {
        if (
            budgetSummary.remaining < 0 ||
            overBudgetItems.length > 0 ||
            monthlySummary.balance < 0
        ) {
            status = '주의 필요'
            statusClass =
                'coach-status-danger'

            coachMessage =
                '현재 소비 흐름에서 조정이 필요한 항목이 보여요. 예산을 초과한 영역부터 확인해보세요.'
        } else if (
            warningBudgetItems.length > 0 ||
            budgetSummary.usageRate >= 80 ||
            (monthlySummary.income > 0 &&
                monthlySummary.savingsRate < 20)
        ) {
            status = '점검 필요'
            statusClass =
                'coach-status-warning'

            coachMessage =
                '전체 흐름은 괜찮지만 일부 지출을 조금만 조절하면 더 안정적으로 관리할 수 있어요.'
        } else {
            status = '양호'
            statusClass =
                'coach-status-good'

            coachMessage =
                '현재 소비와 예산 흐름이 안정적이에요. 지금의 관리 습관을 유지해보세요.'
        }
    }

    /*
     * AI 소비 인사이트 생성
     */
    const insights = []

    /*
     * 1. 최다 소비 카테고리
     */
    if (!hasExpense) {
        insights.push({
            icon: '◌',
            title: '지출 데이터가 필요해요',
            description:
                '이번 달 지출 거래를 등록하면 카테고리별 소비 패턴을 분석할 수 있어요.',
            tone: 'normal',
        })
    } else if (topCategory) {
        insights.push({
            icon: '◎',
            title: `${topCategory.category} 지출 비중이 가장 높아요`,
            description: `이번 달 ${topCategory.category}에 ${formatCurrency(
                topCategory.amount,
            )}을 사용했고, 전체 지출의 ${topCategoryRate}%를 차지하고 있어요.`,
            tone:
                topCategoryRate >= 40
                    ? 'warning'
                    : 'normal',
        })
    }

    /*
     * 2. 예산 상태
     */
    if (budgetSummary.totalBudget === 0) {
        insights.push({
            icon: '₩',
            title: '예산을 설정해보세요',
            description:
                '카테고리별 예산을 설정하면 소비 속도와 초과 여부까지 함께 분석할 수 있어요.',
            tone: 'normal',
        })
    } else if (overBudgetItems.length > 0) {
        const mostOverBudget =
            overBudgetItems[0]

        insights.push({
            icon: '!',
            title: `${mostOverBudget.category} 예산을 초과했어요`,
            description: `${mostOverBudget.category}에서 예산보다 ${formatCurrency(
                Math.abs(
                    mostOverBudget.remaining,
                ),
            )} 더 사용했어요. 다음 지출 전에 한 번 확인해보는 것이 좋아요.`,
            tone: 'danger',
        })
    } else if (
        warningBudgetItems.length > 0
    ) {
        const warningBudget =
            warningBudgetItems[0]

        insights.push({
            icon: '!',
            title: `${warningBudget.category} 예산이 얼마 남지 않았어요`,
            description: `${warningBudget.category} 예산의 ${warningBudget.usageRate}%를 사용했어요. 남은 금액은 ${formatCurrency(
                Math.max(
                    warningBudget.remaining,
                    0,
                ),
            )}이에요.`,
            tone: 'warning',
        })
    } else {
        insights.push({
            icon: '✓',
            title: '예산 범위 안에서 사용 중이에요',
            description: `현재 전체 예산의 ${budgetSummary.usageRate}%를 사용했고 ${formatCurrency(
                Math.max(
                    budgetSummary.remaining,
                    0,
                ),
            )}이 남아 있어요.`,
            tone: 'good',
        })
    }

    /*
     * 3. 수입 / 저축률 분석
     */
    if (monthlySummary.income === 0) {
        insights.push({
            icon: '↗',
            title: '수입도 함께 기록해보세요',
            description:
                '수입 데이터가 있으면 저축률과 월간 자금 흐름까지 더 정확하게 분석할 수 있어요.',
            tone: 'normal',
        })
    } else if (
        monthlySummary.savingsRate < 0
    ) {
        insights.push({
            icon: '↓',
            title: '지출이 수입보다 많아요',
            description: `현재 수입보다 ${formatCurrency(
                Math.abs(
                    monthlySummary.balance,
                ),
            )} 더 지출했어요. 큰 지출 항목부터 확인해보세요.`,
            tone: 'danger',
        })
    } else if (
        monthlySummary.savingsRate < 20
    ) {
        insights.push({
            icon: '↗',
            title: '저축 여력을 조금 더 만들어볼 수 있어요',
            description: `현재 저축률은 ${monthlySummary.savingsRate}%예요. 반복적으로 발생하는 소액 지출부터 점검해보는 것을 추천해요.`,
            tone: 'warning',
        })
    } else {
        insights.push({
            icon: '✓',
            title: '좋은 저축 흐름을 유지하고 있어요',
            description: `현재 저축률은 ${monthlySummary.savingsRate}%예요. 수입 대비 지출 흐름이 안정적인 편이에요.`,
            tone: 'good',
        })
    }

    /*
     * 4. 남은 기간 기준 하루 사용 가능 금액
     */
    if (
        daysRemaining &&
        budgetSummary.totalBudget > 0 &&
        budgetSummary.remaining > 0
    ) {
        insights.push({
            icon: '◷',
            title: `이번 달 ${daysRemaining}일 남았어요`,
            description: `현재 남은 예산을 기준으로 하루 평균 약 ${formatCurrency(
                dailyAvailableBudget,
            )}까지 사용할 수 있어요.`,
            tone: 'normal',
        })
    }

    return (
        <main className="ai-coach-page">
            {/* =========================
                Header
            ========================= */}

            <section className="ai-coach-page-header">
                <div>
                    <span className="dashboard-badge">
                        AI FINANCIAL COACH
                    </span>

                    <h1>AI 금융 코치</h1>

                    <p>
                        실제 소비와 예산 데이터를
                        분석해 현재 금융 습관과 개선
                        포인트를 확인해보세요.
                    </p>
                </div>

                <label className="month-selector">
                    <span>조회 월</span>

                    <input
                        type="month"
                        value={selectedMonth}
                        onChange={(event) => {
                            if (
                                event.target.value
                            ) {
                                setSelectedMonth(
                                    event.target.value,
                                )
                            }
                        }}
                    />
                </label>
            </section>

            {/* =========================
                AI Report
            ========================= */}

            <section className="ai-coach-hero-card">
                <div className="ai-coach-hero-top">
                    <div>
                        <span className="ai-coach-label">
                            FINPILOT ANALYSIS
                        </span>

                        <h2>
                            {selectedMonthText} 금융
                            리포트
                        </h2>
                    </div>

                    <span
                        className={`ai-coach-status ${statusClass}`}
                    >
                        {status}
                    </span>
                </div>

                <div className="ai-coach-message">
                    <div className="ai-coach-message-icon">
                        ✦
                    </div>

                    <div>
                        <span>
                            FINPILOT COACH
                        </span>

                        <strong>
                            {coachMessage}
                        </strong>
                    </div>
                </div>
            </section>

            {/* =========================
                Summary
            ========================= */}

            <section className="ai-coach-summary-grid">
                <article className="ai-coach-summary-card">
                    <span>이번 달 지출</span>

                    <strong>
                        {formatCurrency(
                            monthlySummary.expense,
                        )}
                    </strong>

                    <p>
                        지출 거래{' '}
                        {
                            expenseTransactions.length
                        }
                        건
                    </p>
                </article>

                <article className="ai-coach-summary-card">
                    <span>최다 소비</span>

                    <strong>
                        {topCategory
                            ? topCategory.category
                            : '-'}
                    </strong>

                    <p>
                        {topCategory
                            ? `전체 지출의 ${topCategoryRate}%`
                            : '분석할 지출이 없습니다'}
                    </p>
                </article>

                <article className="ai-coach-summary-card">
                    <span>예산 사용률</span>

                    <strong>
                        {budgetSummary.totalBudget >
                        0
                            ? `${budgetSummary.usageRate}%`
                            : '-'}
                    </strong>

                    <p>
                        {budgetSummary.totalBudget >
                        0
                            ? `${formatCurrency(
                                  Math.max(
                                      budgetSummary.remaining,
                                      0,
                                  ),
                              )} 남음`
                            : '설정된 예산이 없습니다'}
                    </p>
                </article>

                <article className="ai-coach-summary-card">
                    <span>저축률</span>

                    <strong>
                        {monthlySummary.income > 0
                            ? `${monthlySummary.savingsRate}%`
                            : '-'}
                    </strong>

                    <p>
                        {monthlySummary.income > 0
                            ? `잔액 ${formatSignedCurrency(
                                  monthlySummary.balance,
                              )}`
                            : '수입 기록이 없습니다'}
                    </p>
                </article>
            </section>

            {/* =========================
                Insight / Next Action
            ========================= */}

            <section className="ai-coach-content-grid">
                <article className="ai-coach-insight-card">
                    <div className="ai-coach-section-header">
                        <div>
                            <span className="dashboard-card-label">
                                SMART INSIGHT
                            </span>

                            <h2>
                                이번 달 소비 인사이트
                            </h2>
                        </div>

                        <div className="ai-coach-small-badge">
                            AI
                        </div>
                    </div>

                    <div className="ai-coach-insight-list">
                        {insights.map(
                            (
                                insight,
                                index,
                            ) => (
                                <div
                                    key={`${insight.title}-${index}`}
                                    className={`ai-coach-insight-item ai-coach-insight-${insight.tone}`}
                                >
                                    <div className="ai-coach-insight-icon">
                                        {
                                            insight.icon
                                        }
                                    </div>

                                    <div>
                                        <strong>
                                            {
                                                insight.title
                                            }
                                        </strong>

                                        <p>
                                            {
                                                insight.description
                                            }
                                        </p>
                                    </div>
                                </div>
                            ),
                        )}
                    </div>
                </article>

                {/* =========================
                    Next Action
                ========================= */}

                <article className="ai-coach-action-card">
                    <span className="dashboard-card-label">
                        NEXT ACTION
                    </span>

                    <h2>지금 해볼 일</h2>

                    {!hasTransactions ? (
                        <>
                            <div className="ai-coach-action-icon">
                                ₩
                            </div>

                            <strong>
                                첫 거래를
                                기록해보세요
                            </strong>

                            <p>
                                거래 데이터가
                                쌓일수록 FinPilot이 더
                                구체적인 소비 분석을
                                제공할 수 있어요.
                            </p>

                            <button
                                type="button"
                                className="primary-button ai-coach-action-button"
                                onClick={() =>
                                    navigate(
                                        '/transactions',
                                    )
                                }
                            >
                                거래 기록하기
                            </button>
                        </>
                    ) : budgetSummary.totalBudget ===
                      0 ? (
                        <>
                            <div className="ai-coach-action-icon">
                                ◎
                            </div>

                            <strong>
                                예산 기준을
                                만들어보세요
                            </strong>

                            <p>
                                예산을 설정하면 지출
                                속도, 초과 카테고리와
                                남은 사용 가능 금액을
                                분석할 수 있어요.
                            </p>

                            <button
                                type="button"
                                className="primary-button ai-coach-action-button"
                                onClick={() =>
                                    navigate(
                                        '/budget',
                                    )
                                }
                            >
                                예산 설정하기
                            </button>
                        </>
                    ) : monthlySummary.balance <
                      0 ? (
                        <>
                            <div className="ai-coach-action-icon ai-coach-action-icon-danger">
                                !
                            </div>

                            <strong>
                                이번 달 지출을
                                점검해보세요
                            </strong>

                            <p>
                                현재 수입보다{' '}
                                {formatCurrency(
                                    Math.abs(
                                        monthlySummary.balance,
                                    ),
                                )}{' '}
                                더 지출했어요. 소비
                                비중이 높은
                                카테고리부터
                                확인해보는 것을
                                추천해요.
                            </p>

                            <button
                                type="button"
                                className="primary-button ai-coach-action-button"
                                onClick={() =>
                                    navigate(
                                        '/transactions',
                                    )
                                }
                            >
                                지출 내역 확인하기
                            </button>
                        </>
                    ) : overBudgetItems.length >
                      0 ? (
                        <>
                            <div className="ai-coach-action-icon ai-coach-action-icon-danger">
                                !
                            </div>

                            <strong>
                                초과 예산부터
                                확인해보세요
                            </strong>

                            <p>
                                현재{' '}
                                {
                                    overBudgetItems.length
                                }
                                개 카테고리가
                                설정한 예산을
                                초과했어요.
                            </p>

                            <button
                                type="button"
                                className="primary-button ai-coach-action-button"
                                onClick={() =>
                                    navigate(
                                        '/budget',
                                    )
                                }
                            >
                                예산 확인하기
                            </button>
                        </>
                    ) : warningBudgetItems.length >
                      0 ? (
                        <>
                            <div className="ai-coach-action-icon">
                                !
                            </div>

                            <strong>
                                예산 사용률을
                                확인해보세요
                            </strong>

                            <p>
                                현재{' '}
                                {
                                    warningBudgetItems.length
                                }
                                개 카테고리가 예산의
                                80% 이상을
                                사용했어요. 남은
                                기간의 지출을 조금
                                조절해보세요.
                            </p>

                            <button
                                type="button"
                                className="primary-button ai-coach-action-button"
                                onClick={() =>
                                    navigate(
                                        '/budget',
                                    )
                                }
                            >
                                예산 확인하기
                            </button>
                        </>
                    ) : (
                        <>
                            <div className="ai-coach-action-icon">
                                ✓
                            </div>

                            <strong>
                                현재 흐름을
                                유지해보세요
                            </strong>

                            <p>
                                거래를 꾸준히
                                기록하면 다음 단계에서
                                이전 달과 비교한 소비
                                변화까지 분석할 수
                                있어요.
                            </p>

                            <button
                                type="button"
                                className="secondary-button ai-coach-action-button"
                                onClick={() =>
                                    navigate(
                                        '/transactions',
                                    )
                                }
                            >
                                거래 내역 확인하기
                            </button>
                        </>
                    )}
                </article>
            </section>
            <AiCoachChat
                monthlySummary={monthlySummary}
                categoryExpenseData={
                    categoryExpenseData
                }
                budgetItems={budgetItems}
                budgetSummary={budgetSummary}
                selectedMonth={selectedMonth}
            />
        </main>
    )
}

export default AiCoachPage